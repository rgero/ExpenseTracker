import {
  Box,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
  useMediaQuery,
  useTheme,
} from '@mui/material'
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

export function ExpenseList({ expenses, members, deleting, onEdit, onDelete }: ExpenseListProps) {
  const theme = useTheme()
  const isMobile = useMediaQuery(theme.breakpoints.down('sm'))
  const payerName = (expense: Expense) =>
    members.find((member) => member.user_id === expense.paid_by)?.profile.display_name ?? 'Member'

  if (isMobile) {
    return (
      <Box component="ul" aria-label="Recent household expenses" sx={{ listStyle: 'none', p: 0, m: 0 }}>
        {expenses.map((expense) => (
          <Box
            component="li"
            key={expense.id}
            sx={{
              py: 2,
              overflowWrap: 'anywhere',
              '&:not(:last-child)': { borderBottom: 1, borderColor: 'divider' },
              '&:first-of-type': { pt: 0 },
              '&:last-child': { pb: 0 },
            }}
          >
            <Box sx={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) minmax(0, auto)', gap: 2 }}>
              <Box sx={{ minWidth: 0 }}>
                <Typography sx={{ fontWeight: 600 }}>{expense.name}</Typography>
                <Typography variant="caption" color="text.secondary">{participantLabel(expense)}</Typography>
              </Box>
              <Typography sx={{ fontWeight: 700, textAlign: 'right' }}>
                {formatMinor(expense.amount_minor, expense.currency)}
              </Typography>
            </Box>
            <Box sx={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) auto', alignItems: 'center', gap: 1, mt: 1 }}>
              <Box sx={{ minWidth: 0 }}>
                <Typography variant="body2" color="text.secondary">{formatDate(expense.expense_date)}</Typography>
                <Typography variant="body2" color="text.secondary">Paid by {payerName(expense)}</Typography>
              </Box>
              <ExpenseActions expense={expense} deleting={deleting} onEdit={onEdit} onDelete={onDelete} />
            </Box>
          </Box>
        ))}
      </Box>
    )
  }

  return (
    <TableContainer sx={{ overflowX: 'auto' }}>
      <Table size="small" aria-label="Recent household expenses">
        <TableHead>
          <TableRow>
            <TableCell>Expense</TableCell>
            <TableCell>Date</TableCell>
            <TableCell>Paid by</TableCell>
            <TableCell align="right">Amount</TableCell>
            <TableCell align="right">Actions</TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {expenses.map((expense) => (
            <TableRow key={expense.id} hover>
              <TableCell>
                <Typography sx={{ fontWeight: 600 }}>{expense.name}</Typography>
                <Typography variant="caption" color="text.secondary">{participantLabel(expense)}</Typography>
              </TableCell>
              <TableCell>{formatDate(expense.expense_date)}</TableCell>
              <TableCell>{payerName(expense)}</TableCell>
              <TableCell align="right">{formatMinor(expense.amount_minor, expense.currency)}</TableCell>
              <TableCell align="right">
                <ExpenseActions expense={expense} deleting={deleting} onEdit={onEdit} onDelete={onDelete} />
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </TableContainer>
  )
}
