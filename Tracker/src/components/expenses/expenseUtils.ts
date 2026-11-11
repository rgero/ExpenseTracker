import type { Expense, ExpenseSortField, ExpenseSortPreference, HouseholdMember } from '../../services/types.ts'

export const defaultExpenseSort: ExpenseSortPreference = {
  expense_sort_by: 'date',
  expense_sort_direction: 'desc',
}

export function nextExpenseSort(current: ExpenseSortPreference, field: ExpenseSortField): ExpenseSortPreference {
  return {
    expense_sort_by: field,
    expense_sort_direction: current.expense_sort_by === field && current.expense_sort_direction === 'asc' ? 'desc' : 'asc',
  }
}

const textOrder = new Intl.Collator('en', { sensitivity: 'base' })

export function userShareMinor(expense: Expense, userId: string): number | undefined {
  return expense.expense_splits.find((split) => split.user_id === userId)?.share_minor
}

export function sortExpenses(expenses: Expense[], members: HouseholdMember[], preference: ExpenseSortPreference, currentUserId: string) {
  const names = new Map(members.map((member) => [member.user_id, member.profile.display_name]))
  const direction = preference.expense_sort_direction === 'asc' ? 1 : -1
  const amount = (expense: Expense) => expense.amount_minor / 10 ** currencyDigits(expense.currency)
  const share = (expense: Expense) => (userShareMinor(expense, currentUserId) ?? 0) / 10 ** currencyDigits(expense.currency)

  return [...expenses].sort((first, second) => {
    let comparison: number
    switch (preference.expense_sort_by) {
      case 'name':
        comparison = textOrder.compare(first.name, second.name)
        break
      case 'payer':
        comparison = textOrder.compare(names.get(first.paid_by) ?? 'Member', names.get(second.paid_by) ?? 'Member')
        break
      case 'share':
        comparison = share(first) - share(second)
        break
      case 'amount':
        comparison = amount(first) - amount(second)
        break
      default:
        comparison = first.expense_date.localeCompare(second.expense_date)
    }
    return comparison * direction
      || second.expense_date.localeCompare(first.expense_date)
      || second.created_at.localeCompare(first.created_at)
      || first.id.localeCompare(second.id)
  })
}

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
