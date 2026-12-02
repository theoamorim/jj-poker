import { describe, expect, it } from 'vitest'
import { emptyState } from '../../src/domain/types'
import type { AppState } from '../../src/domain/types'
import {
  addEntry, addHand, addPlayer, addPlayerToNight, createNight, lastDefaults,
  closeNight, removeEntry, removeHand, reopenNight, setFinalChips, setPaid, updateEntry, updateHand, updatePlayer,
} from '../../src/domain/night'

function withPlayers(...names: string[]): AppState {
  return names.reduce((s, n) => addPlayer(s, n, ''), emptyState)
}
const ids = (s: AppState) => s.players.map((p) => p.id)
function openNight(): { s: AppState; a: string; b: string; c: string; dealer: string; nid: string } {
  const base = withPlayers('Ana', 'Beto', 'Caio', 'Dani')
  const [a, b, c, dealer] = ids(base)
  const s = createNight(base, { date: '2026-12-01', playerIds: [a, b, c], dealerId: dealer, defaultBuyin: 5000, defaultRebuy: 3000 })
  return { s, a, b, c, dealer, nid: s.nights[0].id }
}

describe('players', () => {
  it('trima o nome e rejeita duplicado case-insensitive', () => {
    const s = addPlayer(emptyState, '  Pedro ', 'p@pix')
    expect(s.players[0]).toMatchObject({ name: 'Pedro', pix: 'p@pix', archived: false })
    expect(() => addPlayer(s, 'pedro', '')).toThrow(/já existe/i)
  })
  it('rejeita nome vazio', () => {
    expect(() => addPlayer(emptyState, '   ', '')).toThrow()
  })
  it('updatePlayer arquiva e impede renomear para nome duplicado', () => {
    const s = withPlayers('Ana', 'Beto')
    const [a, b] = ids(s)
    expect(updatePlayer(s, a, { archived: true }).players[0].archived).toBe(true)
    expect(() => updatePlayer(s, b, { name: 'ana' })).toThrow(/já existe/i)
    expect(updatePlayer(s, a, { name: 'ANA' }).players[0].name).toBe('ANA')
  })
})

describe('createNight', () => {
  it('cria um buy-in padrão por jogador', () => {
    const { s } = openNight()
    const n = s.nights[0]
    expect(n.status).toBe('open')
    expect(n.entries).toHaveLength(3)
    expect(n.entries.every((e) => e.kind === 'buyin' && e.cents === 5000)).toBe(true)
    expect(n.transfers).toEqual([])
  })
  it('rejeita dealer na mesa', () => {
    const base = withPlayers('Ana', 'Beto')
    const [a, b] = ids(base)
    expect(() => createNight(base, { date: '2026-12-01', playerIds: [a, b], dealerId: a, defaultBuyin: 5000, defaultRebuy: 5000 })).toThrow(/dealer/i)
  })
  it('rejeita jogadores vazios', () => {
    expect(() => createNight(emptyState, { date: '2026-12-01', playerIds: [], dealerId: null, defaultBuyin: 5000, defaultRebuy: 5000 })).toThrow()
  })
  it('rejeita segunda noite aberta', () => {
    const { s, a } = openNight()
    expect(() => createNight(s, { date: '2026-12-02', playerIds: [a], dealerId: null, defaultBuyin: 5000, defaultRebuy: 5000 })).toThrow(/aberta/i)
  })
})

