import { act, state } from '../../state/store'
import { deleteNight, reopenNight } from '../../domain/night'
import { formatBRL } from '../../domain/money'
import type { Night } from '../../domain/types'
import { BigButton } from '../components/BigButton'
import { toast } from '../components/Toast'
import { navigate } from '../router'

function fmtDate(iso: string): string {
  const [y, m, d] = iso.split('-')
  return `${d}/${m}/${y}`
}

const onTable = (n: Night) => n.entries.reduce((sum, e) => sum + e.cents, 0)

export function History() {
  const nights = state.value.nights
    .map((n, i) => ({ n, i }))
    .sort((a, b) => (a.n.date === b.n.date ? b.i - a.i : a.n.date < b.n.date ? 1 : -1))
    .map(({ n }) => n)

  const reopen = (id: string) => {
    if (!window.confirm('As marcações de pago desta noite serão apagadas')) return
    const err = act((st) => reopenNight(st, id))
    if (err) { toast(err); return }
    navigate(`/noite/${id}?aba=mesa`)
  }

  const remove = (id: string, date: string) => {
    if (!window.confirm(`Excluir a noite de ${fmtDate(date)}? Apaga lançamentos, fichas, showdown e acerto. Não dá para desfazer.`)) return
    const err = act((st) => deleteNight(st, id))
    if (err) toast(err)
  }

  return (
    <main class="screen">
      <header class="topbar">
        <BigButton variant="secondary" label="Voltar" onClick={() => navigate('/')}>←</BigButton>
        <h1>Histórico</h1>
      </header>
      {nights.length === 0 && <p class="muted">Nenhuma noite ainda.</p>}
      <ul class="list">
        {nights.map((n) => {
          const closed = n.status === 'closed'
          const pending = n.transfers.filter((t) => !t.paid).length
          return (
            <li key={n.id} class="card stack">
              <div class="row-between">
                <strong>{fmtDate(n.date)}</strong>
                <span class="muted">{n.playerIds.length} jogadores</span>
              </div>
              <div class="row-between">
                <span>Total na mesa: {formatBRL(onTable(n))}</span>
                {!closed ? <span class="muted">em andamento</span> : pending > 0 && <span>{pending} {pending === 1 ? 'pendente' : 'pendentes'}</span>}
              </div>
              <div class="row">
                <BigButton variant="secondary" label={`Abrir noite ${fmtDate(n.date)}`}
                  onClick={() => navigate(`/noite/${n.id}?aba=acerto`)}>Abrir</BigButton>
                <BigButton variant="danger" label={`Excluir noite ${fmtDate(n.date)}`}
                  onClick={() => remove(n.id, n.date)}>Excluir</BigButton>
                {closed && (
                  <BigButton variant="secondary" label={`Reabrir para corrigir ${fmtDate(n.date)}`}
                    onClick={() => reopen(n.id)}>Reabrir para corrigir</BigButton>
                )}
              </div>
            </li>
          )
        })}
      </ul>
    </main>
  )
}
