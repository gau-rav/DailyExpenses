import { useState } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import AppDialog from './AppDialog.jsx'

afterEach(cleanup)

function DialogHarness({ onClose }) {
  const [open, setOpen] = useState(true)
  return <>
    <button type="button">Open dialog</button>
    <AppDialog open={open} onOpenChange={next => { setOpen(next); if (!next) onClose() }} title="Confirm action">
      <button type="button">First action</button>
      <button type="button">Last action</button>
    </AppDialog>
  </>
}

describe('AppDialog accessibility', () => {
  it('traps tab focus, closes on Escape, and restores focus', async () => {
    const user = userEvent.setup()
    const onClose = vi.fn()
    render(<DialogHarness onClose={onClose} />)

    const closeButton = screen.getByRole('button', { name: 'Close' })
    const lastAction = screen.getByRole('button', { name: 'Last action' })
    expect(closeButton).toHaveFocus()

    lastAction.focus()
    await user.tab()
    expect(closeButton).toHaveFocus()

    await user.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(onClose).toHaveBeenCalledOnce()
  })
})