describe('addPlayerToNight / entries', () => {
  it('adiciona jogador com buy-in padrão; rejeita dealer e repetido', () => {
    const { s, dealer, a } = openNight()
    const extra = addPlayer(s, 'Edu', '')
    const eid = extra.players[4].id
    const r = addPlayerToNight(extra, extra.nights[0].id, eid)
    expect(r.nights[0].playerIds).toContain(eid)
    expect(r.nights[0].entries.filter((e) => e.playerId === eid)).toMatchObject([{ kind: 'buyin', cents: 5000 }])
    expect(() => addPlayerToNight(extra, extra.nights[0].id, dealer)).toThrow(/dealer/i)
    expect(() => addPlayerToNight(extra, extra.nights[0].id, a)).toThrow()
  })
  it('addEntry exige cents > 0 inteiro e jogador na mesa; removeEntry remove', () => {
    const { s, a, dealer, nid } = openNight()
    expect(() => addEntry(s, nid, a, 'rebuy', 0)).toThrow()
    expect(() => addEntry(s, nid, a, 'rebuy', -5)).toThrow()
    expect(() => addEntry(s, nid, a, 'rebuy', 10.5)).toThrow()
    expect(() => addEntry(s, nid, dealer, 'rebuy', 1000)).toThrow()
    const r = addEntry(s, nid, a, 'rebuy', 3000)
    expect(r.nights[0].entries).toHaveLength(4)
    const id = r.nights[0].entries[3].id
    expect(removeEntry(r, nid, id).nights[0].entries).toHaveLength(3)
  })
})

describe('setFinalChips', () => {
  it('define e remove com null; aceita dealer', () => {
    const { s, a, dealer, nid } = openNight()
    const r = setFinalChips(setFinalChips(s, nid, a, 7000), nid, dealer, 0)
    expect(r.nights[0].finalChips).toEqual({ [a]: 7000, [dealer]: 0 })
    expect(setFinalChips(r, nid, a, null).nights[0].finalChips).toEqual({ [dealer]: 0 })
  })
  it('rejeita valor negativo e pessoa fora da noite', () => {
    const { s, a, nid } = openNight()
    expect(() => setFinalChips(s, nid, a, -1)).toThrow()
    expect(() => setFinalChips(s, nid, 'x', 100)).toThrow()
  })
})

describe('hands', () => {
  it('rejeita vencedor entre perdedores, perdedor repetido, lista vazia e valor <= 0', () => {
    const { s, a, b, c, nid } = openNight()
    expect(() => addHand(s, nid, a, [{ playerId: a, cents: 100 }])).toThrow()
    expect(() => addHand(s, nid, a, [{ playerId: b, cents: 100 }, { playerId: b, cents: 200 }])).toThrow()
    expect(() => addHand(s, nid, a, [])).toThrow()
    expect(() => addHand(s, nid, a, [{ playerId: b, cents: 0 }])).toThrow()
    expect(() => addHand(s, nid, a, [{ playerId: b, cents: -1 }])).toThrow()
    const r = addHand(s, nid, a, [{ playerId: b, cents: 500 }, { playerId: c, cents: 500 }])
    expect(r.nights[0].hands).toHaveLength(1)
  })
  it('aceita dealer como participante', () => {
    const { s, a, dealer, nid } = openNight()
    expect(addHand(s, nid, dealer, [{ playerId: a, cents: 100 }]).nights[0].hands).toHaveLength(1)
  })
  it('update e remove', () => {
    const { s, a, b, c, nid } = openNight()
    const r = addHand(s, nid, a, [{ playerId: b, cents: 500 }])
    const hid = r.nights[0].hands[0].id
    const u = updateHand(r, nid, hid, c, [{ playerId: b, cents: 900 }])
    expect(u.nights[0].hands[0]).toEqual({ id: hid, winnerId: c, losers: [{ playerId: b, cents: 900 }] })
    expect(() => updateHand(r, nid, hid, b, [{ playerId: b, cents: 900 }])).toThrow()
    expect(removeHand(u, nid, hid).nights[0].hands).toHaveLength(0)
  })
})

