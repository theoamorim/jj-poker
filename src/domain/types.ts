export type Id = string // crypto.randomUUID()

export interface Player { id: Id; name: string; pix: string; archived: boolean }
export interface Entry { id: Id; playerId: Id; kind: 'buyin' | 'rebuy'; cents: number; at: string /* ISO */ }
export interface ShowdownHand { id: Id; winnerId: Id; losers: { playerId: Id; cents: number }[] }
export interface Transfer { fromId: Id; toId: Id; cents: number; paid: boolean }
export interface Night {
  id: Id
  date: string /* YYYY-MM-DD */
  status: 'open' | 'closed'
  playerIds: Id[]
  dealerId: Id | null
  defaultBuyin: number
  defaultRebuy: number
  entries: Entry[]
  finalChips: Record<Id, number> // ausente = não preenchido
  hands: ShowdownHand[]
  transfers: Transfer[] // vazio enquanto 'open'
}
export interface AppState { schemaVersion: 1; players: Player[]; nights: Night[]; lastBackupAt: string | null }

export const emptyState: AppState = { schemaVersion: 1, players: [], nights: [], lastBackupAt: null }
