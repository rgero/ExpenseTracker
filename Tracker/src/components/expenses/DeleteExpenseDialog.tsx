import {
  Alert,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
} from '@mui/material'
import type { Expense } from '../../services/types.ts'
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
    <Dialog
      open={Boolean(expense)}
      onClose={close}
      fullWidth
      maxWidth="xs"
      aria-labelledby="delete-expense-title"
      aria-describedby="delete-expense-description"
    >
      <DialogTitle id="delete-expense-title">Delete expense?</DialogTitle>
      <DialogContent>
        <DialogContentText id="delete-expense-description" sx={{ overflowWrap: 'anywhere' }}>
          Delete "{expense?.name}"? This will remove the expense and its splits for everyone in your household. This cannot be undone.
        </DialogContentText>
        {mutation.error && <Alert severity="error" sx={{ mt: 2 }}>{mutation.error.message}</Alert>}
      </DialogContent>
      <DialogActions>
        <Button autoFocus disabled={mutation.isPending} onClick={close}>Cancel</Button>
        <Button
          variant="contained"
          color="error"
          disabled={mutation.isPending}
          onClick={() => {
            if (!expense || mutation.isPending) return
            mutation.mutate(expense.id, { onSuccess: onClose })
          }}
        >
          {mutation.isPending ? 'Deleting...' : 'Delete expense'}
        </Button>
      </DialogActions>
    </Dialog>
  )
}
