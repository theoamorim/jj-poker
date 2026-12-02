import { formatBRL } from './money'
import type { Id, Night, Transfer } from './types'

export interface PersonBalance {
  personId: Id
  invested: number
  chips: number
  poker: number
  showdown: number
  total: number
  isDealer: boolean
}

/** Saldos de todos de playerIds + dealer + quem aparece no showdown (nessa ordem). */
export function computeBalances(n: Night): PersonBalance[] {
  const invested: Record<Id, number> = {}
  for (const e of n.entries) invested[e.playerId] = (invested[e.playerId] ?? 0) + e.cents

  const showdown: Record<Id, number> = {}
  const add = (id: Id, cents: number) => {
    showdown[id] = (showdown[id] ?? 0) + cents
  }
  for (const h of n.hands) {
    for (const l of h.losers) {
      add(l.playerId, -l.cents)
      add(h.winnerId, l.cents)
    }
  }

  const ids: Id[] = [...n.playerIds]
  if (n.dealerId !== null) ids.push(n.dealerId)
  const atTable = new Set(ids)
  const extras = new Set<Id>()
  for (const h of n.hands) {
    for (const id of [h.winnerId, ...h.losers.map((l) => l.playerId)]) {
      if (!atTable.has(id)) extras.add(id)
    }
  }

  return [...ids, ...extras].map((personId) => {
    const participant = atTable.has(personId)
    const isDealer = personId === n.dealerId
    const inv = isDealer || !participant ? 0 : (invested[personId] ?? 0)
    const chips = participant ? (n.finalChips[personId] ?? 0) : 0
    const poker = participant ? chips - inv : 0
    const sd = showdown[personId] ?? 0
    return { personId, invested: inv, chips, poker, showdown: sd, total: poker + sd, isDealer }
  })
}

/** Conferência: fichas finais (jogadores + dealer) x buy-ins + rebuys. diff = actual - expected. */
export function chipCheck(n: Night): { expected: number; actual: number; diff: number; missing: Id[] } {
  const players = new Set(n.playerIds)
  const expected = n.entries.filter((e) => players.has(e.playerId)).reduce((sum, e) => sum + e.cents, 0)
  const who: Id[] = n.dealerId !== null ? [...n.playerIds, n.dealerId] : [...n.playerIds]
  const actual = who.reduce((sum, id) => sum + (n.finalChips[id] ?? 0), 0)
  const missing = who.filter((id) => n.finalChips[id] === undefined)
  return { expected, actual, diff: actual - expected, missing }
}

/** `names` (opcional) mapeia id -> nome para a mensagem; sem ele, usa os ids. */
export function canClose(n: Night, names?: Record<Id, string>): { ok: boolean; reason?: string } {
  const c = chipCheck(n)
  if (c.missing.length > 0) {
    return { ok: false, reason: `Falta lançar as fichas de: ${c.missing.map((id) => names?.[id] ?? id).join(', ')}` }
  }
  if (c.diff !== 0) {
    return { ok: false, reason: `Fichas não batem: diferença de ${formatBRL(Math.abs(c.diff))}` }
  }
  return { ok: true }
}

const byAmountThenId = (a: { personId: Id; amount: number }, b: { personId: Id; amount: number }) =>
  b.amount - a.amount || (a.personId < b.personId ? -1 : a.personId > b.personId ? 1 : 0)

/** Guloso determinístico: ordena devedores e credores uma vez e casa os maiores. */
export function minimizeTransfers(b: { personId: Id; total: number }[]): Omit<Transfer, 'paid'>[] {
  if (b.reduce((sum, x) => sum + x.total, 0) !== 0) {
    throw new Error('Os saldos não fecham em zero: não é possível calcular o acerto.')
  }
  const debtors = b.filter((x) => x.total < 0).map((x) => ({ personId: x.personId, amount: -x.total })).sort(byAmountThenId)
  const creditors = b.filter((x) => x.total > 0).map((x) => ({ personId: x.personId, amount: x.total })).sort(byAmountThenId)
  const out: Omit<Transfer, 'paid'>[] = []
  let i = 0
  let j = 0
  while (i < debtors.length && j < creditors.length) {
    const v = Math.min(debtors[i].amount, creditors[j].amount)
    out.push({ fromId: debtors[i].personId, toId: creditors[j].personId, cents: v })
    debtors[i].amount -= v
    creditors[j].amount -= v
    if (debtors[i].amount === 0) i++
    if (creditors[j].amount === 0) j++
  }
  return out
}
