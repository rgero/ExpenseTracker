import type { Expense } from '../../services/types.ts'

export interface ExpenseFilterValues {
  search: string
  payer: string
  dateFrom: string
  dateTo: string
}

export const emptyFilters: ExpenseFilterValues = { search: '', payer: '', dateFrom: '', dateTo: '' }

export function hasActiveFilters(filters: ExpenseFilterValues) {
  return Boolean(filters.search.trim() || filters.payer || filters.dateFrom || filters.dateTo)
}

export function filterExpenses(expenses: Expense[], filters: ExpenseFilterValues) {
  const query = filters.search.trim().toLowerCase()
  return expenses.filter((expense) => {
    if (filters.payer && expense.paid_by !== filters.payer) return false
    if (filters.dateFrom && expense.expense_date < filters.dateFrom) return false
    if (filters.dateTo && expense.expense_date > filters.dateTo) return false
    if (!query) return true
    return `${expense.name} ${expense.description ?? ''}`.toLowerCase().includes(query)
  })
}

function currencyDigits(currency: string) {
  try {
    return new Intl.NumberFormat(undefined, {
      style: 'currency',
      currency,
    }).resolvedOptions().maximumFractionDigits ?? 2
  } catch {
    return 2
  }
}

export function formatMinor(amountMinor: number, currency: string) {
  const amount = amountMinor / 10 ** currencyDigits(currency)
  try {
    return new Intl.NumberFormat(undefined, {
      style: 'currency',
      currency,
    }).format(amount)
  } catch {
    return `${currency} ${amount.toFixed(currencyDigits(currency))}`
  }
}

export function calculateBalances(expenses: Expense[], currentUserId: string) {
  const balances = new Map<string, { owed: number; owes: number }>()
  for (const expense of expenses) {
    const balance = balances.get(expense.currency) ?? { owed: 0, owes: 0 }
    for (const split of expense.expense_splits) {
      if (expense.paid_by === currentUserId && split.user_id !== currentUserId) {
        balance.owed += split.share_minor
      } else if (split.user_id === currentUserId && expense.paid_by !== currentUserId) {
        balance.owes += split.share_minor
      }
    }
    balances.set(expense.currency, balance)
  }
  return balances
}
