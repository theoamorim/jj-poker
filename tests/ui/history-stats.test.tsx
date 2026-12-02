import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/preact'
import { History } from '../../src/ui/screens/History'
import { Stats } from '../../src/ui/screens/Stats'
import { PlayerStats } from '../../src/ui/screens/PlayerStats'
import { ToastHost } from '../../src/ui/components/Toast'
import { state } from '../../src/state/store'
import { addPlayer, closeNight, createNight, setFinalChips } from '../../src/domain/night'
import { emptyState } from '../../src/domain/types'
import type { AppState } from '../../src/domain/types'

function twoClosed(): { s: AppState; ids: string[] } {
  let s = addPlayer(emptyState, 'Pedro', '')
  s = addPlayer(s, 'Lucas', '')
  s = addPlayer(s, 'Rafa', '')
  const [pedro, lucas, rafa] = s.players.map((p) => p.id)
  // noite 1: Pedro e Lucas
  s = createNight(s, { date: '2026-11-01', playerIds: [pedro, lucas], dealerId: null, defaultBuyin: 10000, defaultRebuy: 10000 })
  let n = s.nights[0].id
  s = setFinalChips(s, n, pedro, 15000)
  s = setFinalChips(s, n, lucas, 5000)
  s = closeNight(s, n)
  // noite 2: Pedro, Lucas e Rafa
  s = createNight(s, { date: '2026-12-01', playerIds: [pedro, lucas, rafa], dealerId: null, defaultBuyin: 10000, defaultRebuy: 10000 })
  n = s.nights[1].id
  s = setFinalChips(s, n, pedro, 10000)
  s = setFinalChips(s, n, lucas, 10000)
  s = setFinalChips(s, n, rafa, 10000)
  s = closeNight(s, n)
  return { s, ids: [pedro, lucas, rafa] }
}

describe('Histórico e Estatísticas', () => {
  beforeEach(() => { state.value = emptyState })
  afterEach(() => { cleanup(); vi.restoreAllMocks(); location.hash = '' })

  it('card Mais presenças lista na ordem certa', () => {
    state.value = twoClosed().s
    render(<Stats />)
    const card = screen.getByRole('region', { name: 'Mais presenças' })
    const items = within(card).getAllByRole('listitem').map((li) => li.textContent)
    expect(items[0]).toContain('Pedro')
    expect(items[0]).toContain('2')
    expect(items[1]).toContain('Lucas')
    expect(items[2]).toContain('Rafa')
    expect(items[2]).toContain('1')
    expect(within(screen.getByRole('region', { name: 'Mais faturou como dealer' })).getByText('Sem dados ainda')).toBeTruthy()
  })

  it('tela do jogador mostra campos', () => {
    const { s, ids } = twoClosed()
    state.value = s
    render(<PlayerStats playerId={ids[0]} />)
    expect(screen.getByText('Pedro')).toBeTruthy()
    expect(screen.getByText('Saldo geral')).toBeTruthy()
    expect(screen.getByText('Presenças')).toBeTruthy()
  })

  it('histórico: mais recente primeiro; reabrir limpa transfers e fica open', () => {
    state.value = twoClosed().s
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    render(<History />)
    const dates = screen.getAllByRole('listitem').map((li) => li.textContent ?? '')
    expect(dates[0]).toContain('01/12/2026')
    expect(dates[1]).toContain('01/11/2026')
    expect(dates[1]).toMatch(/1 pendente(?!s)/)
    fireEvent.click(screen.getByRole('button', { name: 'Reabrir para corrigir 01/12/2026' }))
    const n = state.value.nights.find((x) => x.date === '2026-12-01')!
    expect(n.status).toBe('open')
    expect(n.transfers).toEqual([])
    expect(location.hash).toBe(`#/noite/${n.id}?aba=mesa`)
  })

  it('reabrir com outra noite aberta mostra erro e não altera', async () => {
    const { s, ids } = twoClosed()
    state.value = createNight(s, { date: '2026-12-02', playerIds: ids, dealerId: null, defaultBuyin: 10000, defaultRebuy: 10000 })
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    render(<><History /><ToastHost /></>)
    fireEvent.click(screen.getByRole('button', { name: 'Reabrir para corrigir 01/12/2026' }))
    expect(state.value.nights.find((x) => x.date === '2026-12-01')!.status).toBe('closed')
    expect(screen.getAllByText('em andamento').length).toBe(1)
  })

  it('confirm recusado não reabre', () => {
    state.value = twoClosed().s
    vi.spyOn(window, 'confirm').mockReturnValue(false)
    render(<History />)
    fireEvent.click(screen.getByRole('button', { name: 'Reabrir para corrigir 01/12/2026' }))
    expect(state.value.nights.find((x) => x.date === '2026-12-01')!.status).toBe('closed')
  })
})
