import type { ComponentChildren } from 'preact'
import { loadError, persistError, ready } from '../state/store'
import { BigButton } from './components/BigButton'
import { ToastHost } from './components/Toast'
import { Home } from './screens/Home'
import { Players } from './screens/Players'
import { NewNight } from './screens/NewNight'
import { Night } from './screens/Night'
import { History } from './screens/History'
import { Stats } from './screens/Stats'
import { PlayerStats } from './screens/PlayerStats'
import { Settings } from './screens/Settings'
import { navigate, parseRoute, route } from './router'

export { navigate }

function Placeholder({ title }: { title: string }) {
  return (
    <main class="screen">
      <header class="topbar">
        <BigButton variant="secondary" label="Voltar" onClick={() => navigate('/')}>←</BigButton>
        <h1>{title}</h1>
      </header>
      <p class="muted">Em breve</p>
    </main>
  )
}

interface RouteCtx { params: string[]; query: URLSearchParams }
interface RouteDef { pattern: string; render: (c: RouteCtx) => ComponentChildren }

// Para adicionar uma tela: importe-a e troque o Placeholder da rota correspondente.
const routes: RouteDef[] = [
  { pattern: '', render: () => <Home /> },
  { pattern: 'jogadores', render: () => <Players /> },
  { pattern: 'nova-noite', render: () => <NewNight /> },
  { pattern: 'noite/:id', render: ({ params, query }) => <Night id={params[0]} aba={query.get('aba')} /> },
  { pattern: 'historico', render: () => <History /> },
  { pattern: 'estatisticas', render: () => <Stats /> },
  { pattern: 'estatisticas/:playerId', render: ({ params }) => <PlayerStats playerId={params[0]} /> },
  { pattern: 'ajustes', render: () => <Settings /> },
]

function match(segments: string[]): { def: RouteDef; params: string[] } | null {
  for (const def of routes) {
    const pat = def.pattern.split('/').filter(Boolean)
    if (pat.length !== segments.length) continue
    const params: string[] = []
    const ok = pat.every((p, i) => {
      if (p.startsWith(':')) { params.push(decodeURIComponent(segments[i])); return true }
      return p === segments[i]
    })
    if (ok) return { def, params }
  }
  return null
}

function Screen() {
  const { segments, query } = parseRoute(route.value)
  const m = match(segments)
  if (!m) return <Placeholder title="Página não encontrada" />
  return <>{m.def.render({ params: m.params, query })}</>
}

export function App() {
  if (loadError.value) return <main class="screen"><p class="error" role="alert">{loadError.value}</p></main>
  if (!ready.value) return <main class="screen"><p class="muted">Carregando…</p></main>
  return (
    <>
      {persistError.value && <div class="banner banner-error" role="alert">{persistError.value}</div>}
      <Screen />
      <ToastHost />
    </>
  )
}
