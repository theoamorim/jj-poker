import { act, state } from '../../state/store'
import { setPaid } from '../../domain/night'
import { formatBRL } from '../../domain/money'
import { BigButton } from '../components/BigButton'
import { toast } from '../components/Toast'
import { navigate } from '../router'

const BACKUP_MAX_DAYS = 14

function fmtDate(iso: string): string {
  const [y, m, d] = iso.split('-')
  return `${d}/${m}/${y}`
}

function backupStale(last: string | null): boolean {
  if (!last) return true
  const t = Date.parse(last)
  return Number.isNaN(t) || Date.now() - t > BACKUP_MAX_DAYS * 86_400_000
}

export function Home() {
  const s = state.value
  const open = s.nights.find((n) => n.status === 'open')
  const name = (id: string) => s.players.find((p) => p.id === id)?.name ?? '?'
  const pending = s.nights
    .filter((n) => n.status === 'closed')
    .flatMap((n) => n.transfers.map((t, index) => ({ n, t, index })))
    .filter(({ t }) => !t.paid)

  return (
    <main class="screen">
      <h1>JJ ♠</h1>

      {backupStale(s.lastBackupAt) && (
        <button class="banner banner-warn" onClick={() => navigate('/ajustes')}>
          Faça um backup dos dados (Ajustes).
        </button>
      )}

      <BigButton disabled={!!open} onClick={() => navigate('/nova-noite')}>Nova noite</BigButton>

      {open && (
        <section class="card stack" aria-label="Noite aberta">
          <h2>Noite aberta</h2>
          <p>{fmtDate(open.date)} · {open.playerIds.length} jogadores</p>
          <BigButton onClick={() => navigate(`/noite/${open.id}`)}>Continuar</BigButton>
        </section>
      )}

      <section aria-label="Pendências">
        <h2>Pendências</h2>
        {pending.length === 0 ? <p class="muted">Nada pendente.</p> : (
          <ul class="list">
            {pending.map(({ n, t, index }) => (
              <li key={`${n.id}-${index}`} class="card">
                <label class="check">
                  <input type="checkbox" checked={t.paid}
                    onChange={(e) => {
                      const err = act((st) => setPaid(st, n.id, index, (e.currentTarget as HTMLInputElement).checked))
                      if (err) toast(err)
                    }} />
                  <span>
                    {name(t.fromId)} → {name(t.toId)}
                    <strong> {formatBRL(t.cents)}</strong>
                    <span class="muted"> · {fmtDate(n.date)}</span>
                  </span>
                </label>
              </li>
            ))}
          </ul>
        )}
      </section>

      <nav class="grid" aria-label="Atalhos">
        <BigButton variant="secondary" onClick={() => navigate('/historico')}>Histórico</BigButton>
        <BigButton variant="secondary" onClick={() => navigate('/estatisticas')}>Estatísticas</BigButton>
        <BigButton variant="secondary" onClick={() => navigate('/jogadores')}>Jogadores</BigButton>
        <BigButton variant="secondary" onClick={() => navigate('/ajustes')}>Ajustes</BigButton>
      </nav>
    </main>
  )
}
