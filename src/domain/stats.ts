import { computeBalances } from './settlement'
import type { AppState, Id } from './types'

export interface PlayerStats {
  playerId: Id
  invested: number
  pokerResult: number
  showdownResult: number
  attendances: number
  dealerNights: number
  dealerEarnings: number
  overall: number
}

export type RankingKey =
  | 'invested'
  | 'pokerBest'
  | 'pokerWorst'
  | 'showdownBest'
  | 'showdownWorst'
  | 'attendances'
  | 'dealerEarnings'

/** Estatísticas acumuladas das noites encerradas, para todos os jogadores (inclusive arquivados). */
export function computeStats(s: AppState): PlayerStats[] {
  const stats = new Map<Id, PlayerStats>(
    s.players.map((p) => [
      p.id,
      { playerId: p.id, invested: 0, pokerResult: 0, showdownResult: 0, attendances: 0, dealerNights: 0, dealerEarnings: 0, overall: 0 },
    ]),
  )

  for (const night of s.nights) {
    if (night.status !== 'closed') continue
    for (const b of computeBalances(night)) {
      const st = stats.get(b.personId)
      if (!st) continue
      st.invested += b.invested
      st.showdownResult += b.showdown
      if (b.isDealer) {
        st.dealerNights += 1
        st.dealerEarnings += b.chips
      } else if (night.playerIds.includes(b.personId)) {
        st.attendances += 1
        st.pokerResult += b.poker
      }
    }
  }

  const out = [...stats.values()]
  for (const st of out) st.overall = st.pokerResult + st.showdownResult + st.dealerEarnings
  return out
}

const criteria: Record<RankingKey, (st: PlayerStats) => number> = {
  invested: (st) => st.invested,
  pokerBest: (st) => st.pokerResult,
  pokerWorst: (st) => -st.pokerResult,
  showdownBest: (st) => st.showdownResult,
  showdownWorst: (st) => -st.showdownResult,
  attendances: (st) => st.attendances,
  dealerEarnings: (st) => st.dealerEarnings,
}

/** Ordenado do melhor para o pior no critério; omite quem não tem valor positivo no critério. */
export function ranking(stats: PlayerStats[], key: RankingKey): PlayerStats[] {
  const score = criteria[key]
  return stats.filter((st) => score(st) > 0).sort((a, b) => score(b) - score(a))
}
