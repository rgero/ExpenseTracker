import { describe, expect, it } from 'vitest'
import {
  calculateBalances,
  emptyFilters,
  filterExpenses,
  formatMinor,
  hasActiveFilters,
} from '../../../src/components/expenses/expenseUtils.ts'
import { makeExpense, ME, OTHER } from '../../utils/factories.ts'

describe('formatMinor', () => {
  it('formats two-decimal currencies', () => {
    expect(formatMinor(5000, 'USD')).toMatch(/50\.00/)
  })

  it('formats zero-decimal currencies without scaling', () => {
    const text = formatMinor(500, 'JPY')
    expect(text).toMatch(/500/)
    expect(text).not.toMatch(/5\.00/)
  })

  it('falls back to a plain code prefix for invalid currencies', () => {
    expect(formatMinor(1234, 'XX')).toBe('XX 12.34')
  })
})

describe('calculateBalances', () => {
  it('sums what others owe the user when the user paid', () => {
    const balances = calculateBalances([makeExpense()], ME)
    expect(balances.get('USD')).toEqual({ owed: 2500, owes: 0 })
  })

  it('sums what the user owes when someone else paid', () => {
    const balances = calculateBalances([makeExpense({ paid_by: OTHER })], ME)
    expect(balances.get('USD')).toEqual({ owed: 0, owes: 2500 })
  })

  it('keeps currencies separate', () => {
    const balances = calculateBalances(
      [makeExpense(), makeExpense({ id: 'e2', currency: 'EUR' })],
      ME,
    )
    expect([...balances.keys()].sort()).toEqual(['EUR', 'USD'])
  })

  it('ignores expenses the user is not part of', () => {
    const expense = makeExpense({
      paid_by: 'a',
      expense_splits: [{ user_id: 'b', share_minor: 100, percentage: null }],
    })
    expect(calculateBalances([expense], ME).get('USD')).toEqual({ owed: 0, owes: 0 })
  })

  it('returns an empty map with no expenses', () => {
    expect(calculateBalances([], ME).size).toBe(0)
  })
})

describe('hasActiveFilters', () => {
  it('is false for empty filters', () => {
    expect(hasActiveFilters(emptyFilters)).toBe(false)
  })

  it('treats whitespace-only search as inactive', () => {
    expect(hasActiveFilters({ ...emptyFilters, search: '   ' })).toBe(false)
  })

  it.each([
    { search: 'x' },
    { payer: ME },
    { dateFrom: '2026-01-01' },
    { dateTo: '2026-01-01' },
  ])('is true when %o is set', (patch) => {
    expect(hasActiveFilters({ ...emptyFilters, ...patch })).toBe(true)
  })
})

describe('filterExpenses', () => {
  const expenses = [
    makeExpense({ id: '1', name: 'Groceries', description: 'Weekly shop', expense_date: '2026-03-10' }),
    makeExpense({ id: '2', name: 'Rent', paid_by: OTHER, expense_date: '2026-03-15' }),
    makeExpense({ id: '3', name: 'Internet', expense_date: '2026-04-01' }),
  ]
  const ids = (list: typeof expenses) => list.map((expense) => expense.id)

  it('returns everything with no filters', () => {
    expect(ids(filterExpenses(expenses, emptyFilters))).toEqual(['1', '2', '3'])
  })

  it('matches name case-insensitively', () => {
    expect(ids(filterExpenses(expenses, { ...emptyFilters, search: 'RENT' }))).toEqual(['2'])
  })

  it('matches description', () => {
    expect(ids(filterExpenses(expenses, { ...emptyFilters, search: 'weekly' }))).toEqual(['1'])
  })

  it('trims the search text', () => {
    expect(ids(filterExpenses(expenses, { ...emptyFilters, search: '  rent ' }))).toEqual(['2'])
  })

  it('filters by payer', () => {
    expect(ids(filterExpenses(expenses, { ...emptyFilters, payer: OTHER }))).toEqual(['2'])
  })

  it('includes both date boundaries', () => {
    const result = filterExpenses(expenses, { ...emptyFilters, dateFrom: '2026-03-10', dateTo: '2026-03-15' })
    expect(ids(result)).toEqual(['1', '2'])
  })

  it('supports open-ended ranges', () => {
    expect(ids(filterExpenses(expenses, { ...emptyFilters, dateFrom: '2026-03-16' }))).toEqual(['3'])
    expect(ids(filterExpenses(expenses, { ...emptyFilters, dateTo: '2026-03-09' }))).toEqual([])
  })

  it('combines filters with AND', () => {
    const result = filterExpenses(expenses, { search: 'rent', payer: ME, dateFrom: '', dateTo: '' })
    expect(result).toEqual([])
  })
})
