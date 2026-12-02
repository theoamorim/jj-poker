import { useState } from 'preact/hooks'
import { act, state } from '../../state/store'
import { addEntry, addPlayerToNight, removeEntry, updateEntry } from '../../domain/night'
import { formatBRL } from '../../domain/money'
import type { Id, Night } from '../../domain/types'
import { BigButton } from '../components/BigButton'
import { MoneyInput } from '../components/MoneyInput'
import { PlayerPicker } from '../components/PlayerPicker'
import { toast } from '../components/Toast'

const run = (fn: Parameters<typeof act>[0]) => {
  const err = act(fn)
  if (err) toast(err)
}

function PlayerCard({ night, playerId, name, readOnly }: { night: Night; playerId: Id; name: string; readOnly: boolean }) {
  const [custom, setCustom] = useState(false)
  const [value, setValue] = useState<number | null>(null)
  const mine = night.entries.filter((e) => e.playerId === playerId)
  const total = mine.reduce((a, e) => a + e.cents, 0)
  const rebuys = mine.filter((e) => e.kind === 'rebuy').length

  return (
    <li class="card stack" aria-label={name}>
      <div class="row-between">
        <div>
          <strong>{name}</strong>
          <div class="muted">{rebuys} {rebuys === 1 ? 'rebuy' : 'rebuys'}</div>
        </div>
        <strong aria-label={`Total de ${name}`}>{formatBRL(total)}</strong>
      </div>
      {!readOnly && (
        <div class="row">
          <BigButton label={`+ Rebuy ${name}`} onClick={() => run((s) => addEntry(s, night.id, playerId, 'rebuy', night.defaultRebuy))}>
            + Rebuy
          </BigButton>
          <BigButton variant="secondary" label={`Valor diferente ${name}`} onClick={() => setCustom(!custom)}>R$</BigButton>
        </div>
      )}
      {!readOnly && custom && (
        <div class="row">
          <MoneyInput label={`Valor do rebuy de ${name}`} value={value} onChange={setValue} />
          <BigButton label={`Lançar rebuy ${name}`} disabled={value === null || value <= 0}
            onClick={() => {
              if (value === null) return
              const err = act((s) => addEntry(s, night.id, playerId, 'rebuy', value))
              if (err) { toast(err); return }
              setValue(null)
              setCustom(false)
            }}>Lançar</BigButton>
        </div>
      )}
    </li>
  )
}

function EntryRow({ night, entry, name, readOnly }: { night: Night; entry: Night['entries'][number]; name: string; readOnly: boolean }) {
  const [editing, setEditing] = useState(false)
  const [value, setValue] = useState<number | null>(entry.cents)
  const [kind, setKind] = useState(entry.kind)
  const e = entry
  return (
    <li class="card stack">
      <div class="row-between">
        <span>{name} · {e.kind === 'buyin' ? 'buy-in' : 'rebuy'} · {formatBRL(e.cents)}</span>
        {!readOnly && (
          <div class="row">
            <BigButton variant="secondary" label={`Editar lançamento de ${name} ${formatBRL(e.cents)}`}
              onClick={() => { setValue(e.cents); setKind(e.kind); setEditing(!editing) }}>Editar</BigButton>
            <BigButton variant="danger" label={`Excluir lançamento de ${name} ${formatBRL(e.cents)}`}
              onClick={() => run((st) => removeEntry(st, night.id, e.id))}>Excluir</BigButton>
          </div>
        )}
      </div>
      {!readOnly && editing && (
        <div class="row">
          <select class="input" aria-label={`Tipo do lançamento de ${name}`} value={kind}
            onChange={(ev) => setKind((ev.currentTarget as HTMLSelectElement).value as typeof kind)}>
            <option value="buyin">buy-in</option>
            <option value="rebuy">rebuy</option>
          </select>
          <MoneyInput label={`Novo valor do lançamento de ${name}`} value={value} onChange={setValue} />
          <BigButton label={`Salvar lançamento de ${name}`} disabled={value === null || value <= 0}
            onClick={() => {
              if (value === null) return
              const err = act((st) => updateEntry(st, night.id, e.id, { kind, cents: value }))
              if (err) { toast(err); return }
              setEditing(false)
            }}>Salvar</BigButton>
        </div>
      )}
    </li>
  )
}

export function NightTable({ nightId }: { nightId: Id }) {
  const s = state.value
  const night = s.nights.find((n) => n.id === nightId)
  const [showEntries, setShowEntries] = useState(false)
  const [adding, setAdding] = useState(false)
  if (!night) return null

  const readOnly = night.status !== 'open'
  const nameOf = (id: Id) => s.players.find((p) => p.id === id)?.name ?? '?'
  const onTable = night.entries.reduce((a, e) => a + e.cents, 0)
  const last = night.entries[night.entries.length - 1]
  const lateCandidates = s.players.filter((p) => !p.archived && p.id !== night.dealerId && !night.playerIds.includes(p.id))

  return (
    <div class="stack">
      <div class="card row-between">
        <span class="muted">Total na mesa</span>
        <strong aria-label="Total na mesa">{formatBRL(onTable)}</strong>
      </div>

      {readOnly && <p class="muted">Noite encerrada: somente leitura.</p>}

      <ul class="list">
        {night.playerIds.map((id) => (
          <PlayerCard key={id} night={night} playerId={id} name={nameOf(id)} readOnly={readOnly} />
        ))}
      </ul>

      {!readOnly && (
        <BigButton variant="secondary" disabled={!last} onClick={() => {
          if (!last) return
          const what = `${nameOf(last.playerId)} · ${last.kind === 'buyin' ? 'buy-in' : 'rebuy'} · ${formatBRL(last.cents)}`
          if (!window.confirm(`Desfazer o último lançamento? (${what})`)) return
          run((st) => removeEntry(st, night.id, last.id))
        }}>
          Desfazer último lançamento
        </BigButton>
      )}

      <section aria-label="Lançamentos">
        <BigButton variant="secondary" onClick={() => setShowEntries(!showEntries)}>
          {showEntries ? 'Ocultar lançamentos' : 'Ver lançamentos'}
        </BigButton>
        {showEntries && (
          <ul class="list">
            {[...night.entries].reverse().map((e) => (
              <EntryRow key={e.id} night={night} entry={e} name={nameOf(e.playerId)} readOnly={readOnly} />
            ))}
          </ul>
        )}
      </section>

      {!readOnly && (adding ? (
        <section class="card stack" aria-label="Jogador atrasado">
          <PlayerPicker players={lateCandidates} selected={[]} allowAdd
            onToggle={(id) => { run((st) => addPlayerToNight(st, night.id, id)); setAdding(false) }} />
          <BigButton variant="secondary" onClick={() => setAdding(false)}>Cancelar</BigButton>
        </section>
      ) : (
        <BigButton variant="secondary" onClick={() => setAdding(true)}>+ Jogador atrasado</BigButton>
      ))}
    </div>
  )
}
