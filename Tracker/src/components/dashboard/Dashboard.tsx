import { useState, type ReactNode } from 'react'
import { useAuth } from '../../context/AuthStore.ts'
import { AppHeader } from '../header/AppHeader.tsx'
import { useMyProfile, useUpdateMyExpenseSort } from '../profile/hooks/useProfile.ts'
import { useExpenses } from '../expenses/hooks/useExpenses.ts'
import { ExpenseDialog } from '../expenses/ExpenseDialog.tsx'
import { DeleteExpenseDialog } from '../expenses/DeleteExpenseDialog.tsx'
import { ExpenseFiltersDialog } from '../expenses/ExpenseFiltersDialog.tsx'
import { ExpenseList } from '../expenses/ExpenseList.tsx'
import {defaultExpenseSort, emptyFilters, filterExpenses, hasActiveFilters, sortExpenses, type ExpenseFilterValues} from '../expenses/expenseUtils.ts'
import { HouseholdSetup } from '../households/HouseholdSetup.tsx'
import { HouseholdInvite } from '../households/HouseholdInvite.tsx'
import {useHouseholdMembers, useMyHousehold} from '../households/hooks/useHousehold.ts'
import type { Expense, ExpenseSortPreference } from '../../services/types.ts'
import { Alert } from '../ui/Alert.tsx'
import { Button } from '../ui/Button.tsx'
import { Card } from '../ui/Card.tsx'
import { AddIcon, FilterIcon } from '../ui/Icons.tsx'
import { Modal } from '../ui/Modal.tsx'
import { Spinner } from '../ui/Spinner.tsx'
import { BalanceCards } from './BalanceCards.tsx'

const EXPENSES_PER_PAGE = 10

function PageShell({ children }: { children?: ReactNode }) {
  return (
    <main className="px-4 py-8 md:px-10">
      <div className="mx-auto max-w-[1120px]">
        <AppHeader page="dashboard" />
        {children}
      </div>
    </main>
  )
}

