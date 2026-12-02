import { describe, expect, it } from 'vitest'
import { formatBRL, formatSigned, parseBRL } from '../../src/domain/money'

const NB = ' '

describe('parseBRL', () => {
  it('converte texto em centavos', () => {
    expect(parseBRL('50')).toBe(5000)
    expect(parseBRL('50,5')).toBe(5050)
    expect(parseBRL('50,50')).toBe(5050)
    expect(parseBRL('1.234,56')).toBe(123456)
    expect(parseBRL('R$ 20')).toBe(2000)
    expect(parseBRL(' 0 ')).toBe(0)
  })
  it('retorna null para inválido, negativo ou vazio', () => {
    expect(parseBRL('')).toBeNull()
    expect(parseBRL('abc')).toBeNull()
    expect(parseBRL('-10')).toBeNull()
    expect(parseBRL('10,555')).toBeNull()
  })
})

describe('formatBRL / formatSigned', () => {
  it('formata centavos', () => {
    expect(formatBRL(123456)).toBe(`R$${NB}1.234,56`)
    expect(formatBRL(-7000)).toBe(`-R$${NB}70,00`)
  })
  it('formata com sinal', () => {
    expect(formatSigned(18000)).toBe(`+R$${NB}180,00`)
    expect(formatSigned(-7000)).toBe(`-R$${NB}70,00`)
    expect(formatSigned(0)).toBe(`R$${NB}0,00`)
  })
})
