import { describe, expect, it } from 'vitest'
import { validateExpenseInput } from './expenseRules.js'

const validExpense = {
  title: 'Dinner',
  amount: 100,
  category: 'Food',
  payment: 'UPI',
  status: 'Paid',
  date: '2026-12-06',
  dueDate: '2026-12-06',
}

describe('validateExpenseInput', () => {
  it('accepts a valid expense and normalizes payer allocations', () => {
    expect(validateExpenseInput({
      ...validExpense,
      splitExpense: { enabled: true, payments: [{ name: ' Ada ', amount: '40.25' }] },
    })).toMatchObject({
      title: 'Dinner',
      splitExpense: { enabled: true, payments: [{ name: 'Ada', amount: 40.25 }] },
      splitPayments: [{ name: 'Ada', amount: 40.25 }],
    })
  })

  it.each([
    ['category', { category: 'Crypto' }, /category is invalid/],
    ['payment method', { payment: 'Wire' }, /payment method is invalid/],
    ['status', { status: 'Refunded' }, /status is invalid/],
    ['invalid calendar date', { date: '2026-02-30' }, /valid YYYY-MM-DD/],
    ['fractional cents', { amount: 1.001 }, /at most two decimal places/],
    ['non-boolean recurrence flag', { recurring: 'false' }, /recurring flag/],
  ])('rejects invalid %s', (_label, changes, message) => {
    expect(() => validateExpenseInput({ ...validExpense, ...changes })).toThrow(message)
  })

  it('rejects split allocations with incomplete payer fields', () => {
    expect(() => validateExpenseInput({
      ...validExpense,
      splitExpense: { enabled: true, payments: [{ name: '', amount: 25 }] },
    })).toThrow(/Payer 1 must have a name/)
  })

  it('rejects split allocations above the expense total using cents', () => {
    expect(() => validateExpenseInput({
      ...validExpense,
      amount: 10,
      splitExpense: { enabled: true, payments: [{ name: 'Ada', amount: 6 }, { name: 'Lin', amount: 4.01 }] },
    })).toThrow(/cannot exceed/)
  })

  it('allows unallocated remainder and disables stale payer rows when split is off', () => {
    expect(validateExpenseInput({
      ...validExpense,
      splitExpense: { enabled: true, payments: [{ name: 'Ada', amount: 40 }] },
    }).splitExpense.payments).toHaveLength(1)
    expect(validateExpenseInput({
      ...validExpense,
      splitExpense: { enabled: false, payments: [{ name: 'Ada', amount: 40 }] },
    }).splitExpense).toEqual({ enabled: false, payments: [] })
  })
})