export function Dashboard() {
  const { user } = useAuth()
  const currentUserId = user?.id ?? ''
  const profileQuery = useMyProfile()
  const sortMutation = useUpdateMyExpenseSort()
  const [sortOverride, setSortOverride] = useState<{ userId: string; preference: ExpenseSortPreference; failed: boolean }>()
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
  const [filtersDialogOpen, setFiltersDialogOpen] = useState(false)
  const [expensePage, setExpensePage] = useState(1)

  if (householdQuery.isLoading) {
    return (
      <PageShell>
        <Spinner label="Loading household" className="mx-auto mt-24" />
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
        <Modal
          open={Boolean(createdJoinCode)}
          title="Household created"
          onClose={() => setCreatedJoinCode('')}
          actions={<Button onClick={() => setCreatedJoinCode('')}>Done</Button>}
        >
          <HouseholdInvite joinCode={createdJoinCode} />
        </Modal>
      </>
    )
  }

  const expenses = expensesQuery.data ?? []
  const members = membersQuery.data ?? []
  const filtersActive = hasActiveFilters(filters)
  const filteredExpenses = filterExpenses(expenses, filters)
  const localSort = sortOverride?.userId === user?.id ? sortOverride : undefined
  const sort: ExpenseSortPreference = localSort?.preference ?? {
    expense_sort_by: profileQuery.data?.expense_sort_by ?? defaultExpenseSort.expense_sort_by,
    expense_sort_direction: profileQuery.data?.expense_sort_direction ?? defaultExpenseSort.expense_sort_direction,
  }
  const sortedExpenses = sortExpenses(filteredExpenses, members, sort, currentUserId)
  const pageCount = Math.max(1, Math.ceil(sortedExpenses.length / EXPENSES_PER_PAGE))
  const currentPage = Math.min(expensePage, pageCount)
  const visibleExpenses = sortedExpenses.slice(
    (currentPage - 1) * EXPENSES_PER_PAGE,
    currentPage * EXPENSES_PER_PAGE,
  )

  const changeSort = (preference: ExpenseSortPreference) => {
    if (!user || !profileQuery.data) return
    setExpensePage(1)
    const pending = { userId: user.id, preference, failed: false }
    setSortOverride(pending)
    sortMutation.mutate(preference, {
      onSuccess: () => setSortOverride((current) => current === pending ? undefined : current),
      onError: () => setSortOverride((current) => current === pending ? { ...pending, failed: true } : current),
    })
  }

  const editExpense = (expense: Expense) => {
    setEditingExpense(expense)
    setDialogOpen(true)
  }

  return (
    <main className="min-h-screen px-4 py-4 sm:py-8 md:px-10">
      <div className="mx-auto max-w-[1120px]">
        <AppHeader page="dashboard" />

        {membersQuery.error && <Alert severity="error" className="mb-4">{membersQuery.error.message}</Alert>}

        <div className="mb-4 flex items-end justify-between gap-3 sm:gap-4">
          <div className="min-w-0">
            <p className="text-xs uppercase tracking-widest text-neutral-600 dark:text-neutral-400">
              {household.household.name}
            </p>
            <h1 className="m-0 text-2xl leading-tight font-bold sm:text-[2rem]">Overview</h1>
          </div>
          <Button
            size="sm"
            className="min-h-9 shrink-0 sm:px-4 sm:py-2 sm:text-base"
            variant="contained"
            disabled={membersQuery.isLoading || profileQuery.isLoading || !members.length || !profileQuery.data}
            onClick={() => {
              setEditingExpense(undefined)
              setDialogOpen(true)
            }}
          >
            <AddIcon /> New expense
          </Button>
        </div>

        <BalanceCards expenses={expenses} currentUserId={currentUserId} />

        <Card className="p-4 sm:p-6">
          <div className="mb-2 flex items-center justify-between gap-3 sm:mb-4">
            <h2 className="m-0 text-lg font-bold sm:text-xl">
              {filtersActive ? 'Matching expenses' : 'Expenses'}
            </h2>
            <button
              type="button"
              title="Filter expenses"
              aria-label="Filter expenses"
              aria-haspopup="dialog"
              aria-expanded={filtersDialogOpen}
              onClick={() => setFiltersDialogOpen(true)}
              className={`inline-flex size-[42px] shrink-0 items-center justify-center rounded-md transition-colors hover:bg-black/5 dark:hover:bg-white/10 ${filtersActive ? 'text-emerald-700 dark:text-emerald-400' : 'text-neutral-600 dark:text-neutral-300'}`}
            >
              <FilterIcon />
            </button>
          </div>
          {profileQuery.error && <Alert severity="error" className="mb-4">Unable to load sorting preferences: {profileQuery.error.message}</Alert>}
          {localSort?.failed && (
            <Alert severity="error" className="mb-4">
              Sorting preference could not be saved. Your current order is only shown on this device.
              <Button onClick={() => changeSort(localSort.preference)}>Retry saving</Button>
            </Alert>
          )}
          {expensesQuery.isLoading ? (
            <Spinner />
          ) : expensesQuery.error ? (
            <Alert severity="error">{expensesQuery.error.message}</Alert>
          ) : visibleExpenses.length === 0 ? (
            <div className="grid min-h-35 place-items-center text-center">
              <p className="text-neutral-600 dark:text-neutral-400">
                {filtersActive ? 'No expenses match your filters' : 'No expenses yet'}
              </p>
            </div>
          ) : (
            <>
              <ExpenseList
                expenses={visibleExpenses}
                members={members}
                currentUserId={currentUserId}
                deleting={false}
                onEdit={editExpense}
                onDelete={setExpenseToDelete}
                sort={sort}
                onSortChange={changeSort}
                sortDisabled={!profileQuery.data || profileQuery.isLoading}
              />
              {pageCount > 1 && (
                <nav aria-label="Expense pagination" className="mt-4 flex items-center justify-between gap-2">
                  <Button
                    variant="outlined"
                    size="sm"
                    aria-label="Previous page"
                    disabled={currentPage === 1}
                    onClick={() => setExpensePage(currentPage - 1)}
                    className="shrink-0 whitespace-nowrap"
                  >
                    <span className="sm:hidden">Prev</span>
                    <span className="hidden sm:inline">Previous page</span>
                  </Button>
                  <span aria-live="polite" className="shrink-0 whitespace-nowrap text-sm text-neutral-600 dark:text-neutral-400">
                    {currentPage} of {pageCount}
                  </span>
                  <Button
                    variant="outlined"
                    size="sm"
                    aria-label="Next page"
                    disabled={currentPage === pageCount}
                    onClick={() => setExpensePage(currentPage + 1)}
                    className="shrink-0 whitespace-nowrap"
                  >
                    <span className="sm:hidden">Next</span>
                    <span className="hidden sm:inline">Next page</span>
                  </Button>
                </nav>
              )}
            </>
          )}
        </Card>
      </div>

      <ExpenseFiltersDialog
        open={filtersDialogOpen}
        filters={filters}
        members={members}
        onChange={(nextFilters) => {
          setFilters(nextFilters)
          setExpensePage(1)
        }}
        onClose={() => setFiltersDialogOpen(false)}
      />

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
          onDelete={(expense) => {
            setDialogOpen(false)
            setEditingExpense(undefined)
            setExpenseToDelete(expense)
          }}
          defaultCurrency={profileQuery.data?.default_currency ?? 'USD'}
          onClose={() => {
            setDialogOpen(false)
            setEditingExpense(undefined)
          }}
        />
      )}
    </main>
  )
}
