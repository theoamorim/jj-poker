import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/preact'
import { Players } from '../../src/ui/screens/Players'
import { state } from '../../src/state/store'
import { emptyState } from '../../src/domain/types'

function add(name: string, pix: string) {
  fireEvent.input(screen.getByLabelText('Nome'), { target: { value: name } })
  fireEvent.input(screen.getByLabelText('Pix'), { target: { value: pix } })
  fireEvent.click(screen.getByRole('button', { name: 'Adicionar' }))
}

describe('Players', () => {
  beforeEach(() => { state.value = emptyState })
  afterEach(cleanup)

  it('adiciona jogador com Pix e mostra na lista', () => {
    render(<Players />)
    add('Pedro', 'pedro@pix.com')
    expect(screen.getByText('Pedro')).toBeTruthy()
    expect(screen.getByText('pedro@pix.com')).toBeTruthy()
    expect(state.value.players).toHaveLength(1)
  })

  it('mostra erro ao adicionar nome duplicado', () => {
    render(<Players />)
    add('Pedro', '')
    add('pedro', '')
    expect(screen.getByRole('alert').textContent).toContain('Já existe um jogador')
    expect(state.value.players).toHaveLength(1)
  })

  it('arquiva e move para Arquivados', () => {
    render(<Players />)
    add('Pedro', '')
    fireEvent.click(screen.getByRole('button', { name: 'Arquivar Pedro' }))
    const arch = screen.getByRole('region', { name: 'Arquivados' })
    expect(within(arch).getByText('Pedro')).toBeTruthy()
    expect(state.value.players[0].archived).toBe(true)
    fireEvent.click(screen.getByRole('button', { name: 'Desarquivar Pedro' }))
    expect(state.value.players[0].archived).toBe(false)
  })

  it('edita nome e Pix', () => {
    render(<Players />)
    add('Pedro', '')
    fireEvent.click(screen.getByRole('button', { name: 'Editar Pedro' }))
    fireEvent.input(screen.getByLabelText('Nome do jogador'), { target: { value: 'Pedrão' } })
    fireEvent.input(screen.getByLabelText('Pix do jogador'), { target: { value: '123' } })
    fireEvent.click(screen.getByRole('button', { name: 'Salvar' }))
    expect(state.value.players[0]).toMatchObject({ name: 'Pedrão', pix: '123' })
  })
})
