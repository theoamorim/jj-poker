import { describe, expect, it } from 'vitest'
import { emptyState } from '../../src/domain/types'
import type { AppState, Night } from '../../src/domain/types'
import { addHand, addPlayer, closeNight, createNight, setFinalChips, addEntry } from '../../src/domain/night'
import { canClose, chipCheck, computeBalances, minimizeTransfers } from '../../src/domain/settlement'

function night(p: Partial<Night> = {}): Night {
  return {
    id: 'n', date: '2026-12-01', status: 'open', playerIds: [], dealerId: null,
    defaultBuyin: 5000, defaultRebuy: 5000, entries: [], finalChips: {}, hands: [], transfers: [], ...p,
  }
}
const entry = (playerId: string, cents: number, i = 0) => ({ id: `e${playerId}${i}`, playerId, kind: 'buyin' as const, cents, at: '' })
const bal = (n: Night, id: string) => computeBalances(n).find((b) => b.personId === id)!

// Exemplo da spec §10
function specNight(): Night {
  return night({
    playerIds: ['pedro', 'lucas', 'rafa'], dealerId: 'joao',
    entries: [entry('pedro', 10000), entry('lucas', 10000), entry('rafa', 15000)],
    finalChips: { pedro: 28000, joao: 4000, lucas: 3000, rafa: 0 },
  })
}

describe('computeBalances', () => {
  it('exemplo da spec: saldos', () => {
    const n = specNight()
    expect(bal(n, 'pedro').total).toBe(18000)
    expect(bal(n, 'joao')).toMatchObject({ total: 4000, invested: 0, isDealer: true })
    expect(bal(n, 'lucas').total).toBe(-7000)
    expect(bal(n, 'rafa').total).toBe(-15000)
    expect(chipCheck(n).diff).toBe(0)
  })
  it('showdown: vencedor recebe a soma; só-showdown aparece com poker 0', () => {
    const n = night({
      playerIds: ['a', 'b'], dealerId: null,
      entries: [entry('a', 5000), entry('b', 5000)],
      finalChips: { a: 5000, b: 5000 },
      hands: [{ id: 'h', winnerId: 'x', losers: [{ playerId: 'a', cents: 2000 }, { playerId: 'b', cents: 3000 }] }],
    })
    expect(bal(n, 'x')).toMatchObject({ showdown: 5000, poker: 0, chips: 0, invested: 0, total: 5000 })
    expect(bal(n, 'a')).toMatchObject({ showdown: -2000, poker: 0, total: -2000 })
    expect(bal(n, 'b').total).toBe(-3000)
    expect(computeBalances(n).map((b) => b.personId)).toEqual(['a', 'b', 'x'])
  })
  it('showdown com perdedores B e C e vencedor A', () => {
    const n = night({
      playerIds: ['A', 'B', 'C'], entries: [entry('A', 1), entry('B', 1), entry('C', 1)],
      finalChips: { A: 1, B: 1, C: 1 },
      hands: [{ id: 'h', winnerId: 'A', losers: [{ playerId: 'B', cents: 2000 }, { playerId: 'C', cents: 3000 }] }],
    })
    expect([bal(n, 'A').showdown, bal(n, 'B').showdown, bal(n, 'C').showdown]).toEqual([5000, -2000, -3000])
  })
  it('dealer no showdown soma ao saldo do dealer', () => {
    const n = night({
      playerIds: ['a'], dealerId: 'd', entries: [entry('a', 1000)], finalChips: { a: 500, d: 500 },
      hands: [{ id: 'h', winnerId: 'd', losers: [{ playerId: 'a', cents: 300 }] }],
    })
    expect(bal(n, 'd')).toMatchObject({ poker: 500, showdown: 300, total: 800 })
  })
  it('rebuys somam ao investido', () => {
    const n = night({ playerIds: ['a'], entries: [entry('a', 1000, 0), entry('a', 500, 1)], finalChips: { a: 2000 } })
    expect(bal(n, 'a')).toMatchObject({ invested: 1500, poker: 500 })
  })
})

describe('chipCheck / canClose', () => {
  it('diferença -500 impede fechar', () => {
    const n = specNight()
    n.finalChips.pedro = 27500
    expect(chipCheck(n)).toMatchObject({ expected: 35000, actual: 34500, diff: -500, missing: [] })
    const r = canClose(n)
    expect(r.ok).toBe(false)
    expect(r.reason).toMatch(/Fichas não batem: diferença de/)
    expect(r.reason).toContain('5,00')
  })
  it('fichas ausentes entram em missing; 0 não conta como ausente; showdown-only nunca', () => {
    const n = specNight()
    delete n.finalChips.rafa
    delete n.finalChips.joao
    n.hands = [{ id: 'h', winnerId: 'x', losers: [{ playerId: 'lucas', cents: 100 }] }]
    expect(chipCheck(n).missing).toEqual(['rafa', 'joao'])
    n.finalChips.rafa = 0
    expect(chipCheck(n).missing).toEqual(['joao'])
    const r = canClose(n)
    expect(r).toEqual({ ok: false, reason: 'Falta lançar as fichas de: joao' })
    expect(canClose(n, { joao: 'João' }).reason).toBe('Falta lançar as fichas de: João')
  })
  it('ok quando tudo bate', () => {
    expect(canClose(specNight())).toEqual({ ok: true })
  })
})

