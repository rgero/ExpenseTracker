import type { Expense, HouseholdMember } from '../../services/types.ts'
import { ExpenseActions } from './ExpenseActions.tsx'
import { formatMinor } from './expenseUtils.ts'

interface ExpenseListProps {
  expenses: Expense[]
  members: HouseholdMember[]
  deleting: boolean
  onEdit: (expense: Expense) => void
  onDelete: (expense: Expense) => void
}

const participantLabel = (expense: Expense) =>
  `${expense.expense_splits.length} participant${expense.expense_splits.length === 1 ? '' : 's'}`

const formatDate = (date: string) => new Date(`${date}T00:00:00`).toLocaleDateString()

const muted = 'text-neutral-600 dark:text-neutral-400'

export function ExpenseList({ expenses, members, deleting, onEdit, onDelete }: ExpenseListProps) {
  const payerName = (expense: Expense) =>
    members.find((member) => member.user_id === expense.paid_by)?.profile.display_name ?? 'Member'

  return (
    <>
      <ul aria-label="Recent household expenses" className="m-0 list-none p-0 sm:hidden">
        {expenses.map((expense) => (
          <li
            key={expense.id}
            className="py-4 break-words first:pt-0 last:pb-0 not-last:border-b not-last:border-black/15 dark:not-last:border-white/15"
          >
            <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,auto)] gap-4">
              <div className="min-w-0">
                <p className="font-semibold">{expense.name}</p>
                <span className={`text-xs ${muted}`}>{participantLabel(expense)}</span>
              </div>
              <p className="text-right font-bold">{formatMinor(expense.amount_minor, expense.currency)}</p>
            </div>
            <div className="mt-2 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
              <div className={`min-w-0 text-sm ${muted}`}>
                <p>{formatDate(expense.expense_date)}</p>
                <p>Paid by {payerName(expense)}</p>
              </div>
              <ExpenseActions expense={expense} deleting={deleting} onEdit={onEdit} onDelete={onDelete} />
            </div>
          </li>
        ))}
      </ul>

      <div className="hidden overflow-x-auto sm:block">
        <table aria-label="Recent household expenses" className="w-full text-sm">
          <thead>
            <tr className="border-b border-black/15 text-left dark:border-white/15">
              <th className="p-2 font-medium">Expense</th>
              <th className="p-2 font-medium">Date</th>
              <th className="p-2 font-medium">Paid by</th>
              <th className="p-2 text-right font-medium">Amount</th>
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
