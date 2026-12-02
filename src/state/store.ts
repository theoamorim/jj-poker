import { signal } from '@preact/signals'
import { emptyState, type AppState } from '../domain/types'
import { loadState, saveState } from '../storage/db'
import { parseBackup } from '../storage/backup'

export const state = signal<AppState>(emptyState)
export const ready = signal(false)
export const persistError = signal<string | null>(null)
export const loadError = signal<string | null>(null)

// Só grava depois de um load bem-sucedido: um load falho nunca sobrescreve o histórico.
let loaded = false

// Persistência fire-and-forget; `flush()` aguarda a última gravação (útil em testes).
let pending: Promise<void> = Promise.resolve()

function persist(s: AppState): void {
  if (!loaded) return
  pending = pending
    .then(() => saveState(s))
    .then(() => { persistError.value = null })
    .catch(() => {
      persistError.value = 'Não foi possível salvar no aparelho. Faça um backup agora.'
    })
}

export function flush(): Promise<void> {
  return pending
}

/** Pede armazenamento persistente para o navegador não descartar o histórico. Resultado e erros são ignorados. */
function requestPersistentStorage(): void {
  try {
    void Promise.resolve(navigator.storage?.persist?.()).catch(() => {})
  } catch {
    // ignora
  }
}

export async function initStore(): Promise<void> {
  try {
    state.value = await loadState()
    loaded = true
    loadError.value = null
    ready.value = true
    requestPersistentStorage()
  } catch {
    loadError.value = 'Não foi possível carregar os dados do aparelho.'
  }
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
