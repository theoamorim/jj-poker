import { describe, expect, it } from 'vitest'
import { computeStats, ranking } from '../../src/domain/stats'
import type { AppState, Night } from '../../src/domain/types'

const players = ['a', 'b', 'c'].map((id) => ({ id, name: id.toUpperCase(), pix: '', archived: id === 'c' }))

function night(p: Partial<Night> & Pick<Night, 'id'>): Night {
  return {
    date: '2026-12-01', status: 'closed', playerIds: [], dealerId: null,
    defaultBuyin: 5000, defaultRebuy: 5000, entries: [], finalChips: {}, hands: [], transfers: [], ...p,
  }
}
const entry = (playerId: string, cents: number) => ({ id: playerId + cents, playerId, kind: 'buyin' as const, cents, at: '' })

// N1: A e B jogam, C dealer. A: 100 -> 160 (+60); B: 100 -> 40 (-60); C dealer com 0 fichas.
// showdown: B perde 20 para A.
const n1 = night({
  id: 'n1', playerIds: ['a', 'b'], dealerId: 'c',
  entries: [entry('a', 10000), entry('b', 10000)],
  finalChips: { a: 16000, b: 4000, c: 0 },
  hands: [{ id: 'h', winnerId: 'a', losers: [{ playerId: 'b', cents: 2000 }] }],
})
// N2: B e C jogam, A dealer. B: 100 -> 90 (-10); C: 100 -> 100; dealer A fica com 10.
const n2 = night({
  id: 'n2', date: '2026-12-02', playerIds: ['b', 'c'], dealerId: 'a',
  entries: [entry('b', 10000), entry('c', 10000)],
  finalChips: { b: 9000, c: 10000, a: 1000 },
})
// N3 aberta: ignorada
const n3 = night({ id: 'n3', status: 'open', playerIds: ['a'], entries: [entry('a', 99999)], finalChips: { a: 1 } })

const s: AppState = { schemaVersion: 1, players, nights: [n1, n2, n3], lastBackupAt: null }
const get = (id: string) => computeStats(s).find((x) => x.playerId === id)!

describe('computeStats', () => {
  it('ignora noites abertas e inclui arquivados', () => {
    const st = computeStats(s)
    expect(st.map((x) => x.playerId)).toEqual(['a', 'b', 'c'])
    expect(get('a').invested).toBe(10000)
  })
  it('separa jogador da mesa e dealer', () => {
    expect(get('a')).toEqual({
      playerId: 'a', invested: 10000, pokerResult: 6000, showdownResult: 2000,
      attendances: 1, dealerNights: 1, dealerEarnings: 1000, overall: 9000,
    })
    expect(get('c')).toMatchObject({ attendances: 1, dealerNights: 1, dealerEarnings: 0, pokerResult: 0, invested: 10000 })
    expect(get('b')).toMatchObject({ pokerResult: -7000, showdownResult: -2000, attendances: 2, dealerNights: 0, overall: -9000 })
  })
})

describe('ranking', () => {
  const st = computeStats(s)
  it('pokerWorst: só negativos; pokerBest omite negativos e zero', () => {
    expect(ranking(st, 'pokerWorst').map((x) => x.playerId)).toEqual(['b'])
  })
  it('pokerBest e showdown', () => {
    expect(ranking(st, 'pokerBest').map((x) => x.playerId)).toEqual(['a'])
    expect(ranking(st, 'showdownBest').map((x) => x.playerId)).toEqual(['a'])
    expect(ranking(st, 'showdownWorst').map((x) => x.playerId)).toEqual(['b'])
  })
  it('invested, attendances, dealerEarnings', () => {
    expect(ranking(st, 'invested')[0].playerId).toBe('b')
    expect(ranking(st, 'attendances')[0].playerId).toBe('b')
    expect(ranking(st, 'dealerEarnings').map((x) => x.playerId)).toEqual(['a'])
  })
})

describe('quem só aparece no showdown', () => {
  it('conta showdownResult, mas não presença', () => {
    const nx = night({
      id: 'nx', playerIds: ['a'], entries: [entry('a', 5000)], finalChips: { a: 5000 },
      hands: [{ id: 'h', winnerId: 'a', losers: [{ playerId: 'c', cents: 1000 }] }],
    })
    const st = computeStats({ schemaVersion: 1, players, nights: [nx], lastBackupAt: null })
    expect(st.find((x) => x.playerId === 'c')).toMatchObject({ showdownResult: -1000, attendances: 0, invested: 0, pokerResult: 0 })
    expect(st.find((x) => x.playerId === 'a')).toMatchObject({ showdownResult: 1000, attendances: 1 })
  })
})
