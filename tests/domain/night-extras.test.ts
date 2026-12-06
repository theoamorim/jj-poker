import { describe, expect, it } from 'vitest'
import { emptyState, type AppState } from '../../src/domain/types'
import { addPlayer, closeNight, createNight, deleteNight, setDealer, setDefaultRebuy, setFinalChips } from '../../src/domain/night'

function base(): AppState {
  let s = addPlayer(emptyState, 'Ana', '')
  s = addPlayer(s, 'Beto', '')
  s = addPlayer(s, 'Dani', '')
  return s
}
const id = (s: AppState, name: string) => s.players.find((p) => p.name === name)!.id

describe('deleteNight', () => {
  it('remove a noite aberta e libera criar outra', () => {
    let s = base()
    s = createNight(s, { date: '2026-12-06', playerIds: [id(s, 'Ana')], dealerId: null, defaultBuyin: 5000, defaultRebuy: 5000 })
    s = deleteNight(s, s.nights[0].id)
    expect(s.nights).toHaveLength(0)
    expect(() => createNight(s, { date: '2026-12-06', playerIds: [id(s, 'Ana')], dealerId: null, defaultBuyin: 5000, defaultRebuy: 5000 })).not.toThrow()
  })
  it('remove noite encerrada', () => {
    let s = base()
    s = createNight(s, { date: '2026-12-06', playerIds: [id(s, 'Ana')], dealerId: null, defaultBuyin: 5000, defaultRebuy: 5000 })
    const nid = s.nights[0].id
    s = setFinalChips(s, nid, id(s, 'Ana'), 5000)
    s = closeNight(s, nid)
    expect(deleteNight(s, nid).nights).toHaveLength(0)
  })
  it('erro para noite inexistente', () => {
    expect(() => deleteNight(base(), 'x')).toThrow()
  })
})

describe('setDealer', () => {
  it('define, troca (descarta fichas do anterior) e remove', () => {
    let s = base()
    s = createNight(s, { date: '2026-12-06', playerIds: [id(s, 'Ana')], dealerId: null, defaultBuyin: 5000, defaultRebuy: 5000 })
    const nid = s.nights[0].id
    s = setDealer(s, nid, id(s, 'Dani'))
    s = setFinalChips(s, nid, id(s, 'Dani'), 1000)
    s = setDealer(s, nid, id(s, 'Beto'))
    expect(s.nights[0].dealerId).toBe(id(s, 'Beto'))
    expect(s.nights[0].finalChips[id(s, 'Dani')]).toBeUndefined()
    s = setDealer(s, nid, null)
    expect(s.nights[0].dealerId).toBeNull()
  })
  it('rejeita jogador da mesa como dealer', () => {
    let s = base()
    s = createNight(s, { date: '2026-12-06', playerIds: [id(s, 'Ana')], dealerId: null, defaultBuyin: 5000, defaultRebuy: 5000 })
    expect(() => setDealer(s, s.nights[0].id, id(s, 'Ana'))).toThrow(/dealer/)
  })
})

describe('setDefaultRebuy', () => {
  it('muda o padrão sem alterar lançamentos', () => {
    let s = base()
    s = createNight(s, { date: '2026-12-06', playerIds: [id(s, 'Ana')], dealerId: null, defaultBuyin: 5000, defaultRebuy: 5000 })
    s = setDefaultRebuy(s, s.nights[0].id, 3000)
    expect(s.nights[0].defaultRebuy).toBe(3000)
    expect(s.nights[0].entries[0].cents).toBe(5000)
    expect(() => setDefaultRebuy(s, s.nights[0].id, 0)).toThrow()
  })
})
