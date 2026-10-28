import DeleteOutlineOutlinedIcon from '@mui/icons-material/DeleteOutlineOutlined'
import EditOutlinedIcon from '@mui/icons-material/EditOutlined'
import { Box, IconButton } from '@mui/material'
import type { Expense } from '../../services/types.ts'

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
    <Box sx={{ display: 'flex', justifyContent: 'flex-end' }}>
      <IconButton
        size="small"
        sx={{ minWidth: { xs: 44, sm: 0 }, minHeight: { xs: 44, sm: 0 } }}
        title="Edit expense"
        aria-label={`Edit ${expense.name}`}
        onClick={() => onEdit(expense)}
      >
        <EditOutlinedIcon fontSize="small" />
      </IconButton>
      <IconButton
        size="small"
        sx={{ minWidth: { xs: 44, sm: 0 }, minHeight: { xs: 44, sm: 0 } }}
        color="error"
        title="Delete expense"
        aria-label={`Delete ${expense.name}`}
        disabled={deleting}
        onClick={() => onDelete(expense)}
      >
        <DeleteOutlineOutlinedIcon fontSize="small" />
      </IconButton>
    </Box>
  )
}
