import { describe, expect, it } from 'vitest'
import {
  calculateBalances,
  emptyFilters,
  filterExpenses,
  formatMinor,
  hasActiveFilters,
  defaultExpenseSort,
  nextExpenseSort,
  sortExpenses,
  userShareMinor,
} from '../../../src/components/expenses/expenseUtils.ts'
import { defaultMembers, makeExpense, ME, OTHER } from '../../utils/factories.ts'

describe('expense sorting', () => {
  const expenses = [
    makeExpense({
      id: 'a',
      name: 'Zoo',
      paid_by: OTHER,
      expense_date: '2026-01-01',
      amount_minor: 9000,
      expense_splits: [
        { user_id: ME, share_minor: 8000, percentage: null },
        { user_id: OTHER, share_minor: 1000, percentage: null },
      ],
    }),
    makeExpense({
      id: 'b',
      name: 'apple',
      expense_date: '2026-02-01',
      amount_minor: 100000,
      expense_splits: [
        { user_id: ME, share_minor: 10000, percentage: null },
        { user_id: OTHER, share_minor: 90000, percentage: null },
      ],
    }),
  ]

  it.each([
    ['name', ['b', 'a']],
    ['date', ['a', 'b']],
    ['payer', ['b', 'a']],
    ['share', ['a', 'b']],
    ['amount', ['a', 'b']],
  ] as const)('sorts %s in both directions without mutating input', (field, expected) => {
    for (const direction of ['asc', 'desc'] as const) {
      const sorted = sortExpenses(expenses, defaultMembers(), { expense_sort_by: field, expense_sort_direction: direction }, ME)
      expect(sorted.map((expense) => expense.id)).toEqual(direction === 'asc' ? expected : [...expected].reverse())
      expect(sorted).not.toBe(expenses)
      expect(expenses.map((expense) => expense.id)).toEqual(['a', 'b'])
    }
  })

  it('compares universal three-decimal storage without converting currencies', () => {
    const mixed = [
      makeExpense({ id: 'usd', amount_minor: 100000, currency: 'USD' }),
      makeExpense({ id: 'jpy', amount_minor: 500000, currency: 'JPY' }),
      makeExpense({ id: 'kwd', amount_minor: 2000, currency: 'KWD' }),
    ]
    expect(sortExpenses(mixed, [], { expense_sort_by: 'amount', expense_sort_direction: 'asc' }, ME).map((expense) => expense.id))
      .toEqual(['kwd', 'usd', 'jpy'])
  })

  it('sorts missing shares as zero when the user is not a participant', () => {
    const mixed = [
      makeExpense({ id: 'mine', expense_splits: [{ user_id: ME, share_minor: 2500, percentage: null }] }),
      makeExpense({ id: 'not-mine', expense_splits: [{ user_id: OTHER, share_minor: 9000, percentage: null }] }),
    ]
    expect(sortExpenses(mixed, [], { expense_sort_by: 'share', expense_sort_direction: 'asc' }, ME).map((expense) => expense.id))
      .toEqual(['not-mine', 'mine'])
  })

  it('compares names case-insensitively and uses deterministic date, creation and ID ties', () => {
    const tied = [
      makeExpense({ id: 'b', name: 'APPLE', created_at: '2026-01-01' }),
      makeExpense({ id: 'a', name: 'apple', created_at: '2026-01-01' }),
      makeExpense({ id: 'c', name: 'Apple', created_at: '2026-02-01' }),
      makeExpense({ id: 'd', name: 'apple', expense_date: '2026-04-01' }),
    ]
    for (const direction of ['asc', 'desc'] as const) {
      expect(sortExpenses(tied, [], { expense_sort_by: 'name', expense_sort_direction: direction }, ME).map((expense) => expense.id))
        .toEqual(['d', 'c', 'a', 'b'])
    }
  })

  it('uses the displayed fallback for an unknown payer and supports empty input', () => {
    const missing = makeExpense({ id: 'missing', paid_by: 'unknown' })
    expect(sortExpenses([expenses[0], missing], defaultMembers(), { expense_sort_by: 'payer', expense_sort_direction: 'asc' }, ME)[0].id)
      .toBe('missing')
    expect(sortExpenses([], [], defaultExpenseSort, ME)).toEqual([])
  })

  it('defaults to newest first, toggles the active field and starts a new field ascending', () => {
    expect(defaultExpenseSort).toEqual({ expense_sort_by: 'date', expense_sort_direction: 'desc' })
    const ascending = nextExpenseSort(defaultExpenseSort, 'date')
    expect(ascending.expense_sort_direction).toBe('asc')
    expect(nextExpenseSort(ascending, 'date')).toEqual(defaultExpenseSort)
    expect(nextExpenseSort(defaultExpenseSort, 'amount')).toEqual({ expense_sort_by: 'amount', expense_sort_direction: 'asc' })
  })
})

describe('userShareMinor', () => {
  it('returns the share for a participant', () => {
    expect(userShareMinor(makeExpense(), ME)).toBe(25000)
  })

  it('returns undefined for a non-participant', () => {
    expect(userShareMinor(makeExpense({ expense_splits: [{ user_id: OTHER, share_minor: 5000, percentage: null }] }), ME)).toBeUndefined()
  })
})

describe('formatMinor', () => {
  it('formats two-decimal currencies', () => {
    expect(formatMinor(50000, 'USD')).toMatch(/50\.00/)
  })

  it('formats zero-decimal currencies without scaling', () => {
    const text = formatMinor(500000, 'JPY')
    expect(text).toMatch(/500/)
    expect(text).not.toMatch(/5\.00/)
  })

  it('falls back to a plain code prefix for invalid currencies', () => {
    expect(formatMinor(12340, 'XX')).toBe('XX 12.34')
  })
})

describe('calculateBalances', () => {
  it('sums what others owe the user when the user paid', () => {
    const balances = calculateBalances([makeExpense()], ME)
    expect(balances.get('USD')).toEqual({ owed: 25000, owes: 0 })
  })

  it('sums what the user owes when someone else paid', () => {
    const balances = calculateBalances([makeExpense({ paid_by: OTHER })], ME)
    expect(balances.get('USD')).toEqual({ owed: 0, owes: 25000 })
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
