import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import ExpensesPage from './ExpensesPage.jsx'
import { money, today } from '../../../utils/appData'

const currentMonth = today.slice(0, 7)
const [year, month] = currentMonth.split('-').map(Number)
const previousMonth = new Date(Date.UTC(year, month - 2, 1)).toISOString().slice(0, 7)
const expenses = [
  { id: 'current-1', title: 'Current groceries', amount: 100, category: 'Grocery', payment: 'UPI', date: `${currentMonth}-02`, status: 'Paid' },
  { id: 'current-2', title: 'Current lunch', amount: 200, category: 'Food', payment: 'Cash', date: `${currentMonth}-03`, status: 'Paid' },
  { id: 'previous-1', title: 'Previous rent', amount: 900, category: 'Rent', payment: 'Bank transfer', date: `${previousMonth}-15`, status: 'Paid' },
]

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

function renderPage(entry = '/expenses', items = expenses) {
  return render(
    <MemoryRouter initialEntries={[entry]}>
      <div className="content">
        <ExpensesPage
          expenses={items}
          selected={[]}
          setSelected={vi.fn()}
          onBulkDelete={vi.fn()}
          onQuickAdd={vi.fn()}
          onEdit={vi.fn()}
          onDelete={vi.fn()}
          exportCsv={vi.fn()}
        />
      </div>
    </MemoryRouter>,
  )
}

describe('ExpensesPage', () => {
  it('defaults to the current month and summarizes the selected date scope', async () => {
    const user = userEvent.setup()
    vi.stubGlobal('IntersectionObserver', class {
      observe() {}
      disconnect() {}
    })
    renderPage()

    expect(screen.getByText(`2 logged · ${money(300)} this month`)).toBeInTheDocument()
    expect(screen.getByText('Current groceries')).toBeInTheDocument()
    expect(screen.queryByText('Previous rent')).not.toBeInTheDocument()

    await user.selectOptions(screen.getAllByLabelText('Filter by date')[0], 'all')

    expect(screen.getByText(`3 logged · ${money(1200)} in this view`)).toBeInTheDocument()
    expect(screen.getByText('Previous rent')).toBeInTheDocument()
  })

  it('loads older-month expenses after the current-month entries on scroll', async () => {
    class TestIntersectionObserver {
      static instance
      constructor(callback) {
        this.callback = callback
        TestIntersectionObserver.instance = this
      }
      observe() {}
      disconnect() {}
    }
    vi.stubGlobal('IntersectionObserver', TestIntersectionObserver)

    const scrollExpenses = [
      ...Array.from({ length: 7 }, (_, index) => ({
        id: `current-${index}`,
        title: `Current expense ${index + 1}`,
        amount: 100,
        category: 'Grocery',
        payment: 'UPI',
        date: `${currentMonth}-${String(index + 1).padStart(2, '0')}`,
        status: 'Paid',
      })),
      ...Array.from({ length: 25 }, (_, index) => ({
        id: `older-${index}`,
        title: `Older expense ${index + 1}`,
        amount: 10,
        category: 'Grocery',
        payment: 'UPI',
        date: `${previousMonth}-${String(index + 1).padStart(2, '0')}`,
        status: 'Paid',
      })),
    ]
    const { container } = renderPage('/expenses', scrollExpenses)

    expect(screen.getByText(`7 logged · ${money(700)} this month`)).toBeInTheDocument()
    expect(screen.getByText('Scroll to load more expenses…')).toBeInTheDocument()
    expect(screen.queryByText('Older expense 25')).not.toBeInTheDocument()

    const scrollContainer = container.querySelector('.content')
    scrollContainer.scrollTop = 100
    fireEvent.scroll(scrollContainer)

    await act(async () => {
      TestIntersectionObserver.instance.callback([{ isIntersecting: true }])
    })

    expect(screen.getByText('Older expense 25')).toBeInTheDocument()
    expect(screen.getByText(`27 logged · ${money(900)} in this view`)).toBeInTheDocument()
  })
})
