export const EXPENSE_CATEGORIES = [
  'Food',
  'Grocery',
  'Transport',
  'Bills',
  'Shopping',
  'Entertainment',
  'Health',
  'Rent',
  'Education',
  'Other',
]

export const EXPENSE_PAYMENTS = ['Card', 'Cash', 'UPI', 'Bank transfer']
export const EXPENSE_STATUSES = ['Pending', 'Paid', 'Due Today', 'Upcoming', 'Overdue']

const MAX_AMOUNT = 1_000_000_000
const MAX_SPLIT_PAYMENTS = 20

function isMoneyAmount(value) {
  const amount = Number(value)
  return Number.isFinite(amount)
    && amount > 0
    && amount <= MAX_AMOUNT
    && Math.abs(amount * 100 - Math.round(amount * 100)) < 0.0001
}

function isDateOnly(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const parsed = new Date(`${value}T00:00:00.000Z`)
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value
}

function validateSplit(expense) {
  const split = expense.splitExpense
  const legacyPayments = Array.isArray(expense.splitPayments) ? expense.splitPayments : null
  const payments = Array.isArray(split?.payments) ? split.payments : (legacyPayments || [])
  const enabled = split?.enabled ?? payments.length > 0

  if (typeof enabled !== 'boolean') throw new Error('Split expense enabled must be true or false')
  if (!enabled) return { enabled: false, payments: [] }
  if (!Array.isArray(payments) || payments.length === 0 || payments.length > MAX_SPLIT_PAYMENTS) {
    throw new Error(`A split expense must have between 1 and ${MAX_SPLIT_PAYMENTS} payer entries`)
  }

  let totalCents = 0
  const normalizedPayments = payments.map((payment, index) => {
    const name = String(payment?.name || '').trim()
    if (!name || name.length > 80) {
      throw new Error(`Payer ${index + 1} must have a name of 1 to 80 characters`)
    }
    if (!isMoneyAmount(payment?.amount)) {
      throw new Error(`Payer ${index + 1} amount must be greater than zero and use at most two decimal places`)
    }
    const amount = Number(payment.amount)
    totalCents += Math.round(amount * 100)
    return { name, amount }
  })

  if (totalCents > Math.round(Number(expense.amount) * 100)) {
    throw new Error('Split payment total cannot exceed the expense amount')
  }

  return { enabled: true, payments: normalizedPayments }
}

export function validateExpenseInput(expense) {
  if (!expense || typeof expense !== 'object' || Array.isArray(expense)) {
    throw new Error('Expense data is required')
  }

  const title = String(expense.title || '').trim()
  if (!title) throw new Error('Expense title is required')
  if (title.length > 120) throw new Error('Expense title must be 120 characters or fewer')
  if (!isMoneyAmount(expense.amount)) {
    throw new Error('Expense amount must be greater than zero, no more than 1,000,000,000, and use at most two decimal places')
  }
  if (!isDateOnly(expense.date) || !isDateOnly(expense.dueDate)) {
    throw new Error('Expense dates must be valid YYYY-MM-DD dates')
  }
  if (!EXPENSE_CATEGORIES.includes(expense.category)) throw new Error('Expense category is invalid')
  if (!EXPENSE_PAYMENTS.includes(expense.payment)) throw new Error('Expense payment method is invalid')
  if (!EXPENSE_STATUSES.includes(expense.status || 'Pending')) throw new Error('Expense status is invalid')
  if (expense.recurring !== undefined && typeof expense.recurring !== 'boolean') {
    throw new Error('Expense recurring flag must be true or false')
  }
  if (expense.notes !== undefined && String(expense.notes).length > 2_000) {
    throw new Error('Expense notes must be 2,000 characters or fewer')
  }

  const splitExpense = validateSplit(expense)
  return { ...expense, title, splitExpense, splitPayments: splitExpense.payments }
}
