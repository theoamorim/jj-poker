import { describe, it, expect, beforeEach } from 'vitest'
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

describe('backup', () => {
  it('ida e volta', () => {
    expect(parseBackup(exportBackup(full))).toEqual(full)
  })
  it.each([
    ['{}'], ['lixo'], ['null'],
    [JSON.stringify({ ...full, schemaVersion: 2 })],
    [JSON.stringify({ ...full, players: [{ id: 1, name: 'x' }] })],
    [JSON.stringify({ ...full, nights: [{ id: 'n' }] })],
  ])('rejeita %s', (t) => {
    expect(() => parseBackup(t)).toThrow('Arquivo de backup inválido')
  })
})

describe('store', () => {
  beforeEach(async () => { await clear(); state.value = emptyState; await initStore() })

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
