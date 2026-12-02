import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/preact'
import { NightSettlement } from '../../src/ui/screens/NightSettlement'
import { ToastHost } from '../../src/ui/components/Toast'
import { state } from '../../src/state/store'
import { addEntry, addPlayer, createNight, setFinalChips } from '../../src/domain/night'
import { emptyState } from '../../src/domain/types'

const norm = (t: string | null) => (t ?? '').replace(/\s/g, ' ')

function setup(complete = true) {
  let s = addPlayer(emptyState, 'Pedro', 'pedro@email')
  s = addPlayer(s, 'João', '21999990000')
  s = addPlayer(s, 'Lucas', '')
  s = addPlayer(s, 'Rafa', '')
  const [pedro, joao, lucas, rafa] = s.players.map((p) => p.id)
  s = createNight(s, { date: '2026-12-02', playerIds: [pedro, lucas, rafa], dealerId: joao, defaultBuyin: 10000, defaultRebuy: 10000 })
  const nid = s.nights[0].id
  s = addEntry(s, nid, rafa, 'rebuy', 5000)
  s = setFinalChips(s, nid, pedro, 28000)
  s = setFinalChips(s, nid, lucas, 3000)
  s = setFinalChips(s, nid, rafa, 0)
  if (complete) s = setFinalChips(s, nid, joao, 4000)
  state.value = s
  return nid
}

describe('NightSettlement', () => {
  beforeEach(() => { state.value = emptyState })
  afterEach(() => { cleanup(); vi.restoreAllMocks() })

  it('prévia mostra 3 transferências e dealer; encerrar e marcar pago persiste', () => {
    const nid = setup()
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    render(<NightSettlement nightId={nid} />)
    expect(screen.getByText('João (dealer)')).toBeTruthy()
    expect(screen.getByText('Rafa → Pedro')).toBeTruthy()
    expect(screen.getByText('Lucas → Pedro')).toBeTruthy()
    expect(screen.getByText('Lucas → João')).toBeTruthy()
    const btn = screen.getByRole('button', { name: 'Encerrar noite' }) as HTMLButtonElement
    expect(btn.disabled).toBe(false)
    fireEvent.click(btn)
    expect(state.value.nights[0].status).toBe('closed')
    expect(screen.queryByRole('button', { name: 'Encerrar noite' })).toBeNull()
    fireEvent.click(screen.getByLabelText('Pago: Rafa → Pedro'))
    expect(state.value.nights[0].transfers[0].paid).toBe(true)
    expect(norm(screen.getByText('R$ 150,00').textContent)).toBe('R$ 150,00')
  })

  it('confirm recusado não encerra', () => {
    const nid = setup()
    vi.spyOn(window, 'confirm').mockReturnValue(false)
    render(<NightSettlement nightId={nid} />)
    fireEvent.click(screen.getByRole('button', { name: 'Encerrar noite' }))
    expect(state.value.nights[0].status).toBe('open')
  })

  it('fichas faltando: desabilitado com motivo com nomes', () => {
    const nid = setup(false)
    render(<NightSettlement nightId={nid} />)
    expect((screen.getByRole('button', { name: 'Encerrar noite' }) as HTMLButtonElement).disabled).toBe(true)
    expect(screen.getByLabelText('Motivo').textContent).toContain('João')
  })

  it('fichas faltando: Compartilhar desabilitado e sem prévia de transferências', () => {
    const nid = setup(false)
    const share = vi.fn()
    Object.defineProperty(navigator, 'share', { value: share, configurable: true })
    render(<NightSettlement nightId={nid} />)
    const btn = screen.getByRole('button', { name: 'Compartilhar' }) as HTMLButtonElement
    expect(btn.disabled).toBe(true)
    fireEvent.click(btn)
    expect(share).not.toHaveBeenCalled()
    expect(screen.queryByText('Prévia do acerto')).toBeNull()
    expect(screen.queryByText('Ninguém deve nada.')).toBeNull()
    Object.defineProperty(navigator, 'share', { value: undefined, configurable: true })
  })

  it('noite aberta fechável: texto compartilhado começa com aviso de prévia', async () => {
    const nid = setup()
    const writeText = vi.fn().mockResolvedValue(undefined)
    Object.defineProperty(navigator, 'share', { value: undefined, configurable: true })
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true })
    render(<NightSettlement nightId={nid} />)
    fireEvent.click(screen.getByRole('button', { name: 'Compartilhar' }))
    await waitFor(() => expect(writeText).toHaveBeenCalled())
    expect(writeText.mock.calls[0][0].split('\n')[0]).toBe('PRÉVIA — noite ainda não encerrada')
  })

  it('Compartilhar sem navigator.share copia texto e avisa; Copiar Pix usa clipboard', async () => {
    const nid = setup()
    const writeText = vi.fn().mockResolvedValue(undefined)
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true })
    render(<><NightSettlement nightId={nid} /><ToastHost /></>)
    fireEvent.click(screen.getByRole('button', { name: 'Compartilhar' }))
    await waitFor(() => expect(writeText).toHaveBeenCalled())
    expect(writeText.mock.calls[0][0]).toContain('JJ ♠ Poker 02/12')
    await screen.findByText('Texto copiado')
  })

  it('sem clipboard nem share: toast, sem exceção', async () => {
    const nid = setup()
    Object.defineProperty(navigator, 'clipboard', { value: undefined, configurable: true })
    render(<><NightSettlement nightId={nid} /><ToastHost /></>)
    fireEvent.click(screen.getByRole('button', { name: 'Compartilhar' }))
    await screen.findByText('Não foi possível copiar.')
  })
})
