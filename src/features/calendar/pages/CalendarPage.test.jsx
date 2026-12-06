import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import CalendarPage from './CalendarPage.jsx'

const renderCalendar = (overrides = {}) => render(
  <CalendarPage
    month={new Date(2026, 11, 1)}
    setMonth={vi.fn()}
    expenses={[]}
    today="2026-12-06"
    onAdd={vi.fn()}
    onAddForDate={vi.fn()}
    budgets={{ daily: 0 }}
    {...overrides}
  />,
)

describe('CalendarPage', () => {
  it('adds an expense with the selected calendar day', async () => {
    const user = userEvent.setup()
    const onAddForDate = vi.fn()
    renderCalendar({ onAddForDate })

    await user.click(screen.getByRole('button', { name: 'Add expense on Thursday, 10 December 2026' }))

    expect(onAddForDate).toHaveBeenCalledWith('2026-12-10')
  })

  it('keeps expense-day details accessible alongside the add action', async () => {
    const user = userEvent.setup()
    renderCalendar({
      expenses: [{
        id: 'expense-1',
        title: 'Lunch',
        amount: 250,
        category: 'Food',
        date: '2026-12-06',
        status: 'Paid',
        payment: 'UPI',
      }],
    })

    await user.click(screen.getByRole('button', { name: 'View 1 item on Sunday, 6 December 2026' }))
    expect(screen.getByRole('dialog')).toBeVisible()

    await user.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })
})
