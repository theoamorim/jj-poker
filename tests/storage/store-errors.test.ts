import { describe, it, expect, vi } from 'vitest'

vi.mock('../../src/storage/db', () => ({
  loadState: vi.fn(),
  saveState: vi.fn(),
}))
import { emptyState } from '../../src/domain/types'

describe('store: falhas de persistência', () => {
  it('load falho: loadError, ready false e act não grava', async () => {
    vi.resetModules()
    const db = await import('../../src/storage/db')
    vi.mocked(db.loadState).mockRejectedValue(new Error('x'))
    const store = await import('../../src/state/store')
    await store.initStore()
    expect(store.loadError.value).toBeTruthy()
    expect(store.ready.value).toBe(false)
    store.act((s) => ({ ...s, lastBackupAt: 'x' }))
    await store.flush()
    expect(db.saveState).not.toHaveBeenCalled()
  })

  it('save falho: persistError definido; limpa no próximo sucesso', async () => {
    vi.resetModules()
    const db = await import('../../src/storage/db')
    vi.mocked(db.loadState).mockResolvedValue(emptyState)
    vi.mocked(db.saveState).mockRejectedValueOnce(new Error('cheio'))
    const store = await import('../../src/state/store')
    await store.initStore()
    store.act((s) => ({ ...s, lastBackupAt: 'a' }))
    await store.flush()
    expect(store.persistError.value).toContain('Faça um backup')
    vi.mocked(db.saveState).mockResolvedValue()
    store.act((s) => ({ ...s, lastBackupAt: 'b' }))
    await store.flush()
    expect(store.persistError.value).toBeNull()
  })
})
