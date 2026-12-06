import { canClose, computeBalances, minimizeTransfers } from './settlement'
import type { AppState, Entry, Id, Night, Player, ShowdownHand } from './types'

type Loser = { playerId: Id; cents: number }

const newId = (): Id => crypto.randomUUID()
const isPositiveInt = (n: number) => Number.isInteger(n) && n > 0

// --- jogadores ---

function assertUniqueName(s: AppState, name: string, exceptId?: Id): void {
  const key = name.toLocaleLowerCase('pt-BR')
  if (s.players.some((p) => p.id !== exceptId && p.name.toLocaleLowerCase('pt-BR') === key)) {
    throw new Error(`Já existe um jogador com o nome "${name}".`)
  }
}

export function addPlayer(s: AppState, name: string, pix: string): AppState {
  const n = name.trim()
  if (!n) throw new Error('Informe o nome do jogador.')
  assertUniqueName(s, n)
  const player: Player = { id: newId(), name: n, pix: pix.trim(), archived: false }
  return { ...s, players: [...s.players, player] }
}

export function updatePlayer(
  s: AppState,
  id: Id,
  patch: { name?: string; pix?: string; archived?: boolean },
): AppState {
  const cur = s.players.find((p) => p.id === id)
  if (!cur) throw new Error('Jogador não encontrado.')
  const next: Player = { ...cur }
  if (patch.name !== undefined) {
    const n = patch.name.trim()
    if (!n) throw new Error('Informe o nome do jogador.')
    assertUniqueName(s, n, id)
    next.name = n
  }
  if (patch.pix !== undefined) next.pix = patch.pix.trim()
  if (patch.archived !== undefined) next.archived = patch.archived
  return { ...s, players: s.players.map((p) => (p.id === id ? next : p)) }
}

// --- noites ---

function findNight(s: AppState, nightId: Id): Night {
  const n = s.nights.find((x) => x.id === nightId)
  if (!n) throw new Error('Noite não encontrada.')
  return n
}

function editOpen(s: AppState, nightId: Id, fn: (n: Night) => Night): AppState {
  const n = findNight(s, nightId)
  if (n.status !== 'open') throw new Error('A noite está encerrada. Reabra para editar.')
  return replaceNight(s, fn(n))
}

function replaceNight(s: AppState, night: Night): AppState {
  return { ...s, nights: s.nights.map((n) => (n.id === night.id ? night : n)) }
}

function makeEntry(playerId: Id, kind: Entry['kind'], cents: number): Entry {
  return { id: newId(), playerId, kind, cents, at: new Date().toISOString() }
}

function assertNoOpenNight(s: AppState): void {
  if (s.nights.some((n) => n.status === 'open')) throw new Error('Já existe uma noite aberta.')
}

export function createNight(
  s: AppState,
  p: { date: string; playerIds: Id[]; dealerId: Id | null; defaultBuyin: number; defaultRebuy: number },
): AppState {
  assertNoOpenNight(s)
  if (p.playerIds.length === 0) throw new Error('Selecione ao menos um jogador.')
  if (new Set(p.playerIds).size !== p.playerIds.length) throw new Error('Jogador repetido na mesa.')
  if (p.dealerId !== null && p.playerIds.includes(p.dealerId)) {
    throw new Error('O dealer não pode ser jogador da mesa na mesma noite.')
  }
  if (!isPositiveInt(p.defaultBuyin) || !isPositiveInt(p.defaultRebuy)) {
    throw new Error('Buy-in e rebuy padrão devem ser maiores que zero.')
  }
  const night: Night = {
    id: newId(),
    date: p.date,
    status: 'open',
    playerIds: [...p.playerIds],
    dealerId: p.dealerId,
    defaultBuyin: p.defaultBuyin,
    defaultRebuy: p.defaultRebuy,
    entries: p.playerIds.map((id) => makeEntry(id, 'buyin', p.defaultBuyin)),
    finalChips: {},
    hands: [],
    transfers: [],
  }
  return { ...s, nights: [...s.nights, night] }
}

export function addPlayerToNight(s: AppState, nightId: Id, playerId: Id): AppState {
  return editOpen(s, nightId, (n) => {
    if (playerId === n.dealerId) throw new Error('O dealer não pode ser jogador da mesa.')
    if (n.playerIds.includes(playerId)) throw new Error('O jogador já está na mesa.')
    if (!s.players.some((p) => p.id === playerId)) throw new Error('Jogador não encontrado.')
    return {
      ...n,
      playerIds: [...n.playerIds, playerId],
      entries: [...n.entries, makeEntry(playerId, 'buyin', n.defaultBuyin)],
    }
  })
}

export function addEntry(s: AppState, nightId: Id, playerId: Id, kind: Entry['kind'], cents: number): AppState {
  if (!isPositiveInt(cents)) throw new Error('O valor deve ser maior que zero.')
  return editOpen(s, nightId, (n) => {
    if (!n.playerIds.includes(playerId)) throw new Error('O jogador não está na mesa.')
    return { ...n, entries: [...n.entries, makeEntry(playerId, kind, cents)] }
  })
}

export function removeEntry(s: AppState, nightId: Id, entryId: Id): AppState {
  return editOpen(s, nightId, (n) => {
    if (!n.entries.some((e) => e.id === entryId)) throw new Error('Lançamento não encontrado.')
    return { ...n, entries: n.entries.filter((e) => e.id !== entryId) }
  })
}