describe('minimizeTransfers', () => {
  it('lança quando os saldos não somam zero', () => {
    expect(() => minimizeTransfers([{ personId: 'a', total: 100 }, { personId: 'b', total: -50 }])).toThrow(/zero/)
  })
  it('ordem determinística do exemplo da spec', () => {
    expect(minimizeTransfers(computeBalances(specNight()))).toEqual([
      { fromId: 'rafa', toId: 'pedro', cents: 15000 },
      { fromId: 'lucas', toId: 'pedro', cents: 3000 },
      { fromId: 'lucas', toId: 'joao', cents: 4000 },
    ])
  })
  it('centavos: soma exata, nenhum 0', () => {
    const t = minimizeTransfers([
      { personId: 'a', total: 3333 }, { personId: 'b', total: 3334 }, { personId: 'c', total: -6667 },
    ])
    expect(t.reduce((s, x) => s + x.cents, 0)).toBe(6667)
    expect(t.every((x) => x.cents > 0)).toBe(true)
    expect(t).toEqual([{ fromId: 'c', toId: 'b', cents: 3334 }, { fromId: 'c', toId: 'a', cents: 3333 }])
  })
  it('desempate por personId asc e ignora saldo zero', () => {
    const t = minimizeTransfers([
      { personId: 'z', total: 0 }, { personId: 'b', total: -100 }, { personId: 'a', total: -100 }, { personId: 'c', total: 200 },
    ])
    expect(t).toEqual([{ fromId: 'a', toId: 'c', cents: 100 }, { fromId: 'b', toId: 'c', cents: 100 }])
  })
  it('vazio quando ninguém deve', () => {
    expect(minimizeTransfers([])).toEqual([])
  })
  it('propriedade: soma dos saldos = 0 quando diff = 0 e transferências zeram todos', () => {
    let seed = 7
    const rnd = (m: number) => ((seed = (seed * 1103515245 + 12345) % 2147483648), seed % m)
    for (let k = 0; k < 200; k++) {
      const ids = ['a', 'b', 'c', 'd', 'e'].slice(0, 2 + rnd(4))
      const entries = ids.map((id) => entry(id, 1000 * (1 + rnd(10))))
      const pot = entries.reduce((s, e) => s + e.cents, 0)
      // distribui o pote em fichas aleatórias
      const finalChips: Record<string, number> = {}
      let left = pot
      ids.forEach((id, i) => {
        const v = i === ids.length - 1 ? left : rnd(left + 1)
        finalChips[id] = v
        left -= v
      })
      const hands = [{ id: 'h', winnerId: ids[0], losers: [{ playerId: ids[1], cents: 1 + rnd(999) }] }]
      const n = night({ playerIds: ids, entries, finalChips, hands })
      expect(chipCheck(n).diff).toBe(0)
      const b = computeBalances(n)
      expect(b.reduce((s, x) => s + x.total, 0)).toBe(0)
      const net: Record<string, number> = {}
      for (const t of minimizeTransfers(b)) {
        net[t.fromId] = (net[t.fromId] ?? 0) - t.cents
        net[t.toId] = (net[t.toId] ?? 0) + t.cents
      }
      for (const x of b) expect(net[x.personId] ?? 0).toBe(x.total)
    }
  })
})

describe('closeNight', () => {
  function ready(): { s: AppState; nid: string; a: string; b: string } {
    let s = ['Ana', 'Beto'].reduce((acc, nm) => addPlayer(acc, nm, ''), emptyState)
    const [a, b] = s.players.map((p) => p.id)
    s = createNight(s, { date: '2026-12-01', playerIds: [a, b], dealerId: null, defaultBuyin: 5000, defaultRebuy: 5000 })
    return { s, nid: s.nights[0].id, a, b }
  }
  it('grava transfers paid:false e status closed', () => {
    let { s, nid, a, b } = ready()
    s = addEntry(s, nid, a, 'rebuy', 1000)
    s = setFinalChips(s, nid, a, 8000)
    s = setFinalChips(s, nid, b, 3000)
    s = addHand(s, nid, a, [{ playerId: b, cents: 500 }])
    const r = closeNight(s, nid)
    expect(r.nights[0].status).toBe('closed')
    expect(r.nights[0].transfers).toEqual([{ fromId: b, toId: a, cents: 2500, paid: false }])
  })
  it('falha em pt-BR quando canClose falha', () => {
    const { s, nid } = ready()
    expect(() => closeNight(s, nid)).toThrow(/Falta lançar as fichas de: Ana, Beto/)
    const s2 = setFinalChips(setFinalChips(s, nid, s.nights[0].playerIds[0], 1), nid, s.nights[0].playerIds[1], 1)
    expect(() => closeNight(s2, nid)).toThrow(/Fichas não batem/)
  })
})
