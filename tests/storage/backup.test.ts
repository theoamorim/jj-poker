import { describe, it, expect, beforeEach, vi } from 'vitest'
import { clear } from 'idb-keyval'
import { exportBackup, parseBackup } from '../../src/storage/backup'
import { emptyState, type AppState } from '../../src/domain/types'
import { state, act, importBackup, markBackupDone, flush, initStore, ready } from '../../src/state/store'
import { loadState } from '../../src/storage/db'

const full: AppState = {
  schemaVersion: 1,
  players: [{ id: 'a', name: 'Ana', pix: 'x', archived: false }],
  nights: [{
    id: 'n1', date: '2026-01-01', status: 'open', playerIds: ['a'], dealerId: null,
    defaultBuyin: 5000, defaultRebuy: 5000,
    entries: [{ id: 'e1', playerId: 'a', kind: 'buyin', cents: 5000, at: '2026-01-01T20:00:00Z' }],
    finalChips: { a: 100 }, hands: [], transfers: [],
  }],
  lastBackupAt: null,
}

const bad = (_label: string, patch: Record<string, unknown>) => [
  [JSON.stringify({ ...full, nights: [{ ...full.nights[0], ...patch }] })],
]

describe('backup', () => {
  it('ida e volta', () => {
    expect(parseBackup(exportBackup(full))).toEqual(full)
  })
  it.each([
    ['{}'], ['lixo'], ['null'],
    [JSON.stringify({ ...full, schemaVersion: 2 })],
    [JSON.stringify({ ...full, players: [{ id: 1, name: 'x' }] })],
    [JSON.stringify({ ...full, nights: [{ id: 'n' }] })],
    ...bad('entries cents negativo', { entries: [{ ...full.nights[0].entries[0], cents: -1 }] }),
    ...bad('entries cents fracionário', { entries: [{ ...full.nights[0].entries[0], cents: 1.5 }] }),
    ...bad('entries cents string', { entries: [{ ...full.nights[0].entries[0], cents: '50' }] }),
    ...bad('loser cents negativo', { hands: [{ id: 'h', winnerId: 'a', losers: [{ playerId: 'b', cents: -5 }] }] }),
    ...bad('transfer cents fracionário', { transfers: [{ fromId: 'a', toId: 'b', cents: 0.5, paid: false }] }),
    ...bad('finalChips negativo', { finalChips: { a: -1 } }),
    ...bad('finalChips fracionário', { finalChips: { a: 1.2 } }),
    ...bad('defaultBuyin fracionário', { defaultBuyin: 50.5 }),
    ...bad('defaultRebuy ausente', { defaultRebuy: undefined }),
  ])('rejeita %s', (t) => {
    expect(() => parseBackup(t)).toThrow('Arquivo de backup inválido')
  })
})

describe('store', () => {
  beforeEach(async () => { await clear(); state.value = emptyState; await initStore() })

  it('initStore pede armazenamento persistente e ignora erro', async () => {
    const persist = vi.fn().mockRejectedValue(new Error('negado'))
    Object.defineProperty(navigator, 'storage', { value: { persist }, configurable: true })
    await initStore()
    expect(persist).toHaveBeenCalledTimes(1)
    expect(ready.value).toBe(true)
    Object.defineProperty(navigator, 'storage', { value: undefined, configurable: true })
  })

  it('initStore carrega e marca ready', async () => {
    await initStore()
    expect(ready.value).toBe(true)
    expect(state.value).toEqual(emptyState)
  })
  it('act aplica e persiste', async () => {
    expect(act((s) => ({ ...s, players: full.players }))).toBeNull()
    expect(state.value.players).toHaveLength(1)
    await flush()
    expect((await loadState()).players).toHaveLength(1)
  })
  it('act com erro retorna mensagem e não altera', () => {
    const before = state.value
    expect(act(() => { throw new Error('Falhou') })).toBe('Falhou')
    expect(state.value).toBe(before)
  })
  it('importBackup inválido mantém estado', () => {
    const before = state.value
    expect(importBackup('lixo')).toBe('Arquivo de backup inválido')
    expect(state.value).toBe(before)
  })
  it('importBackup válido substitui e persiste', async () => {
    expect(importBackup(exportBackup(full))).toBeNull()
    expect(state.value).toEqual(full)
    await flush()
    expect(await loadState()).toEqual(full)
  })
  it('markBackupDone grava lastBackupAt', async () => {
    markBackupDone()
    expect(state.value.lastBackupAt).toMatch(/^\d{4}-/)
    await flush()
    expect((await loadState()).lastBackupAt).toBe(state.value.lastBackupAt)
  })
})