describe('reopenNight / setPaid / lastDefaults', () => {
  function closed(): { s: AppState; nid: string } {
    const { s, nid, a, b } = openNight()
    const n = { ...s.nights[0], status: 'closed' as const, transfers: [{ fromId: a, toId: b, cents: 1000, paid: false }] }
    return { s: { ...s, nights: [n] }, nid }
  }
  it('setPaid marca e desmarca; erro em índice inválido', () => {
    const { s, nid } = closed()
    const r = setPaid(s, nid, 0, true)
    expect(r.nights[0].transfers[0].paid).toBe(true)
    expect(setPaid(r, nid, 0, false).nights[0].transfers[0].paid).toBe(false)
    expect(() => setPaid(s, nid, 3, true)).toThrow()
  })
  it('reopenNight zera transfers (inclusive pagos) e reabre', () => {
    const { s, nid } = closed()
    const r = reopenNight(setPaid(s, nid, 0, true), nid)
    expect(r.nights[0].status).toBe('open')
    expect(r.nights[0].transfers).toEqual([])
  })
  it('reopenNight falha se outra noite estiver aberta', () => {
    const { s, nid } = closed()
    const other = createNight(s, { date: '2026-12-08', playerIds: [s.players[0].id], dealerId: null, defaultBuyin: 5000, defaultRebuy: 5000 })
    expect(() => reopenNight(other, nid)).toThrow(/aberta/i)
  })
  it('lastDefaults usa a noite mais recente; senão 5000/5000', () => {
    expect(lastDefaults(emptyState)).toEqual({ defaultBuyin: 5000, defaultRebuy: 5000 })
    const { s } = openNight()
    const older = { ...s.nights[0], id: 'old', date: '2026-01-01', status: 'closed' as const, defaultBuyin: 1000, defaultRebuy: 1000 }
    expect(lastDefaults({ ...s, nights: [older, s.nights[0]] })).toEqual({ defaultBuyin: 5000, defaultRebuy: 3000 })
    expect(lastDefaults({ ...s, nights: [s.nights[0], older] })).toEqual({ defaultBuyin: 5000, defaultRebuy: 3000 })
  })
})

describe('updateEntry', () => {
  it('altera valor e tipo; rejeita cents inválido, id inexistente e noite encerrada', () => {
    const { s, a, nid } = openNight()
    const id = s.nights[0].entries.find((e) => e.playerId === a)!.id
    const r = updateEntry(s, nid, id, { cents: 7000, kind: 'rebuy' })
    expect(r.nights[0].entries.find((e) => e.id === id)).toMatchObject({ cents: 7000, kind: 'rebuy', playerId: a })
    expect(updateEntry(s, nid, id, { cents: 1234 }).nights[0].entries[0]).toMatchObject({ cents: 1234, kind: 'buyin' })
    for (const bad of [0, -1, 1.5]) expect(() => updateEntry(s, nid, id, { cents: bad })).toThrow(/maior que zero/)
    expect(() => updateEntry(s, nid, 'nope', { cents: 100 })).toThrow(/não encontrado/)
    const closed = { ...s, nights: [{ ...s.nights[0], status: 'closed' as const }] }
    expect(() => updateEntry(closed, nid, id, { cents: 100 })).toThrow(/encerrada/i)
  })
})

describe('closeNight com quem só aparece no showdown', () => {
  it('entra nas transferências', () => {
    const base = withPlayers('Ana', 'Beto', 'Zé')
    const [a, b, z] = ids(base)
    let s = createNight(base, { date: '2026-12-01', playerIds: [a, b], dealerId: null, defaultBuyin: 5000, defaultRebuy: 5000 })
    const nid = s.nights[0].id
    s = setFinalChips(setFinalChips(s, nid, a, 5000), nid, b, 5000)
    s = addHand(s, nid, a, [{ playerId: z, cents: 2000 }])
    const closed = closeNight(s, nid)
    expect(closed.nights[0].transfers).toEqual([{ fromId: z, toId: a, cents: 2000, paid: false }])
  })
})

describe('noite encerrada', () => {
  it('bloqueia edição de lançamentos', () => {
    const { s, a, nid } = openNight()
    const closedState = { ...s, nights: [{ ...s.nights[0], status: 'closed' as const }] }
    expect(() => addEntry(closedState, nid, a, 'rebuy', 100)).toThrow(/encerrada/i)
  })
})
