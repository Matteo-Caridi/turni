import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it } from 'vitest'
import App from './App'

beforeEach(() => {
  cleanup()
  localStorage.clear()
  delete document.documentElement.dataset.theme
})

describe('App', () => {
  it('lists the problems in the demo week', () => {
    render(<App />)
    const issues = screen.getByRole('region', { name: 'Da controllare prima di pubblicare' })
    expect(within(issues).getByText(/Marco riposa solo 10 h/)).toBeInTheDocument()
    expect(within(issues).getByText(/Elena è in ferie/)).toBeInTheDocument()
  })

  it('moves a shift with Alt and the arrow keys, and announces it', async () => {
    const user = userEvent.setup()
    render(<App />)
    const chip = screen.getAllByRole('button', { name: /Giulia Ferrero, lunedì/ })[0]
    chip.focus()
    await user.keyboard('{Alt>}{ArrowRight}{/Alt}')
    expect(screen.getByText(/^Turno spostato: Giulia, martedì/)).toBeInTheDocument()
    // Giulia already works on Tuesday morning, so the move creates an overlap.
    expect(screen.getByRole('button', { name: 'Giulia ha due turni sovrapposti.' })).toBeInTheDocument()
  })

  it('adds a shift from an empty cell', async () => {
    const user = userEvent.setup()
    render(<App />)
    await user.click(screen.getAllByRole('button', { name: /^Aggiungi turno: Luca Moretti/ })[0])
    await user.click(screen.getByRole('button', { name: 'Aggiungi turno' }))
    expect(screen.getByText(/^Turno aggiunto: Luca/)).toBeInTheDocument()
  })
})

describe('theme', () => {
  it('switches theme and remembers it', async () => {
    const user = userEvent.setup()
    const { unmount } = render(<App />)
    await user.click(screen.getByRole('button', { name: 'Passa al tema scuro' }))
    expect(document.documentElement.dataset.theme).toBe('dark')
    unmount()
    render(<App />)
    expect(screen.getByRole('button', { name: 'Passa al tema chiaro' })).toBeInTheDocument()
  })
})
