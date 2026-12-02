import { state } from '../../state/store'
import { computeStats, ranking } from '../../domain/stats'
import type { PlayerStats, RankingKey } from '../../domain/stats'
import { formatBRL, formatSigned } from '../../domain/money'
import { BigButton } from '../components/BigButton'
import { navigate } from '../router'

interface Card { title: string; key: RankingKey; value: (st: PlayerStats) => string }

const cards: Card[] = [
  { title: 'Mais colocou na mesa', key: 'invested', value: (st) => formatBRL(st.invested) },
  { title: 'Mais tirou da mesa', key: 'pokerBest', value: (st) => formatSigned(st.pokerResult) },
  { title: 'Mais perdeu no poker', key: 'pokerWorst', value: (st) => formatSigned(st.pokerResult) },
  { title: 'Mais ganhou no showdown', key: 'showdownBest', value: (st) => formatSigned(st.showdownResult) },
  { title: 'Mais perdeu no showdown', key: 'showdownWorst', value: (st) => formatSigned(st.showdownResult) },
  { title: 'Mais presenças', key: 'attendances', value: (st) => String(st.attendances) },
  { title: 'Mais faturou como dealer', key: 'dealerEarnings', value: (st) => formatBRL(st.dealerEarnings) },
]

export function Stats() {
  const s = state.value
  const stats = computeStats(s)
  const name = (id: string) => s.players.find((p) => p.id === id)?.name ?? '?'
  return (
    <main class="screen">
      <header class="topbar">
        <BigButton variant="secondary" label="Voltar" onClick={() => navigate('/')}>←</BigButton>
        <h1>Estatísticas</h1>
      </header>
      {cards.map((c) => {
        const top = ranking(stats, c.key).slice(0, 5)
        return (
          <section key={c.key} class="card stack" aria-label={c.title}>
            <h2>{c.title}</h2>
            {top.length === 0 ? <p class="muted">Sem dados ainda</p> : (
              <ol class="list">
                {top.map((st) => (
                  <li key={st.playerId} class="row-between">
                    <button type="button" class="link" onClick={() => navigate(`/estatisticas/${st.playerId}`)}>{name(st.playerId)}</button>
                    <strong>{c.value(st)}</strong>
                  </li>
                ))}
              </ol>
            )}
          </section>
        )
      })}
    </main>
  )
}
