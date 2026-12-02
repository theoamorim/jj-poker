import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/preact'
import { NightChips } from '../../src/ui/screens/NightChips'
import { NightShowdown } from '../../src/ui/screens/NightShowdown'
import { state } from '../../src/state/store'
import { addPlayer, createNight } from '../../src/domain/night'
import { emptyState } from '../../src/domain/types'

const norm = (t: string | null) => (t ?? '').replace(/\s/g, ' ')

function setup(dealer = false) {
  let s = emptyState
  for (const n of ['Pedro', 'Lucas', 'Rafa', 'Dani']) s = addPlayer(s, n, '')
  const id = (n: string) => s.players.find((p) => p.name === n)!.id
  s = createNight(s, { date: '2026-12-02', playerIds: ['Pedro', 'Lucas', 'Rafa'].map(id), dealerId: dealer ? id('Dani') : null, defaultBuyin: 5000, defaultRebuy: 5000 })
  state.value = s
  return s.nights[0].id
}

describe('NightChips', () => {
  beforeEach(() => { state.value = emptyState })
  afterEach(cleanup)

  it('diferença vermelha com valor; verde quando bate', () => {
    render(<NightChips nightId={setup()} />)
    fireEvent.input(screen.getByLabelText('Pedro'), { target: { value: '100' } })
    fireEvent.input(screen.getByLabelText('Lucas'), { target: { value: '30' } })
    fireEvent.input(screen.getByLabelText('Rafa'), { target: { value: '0' } })
    const diff = screen.getByLabelText('Diferença')
    expect(norm(diff.textContent)).toBe('-R$ 20,00')
    expect(diff.getAttribute('data-status')).toBe('bad')
    fireEvent.input(screen.getByLabelText('Lucas'), { target: { value: '50' } })
    expect(norm(screen.getByLabelText('Diferença').textContent)).toBe('R$ 0,00')
    expect(screen.getByLabelText('Diferença').getAttribute('data-status')).toBe('ok')
  })

  it('lista faltantes e mostra dealer; vazio limpa', () => {
    render(<NightChips nightId={setup(true)} />)
    expect(screen.getByLabelText('Dealer')).toBeTruthy()
    expect(screen.getByLabelText('Faltantes').textContent).toContain('Dealer')
    fireEvent.input(screen.getByLabelText('Pedro'), { target: { value: '10' } })
    fireEvent.input(screen.getByLabelText('Pedro'), { target: { value: '' } })
    expect(Object.keys(state.value.nights[0].finalChips)).toHaveLength(0)
  })

  it('noite encerrada é somente leitura', () => {
    const id = setup()
    state.value = { ...state.value, nights: [{ ...state.value.nights[0], status: 'closed' }] }
    render(<NightChips nightId={id} />)
    expect(screen.queryByLabelText('Pedro')).toBeNull()
  })
})

describe('NightShowdown', () => {
  beforeEach(() => { state.value = emptyState })
  afterEach(cleanup)

  function createHand() {
    fireEvent.click(screen.getByRole('button', { name: 'Nova mão' }))
    const pedro = state.value.players.find((p) => p.name === 'Pedro')!.id
    fireEvent.change(screen.getByLabelText('Vencedor'), { target: { value: pedro } })
    fireEvent.click(screen.getByLabelText('Lucas'))
    fireEvent.click(screen.getByLabelText('Rafa'))
    fireEvent.input(screen.getByLabelText('Mesmo valor para todos'), { target: { value: '20' } })
    fireEvent.click(screen.getByRole('button', { name: 'Aplicar a todos' }))
    fireEvent.click(screen.getByRole('button', { name: 'Salvar mão' }))
  }

  it('cria mão com mesmo valor, mostra no histórico e líquido; edita e exclui', () => {
    render(<NightShowdown nightId={setup()} />)
    createHand()
    expect(norm(document.body.textContent)).toContain('Mão 1 — Pedro ganhou R$ 40,00 de Lucas, Rafa')
    expect(norm(screen.getByLabelText('Líquido de Pedro').textContent)).toBe('+R$ 40,00')
    expect(norm(screen.getByLabelText('Líquido de Lucas').textContent)).toBe('-R$ 20,00')

    fireEvent.click(screen.getByRole('button', { name: 'Editar mão 1' }))
    fireEvent.input(screen.getByLabelText('Valor de Lucas'), { target: { value: '30' } })
    fireEvent.click(screen.getByRole('button', { name: 'Salvar mão' }))
    expect(norm(document.body.textContent)).toContain('ganhou R$ 50,00 de Lucas (R$ 30,00), Rafa (R$ 20,00)')

    fireEvent.click(screen.getByRole('button', { name: 'Excluir mão 1' }))
    expect(state.value.nights[0].hands).toHaveLength(0)
  })

  it('vencedor é excluído dos perdedores e salvar exige valores', () => {
    render(<NightShowdown nightId={setup()} />)
    fireEvent.click(screen.getByRole('button', { name: 'Nova mão' }))
    const pedro = state.value.players.find((p) => p.name === 'Pedro')!.id
    fireEvent.change(screen.getByLabelText('Vencedor'), { target: { value: pedro } })
    expect(screen.queryByLabelText('Pedro')).toBeNull()
    expect(screen.getByLabelText('Dani')).toBeTruthy()
    fireEvent.click(screen.getByLabelText('Lucas'))
    expect((screen.getByRole('button', { name: 'Salvar mão' }) as HTMLButtonElement).disabled).toBe(true)
  })

  it('noite encerrada é somente leitura', () => {
    const id = setup()
    state.value = { ...state.value, nights: [{ ...state.value.nights[0], status: 'closed' }] }
    render(<NightShowdown nightId={id} />)
    expect(screen.queryByRole('button', { name: 'Nova mão' })).toBeNull()
  })
})
