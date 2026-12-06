import { useRef, useState } from 'react'
import { Check, Plus, X } from 'lucide-react'
import { categories, today, money } from '../../utils/appData'
import { currencySymbol, fromINRInput, toINR } from '../../utils/currency'
import useDialogAccessibility from '../../hooks/useDialogAccessibility.js'

const getInitialData = (item, defaultDate) => {
  const rawPayments = Array.isArray(item?.splitPayments)
    ? item.splitPayments
    : (Array.isArray(item?.splitExpense?.payments) ? item.splitExpense.payments : [])

  const payments = rawPayments.map(p => ({
    name: p?.name || '',
    amount: p?.amount !== undefined && p?.amount !== null ? p.amount : ''
  }))

  const isEnabled = Boolean(item?.splitExpense?.enabled ?? (payments.length > 0))

  return {
    id: item?.id,
    title: item?.title || '',
    amount: item?.amount !== undefined && item?.amount !== null ? item.amount : '',
    category: item?.category || 'Grocery',
    payment: item?.payment || 'Card',
    date: item?.date ? String(item.date).slice(0, 10) : (defaultDate || today),
    dueDate: (item?.dueDate || item?.date || defaultDate || today).slice(0, 10),
    notes: item?.notes || '',
    recurring: item?.recurring === true || String(item?.recurring).toLowerCase() === 'true',
    status: item?.status || 'Paid',
    splitExpense: {
      enabled: isEnabled,
      payments: payments.length > 0 ? payments : (isEnabled ? [{ name: '', amount: '' }] : [])
    }
  }
}

