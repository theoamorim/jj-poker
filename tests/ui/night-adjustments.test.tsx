import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/preact'
import { NightTable } from '../../src/ui/screens/NightTable'
import { Night } from '../../src/ui/screens/Night'
import { History } from '../../src/ui/screens/History'
import { state } from '../../src/state/store'
import { addPlayer, createNight } from '../../src/domain/night'
import { emptyState } from '../../src/domain/types'

const norm = (t: string | null) => (t ?? '').replace(/ /g, ' ')

function setup() {
  let s = addPlayer(addPlayer(addPlayer(emptyState, 'Pedro', ''), 'Ana', ''), 'Dani', '')
  const [pedro, ana] = s.players
  s = createNight(s, { date: '2026-12-06', playerIds: [pedro.id, ana.id], dealerId: null, defaultBuyin: 5000, defaultRebuy: 5000 })
  state.value = s
  return s.nights[0].id
}

describe('Ajustes da mesa', () => {
  beforeEach(() => { state.value = emptyState })
  afterEach(() => { cleanup(); vi.restoreAllMocks() })

  it('define o dealer depois de criar a noite', () => {
    const nid = setup()
    render(<NightTable nightId={nid} />)
    const card = within(screen.getByRole('region', { name: 'Dealer da noite' }))
    expect(card.getByText('sem dealer')).toBeTruthy()
    fireEvent.click(card.getByRole('button', { name: 'Definir dealer' }))
    expect(card.queryByLabelText('Pedro')).toBeNull()
    fireEvent.click(card.getByLabelText('Dani'))
    const dani = state.value.players.find((p) => p.name === 'Dani')!
    expect(state.value.nights[0].dealerId).toBe(dani.id)
    expect(card.getByText('Dani')).toBeTruthy()
  })

  it('remove o dealer', () => {
    const nid = setup()
    render(<NightTable nightId={nid} />)
    const card = within(screen.getByRole('region', { name: 'Dealer da noite' }))
    fireEvent.click(card.getByRole('button', { name: 'Definir dealer' }))
    fireEvent.click(card.getByLabelText('Dani'))
    fireEvent.click(card.getByRole('button', { name: 'Trocar dealer' }))
    fireEvent.click(card.getByRole('button', { name: 'Remover dealer' }))
    expect(state.value.nights[0].dealerId).toBeNull()
  })

  it('alterar o rebuy padrão muda o valor do botão de 1 toque', () => {
    const nid = setup()
    render(<NightTable nightId={nid} />)
    const card = within(screen.getByRole('region', { name: 'Rebuy padrão' }))
    fireEvent.click(card.getByRole('button', { name: 'Alterar' }))
    fireEvent.input(card.getByLabelText('Novo rebuy padrão'), { target: { value: '30' } })
    fireEvent.click(card.getByRole('button', { name: 'Salvar' }))
    expect(norm(screen.getByRole('button', { name: '+ Rebuy Pedro' }).textContent)).toContain('R$ 30,00')
    fireEvent.click(screen.getByRole('button', { name: '+ Rebuy Pedro' }))
    expect(norm(screen.getByLabelText('Total de Pedro').textContent)).toBe('R$ 80,00')
  })

  it('exclui a noite pela tela da noite, com confirmação', () => {
    const nid = setup()
    const confirm = vi.spyOn(window, 'confirm').mockReturnValueOnce(false).mockReturnValueOnce(true)
    render(<Night id={nid} aba="mesa" />)
    fireEvent.click(screen.getByRole('button', { name: 'Excluir noite' }))
    expect(state.value.nights).toHaveLength(1)
    fireEvent.click(screen.getByRole('button', { name: 'Excluir noite' }))
    expect(confirm.mock.calls[1][0]).toContain('06/12/2026')
    expect(state.value.nights).toHaveLength(0)
  })

  it('exclui a noite pelo histórico', () => {
    setup()
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    render(<History />)
    fireEvent.click(screen.getByRole('button', { name: /^Excluir noite/ }))
    expect(state.value.nights).toHaveLength(0)
  })
})
