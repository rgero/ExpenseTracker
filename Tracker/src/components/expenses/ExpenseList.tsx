import type { Expense, ExpenseSortPreference, HouseholdMember } from '../../services/types.ts'
import { ExpenseActions } from './ExpenseActions.tsx'
import { defaultExpenseSort, formatMinor, nextExpenseSort, userShareMinor } from './expenseUtils.ts'
import { BackIcon, SortIcon } from '../ui/Icons.tsx'

interface ExpenseListProps {
  expenses: Expense[]
  members: HouseholdMember[]
  currentUserId: string
  deleting: boolean
  onEdit: (expense: Expense) => void
  onDelete: (expense: Expense) => void
  sort?: ExpenseSortPreference
  onSortChange?: (preference: ExpenseSortPreference) => void
  sortDisabled?: boolean
}

const columns = [
  { field: 'name', label: 'Expense' },
  { field: 'date', label: 'Date' },
  { field: 'payer', label: 'Paid by' },
  { field: 'share', label: 'Your share' },
  { field: 'amount', label: 'Amount' },
] as const

const participantLabel = (expense: Expense) =>
  `${expense.expense_splits.length} participant${expense.expense_splits.length === 1 ? '' : 's'}`

const formatDate = (date: string) => new Date(`${date}T00:00:00`).toLocaleDateString()

const muted = 'text-neutral-600 dark:text-neutral-400'

export function ExpenseList({ expenses, members, currentUserId, deleting, onEdit, onDelete, sort = defaultExpenseSort, onSortChange, sortDisabled = false }: ExpenseListProps) {
  const payerName = (expense: Expense) =>
    members.find((member) => member.user_id === expense.paid_by)?.profile.display_name ?? 'Member'
  const shareLabel = (expense: Expense) => {
    const share = userShareMinor(expense, currentUserId)
    return share === undefined ? '-' : formatMinor(share, expense.currency)
  }
  const disabled = sortDisabled || !onSortChange
  const reverseLabel = `Sort ${sort.expense_sort_direction === 'asc' ? 'descending' : 'ascending'}`
  const arrowClass = `size-4 shrink-0 ${sort.expense_sort_direction === 'asc' ? 'rotate-90' : '-rotate-90'}`

  return (
    <>
      <div className="mb-4 flex items-center gap-2 sm:hidden">
        <select
          aria-label="Sort expenses by"
          value={sort.expense_sort_by}
          disabled={disabled}
          onChange={(event) => {
            const column = columns.find(({ field }) => field === event.target.value)
            if (column && column.field !== sort.expense_sort_by) onSortChange?.(nextExpenseSort(sort, column.field))
          }}
          className="h-[42px] min-w-0 flex-1 rounded-md border border-black/20 bg-transparent px-3 text-sm disabled:opacity-50 dark:border-white/20 dark:bg-neutral-900"
        >
          {columns.map(({ field, label }) => <option key={field} value={field}>{label}</option>)}
        </select>
        <button
          type="button"
          title={reverseLabel}
          aria-label={reverseLabel}
          disabled={disabled}
          onClick={() => onSortChange?.(nextExpenseSort(sort, sort.expense_sort_by))}
          className="inline-flex size-[42px] shrink-0 items-center justify-center rounded-md hover:bg-black/5 focus-visible:outline-2 focus-visible:outline-emerald-600 disabled:opacity-50 dark:hover:bg-white/10"
        >
          <BackIcon className={arrowClass} />
        </button>
      </div>
      <ul aria-label="Household expenses" className="m-0 list-none p-0 sm:hidden">
        {expenses.map((expense) => (
          <li
            key={expense.id}
            className="relative py-4 break-words first:pt-0 last:pb-0 not-last:border-b not-last:border-black/15 dark:not-last:border-white/15"
          >
            <button
              type="button"
              aria-label={`Edit ${expense.name}`}
              aria-haspopup="dialog"
              onClick={() => onEdit(expense)}
              className="absolute inset-0 w-full touch-pan-y rounded-sm focus-visible:outline-2 focus-visible:outline-emerald-600 active:bg-black/5 dark:active:bg-white/10"
            />
            <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,auto)] gap-4">
              <div className="min-w-0">
                <p className="font-semibold">{expense.name}</p>
                <span className={`text-xs ${muted}`}>{participantLabel(expense)}</span>
              </div>
              <div className="text-right tabular-nums">
                <p className="font-bold">{formatMinor(expense.amount_minor, expense.currency)}</p>
                <p className={`text-sm ${muted}`}>
                  <span className="sr-only">Your share: </span>{shareLabel(expense)}
                </p>
              </div>
            </div>
            <div className={`mt-2 min-w-0 text-sm ${muted}`}>
              <p>{formatDate(expense.expense_date)}</p>
              <p>Paid by {payerName(expense)}</p>
            </div>
          </li>
        ))}
      </ul>

      <div className="hidden overflow-x-auto sm:block">
        <table aria-label="Household expenses" className="w-full text-sm">
          <thead>
            <tr className="border-b border-black/15 text-left dark:border-white/15">
              {columns.map(({ field, label }) => {
                const active = sort.expense_sort_by === field
                const next = nextExpenseSort(sort, field)
                const title = `Sort by ${label} ${next.expense_sort_direction === 'asc' ? 'ascending' : 'descending'}`
                return (
                  <th key={field} scope="col" aria-sort={active ? (sort.expense_sort_direction === 'asc' ? 'ascending' : 'descending') : undefined} className={`p-2 font-medium ${field === 'amount' || field === 'share' ? 'text-right' : ''}`}>
                    <button
                      type="button"
                      title={title}
                      aria-label={title}
                      disabled={disabled}
                      onClick={() => onSortChange?.(next)}
                      className="inline-flex min-h-9 items-center gap-1 whitespace-nowrap rounded-sm hover:text-emerald-700 focus-visible:outline-2 focus-visible:outline-emerald-600 disabled:opacity-50 dark:hover:text-emerald-400"
                    >
                      {label}
                      {active ? <BackIcon className={arrowClass} /> : <SortIcon className="size-4 shrink-0 opacity-40" />}
                    </button>
                  </th>
                )
              })}
              <th className="p-2 text-right font-medium">Actions</th>
            </tr>
          </thead>
          <tbody>
            {expenses.map((expense) => (
              <tr key={expense.id} className="border-b border-black/10 hover:bg-black/5 dark:border-white/10 dark:hover:bg-white/5">
                <td className="p-2">
                  <p className="font-semibold">{expense.name}</p>
                  <span className={`text-xs ${muted}`}>{participantLabel(expense)}</span>
                </td>
                <td className="p-2">{formatDate(expense.expense_date)}</td>
                <td className="p-2">{payerName(expense)}</td>
                <td className="p-2 text-right">{shareLabel(expense)}</td>
                <td className="p-2 text-right">{formatMinor(expense.amount_minor, expense.currency)}</td>
                <td className="p-2 text-right">
                  <ExpenseActions expense={expense} deleting={deleting} onEdit={onEdit} onDelete={onDelete} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  )
}
