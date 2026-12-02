import { signal } from '@preact/signals'
import { emptyState, type AppState } from '../domain/types'
import { loadState, saveState } from '../storage/db'
import { parseBackup } from '../storage/backup'

export const state = signal<AppState>(emptyState)
export const ready = signal(false)

// Persistência fire-and-forget; `flush()` aguarda a última gravação (útil em testes).
let pending: Promise<void> = Promise.resolve()

function persist(s: AppState): void {
  pending = pending.then(() => saveState(s)).catch(() => {})
}

export function flush(): Promise<void> {
  return pending
}

export async function initStore(): Promise<void> {
  state.value = await loadState()
  ready.value = true
}

function message(e: unknown): string {
  return e instanceof Error ? e.message : 'Erro inesperado'
}

export function act(fn: (s: AppState) => AppState): string | null {
  try {
    const next = fn(state.value)
    state.value = next
    persist(next)
    return null
  } catch (e) {
    return message(e)
  }
}

export function importBackup(text: string): string | null {
  try {
    const next = parseBackup(text)
    state.value = next
    persist(next)
    return null
  } catch (e) {
    return message(e)
  }
}

export function markBackupDone(): void {
  act((s) => ({ ...s, lastBackupAt: new Date().toISOString() }))
}
