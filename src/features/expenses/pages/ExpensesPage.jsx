import { useEffect, useMemo, useRef, useState } from 'react'
import { Download, Plus, Search, SlidersHorizontal, X } from 'lucide-react'
import { useSearchParams } from 'react-router-dom'
import { PageTitle, Category, Status, Empty } from '../../../components/PageComponents'
import { categories, categoryMeta, formatDate, money, today } from '../../../utils/appData'

const PAGE_SIZE = 20
const dateLabel = expense => expense.date
  ? formatDate(expense.date)
  : expense.dueDate ? `Due ${formatDate(expense.dueDate)}` : '—'
const SORTS = {
  date: (a, b) => (b.date || b.dueDate || '').localeCompare(a.date || a.dueDate || ''),
  amount: (a, b) => b.amount - a.amount,
  category: (a, b) => a.category.localeCompare(b.category),
}

export default function ExpensesPage({ expenses, selected, setSelected, onBulkDelete, onQuickAdd, onEdit, onDelete, exportCsv }) {
  const [params, setParams] = useSearchParams()
  const [pagination, setPagination] = useState({ key: '', count: PAGE_SIZE })
  const [scrolledFilterKey, setScrolledFilterKey] = useState(null)
  const [filtersOpen, setFiltersOpen] = useState(false)
  const loadMoreRef = useRef(null)

  const query = params.get('q') || ''
  const periodFilter = params.get('period') === 'all' ? 'all' : 'month'
  const categoryFilter = params.get('category') || 'All categories'
  const statusFilter = params.get('status') || 'All statuses'
  const sort = SORTS[params.get('sort')] ? params.get('sort') : 'date'
  const currentMonth = today.slice(0, 7)
  const paginationKey = JSON.stringify([query, periodFilter, categoryFilter, statusFilter, sort])

  const updateParam = (key, value) => {
    const next = new URLSearchParams(params)
    if (!value || value === 'All categories' || value === 'All statuses' || (key === 'sort' && value === 'date') || (key === 'period' && value === 'month')) next.delete(key)
    else next.set(key, value)
    setParams(next, { replace: true })
  }

  const filtered = useMemo(() => {
    const matchesFilters = expenses
      .filter(expense => `${expense.title} ${expense.category} ${expense.payment}`.toLowerCase().includes(query.toLowerCase()))
      .filter(expense => categoryFilter === 'All categories' || expense.category === categoryFilter)
      .filter(expense => statusFilter === 'All statuses' || expense.status === statusFilter)
    if (periodFilter === 'all') return matchesFilters.sort(SORTS[sort])

    const expenseMonth = expense => String(expense.date || expense.dueDate || '').slice(0, 7)
    const currentMonthExpenses = matchesFilters.filter(expense => expenseMonth(expense) === currentMonth).sort(SORTS[sort])
    const olderExpenses = matchesFilters
      .filter(expense => expenseMonth(expense) < currentMonth)
      .sort(SORTS[sort])
    return [...currentMonthExpenses, ...olderExpenses]
  }, [expenses, periodFilter, currentMonth, query, categoryFilter, statusFilter, sort])

  const currentMonthCount = periodFilter === 'month'
    ? filtered.filter(expense => String(expense.date || expense.dueDate || '').slice(0, 7) === currentMonth).length
    : 0
  const initialVisibleCount = periodFilter === 'month' ? currentMonthCount : Math.min(PAGE_SIZE, filtered.length)
  const visibleCount = Math.max(
    initialVisibleCount,
    pagination.key === paginationKey ? pagination.count : initialVisibleCount,
  )
  const hasMore = visibleCount < filtered.length
  const visibleExpenses = filtered.slice(0, visibleCount)
  const visibleTotal = visibleExpenses.reduce((sum, expense) => sum + expense.amount, 0)
  const allSelected = visibleExpenses.length > 0 && visibleExpenses.every(expense => selected.includes(expense.id))
  const activeFilterCount = [query, periodFilter !== 'month', categoryFilter !== 'All categories', statusFilter !== 'All statuses', sort !== 'date'].filter(Boolean).length
  const canLoadMore = periodFilter === 'all' || scrolledFilterKey === paginationKey

  useEffect(() => {
    if (periodFilter !== 'month' || !hasMore || !loadMoreRef.current) return undefined
    const scrollContainer = loadMoreRef.current.closest('.content')
    const enableOlderExpenses = () => {
      const scrollPosition = Math.max(
        Number(scrollContainer?.scrollTop) || 0,
        Number(window.scrollY) || 0,
        Number(document.documentElement.scrollTop) || 0,
      )
      if (scrollPosition > 0) {
        setScrolledFilterKey(current => current === paginationKey ? current : paginationKey)
      }
    }

    scrollContainer?.addEventListener('scroll', enableOlderExpenses, { passive: true })
    window.addEventListener('scroll', enableOlderExpenses, { passive: true })
    return () => {
      scrollContainer?.removeEventListener('scroll', enableOlderExpenses)
      window.removeEventListener('scroll', enableOlderExpenses)
    }
  }, [hasMore, paginationKey, periodFilter])

  useEffect(() => {
    if (!hasMore || !canLoadMore || !loadMoreRef.current) return undefined
    const observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) {
        setPagination(current => {
          const currentCount = Math.max(
            initialVisibleCount,
            current.key === paginationKey ? current.count : initialVisibleCount,
          )
          return {
            key: paginationKey,
            count: Math.min(currentCount + PAGE_SIZE, filtered.length),
          }
        })
      }
    }, { rootMargin: '200px' })
    observer.observe(loadMoreRef.current)
    return () => observer.disconnect()
  }, [canLoadMore, filtered.length, hasMore, initialVisibleCount, paginationKey])

  useEffect(() => {
    if (!filtersOpen) return undefined
    const closeOnEscape = event => {
      if (event.key === 'Escape') setFiltersOpen(false)
    }
    document.addEventListener('keydown', closeOnEscape)
    return () => document.removeEventListener('keydown', closeOnEscape)
  }, [filtersOpen])

  const clearFilters = () => setParams(new URLSearchParams(), { replace: true })

  return <>
    <PageTitle
      eyebrow="Every transaction"
      title="All expenses"
      subtitle={`${visibleExpenses.length} logged · ${money(visibleTotal)} ${periodFilter === 'month' && visibleCount === currentMonthCount ? 'this month' : 'in this view'}`}
      action={<button className="primary-btn page-add-button" onClick={() => onQuickAdd()}><Plus size={16} strokeWidth={2.2} aria-hidden="true" /><span>Add expense</span></button>}
    />

    <section className="card table-card">
      <div className={`toolbar${filtersOpen ? ' filters-open' : ''}`}>
        <div className="expense-search-row">
          <div className="search">
            <Search size={16} aria-hidden="true" />
            <input value={query} onChange={event => updateParam('q', event.target.value)} placeholder="Search expenses…" aria-label="Search expenses" />
          </div>
          <button className="mobile-filter-toggle" type="button" aria-label="Open expense filters" aria-expanded={filtersOpen} aria-controls="expense-filters" onClick={() => setFiltersOpen(open => !open)}>
            <SlidersHorizontal size={18} aria-hidden="true" />
            <span>Filters</span>
            {activeFilterCount > 0 && <b>{activeFilterCount}</b>}
          </button>
        </div>

        <div className="filter-chip-row" aria-label="Active filters">
          <select className="filter-select" aria-label="Filter by date" value={periodFilter} onChange={event => updateParam('period', event.target.value)}>
            <option value="month">Current month, then older on scroll</option>
            <option value="all">All time</option>
          </select>
          <select className="filter-select" aria-label="Filter by category" value={categoryFilter} onChange={event => updateParam('category', event.target.value)}>
            <option>All categories</option>
            {categories.map(category => <option key={category}>{category}</option>)}
          </select>
          <select className="filter-select" aria-label="Filter by status" value={statusFilter} onChange={event => updateParam('status', event.target.value)}>
            <option>All statuses</option>
            {['Paid', 'Due Today', 'Upcoming', 'Overdue', 'Pending'].map(status => <option key={status}>{status}</option>)}
          </select>
          <select className="filter-select" aria-label="Sort expenses" value={sort} onChange={event => updateParam('sort', event.target.value)}>
            <option value="date">Newest first</option>
            <option value="amount">Highest amount</option>
            <option value="category">Category</option>
          </select>
          {activeFilterCount > 0 && <button type="button" className="chip chip-clear" onClick={clearFilters}><X size={13} aria-hidden="true" />Clear</button>}
          <button className="outline-btn export" onClick={exportCsv}><Download size={14} aria-hidden="true" /><span>Export</span></button>
        </div>

        <div className="expense-controls-row">
          <label className="mobile-select-all">
            <input type="checkbox" aria-label="Select all visible expenses" checked={allSelected} onChange={() => setSelected(allSelected ? [] : visibleExpenses.map(expense => expense.id))} />
            <span>Select all visible expenses</span>
            <small>{visibleExpenses.length}</small>
          </label>
        </div>

        {filtersOpen && <button className="expense-filter-backdrop" type="button" aria-label="Close expense filters" onClick={() => setFiltersOpen(false)} />}
        {filtersOpen && <div className="expense-filters" id="expense-filters" role="dialog" aria-label="Expense filters">
          <div className="mobile-filter-heading">
            <strong>Filters</strong>
            <button type="button" aria-label="Close expense filters" onClick={() => setFiltersOpen(false)}><X size={20} aria-hidden="true" /></button>
          </div>
          <select aria-label="Filter by date" value={periodFilter} onChange={event => updateParam('period', event.target.value)}>
            <option value="month">Current month, then older on scroll</option>
            <option value="all">All time</option>
          </select>
          <select aria-label="Filter by category" value={categoryFilter} onChange={event => updateParam('category', event.target.value)}>
            <option>All categories</option>
            {categories.map(category => <option key={category}>{category}</option>)}
          </select>
          <select aria-label="Filter by status" value={statusFilter} onChange={event => updateParam('status', event.target.value)}>
            <option>All statuses</option>
            {['Paid', 'Due Today', 'Upcoming', 'Overdue', 'Pending'].map(status => <option key={status}>{status}</option>)}
          </select>
          <select aria-label="Sort expenses" value={sort} onChange={event => updateParam('sort', event.target.value)}>
            <option value="date">Newest first</option>
            <option value="amount">Highest amount</option>
            <option value="category">Category</option>
          </select>
          <button className="primary-btn" onClick={() => setFiltersOpen(false)}>Show {filtered.length} result{filtered.length === 1 ? '' : 's'}</button>
        </div>}

        {selected.length > 0 && <div className="bulk-bar"><span>{selected.length} selected · {money(filtered.filter(expense => selected.includes(expense.id)).reduce((sum, expense) => sum + expense.amount, 0))}</span><button onClick={onBulkDelete}>Delete selected</button></div>}

        <div className="table-wrap">
          <table>
            <thead><tr><th><input type="checkbox" aria-label="Select all visible expenses" checked={allSelected} onChange={() => setSelected(allSelected ? [] : visibleExpenses.map(expense => expense.id))} /></th><th>Expense</th><th>Category</th><th>Date</th><th>Payment</th><th>Status</th><th className="align-right">Amount</th><th>Actions</th></tr></thead>
            <tbody>{visibleExpenses.map(expense => {
              const categoryColor = categoryMeta[expense.category]?.[0] || '#94a3b8'
              return <tr key={expense.id} style={{ borderLeft: `3px solid ${categoryColor}` }}>
                <td data-label="Select"><input aria-label={`Select ${expense.title}`} type="checkbox" checked={selected.includes(expense.id)} onChange={() => setSelected(current => current.includes(expense.id) ? current.filter(id => id !== expense.id) : [...current, expense.id])} /></td>
                <td data-label="Expense">
                  <div className="table-expense">
                    <span className="expense-icon" style={{ background: `${categoryColor}1c` }}>{categoryMeta[expense.category]?.[1]}</span>
                    <span className="expense-info"><strong>{expense.title}{expense.recurring && <span className="recurring-tag">↻ Recurring</span>}</strong><small className="expense-mobile-meta"><Category value={expense.category} /><span>·</span>{dateLabel(expense)}<span>·</span><Status value={expense.status} />{expense.recurring && <span className="recurring-tag">↻ Recurring</span>}</small></span>
                  </div>
                </td>
                <td data-label="Category"><Category value={expense.category} /></td>
                <td data-label="Date">{dateLabel(expense)}</td>
                <td data-label="Payment">{expense.payment}</td>
                <td data-label="Status"><Status value={expense.status} /></td>
                <td data-label="Amount" className="align-right amount-cell">{money(expense.amount)}</td>
                <td data-label="Actions"><button type="button" className="table-action" aria-label={`Edit ${expense.title}`} onClick={() => onEdit(expense)}>Edit</button><button type="button" className="table-delete" aria-label={`Delete ${expense.title}`} onClick={() => onDelete(expense)}>×</button></td>
              </tr>
            })}</tbody>
          </table>
          {!visibleExpenses.length && <Empty text={filtered.length
            ? 'No expenses this month yet. Scroll to load older expenses or choose All time.'
            : expenses.length ? 'No expenses match these filters. Try clearing one.' : 'No expenses yet. Add your first one in two taps.'} />}
          {hasMore && <div ref={loadMoreRef} className="expenses-load-more" role="status">Scroll to load more expenses…</div>}
          {filtered.length > 0 && !hasMore && <p className="expenses-end-message" role="status">All {visibleExpenses.length} expenses shown · <strong>{money(visibleTotal)}</strong></p>}
        </div>
      </div>
    </section>
  </>
}
