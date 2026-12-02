import { get, set } from 'idb-keyval'
import { emptyState, type AppState } from '../domain/types'

const KEY = 'jj-state'

export async function loadState(): Promise<AppState> {
  return (await get<AppState>(KEY)) ?? emptyState
}

export async function saveState(s: AppState): Promise<void> {
  await set(KEY, s)
}
