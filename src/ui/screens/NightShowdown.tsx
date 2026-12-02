import { useState } from 'preact/hooks'
import { act, state } from '../../state/store'
import { addHand, removeHand, updateHand } from '../../domain/night'
import { formatBRL, formatSigned } from '../../domain/money'
import type { Id, ShowdownHand } from '../../domain/types'
import { BigButton } from '../components/BigButton'
import { MoneyInput } from '../components/MoneyInput'
import { PlayerPicker } from '../components/PlayerPicker'
import { toast } from '../components/Toast'

export function NightShowdown({ nightId }: { nightId: Id }) {
  const s = state.value
  const night = s.nights.find((n) => n.id === nightId)
  const [form, setForm] = useState<{ handId: Id | null } | null>(null)
  const [winner, setWinner] = useState<Id | ''>('')
  const [amounts, setAmounts] = useState<Record<Id, number | null>>({})
  const [same, setSame] = useState<number | null>(null)
  if (!night) return null

  const readOnly = night.status !== 'open'
  const nameOf = (id: Id) => s.players.find((p) => p.id === id)?.name ?? '?'
  const active = s.players.filter((p) => !p.archived)
  const loserIds = Object.keys(amounts)

  const open = (hand: ShowdownHand | null) => {
    setForm({ handId: hand?.id ?? null })
    setWinner(hand?.winnerId ?? '')
    setAmounts(hand ? Object.fromEntries(hand.losers.map((l) => [l.playerId, l.cents])) : {})
    setSame(null)
  }
  const close = () => setForm(null)

  const pickWinner = (id: Id | '') => {
    setWinner(id)
    if (id in amounts) {
      const { [id]: _drop, ...rest } = amounts
      setAmounts(rest)
    }
  }
  const toggleLoser = (id: Id) => {
    if (id in amounts) {
      const { [id]: _drop, ...rest } = amounts
      setAmounts(rest)
    } else setAmounts({ ...amounts, [id]: null })
  }
  const applySame = () => setAmounts(Object.fromEntries(loserIds.map((id) => [id, same])))

  const complete = winner !== '' && loserIds.length > 0 && loserIds.every((id) => (amounts[id] ?? 0) > 0)
  const save = () => {
    if (winner === '' || !form) return
    const losers = loserIds.map((id) => ({ playerId: id, cents: amounts[id] ?? 0 }))
    const err = act((st) => (form.handId === null ? addHand(st, night.id, winner, losers) : updateHand(st, night.id, form.handId, winner, losers)))
    if (err) toast(err)
    else close()
  }
  const remove = (handId: Id) => {
    const err = act((st) => removeHand(st, night.id, handId))
    if (err) toast(err)
  }

  const describe = (h: ShowdownHand, i: number) => {
    const total = h.losers.reduce((a, l) => a + l.cents, 0)
    const equal = h.losers.every((l) => l.cents === h.losers[0].cents)
    const from = h.losers.map((l) => (equal ? nameOf(l.playerId) : `${nameOf(l.playerId)} (${formatBRL(l.cents)})`)).join(', ')
    return `Mão ${i + 1} — ${nameOf(h.winnerId)} ganhou ${formatBRL(total)} de ${from}`
  }

  const net = new Map<Id, number>()
  for (const h of night.hands) {
    for (const l of h.losers) {
      net.set(l.playerId, (net.get(l.playerId) ?? 0) - l.cents)
      net.set(h.winnerId, (net.get(h.winnerId) ?? 0) + l.cents)
    }
  }

  return (
    <div class="stack">
      {readOnly && <p class="muted">Noite encerrada: somente leitura.</p>}
      {night.hands.length === 0 && <p class="muted">Nenhuma mão registrada.</p>}
      <ul class="list">
        {night.hands.map((h, i) => (
          <li key={h.id} class="card stack">
            <span>{describe(h, i)}</span>
            {!readOnly && (
              <div class="row">
                <BigButton variant="secondary" label={`Editar mão ${i + 1}`} onClick={() => open(h)}>Editar</BigButton>
                <BigButton variant="danger" label={`Excluir mão ${i + 1}`} onClick={() => remove(h.id)}>Excluir</BigButton>
              </div>
            )}
          </li>
        ))}
      </ul>

      {!readOnly && !form && <BigButton onClick={() => open(null)}>Nova mão</BigButton>}

      {!readOnly && form && (
        <section class="card stack" aria-label={form.handId ? 'Editar mão' : 'Nova mão'}>
          <label class="field">
            <span>Vencedor</span>
            <select class="input" aria-label="Vencedor" value={winner} onChange={(e) => pickWinner((e.currentTarget as HTMLSelectElement).value)}>
              <option value="">Escolha…</option>
              {active.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </label>
          <h2>Perdedores</h2>
          <PlayerPicker players={active.filter((p) => p.id !== winner)} selected={loserIds} onToggle={toggleLoser} />
          {loserIds.length > 0 && (
            <div class="stack">
              <div class="row">
                <MoneyInput label="Mesmo valor para todos" value={same} onChange={setSame} />
                <BigButton variant="secondary" disabled={same === null || same <= 0} onClick={applySame}>Aplicar a todos</BigButton>
              </div>
              {loserIds.map((id) => (
                <label key={id} class="field">
                  <span>{nameOf(id)}</span>
                  <MoneyInput label={`Valor de ${nameOf(id)}`} value={amounts[id] ?? null}
                    onChange={(c) => setAmounts((a) => ({ ...a, [id]: c }))} />
                </label>
              ))}
            </div>
          )}
          <div class="row">
            <BigButton disabled={!complete} onClick={save}>Salvar mão</BigButton>
            <BigButton variant="secondary" onClick={close}>Cancelar</BigButton>
          </div>
        </section>
      )}

      <section class="card stack" aria-label="Total líquido de showdown">
        <h2>Líquido de showdown</h2>
        {net.size === 0 && <p class="muted">—</p>}
        {[...net.entries()].map(([id, cents]) => (
          <div key={id} class="row-between">
            <span>{nameOf(id)}</span>
            <strong aria-label={`Líquido de ${nameOf(id)}`}>{formatSigned(cents)}</strong>
          </div>
        ))}
      </section>
    </div>
  )
}
