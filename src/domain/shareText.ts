import { formatBRL, formatSigned } from './money'
import { computeBalances, minimizeTransfers } from './settlement'
import type { AppState, Id } from './types'

/** Texto pronto para WhatsApp (spec §10). Noite aberta usa prévia calculada. */
export function buildShareText(s: AppState, nightId: Id): string {
  const night = s.nights.find((n) => n.id === nightId)
  if (!night) throw new Error('Noite não encontrada.')
  const nameOf = (id: Id) => s.players.find((p) => p.id === id)?.name ?? '?'

  const [, m, d] = night.date.split('-')
  const balances = computeBalances(night)
  const saldo = [...balances]
    .sort((a, b) => b.total - a.total)
    .map((b) => `${formatSigned(b.total)} ${nameOf(b.personId)}${b.isDealer ? ' (dealer)' : ''}`)

  const transfers = night.status === 'closed' ? night.transfers : minimizeTransfers(balances)
  const acerto =
    transfers.length === 0
      ? ['Ninguém deve nada.']
      : transfers.map((t) => {
          const pix = s.players.find((p) => p.id === t.toId)?.pix ?? ''
          return `${nameOf(t.fromId)} → ${nameOf(t.toId)} ${formatBRL(t.cents)}${pix ? ` (Pix: ${pix})` : ''}`
        })

  return [`JJ ♠ Poker ${d}/${m}`, 'Saldo:', ...saldo, '', 'Acerto:', ...acerto].join('\n')
}
