import { importBackup, markBackupDone, state } from '../../state/store'
import { exportBackup } from '../../storage/backup'
import { BigButton } from '../components/BigButton'
import { toast } from '../components/Toast'
import { navigate } from '../router'

function fmtDateTime(iso: string | null): string {
  if (!iso) return 'nunca'
  const d = new Date(iso)
  return Number.isNaN(d.getTime()) ? 'nunca' : d.toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })
}

function today(): string {
  const d = new Date()
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}

async function exportFile(): Promise<void> {
  const name = `jj-backup-${today()}.json`
  const json = exportBackup(state.value)
  // iOS standalone ignora <a download>: prefere a folha de compartilhamento quando aceita arquivos.
  try {
    const file = new File([json], name, { type: 'application/json' })
    if (typeof navigator.share === 'function' && navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({ files: [file], title: name })
        markBackupDone()
      } catch (e) {
        if ((e as Error)?.name !== 'AbortError') toast('Não foi possível exportar o backup.')
      }
      return
    }
  } catch {
    // sem File/share: cai no download
  }
  download(json, name)
  markBackupDone()
}

function download(json: string, name: string): void {
  const blob = new Blob([json], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = name
  document.body.appendChild(a)
  a.click()
  a.remove()
  // Revoga depois: revogar logo após o click pode cancelar o download em alguns navegadores.
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

async function importFile(input: HTMLInputElement): Promise<void> {
  const file = input.files?.[0]
  input.value = ''
  if (!file) return
  if (!window.confirm('Isso substitui todos os dados atuais. Continuar?')) return
  let text: string
  try {
    text = await file.text()
  } catch {
    toast('Não foi possível ler o arquivo.')
    return
  }
  const err = importBackup(text)
  toast(err ?? 'Backup importado.')
}

export function Settings() {
  return (
    <main class="screen">
      <header class="topbar">
        <BigButton variant="secondary" label="Voltar" onClick={() => navigate('/')}>←</BigButton>
        <h1>Ajustes</h1>
      </header>

      <section class="card stack" aria-label="Backup">
        <h2>Backup</h2>
        <p class="muted">Último backup: {fmtDateTime(state.value.lastBackupAt)}</p>
        <BigButton onClick={() => void exportFile()}>Exportar backup</BigButton>
        <label class="field">Importar backup
          <input class="input" type="file" accept="application/json,.json" aria-label="Importar backup"
            onChange={(e) => void importFile(e.currentTarget as HTMLInputElement)} />
        </label>
        <p class="muted">Importar substitui todos os dados deste aparelho.</p>
      </section>
    </main>
  )
}
