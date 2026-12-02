import { describe, expect, it } from 'vitest'
import { buildShareText } from '../../src/domain/shareText'
import { addEntry, addHand, addPlayer, closeNight, createNight, setFinalChips } from '../../src/domain/night'
import { emptyState } from '../../src/domain/types'
import type { AppState } from '../../src/domain/types'

const NB = ' '

function build(): { s: AppState; nid: string; ids: string[] } {
  let s = addPlayer(emptyState, 'Pedro', 'pedro@email')
  s = addPlayer(s, 'João', '21999990000')
  s = addPlayer(s, 'Lucas', '')
  s = addPlayer(s, 'Rafa', '')
  const [pedro, joao, lucas, rafa] = s.players.map((p) => p.id)
  s = createNight(s, { date: '2026-12-02', playerIds: [pedro, lucas, rafa], dealerId: joao, defaultBuyin: 10000, defaultRebuy: 10000 })
  const nid = s.nights[0].id
  // investido: pedro 100, lucas 100, rafa 150 = 350. Fichas: 280 + 30 + 0 + 40 (dealer) = 350.
  s = addEntry(s, nid, rafa, 'rebuy', 5000)
  s = setFinalChips(s, nid, pedro, 28000)
  s = setFinalChips(s, nid, lucas, 3000)
  s = setFinalChips(s, nid, rafa, 0)
  s = setFinalChips(s, nid, joao, 4000)
  return { s, nid, ids: [pedro, joao, lucas, rafa] }
}

const expected = [
  'JJ ♠ Poker 02/12',
  'Saldo:',
  `+R$${NB}180,00 Pedro`,
  `+R$${NB}40,00 João (dealer)`,
  `-R$${NB}70,00 Lucas`,
  `-R$${NB}150,00 Rafa`,
  '',
  'Acerto:',
  `Rafa → Pedro R$${NB}150,00 (Pix: pedro@email)`,
  `Lucas → Pedro R$${NB}30,00 (Pix: pedro@email)`,
  `Lucas → João R$${NB}40,00 (Pix: 21999990000)`,
].join('\n')

describe('buildShareText', () => {
  it('reproduz o exemplo da spec §10 (noite fechada)', () => {
    const { s, nid } = build()
    expect(buildShareText(closeNight(s, nid), nid)).toBe(expected)
  })
  it('noite aberta e fechável usa prévia calculada, com aviso de prévia', () => {
    const { s, nid } = build()
    expect(buildShareText(s, nid)).toBe(`PRÉVIA — noite ainda não encerrada\n${expected}`)
  })
  it('noite aberta não fechável: lança em vez de gerar prévia que não fecha', () => {
    const { s, nid, ids } = build()
    expect(() => buildShareText(setFinalChips(s, nid, ids[0], 1), nid)).toThrow(/Fichas não batem/)
    expect(() => buildShareText(setFinalChips(s, nid, ids[0], null), nid)).toThrow(/Falta lançar/)
  })
  it('sem transferências: Ninguém deve nada.', () => {
    let s = addPlayer(emptyState, 'Ana', '')
    s = addPlayer(s, 'Beto', '')
    const [a, b] = s.players.map((p) => p.id)
    s = createNight(s, { date: '2026-01-05', playerIds: [a, b], dealerId: null, defaultBuyin: 5000, defaultRebuy: 5000 })
    const nid = s.nights[0].id
    s = setFinalChips(setFinalChips(s, nid, a, 5000), nid, b, 5000)
    expect(buildShareText(s, nid)).toBe(
      `PRÉVIA — noite ainda não encerrada\nJJ ♠ Poker 05/01\nSaldo:\nR$${NB}0,00 Ana\nR$${NB}0,00 Beto\n\nAcerto:\nNinguém deve nada.`,
    )
  })
  it('showdown entra no saldo', () => {
    const { s, nid, ids } = build()
    const s2 = addHand(s, nid, ids[0], [{ playerId: ids[2], cents: 1000 }])
    expect(buildShareText(s2, nid)).toContain(`+R$${NB}190,00 Pedro`)
  })
})
