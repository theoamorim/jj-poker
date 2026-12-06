import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/preact'
import { useState } from 'preact/hooks'
import { NightTable } from '../../src/ui/screens/NightTable'
import { NewNight } from '../../src/ui/screens/NewNight'
import { MoneyInput } from '../../src/ui/components/MoneyInput'
import { state } from '../../src/state/store'
import { addPlayer, createNight } from '../../src/domain/night'
import { emptyState } from '../../src/domain/types'

const norm = (t: string | null) => (t ?? '').replace(/\s/g, ' ')

function setup() {
  let s = addPlayer(addPlayer(emptyState, 'Pedro', ''), 'Ana', '')
  s = createNight(s, { date: '2026-12-02', playerIds: s.players.map((p) => p.id), dealerId: null, defaultBuyin: 5000, defaultRebuy: 5000 })
  state.value = s
  return s.nights[0].id
}
const total = (name: string) => norm(screen.getByLabelText(`Total de ${name}`).textContent)
const table = () => norm(screen.getByLabelText('Total na mesa').textContent)

describe('NightTable', () => {
  beforeEach(() => { state.value = emptyState })
  afterEach(cleanup)

  it('rebuy de 1 toque soma ao jogador e à mesa; desfazer reverte', () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    render(<NightTable nightId={setup()} />)
    expect(total('Pedro')).toBe('R$ 50,00')
    expect(table()).toBe('R$ 100,00')
    fireEvent.click(screen.getByRole('button', { name: '+ Rebuy Pedro' }))
    expect(total('Pedro')).toBe('R$ 100,00')
    expect(table()).toBe('R$ 150,00')
    fireEvent.click(screen.getByRole('button', { name: 'Desfazer último lançamento' }))
    expect(total('Pedro')).toBe('R$ 50,00')
    expect(table()).toBe('R$ 100,00')
  })

  it('desfazer pede confirmação mostrando o lançamento; recusar mantém', () => {
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false)
    render(<NightTable nightId={setup()} />)
    fireEvent.click(screen.getByRole('button', { name: 'Desfazer último lançamento' }))
    expect(confirm).toHaveBeenCalledTimes(1)
    expect(norm(confirm.mock.calls[0][0] as string)).toContain('Ana · buy-in · R$ 50,00')
    expect(table()).toBe('R$ 100,00')
  })

  it('edita valor e tipo de um lançamento', () => {
    render(<NightTable nightId={setup()} />)
    fireEvent.click(screen.getByRole('button', { name: 'Ver lançamentos' }))
    fireEvent.click(screen.getByRole('button', { name: /Editar lançamento de Ana/ }))
    fireEvent.input(screen.getByLabelText('Novo valor do lançamento de Ana'), { target: { value: '80' } })
    fireEvent.change(screen.getByLabelText('Tipo do lançamento de Ana'), { target: { value: 'rebuy' } })
    fireEvent.click(screen.getByRole('button', { name: 'Salvar lançamento de Ana' }))
    expect(total('Ana')).toBe('R$ 80,00')
    expect(state.value.nights[0].entries.find((e) => e.cents === 8000)?.kind).toBe('rebuy')
  })

  it('rebuy com valor diferente', () => {
    render(<NightTable nightId={setup()} />)
    fireEvent.click(screen.getByRole('button', { name: 'Valor diferente Ana' }))
    fireEvent.input(screen.getByLabelText('Valor do rebuy de Ana'), { target: { value: '20' } })
    fireEvent.click(screen.getByRole('button', { name: 'Lançar rebuy Ana' }))
    expect(total('Ana')).toBe('R$ 70,00')
  })

  it('exclui lançamento pela lista', () => {
    render(<NightTable nightId={setup()} />)
    fireEvent.click(screen.getByRole('button', { name: 'Ver lançamentos' }))
    fireEvent.click(screen.getByRole('button', { name: /Excluir lançamento de Ana/ }))
    expect(total('Ana')).toBe('R$ 0,00')
  })

  it('noite encerrada é somente leitura', () => {
    const id = setup()
    const n = state.value.nights[0]
    state.value = { ...state.value, nights: [{ ...n, status: 'closed' }] }
    render(<NightTable nightId={id} />)
    expect(screen.queryByRole('button', { name: '+ Rebuy Pedro' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Desfazer último lançamento' })).toBeNull()
  })

  it('adiciona jogador atrasado', () => {
    const id = setup()
    state.value = addPlayer(state.value, 'Rui', '')
    render(<NightTable nightId={id} />)
    fireEvent.click(screen.getByRole('button', { name: '+ Jogador atrasado' }))
    fireEvent.click(screen.getByLabelText('Rui'))
    expect(state.value.nights[0].playerIds).toHaveLength(3)
    expect(total('Rui')).toBe('R$ 50,00')
  })
})

describe('NewNight', () => {
  beforeEach(() => { state.value = addPlayer(addPlayer(emptyState, 'Pedro', ''), 'Ana', '') })
  afterEach(cleanup)

  it('dealer e jogador são mutuamente exclusivos', () => {
    render(<NewNight />)
    const players = within(screen.getByRole('region', { name: 'Jogadores' }))
    const dealer = within(screen.getByRole('region', { name: 'Dealer' }))
    fireEvent.click(players.getByLabelText('Pedro'))
    expect(dealer.queryByLabelText('Pedro')).toBeNull()
    fireEvent.click(dealer.getByLabelText('Ana'))
    expect(players.queryByLabelText('Ana')).toBeNull()
  })

  it('cadastra um novo dealer direto na criação da noite', () => {
    render(<NewNight />)
    const players = within(screen.getByRole('region', { name: 'Jogadores' }))
    fireEvent.click(players.getByLabelText('Pedro'))
    fireEvent.click(screen.getByRole('button', { name: '+ novo dealer' }))
    fireEvent.input(screen.getByLabelText('Nome do novo dealer'), { target: { value: 'Zé' } })
    fireEvent.click(screen.getByRole('button', { name: 'Adicionar' }))
    fireEvent.click(screen.getByRole('button', { name: 'Criar noite' }))
    const ze = state.value.players.find((p) => p.name === 'Zé')!
    expect(state.value.nights[0].dealerId).toBe(ze.id)
  })

  it('cria noite com padrões pré-preenchidos', () => {
    render(<NewNight />)
    expect((screen.getByLabelText('Buy-in') as HTMLInputElement).value).toBe('50,00')
    fireEvent.click(within(screen.getByRole('region', { name: 'Jogadores' })).getByLabelText('Pedro'))
    fireEvent.click(screen.getByRole('button', { name: 'Criar noite' }))
    expect(state.value.nights).toHaveLength(1)
    expect(location.hash).toContain(`/noite/${state.value.nights[0].id}?aba=mesa`)
  })
})

describe('MoneyInput', () => {
  afterEach(cleanup)
  it('acompanha reset externo do value', () => {
    let reset = () => {}
    function Host() {
      const [v, setV] = useState<number | null>(null)
      reset = () => setV(null)
      return <MoneyInput value={v} onChange={setV} />
    }
    render(<Host />)
    const input = screen.getByLabelText('Valor') as HTMLInputElement
    fireEvent.input(input, { target: { value: '12,5' } })
    expect(input.value).toBe('12,5')
    act(() => reset())
    expect(input.value).toBe('')
  })
})
