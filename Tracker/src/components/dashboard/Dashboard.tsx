import AddOutlinedIcon from '@mui/icons-material/AddOutlined'
import {Alert, Box, Button, CircularProgress, Dialog, DialogActions, DialogContent, DialogTitle, Paper, Typography} from '@mui/material'
import { useState, type ReactNode } from 'react'
import { useAuth } from '../../context/AuthStore.ts'
import { AppHeader } from '../app/AppHeader.tsx'
import { useMyProfile } from '../profile/hooks/useProfile.ts'
import { useExpenses } from '../expenses/hooks/useExpenses.ts'
import { ExpenseDialog } from '../expenses/ExpenseDialog.tsx'
import { DeleteExpenseDialog } from '../expenses/DeleteExpenseDialog.tsx'
import { ExpenseFilters } from '../expenses/ExpenseFilters.tsx'
import { ExpenseList } from '../expenses/ExpenseList.tsx'
import {emptyFilters, filterExpenses, hasActiveFilters, type ExpenseFilterValues} from '../expenses/expenseUtils.ts'
import { HouseholdSetup } from '../households/HouseholdSetup.tsx'
import { HouseholdInvite } from '../households/HouseholdInvite.tsx'
import {useHouseholdMembers, useMyHousehold} from '../households/hooks/useHousehold.ts'
import type { Expense } from '../../services/types.ts'
import { BalanceCards } from './BalanceCards.tsx'

function PageShell({ children }: { children?: ReactNode }) {
  return (
    <Box component="main" sx={{ px: { xs: 2, md: 5 }, py: 4 }}>
      <Box sx={{ maxWidth: 1120, mx: 'auto' }}>
        <AppHeader page="dashboard" />
        {children}
      </Box>
    </Box>
  )
}

export function Dashboard() {
  const { user } = useAuth()
  const profileQuery = useMyProfile()
  const householdQuery = useMyHousehold()
  const household = householdQuery.data
  const householdId = household?.household.id
  const membersQuery = useHouseholdMembers(householdId)
  const expensesQuery = useExpenses(householdId)
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editingExpense, setEditingExpense] = useState<Expense>()
  const [expenseToDelete, setExpenseToDelete] = useState<Expense>()
  const [createdJoinCode, setCreatedJoinCode] = useState('')
  const [filters, setFilters] = useState<ExpenseFilterValues>(emptyFilters)

  if (householdQuery.isLoading) {
    return (
      <PageShell>
        <CircularProgress aria-label="Loading household" sx={{ display: 'block', mx: 'auto', mt: 12 }} />
      </PageShell>
    )
  }

  if (householdQuery.error) {
    return (
      <PageShell>
        <Alert severity="error">{householdQuery.error.message}</Alert>
      </PageShell>
    )
  }

  if (!household || !householdId) {
    return (
      <>
        <PageShell />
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
  const members = membersQuery.data ?? []
  const filtersActive = hasActiveFilters(filters)
  const filteredExpenses = filterExpenses(expenses, filters)
  const visibleExpenses = filtersActive ? filteredExpenses : filteredExpenses.slice(0, 10)

  const editExpense = (expense: Expense) => {
    setEditingExpense(expense)
    setDialogOpen(true)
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

        <BalanceCards expenses={expenses} currentUserId={user?.id ?? ''} />

        <Paper variant="outlined" sx={{ borderRadius: 2, p: { xs: 2, sm: 3 } }}>
          <Typography variant="h6" sx={{ fontWeight: 700, mb: 2 }}>
            {filtersActive ? 'Matching expenses' : 'Recent expenses'}
          </Typography>
          <ExpenseFilters filters={filters} members={members} onChange={setFilters} />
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
          ) : (
            <ExpenseList
              expenses={visibleExpenses}
              members={members}
              deleting={false}
              onEdit={editExpense}
              onDelete={setExpenseToDelete}
            />
          )}
        </Paper>
      </Box>

      <DeleteExpenseDialog
        householdId={householdId}
        expense={expenseToDelete}
        onClose={() => setExpenseToDelete(undefined)}
      />

      {dialogOpen && (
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
