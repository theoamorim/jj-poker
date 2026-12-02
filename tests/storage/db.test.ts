import { describe, it, expect, beforeEach } from 'vitest'
import { clear } from 'idb-keyval'
import { loadState, saveState } from '../../src/storage/db'
import { emptyState, type AppState } from '../../src/domain/types'

beforeEach(() => clear())

describe('db', () => {
  it('load vazio retorna emptyState', async () => {
    expect(await loadState()).toEqual(emptyState)
  })
  it('save -> load ida e volta', async () => {
    const s: AppState = { ...emptyState, players: [{ id: 'a', name: 'Ana', pix: '', archived: false }] }
    await saveState(s)
    expect(await loadState()).toEqual(s)
  })
})
