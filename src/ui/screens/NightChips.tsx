import { act, state } from '../../state/store'
import { setFinalChips } from '../../domain/night'
import { chipCheck } from '../../domain/settlement'
import { formatBRL } from '../../domain/money'
import type { Id } from '../../domain/types'
import { MoneyInput } from '../components/MoneyInput'
import { toast } from '../components/Toast'

export function NightChips({ nightId }: { nightId: Id }) {
  const s = state.value
  const night = s.nights.find((n) => n.id === nightId)
  if (!night) return null

  const readOnly = night.status !== 'open'
  const nameOf = (id: Id) => s.players.find((p) => p.id === id)?.name ?? '?'
  const check = chipCheck(night)
  const ok = check.diff === 0 && check.missing.length === 0
  const rows: { id: Id; label: string }[] = night.playerIds.map((id) => ({ id, label: nameOf(id) }))
  if (night.dealerId !== null) rows.push({ id: night.dealerId, label: 'Dealer' })

  const set = (id: Id, cents: number | null) => {
    const err = act((st) => setFinalChips(st, night.id, id, cents))
    if (err) toast(err)
  }

  return (
    <div class="stack">
      {readOnly && <p class="muted">Noite encerrada: somente leitura.</p>}
      <ul class="list">
        {rows.map((r) => (
          <li key={r.id} class="card stack">
            <label class="field">
              <span>{r.id === night.dealerId ? `Dealer (${nameOf(r.id)})` : r.label}</span>
              {readOnly ? (
                <strong>{night.finalChips[r.id] === undefined ? 'Não lançado' : formatBRL(night.finalChips[r.id])}</strong>
              ) : (
                <MoneyInput label={r.label} value={night.finalChips[r.id] ?? null} onChange={(c) => set(r.id, c)} />
              )}
            </label>
          </li>
        ))}
      </ul>
      <section class={`card chipbar ${ok ? 'chipbar-ok' : 'chipbar-bad'}`} aria-label="Conferência de fichas">
        <div class="row-between"><span>Esperado</span><strong aria-label="Esperado">{formatBRL(check.expected)}</strong></div>
        <div class="row-between"><span>Lançado</span><strong aria-label="Lançado">{formatBRL(check.actual)}</strong></div>
        <div class="row-between">
          <span>Diferença</span>
          <strong aria-label="Diferença" data-status={ok ? 'ok' : 'bad'}>{formatBRL(check.diff)}</strong>
        </div>
        {check.missing.length > 0 && (
          <p class="error" aria-label="Faltantes">Faltam fichas de: {check.missing.map((id) => (id === night.dealerId ? 'Dealer' : nameOf(id))).join(', ')}</p>
        )}
      </section>
    </div>
  )
}
