import type { Expense } from '../../services/types.ts'
import { Alert } from '../ui/Alert.tsx'
import { Button } from '../ui/Button.tsx'
import { Modal } from '../ui/Modal.tsx'
import { useDeleteExpense } from './hooks/useExpenses.ts'

export function DeleteExpenseDialog({
  householdId,
  expense,
  onClose,
}: {
  householdId: string
  expense: Expense | undefined
  onClose: () => void
}) {
  const mutation = useDeleteExpense(householdId)

  const close = () => {
    if (mutation.isPending) return
    mutation.reset()
    onClose()
  }

  return (
    <Modal
      open={Boolean(expense)}
      title="Delete expense?"
      onClose={close}
      actions={
        <>
          <Button size="sm" className="min-h-9 sm:px-4 sm:py-2 sm:text-base" autoFocus disabled={mutation.isPending} onClick={close}>Cancel</Button>
          <Button
            size="sm"
            className="min-h-9 sm:px-4 sm:py-2 sm:text-base"
            variant="contained"
            tone="error"
            disabled={mutation.isPending}
            onClick={() => {
              if (!expense || mutation.isPending) return
              mutation.mutate(expense.id, { onSuccess: onClose })
            }}
          >
            {mutation.isPending ? 'Deleting...' : 'Delete expense'}
          </Button>
        </>
      }
    >
      <p className="break-words text-neutral-600 dark:text-neutral-400">
        Delete "{expense?.name}"? This will remove the expense and its splits for everyone in your household. This cannot be undone.
      </p>
      {mutation.error && <Alert severity="error">{mutation.error.message}</Alert>}
    </Modal>
  )
}
