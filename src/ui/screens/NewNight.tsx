import { useState } from 'preact/hooks'
import { act, state } from '../../state/store'
import { createNight, lastDefaults } from '../../domain/night'
import type { Id } from '../../domain/types'
import { BigButton } from '../components/BigButton'
import { MoneyInput } from '../components/MoneyInput'
import { PlayerPicker } from '../components/PlayerPicker'
import { navigate } from '../router'

function today(): string {
  const d = new Date()
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}

export function NewNight() {
  const defaults = lastDefaults(state.value)
  const [date, setDate] = useState(today())
  const [selected, setSelected] = useState<Id[]>([])
  const [dealerId, setDealerId] = useState<Id | null>(null)
  const [buyin, setBuyin] = useState<number | null>(defaults.defaultBuyin)
  const [rebuy, setRebuy] = useState<number | null>(defaults.defaultRebuy)
  const [error, setError] = useState<string | null>(null)

  const active = state.value.players.filter((p) => !p.archived)
  const toggle = (id: Id) => {
    setSelected((cur) => (cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id]))
    if (dealerId === id) setDealerId(null)
  }

  const create = () => {
    if (buyin === null || rebuy === null) { setError('Informe buy-in e rebuy válidos.'); return }
    let id: Id | null = null
    const err = act((s) => {
      const next = createNight(s, { date, playerIds: selected, dealerId, defaultBuyin: buyin, defaultRebuy: rebuy })
      id = next.nights[next.nights.length - 1].id
      return next
    })
    setError(err)
    if (!err && id) navigate(`/noite/${id}?aba=mesa`)
  }

  return (
    <main class="screen">
      <header class="topbar">
        <BigButton variant="secondary" label="Voltar" onClick={() => navigate('/')}>←</BigButton>
        <h1>Nova noite</h1>
      </header>

      <label class="field">Data
        <input class="input" type="date" value={date}
          onInput={(e) => setDate((e.currentTarget as HTMLInputElement).value)} />
      </label>

      <section aria-label="Jogadores">
        <h2>Jogadores</h2>
        <PlayerPicker players={active.filter((p) => p.id !== dealerId)} selected={selected} onToggle={toggle} allowAdd />
      </section>

      <section aria-label="Dealer">
        <h2>Dealer (opcional)</h2>
        <p class="muted">Quem dá as cartas e recebe gorjetas em fichas. Não faz buy-in.</p>
        <PlayerPicker players={active.filter((p) => !selected.includes(p.id))}
          selected={dealerId ? [dealerId] : []}
          onToggle={(id) => setDealerId((cur) => (cur === id ? null : id))}
          allowAdd addLabel="+ novo dealer" nameLabel="Nome do novo dealer" />
      </section>

      <div class="grid">
        <label class="field">Buy-in
          <MoneyInput label="Buy-in" value={buyin} onChange={setBuyin} />
        </label>
        <label class="field">Rebuy
          <MoneyInput label="Rebuy" value={rebuy} onChange={setRebuy} />
        </label>
      </div>

      {error && <p class="error" role="alert">{error}</p>}
      <BigButton onClick={create}>Criar noite</BigButton>
    </main>
  )
}
