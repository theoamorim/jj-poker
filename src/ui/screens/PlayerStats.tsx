import { state } from '../../state/store'
import { computeStats } from '../../domain/stats'
import { formatBRL, formatSigned } from '../../domain/money'
import type { Id } from '../../domain/types'
import { BigButton } from '../components/BigButton'
import { navigate } from '../router'

export function PlayerStats({ playerId }: { playerId: Id }) {
  const s = state.value
  const player = s.players.find((p) => p.id === playerId)
  const st = computeStats(s).find((x) => x.playerId === playerId)
  const rows: [string, string][] = st ? [
    ['Total colocado na mesa', formatBRL(st.invested)],
    ['Resultado no poker', formatSigned(st.pokerResult)],
    ['Resultado no showdown', formatSigned(st.showdownResult)],
    ['Presenças', String(st.attendances)],
    ['Noites como dealer', String(st.dealerNights)],
    ['Faturamento como dealer', formatBRL(st.dealerEarnings)],
    ['Saldo geral', formatSigned(st.overall)],
  ] : []
  return (
    <main class="screen">
      <header class="topbar">
        <BigButton variant="secondary" label="Voltar" onClick={() => navigate('/estatisticas')}>←</BigButton>
        <h1>{player?.name ?? 'Jogador não encontrado'}</h1>
      </header>
      {rows.length > 0 && (
        <dl class="card stack">
          {rows.map(([k, v]) => (
            <div key={k} class="row-between"><dt>{k}</dt><dd><strong>{v}</strong></dd></div>
          ))}
        </dl>
      )}
    </main>
  )
}
