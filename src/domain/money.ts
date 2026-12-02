const brl = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })

/** Texto em reais (ex.: "1.234,56", "R$ 20") -> centavos inteiros; null se inválido/negativo/vazio. */
export function parseBRL(text: string): number | null {
  const t = text.replace(/R\$/g, '').replace(/\s/g, '')
  const m = /^(\d{1,3}(?:\.\d{3})+|\d+)(?:,(\d{1,2}))?$/.exec(t)
  if (!m) return null
  const reais = Number(m[1].replace(/\./g, ''))
  const cents = Number((m[2] ?? '').padEnd(2, '0'))
  const total = reais * 100 + cents
  return Number.isSafeInteger(total) ? total : null
}

export function formatBRL(cents: number): string {
  return brl.format(cents / 100)
}

export function formatSigned(cents: number): string {
  if (cents > 0) return `+${formatBRL(cents)}`
  return formatBRL(cents)
}
