import { useState } from 'preact/hooks'
import { act, state } from '../../state/store'
import { addPlayer } from '../../domain/night'
import type { Id, Player } from '../../domain/types'
import { BigButton } from './BigButton'

interface Props {
  players: Player[]
  selected: Id[]
  onToggle: (id: Id) => void
  /** Mostra "+ novo jogador" inline; o novo jogador entra já selecionado. */
  allowAdd?: boolean
  /** Texto do botão de cadastro rápido (padrão "+ novo jogador"). */
  addLabel?: string
  /** Rótulo do campo de nome no cadastro rápido (padrão "Nome do novo jogador"). */
  nameLabel?: string
}

export function PlayerPicker({ players, selected, onToggle, allowAdd, addLabel = '+ novo jogador', nameLabel = 'Nome do novo jogador' }: Props) {
  const [adding, setAdding] = useState(false)
  const [name, setName] = useState('')
  const [error, setError] = useState<string | null>(null)

  const submit = () => {
    const trimmed = name.trim()
    const err = act((s) => addPlayer(s, name, ''))
    setError(err)
    if (err) return
    const created = state.value.players.find((p) => p.name === trimmed)
    if (created) onToggle(created.id)
    setName('')
    setAdding(false)
  }

  return (
    <div class="stack">
      {players.length === 0 && <p class="muted">Nenhum jogador disponível.</p>}
      <ul class="list">
        {players.map((p) => (
          <li key={p.id} class="card">
            <label class="check">
              <input type="checkbox" checked={selected.includes(p.id)} onChange={() => onToggle(p.id)} />
              <span>{p.name}</span>
            </label>
          </li>
        ))}
      </ul>
      {allowAdd && (adding ? (
        <div class="stack">
          <input class="input" aria-label={nameLabel} value={name}
            onInput={(e) => setName((e.currentTarget as HTMLInputElement).value)} />
          {error && <p class="error" role="alert">{error}</p>}
          <div class="row">
            <BigButton onClick={submit}>Adicionar</BigButton>
            <BigButton variant="secondary" onClick={() => { setAdding(false); setName(''); setError(null) }}>Cancelar</BigButton>
          </div>
        </div>
      ) : (
        <BigButton variant="secondary" onClick={() => setAdding(true)}>{addLabel}</BigButton>
      ))}
    </div>
  )
}
