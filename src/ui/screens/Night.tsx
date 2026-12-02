import { state } from '../../state/store'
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
    </main>
  )
}