export default function ExpenseModal({ expense, defaultDate, onClose, onSave }) {
  const [data, setData] = useState(() => getInitialData(expense, defaultDate))
  const [errors, setErrors] = useState({})
  const dialogRef = useRef(null)
  useDialogAccessibility(dialogRef, true, onClose)

  const update = (k, v) => setData(prev => ({ ...prev, [k]: v }))

  const submit = e => {
    e.preventDefault()
    const next = {}
    if (!String(data.title || '').trim()) next.title = 'Enter a title'
    if (!data.amount || Number(data.amount) <= 0 || Number(data.amount) > 1_000_000_000) next.amount = 'Enter an amount between 0.01 and 1,000,000,000'
    if (!data.dueDate) next.dueDate = 'Choose a due date'

    const isSplit = Boolean(data.splitExpense?.enabled)
    const validPayments = isSplit
      ? (data.splitExpense.payments || []).map(p => ({
          name: String(p.name || '').trim(),
          amount: Number(p.amount || 0)
        })).filter(p => p.name || p.amount > 0)
      : []
    if (isSplit) {
      if (!validPayments.length) next.splitExpense = 'Add at least one payer and amount'
      if (validPayments.some(payment => !payment.name || payment.name.length > 80 || !Number.isFinite(payment.amount) || payment.amount <= 0)) {
        next.splitExpense = 'Each payer needs a name (80 characters max) and an amount greater than zero'
      } else {
        const allocatedCents = validPayments.reduce((total, payment) => total + Math.round(payment.amount * 100), 0)
        const expenseCents = Math.round(Number(data.amount) * 100)
        if (allocatedCents > expenseCents) next.splitExpense = 'Payer amounts cannot exceed the expense total'
      }
    }
    if (Object.keys(next).length) return setErrors(next)

    const submitData = {
      ...data,
      title: String(data.title).trim(),
      amount: Number(data.amount),
      status: data.status || 'Paid',
      dueDate: data.dueDate || data.date || today,
      splitExpense: {
        enabled: isSplit,
        payments: validPayments
      },
      splitPayments: validPayments
    }

    onSave(submitData)
  }

  const paymentOptions = ['Card', 'Cash', 'UPI', 'Bank transfer']
  const statusOptions = ['Pending', 'Paid', 'Due Today', 'Upcoming', 'Overdue']

  return (
    <div className="modal-backdrop">
      <form ref={dialogRef} noValidate tabIndex={-1} className="modal" role="dialog" aria-modal="true" aria-labelledby="expense-modal-title" onSubmit={submit}>
        <div className="modal-head">
          <div>
            <div className="eyebrow">{expense ? 'Update transaction' : 'New transaction'}</div>
            <h2 id="expense-modal-title">{expense ? 'Edit expense' : 'Add expense'}</h2>
          </div>
          <button type="button" className="close" aria-label="Close" onClick={onClose}><X size={20} aria-hidden="true" /></button>
        </div>

        <div className="form-grid">
          <label className="full-field">
            Title
            <input
              autoFocus
              value={data.title}
              onChange={e => update('title', e.target.value)}
              placeholder="e.g. Weekly groceries"
            />
            {errors.title && <em>{errors.title}</em>}
          </label>

          <label>
            Amount
            <div className="input-prefix">
              <span>{currencySymbol()}</span>
              <input
                type="number"
                min="0.01"
                max="1000000000"
                step="0.01"
                value={fromINRInput(data.amount)}
                onChange={e => update('amount', toINR(e.target.value))}
                placeholder="0.00"
              />
            </div>
            {errors.amount && <em>{errors.amount}</em>}
          </label>

          <label>
            Category
            <select
              value={data.category}
              onChange={e => update('category', e.target.value)}
            >
              {categories.map(c => <option key={c}>{c}</option>)}
            </select>
          </label>

          <label>
            Payment method
            <select
              value={data.payment}
              onChange={e => update('payment', e.target.value)}
            >
              {paymentOptions.map(s => <option key={s}>{s}</option>)}
            </select>
          </label>

          <label>
            Status
            <select
              value={data.status}
              onChange={e => update('status', e.target.value)}
            >
              {statusOptions.map(s => <option key={s}>{s}</option>)}
            </select>
          </label>

          <label>
            Date
            <input
              type="date"
              value={data.date}
              onChange={e => update('date', e.target.value)}
            />
          </label>

          <label>
            Due date
            <input
              type="date"
              value={data.dueDate}
              onChange={e => update('dueDate', e.target.value)}
            />
            {errors.dueDate && <em>{errors.dueDate}</em>}
          </label>

          <label className="full-field">
            Notes
            <textarea
              value={data.notes}
              onChange={e => update('notes', e.target.value)}
              placeholder="Add a note (optional)"
              maxLength={2000}
            />
          </label>

          <label className="check-label full-field">
            <input
              type="checkbox"
              checked={data.recurring}
              onChange={e => update('recurring', e.target.checked)}
            />
            This is a recurring expense
          </label>
          <small className="full-field">This marks the expense as recurring for reference; future transactions are not generated automatically.</small>

          <div className="full-field split-section-wrap" style={{ borderTop: '1px solid var(--border)', paddingTop: '14px', marginTop: '4px' }}>
            <label className="check-label">
              <input
                type="checkbox"
                checked={Boolean(data.splitExpense?.enabled)}
                onChange={e => {
                  const enabled = e.target.checked
                  const currentPayments = data.splitExpense?.payments || []
                  const payments = enabled && currentPayments.length === 0 ? [{ name: '', amount: '' }] : currentPayments
                  update('splitExpense', { enabled, payments })
                }}
              />
              Split this expense among multiple payers
            </label>

            {data.splitExpense?.enabled && (
              <div className="split-payments" style={{ marginTop: '12px' }}>
                <small>Add each payer's share</small>
                {errors.splitExpense && <em role="alert">{errors.splitExpense}</em>}
                {(data.splitExpense.payments || []).map((payment, idx) => (
                  <div key={idx} className="split-payment-row">
                    <input
                      type="text"
                      placeholder="Payer name"
                      maxLength={80}
                      value={payment.name}
                      onChange={e => {
                        const newPayments = [...data.splitExpense.payments]
                        newPayments[idx] = { ...payment, name: e.target.value }
                        update('splitExpense', { ...data.splitExpense, payments: newPayments })
                      }}
                    />
                    <div className="input-prefix">
                      <span>{currencySymbol()}</span>
                      <input
                        type="number"
                        step="0.01"
                        placeholder="Amount"
                        value={fromINRInput(payment.amount)}
                        onChange={e => {
                          const newPayments = [...data.splitExpense.payments]
                          newPayments[idx] = { ...payment, amount: toINR(e.target.value) }
                          update('splitExpense', { ...data.splitExpense, payments: newPayments })
                        }}
                      />
                    </div>
                    <button
                      type="button"
                      className="remove-btn"
                      aria-label="Remove payer"
                      onClick={() => {
                        const newPayments = data.splitExpense.payments.filter((_, i) => i !== idx)
                        update('splitExpense', { ...data.splitExpense, payments: newPayments })
                      }}
                    >
                      <X size={14} aria-hidden="true" />
                    </button>
                  </div>
                ))}
                <button
                  type="button"
                  className="add-split-btn"
                  onClick={() => update('splitExpense', {
                    ...data.splitExpense,
                    payments: [...(data.splitExpense.payments || []), { name: '', amount: '' }]
                  })}
                >
                  <Plus size={14} aria-hidden="true" />
                  <span>Add payer</span>
                </button>
                {/* Split payment summary */}
                {(() => {
                  const allocatedCents = (data.splitExpense.payments || []).reduce(
                    (sum, payment) => sum + Math.round((Number(payment.amount) || 0) * 100),
                    0,
                  )
                  const remainingCents = Math.round((Number(data.amount) || 0) * 100) - allocatedCents
                  return (
                    <div className="split-summary">
                      <div className="split-row">
                        <span>Total split amount</span>
                        <strong>{money(allocatedCents / 100)}</strong>
                      </div>
                      <div className={`split-row ${remainingCents <= 0 ? 'success' : ''}`}>
                        <span>{remainingCents <= 0 ? 'Fully allocated' : 'Remaining'}</span>
                        <strong>{money(Math.max(0, remainingCents) / 100)}</strong>
                      </div>
                    </div>
                  )
                })()}
              </div>
            )}
          </div>
        </div>

        <div className="modal-actions">
          <button type="button" className="outline-btn" onClick={onClose}>Cancel</button>
          <button type="submit" className="primary-btn" style={{ padding: '10px 20px', gap: '6px' }}>
            <Check size={16} aria-hidden="true" />
            <span>Save</span>
          </button>
        </div>
      </form>
    </div>
  )
}
