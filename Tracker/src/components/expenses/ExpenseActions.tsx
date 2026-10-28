import type { Expense } from '../../services/types.ts'
import { IconButton } from '../ui/Button.tsx'
import { DeleteIcon, EditIcon } from '../ui/Icons.tsx'

export function ExpenseActions({
  expense,
  deleting,
  onEdit,
  onDelete,
}: {
  expense: Expense
  deleting: boolean
  onEdit: (expense: Expense) => void
  onDelete: (expense: Expense) => void
}) {
  return (
    <div className="flex justify-end">
      <IconButton title="Edit expense" aria-label={`Edit ${expense.name}`} onClick={() => onEdit(expense)}>
        <EditIcon />
      </IconButton>
      <IconButton
        tone="error"
        title="Delete expense"
        aria-label={`Delete ${expense.name}`}
        disabled={deleting}
        onClick={() => onDelete(expense)}
      >
        <DeleteIcon />
      </IconButton>
    </div>
  )
}
