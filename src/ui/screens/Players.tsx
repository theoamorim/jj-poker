import { useState } from 'preact/hooks'
import { act, state } from '../../state/store'
import { addPlayer, updatePlayer } from '../../domain/night'
import type { Player } from '../../domain/types'
import { BigButton } from '../components/BigButton'
import { navigate } from '../router'

function PlayerRow({ p, onError }: { p: Player; onError: (m: string | null) => void }) {
  const [editing, setEditing] = useState(false)
  const [name, setName] = useState(p.name)
  const [pix, setPix] = useState(p.pix)

  if (editing) {
    return (
      <li class="card stack">
        <input class="input" aria-label="Nome do jogador" value={name}
          onInput={(e) => setName((e.currentTarget as HTMLInputElement).value)} />
        <input class="input" aria-label="Pix do jogador" value={pix}
          onInput={(e) => setPix((e.currentTarget as HTMLInputElement).value)} />
        <div class="row">
          <BigButton onClick={() => {
            const err = act((s) => updatePlayer(s, p.id, { name, pix }))
            onError(err)
            if (!err) setEditing(false)
          }}>Salvar</BigButton>
          <BigButton variant="secondary" onClick={() => { setName(p.name); setPix(p.pix); setEditing(false); onError(null) }}>Cancelar</BigButton>
        </div>
      </li>
    )
  }
  return (
    <li class="card row-between">
      <div>
        <strong>{p.name}</strong>
        {p.pix && <div class="muted">{p.pix}</div>}
      </div>
      <div class="row">
        <BigButton variant="secondary" label={`Editar ${p.name}`} onClick={() => setEditing(true)}>Editar</BigButton>
        <BigButton variant="secondary" label={`${p.archived ? 'Desarquivar' : 'Arquivar'} ${p.name}`}
          onClick={() => onError(act((s) => updatePlayer(s, p.id, { archived: !p.archived })))}>
          {p.archived ? 'Desarquivar' : 'Arquivar'}
        </BigButton>
      </div>
    </li>
  )
}

export function Players() {
  const [name, setName] = useState('')
  const [pix, setPix] = useState('')
  const [error, setError] = useState<string | null>(null)
  const players = state.value.players
  const active = players.filter((p) => !p.archived)
  const archived = players.filter((p) => p.archived)

  const submit = (e: Event) => {
    e.preventDefault()
    const err = act((s) => addPlayer(s, name, pix))
    setError(err)
    if (!err) { setName(''); setPix('') }
  }

  return (
    <main class="screen">
      <header class="topbar">
        <BigButton variant="secondary" label="Voltar" onClick={() => navigate('/')}>←</BigButton>
        <h1>Jogadores</h1>
      </header>

      <form class="card stack" onSubmit={submit}>
        <label class="field">Nome
          <input class="input" value={name} onInput={(e) => setName((e.currentTarget as HTMLInputElement).value)} />
        </label>
        <label class="field">Pix
          <input class="input" value={pix} onInput={(e) => setPix((e.currentTarget as HTMLInputElement).value)} />
        </label>
        {error && <p class="error" role="alert">{error}</p>}
        <BigButton type="submit">Adicionar</BigButton>
      </form>

      <section aria-label="Ativos">
        <h2>Ativos</h2>
        {active.length === 0 ? <p class="muted">Nenhum jogador cadastrado.</p> : (
          <ul class="list">{active.map((p) => <PlayerRow key={p.id} p={p} onError={setError} />)}</ul>
        )}
      </section>

      {archived.length > 0 && (
        <section aria-label="Arquivados">
          <h2>Arquivados</h2>
          <ul class="list">{archived.map((p) => <PlayerRow key={p.id} p={p} onError={setError} />)}</ul>
        </section>
      )}
    </main>
  )
}
