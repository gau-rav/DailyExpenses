import { useState } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import TrashPage from './TrashPage.jsx'

afterEach(cleanup)

const initialDeleted = [
  { id: 'keep', title: 'Keep until retry', amount: 10, category: 'Food', date: '2026-12-01', dueDate: '2026-12-01' },
  { id: 'remove', title: 'Delete successfully', amount: 20, category: 'Bills', date: '2026-12-02', dueDate: '2026-12-02' },
]

function TrashHarness({ onPurge, notify }) {
  const [deleted, setDeleted] = useState(initialDeleted)
  const [, setExpenses] = useState([])
  return <TrashPage
    deleted={deleted}
    setDeleted={setDeleted}
    setExpenses={setExpenses}
    notify={notify}
    onRestore={vi.fn()}
    onPurge={onPurge}
  />
}

describe('TrashPage', () => {
  it('removes successfully purged items but keeps failures visible for retry', async () => {
    const user = userEvent.setup()
    const notify = vi.fn()
    const onPurge = vi.fn().mockResolvedValue({ failedIds: ['keep'], queuedIds: [] })
    render(<TrashHarness onPurge={onPurge} notify={notify} />)

    await user.click(screen.getByRole('button', { name: 'Empty trash' }))
    await user.click(screen.getByRole('button', { name: 'Delete permanently' }))

    expect(onPurge).toHaveBeenCalledWith(initialDeleted)
    expect(await screen.findByText('Keep until retry')).toBeInTheDocument()
    expect(screen.queryByText('Delete successfully')).not.toBeInTheDocument()
    expect(notify).toHaveBeenCalledWith('1 deleted; 1 could not be deleted. Try again.')
  })
})
