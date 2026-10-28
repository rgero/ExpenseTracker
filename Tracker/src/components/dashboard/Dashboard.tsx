import AddOutlinedIcon from '@mui/icons-material/AddOutlined'
import DeleteOutlineOutlinedIcon from '@mui/icons-material/DeleteOutlineOutlined'
import EditOutlinedIcon from '@mui/icons-material/EditOutlined'
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  IconButton,
  MenuItem,
  Paper,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Typography,
  useMediaQuery,
  useTheme,
} from '@mui/material'
import { useState } from 'react'
import { useAuth } from '../../context/AuthStore.ts'
import { AppHeader } from '../app/AppHeader.tsx'
import { useMyProfile } from '../profile/hooks/useProfile.ts'
import { useDeleteExpense, useExpenses } from '../expenses/hooks/useExpenses.ts'
import { ExpenseDialog } from '../expenses/ExpenseDialog.tsx'
import { HouseholdSetup } from '../households/HouseholdSetup.tsx'
import { HouseholdInvite } from '../households/HouseholdInvite.tsx'
import {
  useHouseholdMembers,
  useMyHousehold,
} from '../households/hooks/useHousehold.ts'
import type { Expense } from '../../services/types.ts'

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

function formatMinor(amountMinor: number, currency: string) {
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

function calculateBalances(expenses: Expense[], currentUserId: string) {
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

function BalanceCard({
  label,
  amounts,
}: {
  label: string
  amounts: { currency: string; amount: number }[]
}) {
  return (
    <Paper variant="outlined" sx={{ p: 2.5, borderRadius: 2 }}>
      <Typography color="text.secondary" variant="body2">{label}</Typography>
      {amounts.length ? amounts.map(({ currency, amount }) => (
        <Typography key={currency} variant="h6" sx={{ fontWeight: 700, mt: 1 }}>
          {formatMinor(amount, currency)} <Typography component="span" variant="caption" color="text.secondary">{currency}</Typography>
        </Typography>
      )) : (
        <Typography variant="h6" sx={{ fontWeight: 700, mt: 1 }}>No balance</Typography>
      )}
    </Paper>
  )
}

function ExpenseActions({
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

export function Dashboard() {
  const theme = useTheme()
  const isMobile = useMediaQuery(theme.breakpoints.down('sm'))
  const { user } = useAuth()
  const profileQuery = useMyProfile()
  const householdQuery = useMyHousehold()
  const household = householdQuery.data
  const householdId = household?.household.id
  const membersQuery = useHouseholdMembers(householdId)
  const expensesQuery = useExpenses(householdId)
  const deleteExpenseMutation = useDeleteExpense(householdId ?? '')
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editingExpense, setEditingExpense] = useState<Expense>()
  const [expenseToDelete, setExpenseToDelete] = useState<Expense>()
  const [createdJoinCode, setCreatedJoinCode] = useState('')
  const [search, setSearch] = useState('')
  const [payerFilter, setPayerFilter] = useState('')
  const [dateFrom, setDateFrom] = useState('')
  const [dateTo, setDateTo] = useState('')

  if (householdQuery.isLoading) {
    return (
      <Box component="main" sx={{ px: { xs: 2, md: 5 }, py: 4 }}>
        <Box sx={{ maxWidth: 1120, mx: 'auto' }}>
          <AppHeader page="dashboard" />
          <CircularProgress aria-label="Loading household" sx={{ display: 'block', mx: 'auto', mt: 12 }} />
        </Box>
      </Box>
    )
  }

  if (householdQuery.error) {
    return (
      <Box component="main" sx={{ px: { xs: 2, md: 5 }, py: 4 }}>
        <Box sx={{ maxWidth: 1120, mx: 'auto' }}>
          <AppHeader page="dashboard" />
          <Alert severity="error">{householdQuery.error.message}</Alert>
        </Box>
      </Box>
    )
  }

  if (!household) {
    return (
      <>
        <Box component="main" sx={{ px: { xs: 2, md: 5 }, py: 4 }}>
          <Box sx={{ maxWidth: 1120, mx: 'auto' }}>
            <AppHeader page="dashboard" />
          </Box>
        </Box>
        <HouseholdSetup onCreated={setCreatedJoinCode} />
        <Dialog open={Boolean(createdJoinCode)} onClose={() => setCreatedJoinCode('')}>
          <DialogTitle>Household created</DialogTitle>
          <DialogContent>
            <HouseholdInvite joinCode={createdJoinCode} />
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setCreatedJoinCode('')}>Done</Button>
          </DialogActions>
        </Dialog>
      </>
    )
  }

  const expenses = expensesQuery.data ?? []
  const balances = calculateBalances(expenses, user?.id ?? '')
  const balanceRows = [...balances.entries()].sort(([a], [b]) => a.localeCompare(b))
  const owedAmounts = balanceRows.map(([currency, balance]) => ({ currency, amount: balance.owed }))
  const owesAmounts = balanceRows.map(([currency, balance]) => ({ currency, amount: balance.owes }))
  const netAmounts = balanceRows.map(([currency, balance]) => ({
    currency,
    amount: balance.owed - balance.owes,
  }))
  const members = membersQuery.data ?? []
  const query = search.trim().toLowerCase()
  const filtersActive = Boolean(query || payerFilter || dateFrom || dateTo)
  const filteredExpenses = expenses.filter((expense) => {
    if (payerFilter && expense.paid_by !== payerFilter) return false
    if (dateFrom && expense.expense_date < dateFrom) return false
    if (dateTo && expense.expense_date > dateTo) return false
    if (!query) return true
    return `${expense.name} ${expense.description ?? ''}`.toLowerCase().includes(query)
  })
  const visibleExpenses = filtersActive ? filteredExpenses : filteredExpenses.slice(0, 10)
  const clearFilters = () => {
    setSearch('')
    setPayerFilter('')
    setDateFrom('')
    setDateTo('')
  }
  const editExpense = (expense: Expense) => {
    setEditingExpense(expense)
    setDialogOpen(true)
  }
  const requestDeleteExpense = (expense: Expense) => {
    deleteExpenseMutation.reset()
    setExpenseToDelete(expense)
  }
  const closeDeleteDialog = () => {
    if (deleteExpenseMutation.isPending) return
    setExpenseToDelete(undefined)
    deleteExpenseMutation.reset()
  }

  return (
    <Box component="main" sx={{ minHeight: '100vh', px: { xs: 2, md: 5 }, py: 4 }}>
      <Box sx={{ maxWidth: 1120, mx: 'auto' }}>
        <AppHeader page="dashboard" />

        {membersQuery.error && <Alert severity="error" sx={{ mb: 2 }}>{membersQuery.error.message}</Alert>}

        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'end', gap: 2, mb: 2 }}>
          <Box>
            <Typography variant="overline" color="text.secondary">{household.household.name}</Typography>
            <Box component="h1" sx={{ fontSize: '2rem', fontWeight: 700, lineHeight: 1.2, m: 0 }}>
              Overview
            </Box>
          </Box>
          <Button
            variant="contained"
            startIcon={<AddOutlinedIcon />}
            disabled={membersQuery.isLoading || profileQuery.isLoading || !members.length || !profileQuery.data}
            onClick={() => {
              setEditingExpense(undefined)
              setDialogOpen(true)
            }}
          >
            New expense
          </Button>
        </Box>

        <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', sm: 'repeat(3, 1fr)' }, mb: 4 }}>
          <BalanceCard label="Owed to you" amounts={owedAmounts} />
          <BalanceCard label="You owe" amounts={owesAmounts} />
          <BalanceCard label="Net balance" amounts={netAmounts} />
        </Box>

        <Paper variant="outlined" sx={{ borderRadius: 2, p: { xs: 2, sm: 3 } }}>
          <Typography variant="h6" sx={{ fontWeight: 700, mb: 2 }}>
            {filtersActive ? 'Matching expenses' : 'Recent expenses'}
          </Typography>
          <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1.5, mb: 2 }}>
            <TextField
              size="small"
              label="Search expenses"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              sx={{ flex: '1 1 220px' }}
            />
            <TextField
              select
              size="small"
              label="Paid by"
              value={payerFilter}
              onChange={(event) => setPayerFilter(event.target.value)}
              sx={{ flex: '1 1 160px' }}
            >
              <MenuItem value="">Anyone</MenuItem>
              {members.map((member) => (
                <MenuItem key={member.user_id} value={member.user_id}>{member.profile.display_name}</MenuItem>
              ))}
            </TextField>
            <TextField
              size="small"
              type="date"
              label="From"
              value={dateFrom}
              onChange={(event) => setDateFrom(event.target.value)}
              slotProps={{ inputLabel: { shrink: true } }}
              sx={{ flex: '1 1 150px' }}
            />
            <TextField
              size="small"
              type="date"
              label="To"
              value={dateTo}
              onChange={(event) => setDateTo(event.target.value)}
              slotProps={{ inputLabel: { shrink: true } }}
              sx={{ flex: '1 1 150px' }}
            />
            {filtersActive && <Button onClick={clearFilters}>Clear</Button>}
          </Box>
          {expensesQuery.isLoading ? (
            <CircularProgress size={24} />
          ) : expensesQuery.error ? (
            <Alert severity="error">{expensesQuery.error.message}</Alert>
          ) : visibleExpenses.length === 0 ? (
            <Box sx={{ minHeight: 140, display: 'grid', placeItems: 'center', textAlign: 'center' }}>
              <Typography color="text.secondary">
                {filtersActive ? 'No expenses match your filters' : 'No expenses yet'}
              </Typography>
            </Box>
          ) : isMobile ? (
            <Box component="ul" aria-label="Recent household expenses" sx={{ listStyle: 'none', p: 0, m: 0 }}>
              {visibleExpenses.map((expense) => (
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
                      <Typography variant="caption" color="text.secondary">
                        {expense.expense_splits.length} participant{expense.expense_splits.length === 1 ? '' : 's'}
                      </Typography>
                    </Box>
                    <Typography sx={{ fontWeight: 700, textAlign: 'right' }}>
                      {formatMinor(expense.amount_minor, expense.currency)}
                    </Typography>
                  </Box>
                  <Box sx={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) auto', alignItems: 'center', gap: 1, mt: 1 }}>
                    <Box sx={{ minWidth: 0 }}>
                      <Typography variant="body2" color="text.secondary">
                        {new Date(`${expense.expense_date}T00:00:00`).toLocaleDateString()}
                      </Typography>
                      <Typography variant="body2" color="text.secondary">
                        Paid by {members.find((member) => member.user_id === expense.paid_by)?.profile.display_name ?? 'Member'}
                      </Typography>
                    </Box>
                    <ExpenseActions
                      expense={expense}
                      deleting={deleteExpenseMutation.isPending}
                      onEdit={editExpense}
                      onDelete={requestDeleteExpense}
                    />
                  </Box>
                </Box>
              ))}
            </Box>
          ) : (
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
                  {visibleExpenses.map((expense) => (
                    <TableRow key={expense.id} hover>
                      <TableCell>
                        <Typography sx={{ fontWeight: 600 }}>{expense.name}</Typography>
                        <Typography variant="caption" color="text.secondary">
                          {expense.expense_splits.length} participant{expense.expense_splits.length === 1 ? '' : 's'}
                        </Typography>
                      </TableCell>
                      <TableCell>{new Date(`${expense.expense_date}T00:00:00`).toLocaleDateString()}</TableCell>
                      <TableCell>
                        {members.find((member) => member.user_id === expense.paid_by)?.profile.display_name ?? 'Member'}
                      </TableCell>
                      <TableCell align="right">{formatMinor(expense.amount_minor, expense.currency)}</TableCell>
                      <TableCell align="right">
                        <ExpenseActions
                          expense={expense}
                          deleting={deleteExpenseMutation.isPending}
                          onEdit={editExpense}
                          onDelete={requestDeleteExpense}
                        />
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          )}
        </Paper>
      </Box>

      <Dialog
        open={Boolean(expenseToDelete)}
        onClose={closeDeleteDialog}
        fullWidth
        maxWidth="xs"
        aria-labelledby="delete-expense-title"
        aria-describedby="delete-expense-description"
      >
        <DialogTitle id="delete-expense-title">Delete expense?</DialogTitle>
        <DialogContent>
          <DialogContentText id="delete-expense-description" sx={{ overflowWrap: 'anywhere' }}>
            Delete "{expenseToDelete?.name}"? This will remove the expense and its splits for everyone in your household. This cannot be undone.
          </DialogContentText>
          {deleteExpenseMutation.error && (
            <Alert severity="error" sx={{ mt: 2 }}>{deleteExpenseMutation.error.message}</Alert>
          )}
        </DialogContent>
        <DialogActions>
          <Button autoFocus disabled={deleteExpenseMutation.isPending} onClick={closeDeleteDialog}>
            Cancel
          </Button>
          <Button
            variant="contained"
            color="error"
            disabled={deleteExpenseMutation.isPending}
            onClick={() => {
              if (!expenseToDelete || deleteExpenseMutation.isPending) return
              deleteExpenseMutation.mutate(expenseToDelete.id, {
                onSuccess: () => setExpenseToDelete(undefined),
              })
            }}
          >
            {deleteExpenseMutation.isPending ? 'Deleting...' : 'Delete expense'}
          </Button>
        </DialogActions>
      </Dialog>

      {dialogOpen && householdId && (
        <ExpenseDialog
          open={dialogOpen}
          householdId={householdId}
          members={members}
          expense={editingExpense}
          defaultCurrency={profileQuery.data?.default_currency ?? 'USD'}
          onClose={() => {
            setDialogOpen(false)
            setEditingExpense(undefined)
          }}
        />
      )}
    </Box>
  )
}