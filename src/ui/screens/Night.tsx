import { act, state } from '../../state/store'
import { deleteNight } from '../../domain/night'
import { toast } from '../components/Toast'
import { BigButton } from '../components/BigButton'
import { navigate } from '../router'
import { NightTable } from './NightTable'
import { NightChips } from './NightChips'
import { NightShowdown } from './NightShowdown'
import { NightSettlement } from './NightSettlement'

const TABS = [
  { key: 'mesa', label: 'Mesa' },
  { key: 'fichas', label: 'Fichas' },
  { key: 'showdown', label: 'Showdown' },
  { key: 'acerto', label: 'Acerto' },
] as const

export function Night({ id, aba }: { id: string; aba: string | null }) {
  const night = state.value.nights.find((n) => n.id === id)
  const tab = TABS.some((t) => t.key === aba) ? aba! : 'mesa'
  if (!night) {
    return (
      <main class="screen">
        <header class="topbar">
          <BigButton variant="secondary" label="Voltar" onClick={() => navigate('/')}>←</BigButton>
          <h1>Noite não encontrada</h1>
        </header>
      </main>
    )
  }
  return (
    <main class="screen">
      <header class="topbar">
        <BigButton variant="secondary" label="Voltar" onClick={() => navigate('/')}>←</BigButton>
        <h1>Noite {night.date.split('-').reverse().join('/')}</h1>
      </header>
      <nav class="tabs" role="tablist" aria-label="Abas da noite">
        {TABS.map((t) => (
          <button key={t.key} role="tab" aria-selected={tab === t.key} class={`tab${tab === t.key ? ' tab-active' : ''}`}
            onClick={() => navigate(`/noite/${id}?aba=${t.key}`)}>{t.label}</button>
        ))}
      </nav>
      {tab === 'mesa' && <NightTable nightId={id} />}
      {tab === 'fichas' && <NightChips nightId={id} />}
      {tab === 'showdown' && <NightShowdown nightId={id} />}
      {tab === 'acerto' && <NightSettlement nightId={id} />}
      <BigButton variant="danger" onClick={() => {
        const d = night.date.split('-').reverse().join('/')
        if (!window.confirm(`Excluir a noite de ${d}? Apaga lançamentos, fichas, showdown e acerto. Não dá para desfazer.`)) return
        const err = act((st) => deleteNight(st, id))
        if (err) { toast(err); return }
        navigate('/')
      }}>Excluir noite</BigButton>
    </main>
  )
}
