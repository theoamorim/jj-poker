import { formatBRL, formatSigned } from './money'
import { canClose, computeBalances, minimizeTransfers } from './settlement'
import type { AppState, Id } from './types'

/** Texto pronto para WhatsApp (spec §10). Noite aberta e fechável usa prévia (com aviso); aberta e não fechável lança. */
export function buildShareText(s: AppState, nightId: Id): string {
  const night = s.nights.find((n) => n.id === nightId)
  if (!night) throw new Error('Noite não encontrada.')
  const nameOf = (id: Id) => s.players.find((p) => p.id === id)?.name ?? '?'

  const open = night.status === 'open'
  if (open) {
    const check = canClose(night, Object.fromEntries(s.players.map((p) => [p.id, p.name])))
    if (!check.ok) throw new Error(check.reason)
  }

  const [, m, d] = night.date.split('-')
  const balances = computeBalances(night)
  const saldo = [...balances]
    .sort((a, b) => b.total - a.total)
    .map((b) => `${formatSigned(b.total)} ${nameOf(b.personId)}${b.isDealer ? ' (dealer)' : ''}`)

  const transfers = open ? minimizeTransfers(balances) : night.transfers
  const acerto =
    transfers.length === 0
      ? ['Ninguém deve nada.']
      : transfers.map((t) => {
          const pix = s.players.find((p) => p.id === t.toId)?.pix ?? ''
          return `${nameOf(t.fromId)} → ${nameOf(t.toId)} ${formatBRL(t.cents)}${pix ? ` (Pix: ${pix})` : ''}`
        })

  const preview = open ? ['PRÉVIA — noite ainda não encerrada'] : []
  return [...preview, `JJ ♠ Poker ${d}/${m}`, 'Saldo:', ...saldo, '', 'Acerto:', ...acerto].join('\n')
}
