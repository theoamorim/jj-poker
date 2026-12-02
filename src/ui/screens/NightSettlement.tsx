import { act, state } from '../../state/store'
import { closeNight, setPaid } from '../../domain/night'
import { canClose, computeBalances, minimizeTransfers } from '../../domain/settlement'
import { buildShareText } from '../../domain/shareText'
import { formatBRL, formatSigned } from '../../domain/money'
import type { Id } from '../../domain/types'
import { BigButton } from '../components/BigButton'
import { toast } from '../components/Toast'

async function copyText(text: string, okMsg: string): Promise<void> {
  try {
    if (!navigator.clipboard?.writeText) throw new Error('sem clipboard')
    await navigator.clipboard.writeText(text)
    toast(okMsg)
  } catch {
    toast('Não foi possível copiar.')
  }
}

export function NightSettlement({ nightId }: { nightId: Id }) {
  const s = state.value
  const night = s.nights.find((n) => n.id === nightId)
  if (!night) return null

  const names = Object.fromEntries(s.players.map((p) => [p.id, p.name])) as Record<Id, string>
  const nameOf = (id: Id) => names[id] ?? '?'
  const balances = computeBalances(night)
  const closed = night.status === 'closed'
  const check = canClose(night, names)
  // Prévia só existe quando as fichas batem; senão os saldos não fecham em zero.
  const showTransfers = closed || check.ok
  const transfers = closed ? night.transfers : check.ok ? minimizeTransfers(balances) : []

  const close = () => {
    if (!window.confirm('Encerrar a noite? O acerto será gerado.')) return
    const err = act((st) => closeNight(st, night.id))
    if (err) toast(err)
  }
  const pay = (index: number, paid: boolean) => {
    const err = act((st) => setPaid(st, night.id, index, paid))
    if (err) toast(err)
  }
  const share = async () => {
    let text: string
    try {
      text = buildShareText(state.value, night.id)
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Não foi possível compartilhar.')
      return
    }
    if (typeof navigator.share === 'function') {
      try {
        await navigator.share({ text })
      } catch (e) {
        if ((e as Error)?.name !== 'AbortError') toast('Não foi possível compartilhar.')
      }
      return
    }
    await copyText(text, 'Texto copiado')
  }

  return (
    <div class="stack">
      <table class="table" aria-label="Saldos">
        <thead>
          <tr><th>Pessoa</th><th>Poker</th><th>Showdown</th><th>Total</th></tr>
        </thead>
        <tbody>
          {balances.map((b) => (
            <tr key={b.personId}>
              <td>{nameOf(b.personId)}{b.isDealer ? ' (dealer)' : ''}</td>
              <td>{formatSigned(b.poker)}</td>
              <td>{formatSigned(b.showdown)}</td>
              <td><strong>{formatSigned(b.total)}</strong></td>
            </tr>
          ))}
        </tbody>
      </table>

      {showTransfers && <h2>{closed ? 'Acerto' : 'Prévia do acerto'}</h2>}
      {showTransfers && transfers.length === 0 && <p class="muted">Ninguém deve nada.</p>}
      <ul class="list">
        {transfers.map((t, i) => {
          const pix = s.players.find((p) => p.id === t.toId)?.pix ?? ''
          const paid = (t as { paid?: boolean }).paid === true
          return (
            <li key={`${t.fromId}-${t.toId}-${i}`} class="card stack">
              <div class="row-between">
                <span>{nameOf(t.fromId)} → {nameOf(t.toId)}</span>
                <strong>{formatBRL(t.cents)}</strong>
              </div>
              {closed && (
                <>
                  {pix ? (
                    <div class="row-between">
                      <span class="muted">Pix: {pix}</span>
                      <BigButton variant="secondary" label={`Copiar Pix de ${nameOf(t.toId)}`} onClick={() => copyText(pix, 'Pix copiado')}>Copiar</BigButton>
                    </div>
                  ) : (
                    <span class="muted">{nameOf(t.toId)} sem chave Pix</span>
                  )}
                  <label class="row">
                    <input type="checkbox" checked={paid} aria-label={`Pago: ${nameOf(t.fromId)} → ${nameOf(t.toId)}`}
                      onChange={(e) => pay(i, (e.currentTarget as HTMLInputElement).checked)} />
                    <span>Pago</span>
                  </label>
                </>
              )}
            </li>
          )
        })}
      </ul>

      {!closed && (
        <>
          {!check.ok && <p class="error" aria-label="Motivo">{check.reason}</p>}
          <BigButton label="Encerrar noite" disabled={!check.ok} onClick={close}>Encerrar noite</BigButton>
        </>
      )}
      <BigButton variant="secondary" label="Compartilhar" disabled={!showTransfers} onClick={share}>Compartilhar</BigButton>
    </div>
  )
}