export function updateEntry(
  s: AppState,
  nightId: Id,
  entryId: Id,
  patch: { kind?: Entry['kind']; cents?: number },
): AppState {
  if (patch.cents !== undefined && !isPositiveInt(patch.cents)) throw new Error('O valor deve ser maior que zero.')
  return editOpen(s, nightId, (n) => {
    if (!n.entries.some((e) => e.id === entryId)) throw new Error('Lançamento não encontrado.')
    return {
      ...n,
      entries: n.entries.map((e) =>
        e.id === entryId ? { ...e, kind: patch.kind ?? e.kind, cents: patch.cents ?? e.cents } : e,
      ),
    }
  })
}

export function setFinalChips(s: AppState, nightId: Id, personId: Id, cents: number | null): AppState {
  return editOpen(s, nightId, (n) => {
    if (!n.playerIds.includes(personId) && personId !== n.dealerId) {
      throw new Error('A pessoa não participa desta noite.')
    }
    const finalChips = { ...n.finalChips }
    if (cents === null) {
      delete finalChips[personId]
    } else {
      if (!Number.isInteger(cents) || cents < 0) throw new Error('Valor de fichas inválido.')
      finalChips[personId] = cents
    }
    return { ...n, finalChips }
  })
}

// --- showdown ---

function assertHand(winnerId: Id, losers: Loser[]): void {
  if (losers.length === 0) throw new Error('Informe ao menos um perdedor.')
  if (losers.some((l) => l.playerId === winnerId)) throw new Error('O vencedor não pode ser perdedor da mesma mão.')
  if (new Set(losers.map((l) => l.playerId)).size !== losers.length) throw new Error('Perdedor repetido na mão.')
  if (losers.some((l) => !isPositiveInt(l.cents))) throw new Error('O valor de cada perdedor deve ser maior que zero.')
}

export function addHand(s: AppState, nightId: Id, winnerId: Id, losers: Loser[]): AppState {
  assertHand(winnerId, losers)
  const hand: ShowdownHand = { id: newId(), winnerId, losers: losers.map((l) => ({ ...l })) }
  return editOpen(s, nightId, (n) => ({ ...n, hands: [...n.hands, hand] }))
}

export function updateHand(s: AppState, nightId: Id, handId: Id, winnerId: Id, losers: Loser[]): AppState {
  assertHand(winnerId, losers)
  return editOpen(s, nightId, (n) => {
    if (!n.hands.some((h) => h.id === handId)) throw new Error('Mão não encontrada.')
    return {
      ...n,
      hands: n.hands.map((h) => (h.id === handId ? { id: handId, winnerId, losers: losers.map((l) => ({ ...l })) } : h)),
    }
  })
}

export function removeHand(s: AppState, nightId: Id, handId: Id): AppState {
  return editOpen(s, nightId, (n) => {
    if (!n.hands.some((h) => h.id === handId)) throw new Error('Mão não encontrada.')
    return { ...n, hands: n.hands.filter((h) => h.id !== handId) }
  })
}

// --- encerramento ---
export function closeNight(s: AppState, nightId: Id): AppState {
  const n = findNight(s, nightId)
  if (n.status !== 'open') throw new Error('A noite já está encerrada.')
  const check = canClose(n, Object.fromEntries(s.players.map((p) => [p.id, p.name])))
  if (!check.ok) throw new Error(check.reason)
  const transfers = minimizeTransfers(computeBalances(n)).map((t) => ({ ...t, paid: false }))
  return replaceNight(s, { ...n, status: 'closed', transfers })
}

export function reopenNight(s: AppState, nightId: Id): AppState {
  const n = findNight(s, nightId)
  if (n.status === 'open') return s
  assertNoOpenNight(s)
  return replaceNight(s, { ...n, status: 'open', transfers: [] })
}

export function setPaid(s: AppState, nightId: Id, index: number, paid: boolean): AppState {
  const n = findNight(s, nightId)
  if (!Number.isInteger(index) || index < 0 || index >= n.transfers.length) {
    throw new Error('Transferência não encontrada.')
  }
  return replaceNight(s, {
    ...n,
    transfers: n.transfers.map((t, i) => (i === index ? { ...t, paid } : t)),
  })
}

export function lastDefaults(s: AppState): { defaultBuyin: number; defaultRebuy: number } {
  const latest = s.nights.reduce<Night | null>(
    (best, n) => (best === null || n.date >= best.date ? n : best),
    null,
  )
  return latest
    ? { defaultBuyin: latest.defaultBuyin, defaultRebuy: latest.defaultRebuy }
    : { defaultBuyin: 5000, defaultRebuy: 5000 }
}

/** Remove a noite por completo (aberta ou encerrada). Irreversível: a UI confirma antes. */
export function deleteNight(s: AppState, nightId: Id): AppState {
  findNight(s, nightId)
  return { ...s, nights: s.nights.filter((n) => n.id !== nightId) }
}

/** Define, troca ou remove (null) o dealer de uma noite aberta. As fichas do dealer anterior são descartadas. */
export function setDealer(s: AppState, nightId: Id, dealerId: Id | null): AppState {
  return editOpen(s, nightId, (n) => {
    if (dealerId !== null) {
      if (n.playerIds.includes(dealerId)) throw new Error('O dealer não pode ser jogador da mesa na mesma noite.')
      if (!s.players.some((p) => p.id === dealerId)) throw new Error('Jogador não encontrado.')
    }
    const finalChips = { ...n.finalChips }
    if (n.dealerId !== null && n.dealerId !== dealerId) delete finalChips[n.dealerId]
    return { ...n, dealerId, finalChips }
  })
}

/** Altera o valor padrão do rebuy (botão de 1 toque) da noite aberta. Lançamentos já feitos não mudam. */
export function setDefaultRebuy(s: AppState, nightId: Id, cents: number): AppState {
  if (!isPositiveInt(cents)) throw new Error('O valor deve ser maior que zero.')
  return editOpen(s, nightId, (n) => ({ ...n, defaultRebuy: cents }))
}
