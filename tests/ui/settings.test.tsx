import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/preact'
import { Settings } from '../../src/ui/screens/Settings'
import { ToastHost } from '../../src/ui/components/Toast'
import { state } from '../../src/state/store'
import { addPlayer } from '../../src/domain/night'
import { emptyState } from '../../src/domain/types'

describe('Settings', () => {
  beforeEach(() => { state.value = addPlayer(emptyState, 'Ana', '') })
  afterEach(() => { cleanup(); vi.restoreAllMocks() })

  it('exporta o backup como download e marca o backup como feito', async () => {
    const createURL = vi.fn(() => 'blob:fake')
    const revokeURL = vi.fn()
    Object.assign(URL, { createObjectURL: createURL, revokeObjectURL: revokeURL })
    const clicks: HTMLAnchorElement[] = []
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) { clicks.push(this) })

    render(<Settings />)
    fireEvent.click(screen.getByRole('button', { name: 'Exportar backup' }))

    await waitFor(() => expect(createURL).toHaveBeenCalledTimes(1))
    const blob = (createURL.mock.calls[0] as unknown as [Blob])[0]
    expect(JSON.parse(await blob.text()).players[0].name).toBe('Ana')
    expect(clicks).toHaveLength(1)
    expect(clicks[0].download).toMatch(/^jj-backup-\d{4}-\d{2}-\d{2}\.json$/)
    await waitFor(() => expect(state.value.lastBackupAt).not.toBeNull())
  })

  it('exporta via navigator.share com arquivo quando suportado; só marca backup após compartilhar', async () => {
    const share = vi.fn().mockResolvedValue(undefined)
    Object.defineProperty(navigator, 'share', { value: share, configurable: true })
    Object.defineProperty(navigator, 'canShare', { value: () => true, configurable: true })
    const createURL = vi.fn(() => 'blob:fake')
    Object.assign(URL, { createObjectURL: createURL, revokeObjectURL: vi.fn() })
    render(<Settings />)
    fireEvent.click(screen.getByRole('button', { name: 'Exportar backup' }))
    await waitFor(() => expect(state.value.lastBackupAt).not.toBeNull())
    expect(share).toHaveBeenCalledTimes(1)
    const files = (share.mock.calls[0][0] as { files: File[] }).files
    expect(files[0].name).toMatch(/^jj-backup-.*\.json$/)
    expect(createURL).not.toHaveBeenCalled()
    Object.defineProperty(navigator, 'share', { value: undefined, configurable: true })
    Object.defineProperty(navigator, 'canShare', { value: undefined, configurable: true })
  })

  it('compartilhamento cancelado (AbortError) não marca backup', async () => {
    const share = vi.fn().mockRejectedValue(Object.assign(new Error('x'), { name: 'AbortError' }))
    Object.defineProperty(navigator, 'share', { value: share, configurable: true })
    Object.defineProperty(navigator, 'canShare', { value: () => true, configurable: true })
    render(<Settings />)
    fireEvent.click(screen.getByRole('button', { name: 'Exportar backup' }))
    await waitFor(() => expect(share).toHaveBeenCalled())
    await new Promise((r) => setTimeout(r, 10))
    expect(state.value.lastBackupAt).toBeNull()
    Object.defineProperty(navigator, 'share', { value: undefined, configurable: true })
    Object.defineProperty(navigator, 'canShare', { value: undefined, configurable: true })
  })

  it('download revoga a URL só depois de um atraso', async () => {
    vi.useFakeTimers()
    try {
      const revokeURL = vi.fn()
      Object.assign(URL, { createObjectURL: () => 'blob:fake', revokeObjectURL: revokeURL })
      vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
      render(<Settings />)
      fireEvent.click(screen.getByRole('button', { name: 'Exportar backup' }))
      await vi.advanceTimersByTimeAsync(0)
      expect(revokeURL).not.toHaveBeenCalled()
      await vi.advanceTimersByTimeAsync(1000)
      expect(revokeURL).toHaveBeenCalledWith('blob:fake')
    } finally {
      vi.useRealTimers()
    }
  })

  it('importa um backup válido após confirmar', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    render(<Settings />)
    const backup = JSON.stringify({ ...emptyState, players: [{ id: 'x', name: 'Zé', pix: '', archived: false }] })
    const file = new File([backup], 'b.json', { type: 'application/json' })
    fireEvent.change(screen.getByLabelText('Importar backup'), { target: { files: [file] } })
    await waitFor(() => expect(state.value.players[0].name).toBe('Zé'))
  })

  it('mostra erro e mantém os dados ao importar arquivo inválido', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    render(<><Settings /><ToastHost /></>)
    const file = new File(['isso não é json'], 'b.json', { type: 'application/json' })
    fireEvent.change(screen.getByLabelText('Importar backup'), { target: { files: [file] } })
    await waitFor(() => expect(screen.getByRole('alert').textContent).toContain('Arquivo de backup inválido'))
    expect(state.value.players[0].name).toBe('Ana')
  })

  it('não importa se o usuário cancelar a confirmação', async () => {
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false)
    render(<Settings />)
    const file = new File([JSON.stringify({ ...emptyState })], 'b.json')
    fireEvent.change(screen.getByLabelText('Importar backup'), { target: { files: [file] } })
    await waitFor(() => expect(confirm).toHaveBeenCalled())
    expect(confirm.mock.calls[0][0]).toContain('Isso substitui todos os dados atuais')
    expect(state.value.players[0].name).toBe('Ana')
  })
})
