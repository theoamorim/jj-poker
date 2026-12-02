import type { AppState } from '../domain/types'

const INVALID = 'Arquivo de backup inválido'

const isObj = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v)

const isNonNegInt = (v: unknown): boolean => typeof v === 'number' && Number.isInteger(v) && v >= 0
const isArrOf = (v: unknown, ok: (x: Record<string, unknown>) => boolean): boolean =>
  Array.isArray(v) && v.every((x) => isObj(x) && ok(x))

function validNight(n: Record<string, unknown>): boolean {
  return (
    Number.isInteger(n.defaultBuyin) &&
    Number.isInteger(n.defaultRebuy) &&
    isArrOf(n.entries, (e) => isNonNegInt(e.cents)) &&
    isArrOf(n.hands, (h) => isArrOf(h.losers, (l) => isNonNegInt(l.cents))) &&
    isArrOf(n.transfers, (t) => isNonNegInt(t.cents)) &&
    Object.values(n.finalChips as Record<string, unknown>).every(isNonNegInt)
  )
}

export function exportBackup(s: AppState): string {
  return JSON.stringify(s, null, 2)
}

export function parseBackup(text: string): AppState {
  let data: unknown
  try {
    data = JSON.parse(text)
  } catch {
    throw new Error(INVALID)
  }
  if (!isObj(data) || data.schemaVersion !== 1) throw new Error(INVALID)
  const { players, nights, lastBackupAt } = data
  if (!Array.isArray(players) || !Array.isArray(nights)) throw new Error(INVALID)
  const playersOk = players.every(
    (p) => isObj(p) && typeof p.id === 'string' && typeof p.name === 'string',
  )
  const nightsOk = nights.every(
    (n) =>
      isObj(n) &&
      typeof n.id === 'string' &&
      typeof n.date === 'string' &&
      (n.status === 'open' || n.status === 'closed') &&
      Array.isArray(n.playerIds) &&
      Array.isArray(n.entries) &&
      Array.isArray(n.hands) &&
      Array.isArray(n.transfers) &&
      isObj(n.finalChips) &&
      validNight(n),
  )
  if (!playersOk || !nightsOk) throw new Error(INVALID)
  if (lastBackupAt !== null && lastBackupAt !== undefined && typeof lastBackupAt !== 'string')
    throw new Error(INVALID)
  return { ...(data as unknown as AppState), lastBackupAt: (lastBackupAt as string | null | undefined) ?? null }
}
