import { act, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { Dashboard } from '../../../src/components/dashboard/Dashboard.tsx'
import { defaultMembers, makeExpense, makeHousehold, makeProfile, makeUser, ME, OTHER } from '../../utils/factories.ts'
import { renderWithProviders } from '../../utils/render.tsx'

const expensesSvc = vi.hoisted(() => ({
  listExpenses: vi.fn(),
  createExpense: vi.fn(),
  updateExpense: vi.fn(),
  deleteExpense: vi.fn(),
}))
const householdSvc = vi.hoisted(() => ({
  getMyHousehold: vi.fn(),
  listHouseholdMembers: vi.fn(),
  createHousehold: vi.fn(),
  joinHousehold: vi.fn(),
  archiveHousehold: vi.fn(),
  leaveHousehold: vi.fn(),
  removeHouseholdMember: vi.fn(),
  regenerateJoinCode: vi.fn(),
  updateHousehold: vi.fn(),
}))
const profileSvc = vi.hoisted(() => ({ getMyProfile: vi.fn(), updateMyProfile: vi.fn(), updateMyExpenseSort: vi.fn() }))
vi.mock('../../../src/services/expenses.ts', () => expensesSvc)
vi.mock('../../../src/services/households.ts', () => householdSvc)
vi.mock('../../../src/services/profiles.ts', () => profileSvc)

const manyExpenses = (count: number) =>
  Array.from({ length: count }, (_, index) =>
    makeExpense({
      id: `e${index}`,
      name: `Expense ${String(index).padStart(2, '0')}`,
      expense_date: `2026-03-${String(index + 1).padStart(2, '0')}`,
    }),
  )

beforeEach(() => {
  vi.resetAllMocks()
  householdSvc.getMyHousehold.mockResolvedValue(makeHousehold())
  householdSvc.listHouseholdMembers.mockResolvedValue(defaultMembers())
  profileSvc.getMyProfile.mockResolvedValue(makeProfile())
  profileSvc.updateMyExpenseSort.mockImplementation(async (preference) => makeProfile(preference))
  expensesSvc.listExpenses.mockResolvedValue([])
})

const table = () => screen.findByRole('table', { name: 'Household expenses' })
const rowNames = () => within(screen.getByRole('table')).getAllByRole('row').slice(1)
  .map((row) => within(row).getAllByRole('cell')[0].querySelector('p')?.textContent)
const openExpenseFilters = async () => {
  await userEvent.click(screen.getByRole('button', { name: 'Filter expenses' }))
  return screen.findByRole('dialog', { name: 'Expense filters' })
}

describe('Dashboard states', () => {
  it.each([ME, OTHER])('shows the signed-in user %s their $240 share of a $480 equal split', async (userId) => {
    expensesSvc.listExpenses.mockResolvedValue([
      makeExpense({
        amount_minor: 480000,
        expense_splits: [
          { user_id: ME, share_minor: 240000, percentage: null },
          { user_id: OTHER, share_minor: 240000, percentage: null },
        ],
      }),
    ])
    renderWithProviders(<Dashboard />, { user: makeUser(userId) })
    const expensesTable = await table()
    const cells = within(within(expensesTable).getAllByRole('row')[1]).getAllByRole('cell')
    expect(cells[3]).toHaveTextContent('$240.00')
    expect(cells[4]).toHaveTextContent('$480.00')
    expect(within(screen.getByRole('list', { name: 'Household expenses' })).getByText('$240.00')).toBeInTheDocument()
  })

  it('shows a spinner while the household loads', () => {
    householdSvc.getMyHousehold.mockReturnValue(new Promise(() => {}))
    renderWithProviders(<Dashboard />)
    expect(screen.getByRole('progressbar', { name: 'Loading household' })).toBeInTheDocument()
  })

  it('shows household load errors', async () => {
    householdSvc.getMyHousehold.mockRejectedValue(new Error('household exploded'))
    renderWithProviders(<Dashboard />)
    expect(await screen.findByText('household exploded')).toBeInTheDocument()
  })

  it('offers setup when the user has no household', async () => {
    householdSvc.getMyHousehold.mockResolvedValue(null)
    renderWithProviders(<Dashboard />)
    expect(await screen.findByRole('heading', { name: 'Get started' })).toBeInTheDocument()
  })

  it('shows the invite after creating a household', async () => {
    householdSvc.getMyHousehold.mockResolvedValue(null)
    householdSvc.createHousehold.mockResolvedValue({ household_id: 'hh-1', join_code: 'JOIN42' })
    renderWithProviders(<Dashboard />)
    await userEvent.type(await screen.findByLabelText('Household name'), 'Flat')
    await userEvent.click(screen.getAllByRole('button', { name: 'Create household' }).at(-1)!)
    const dialog = await screen.findByRole('dialog', { name: 'Household created' })
    expect(within(dialog).getByText(/join=JOIN42/)).toBeInTheDocument()
    await userEvent.click(within(dialog).getByRole('button', { name: 'Done' }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('shows the household name, heading and empty state', async () => {
    renderWithProviders(<Dashboard />)
    expect(await screen.findByRole('heading', { name: 'Overview' })).toBeInTheDocument()
    expect(screen.getByText('Home')).toBeInTheDocument()
    expect(await screen.findByText('No expenses yet')).toBeInTheDocument()
    expect(screen.getAllByText('No balance')).toHaveLength(3)
  })

  it('opens filters in a dialog from the expense heading', async () => {
    renderWithProviders(<Dashboard />)
    await screen.findByRole('heading', { name: 'Expenses' })
    const dialog = await openExpenseFilters()
    expect(within(dialog).getByLabelText('Search expenses')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Filter expenses' })).toHaveAttribute('aria-expanded', 'true')
    expect(within(dialog).getByRole('button', { name: 'Clear filters' })).toBeDisabled()
    await userEvent.click(within(dialog).getByRole('button', { name: 'Done' }))
    expect(screen.queryByRole('dialog', { name: 'Expense filters' })).not.toBeInTheDocument()
  })

  it('shows expense load errors', async () => {
    expensesSvc.listExpenses.mockRejectedValue(new Error('expenses exploded'))
    renderWithProviders(<Dashboard />)
    expect(await screen.findByText('expenses exploded')).toBeInTheDocument()
  })

  it('shows member load errors', async () => {
    householdSvc.listHouseholdMembers.mockRejectedValue(new Error('members exploded'))
    renderWithProviders(<Dashboard />)
    expect(await screen.findByText('members exploded')).toBeInTheDocument()
  })
})

describe('Dashboard expense list', () => {
  it('lists expenses and computes balances for all of them', async () => {
    expensesSvc.listExpenses.mockResolvedValue([makeExpense()])
    renderWithProviders(<Dashboard />)
    expect(await within(await table()).findByText('Groceries')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Expenses' })).toBeInTheDocument()
    expect(screen.getByText('Owed to you').closest('div')).toHaveTextContent('25.00')
  })

  it('paginates the unfiltered list by 10 but counts every expense in balances', async () => {
    expensesSvc.listExpenses.mockResolvedValue(manyExpenses(12))
    renderWithProviders(<Dashboard />)
    const rows = within(await table()).getAllByRole('row')
    expect(rows).toHaveLength(11)
    expect(screen.getByText('1 of 2')).toHaveClass('whitespace-nowrap')
    expect(screen.getByRole('button', { name: 'Previous page' })).toBeDisabled()
    await userEvent.click(screen.getByRole('button', { name: 'Next page' }))
    expect(within(screen.getByRole('table')).getAllByRole('row')).toHaveLength(3)
    expect(rowNames()).toEqual(['Expense 01', 'Expense 00'])
    expect(screen.getByText('2 of 2')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Next page' })).toBeDisabled()
    expect(screen.getByText('Owed to you').closest('div')).toHaveTextContent('300.00')
  })

  it('paginates filtered results and starts from the first page when filters change', async () => {
    expensesSvc.listExpenses.mockResolvedValue(manyExpenses(12))
    renderWithProviders(<Dashboard />)
    await table()
    await userEvent.click(screen.getByRole('button', { name: 'Next page' }))
    await openExpenseFilters()
    await userEvent.type(screen.getByLabelText('Search expenses'), 'expense')
    expect(screen.getByRole('heading', { name: 'Matching expenses' })).toBeInTheDocument()
    expect(rowNames()).toHaveLength(10)
    expect(rowNames()[0]).toBe('Expense 11')
    expect(screen.getByText('1 of 2')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Next page' }))
    expect(rowNames()).toEqual(['Expense 01', 'Expense 00'])
  })

  it('filters by search, payer and date, and can be cleared', async () => {
    expensesSvc.listExpenses.mockResolvedValue([
      makeExpense({ id: '1', name: 'Groceries' }),
      makeExpense({ id: '2', name: 'Rent', paid_by: OTHER, expense_date: '2026-02-01' }),
    ])
    renderWithProviders(<Dashboard />)
    await table()
    await openExpenseFilters()

    await userEvent.type(screen.getByLabelText('Search expenses'), 'rent')
    expect(within(screen.getByRole('table')).queryByText('Groceries')).not.toBeInTheDocument()
    expect(within(screen.getByRole('table')).getByText('Rent')).toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'Clear filters' }))
    await userEvent.selectOptions(screen.getByLabelText('Paid by'), 'Me')
    expect(within(screen.getByRole('table')).queryByText('Rent')).not.toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'Clear filters' }))
    await userEvent.type(screen.getByLabelText('To'), '2026-02-28')
    expect(within(screen.getByRole('table')).getByText('Rent')).toBeInTheDocument()
    expect(within(screen.getByRole('table')).queryByText('Groceries')).not.toBeInTheDocument()
  })

  it('shows a filtered empty state', async () => {
    expensesSvc.listExpenses.mockResolvedValue([makeExpense()])
    renderWithProviders(<Dashboard />)
    await table()
    await openExpenseFilters()
    await userEvent.type(screen.getByLabelText('Search expenses'), 'zzz')
    expect(screen.getByText('No expenses match your filters')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Clear filters' }))
    expect(await table()).toBeInTheDocument()
  })
})

describe('Dashboard sorting', () => {
  it('sorts the full history before pagination and resets to page one after sorting', async () => {
    expensesSvc.listExpenses.mockResolvedValue(manyExpenses(12).map((expense, index) => ({
      ...expense,
      amount_minor: (12 - index) * 100,
    })))
    renderWithProviders(<Dashboard />)
    await table()
    expect(rowNames()[0]).toBe('Expense 11')
    expect(rowNames()).not.toContain('Expense 00')
    await userEvent.click(screen.getByRole('button', { name: 'Next page' }))
    await userEvent.click(screen.getByRole('button', { name: 'Sort by Amount ascending' }))
    expect(rowNames()[0]).toBe('Expense 11')
    expect(screen.getByText('1 of 2')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Sort by Amount descending' }))
    expect(rowNames()[0]).toBe('Expense 00')
    expect(rowNames()).toHaveLength(10)
    expect(within(screen.getByRole('list', { name: 'Household expenses' })).getAllByRole('listitem')[0]).toHaveTextContent('Expense 00')
    await openExpenseFilters()
    await userEvent.click(screen.getByRole('button', { name: 'Next page' }))
    await userEvent.type(screen.getByLabelText('Search expenses'), 'expense')
    expect(rowNames()).toHaveLength(10)
    expect(rowNames()[0]).toBe('Expense 00')
    expect(screen.getByText('1 of 2')).toBeInTheDocument()
  })

  it('applies a saved preference after loading and restores it in a fresh session', async () => {
    let saved = makeProfile({ expense_sort_by: 'name', expense_sort_direction: 'asc' })
    profileSvc.getMyProfile.mockImplementation(async () => saved)
    profileSvc.updateMyExpenseSort.mockImplementation(async (preference) => {
      saved = makeProfile(preference)
      return saved
    })
    expensesSvc.listExpenses.mockResolvedValue([
      makeExpense({ id: 'z', name: 'Zoo' }),
      makeExpense({ id: 'a', name: 'Apple' }),
    ])
    const firstSession = renderWithProviders(<Dashboard />)
    await table()
    await waitFor(() => expect(rowNames()).toEqual(['Apple', 'Zoo']))
    await userEvent.click(screen.getByRole('button', { name: 'Sort by Expense descending' }))
    await waitFor(() => expect(saved.expense_sort_direction).toBe('desc'))
    firstSession.unmount()
    renderWithProviders(<Dashboard />)
    await table()
    await waitFor(() => expect(rowNames()).toEqual(['Zoo', 'Apple']))
    expect(screen.getByRole('columnheader', { name: 'Expense' })).toHaveAttribute('aria-sort', 'descending')
  })

  it('waits for the saved preference instead of overwriting it with the default', async () => {
    let loadProfile!: (profile: ReturnType<typeof makeProfile>) => void
    profileSvc.getMyProfile.mockReturnValue(new Promise((resolve) => { loadProfile = resolve }))
    expensesSvc.listExpenses.mockResolvedValue([makeExpense()])
    renderWithProviders(<Dashboard />)
    await table()
    expect(screen.getByRole('button', { name: 'Sort by Date ascending' })).toBeDisabled()
    await act(async () => { loadProfile(makeProfile({ expense_sort_by: 'payer', expense_sort_direction: 'asc' })) })
    await waitFor(() => expect(screen.getByRole('columnheader', { name: 'Paid by' })).toHaveAttribute('aria-sort', 'ascending'))
    expect(profileSvc.updateMyExpenseSort).not.toHaveBeenCalled()
  })

  it('keeps unsaved local order and retries the latest preference after a failure', async () => {
    profileSvc.updateMyExpenseSort.mockRejectedValueOnce(new Error('offline'))
    expensesSvc.listExpenses.mockResolvedValue([
      makeExpense({ id: 'z', name: 'Zoo' }),
      makeExpense({ id: 'a', name: 'Apple' }),
    ])
    renderWithProviders(<Dashboard />)
    await table()
    await userEvent.click(screen.getByRole('button', { name: 'Sort by Expense ascending' }))
    expect(await screen.findByText(/Sorting preference could not be saved/)).toBeInTheDocument()
    expect(rowNames()).toEqual(['Apple', 'Zoo'])
    await userEvent.click(screen.getByRole('button', { name: 'Retry saving' }))
    await waitFor(() => expect(screen.queryByText(/Sorting preference could not be saved/)).not.toBeInTheDocument())
    expect(profileSvc.updateMyExpenseSort).toHaveBeenLastCalledWith({ expense_sort_by: 'name', expense_sort_direction: 'asc' }, 'user-me')
    expect(rowNames()).toEqual(['Apple', 'Zoo'])
  })

  it('keeps the latest rapid click visible and saves it after an earlier queued failure', async () => {
    let failFirst!: (error: Error) => void
    profileSvc.updateMyExpenseSort.mockReturnValueOnce(new Promise((_, reject) => { failFirst = reject }))
    expensesSvc.listExpenses.mockResolvedValue([
      makeExpense({ id: 'z', name: 'Zoo' }),
      makeExpense({ id: 'a', name: 'Apple' }),
    ])
    renderWithProviders(<Dashboard />)
    await table()
    await userEvent.click(screen.getByRole('button', { name: 'Sort by Expense ascending' }))
    await userEvent.click(screen.getByRole('button', { name: 'Sort by Expense descending' }))
    expect(rowNames()).toEqual(['Zoo', 'Apple'])
    expect(profileSvc.updateMyExpenseSort).toHaveBeenCalledTimes(1)
    await act(async () => { failFirst(new Error('offline')) })
    await waitFor(() => expect(profileSvc.updateMyExpenseSort).toHaveBeenCalledTimes(2))
    expect(profileSvc.updateMyExpenseSort).toHaveBeenLastCalledWith({ expense_sort_by: 'name', expense_sort_direction: 'desc' }, 'user-me')
    expect(rowNames()).toEqual(['Zoo', 'Apple'])
    expect(screen.queryByText(/Sorting preference could not be saved/)).not.toBeInTheDocument()
  })
})

describe('Dashboard actions', () => {
  it('disables New expense until members and profile load, then opens the dialog', async () => {
    renderWithProviders(<Dashboard />)
    const button = await screen.findByRole('button', { name: /New expense/ })
    await waitFor(() => expect(button).toBeEnabled())
    await userEvent.click(button)
    expect(screen.getByRole('dialog', { name: 'New expense' })).toBeInTheDocument()
    expect(screen.getByLabelText('Currency')).toHaveValue('USD')
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('uses the profile default currency for new expenses', async () => {
    profileSvc.getMyProfile.mockResolvedValue(makeProfile({ default_currency: 'CAD' }))
    renderWithProviders(<Dashboard />)
    const button = await screen.findByRole('button', { name: /New expense/ })
    await waitFor(() => expect(button).toBeEnabled())
    await userEvent.click(button)
    expect(screen.getByLabelText('Currency')).toHaveValue('CAD')
  })

  it('creates an expense and refreshes the list', async () => {
    expensesSvc.listExpenses.mockResolvedValueOnce([]).mockResolvedValue([makeExpense({ name: 'Pizza' })])
    expensesSvc.createExpense.mockResolvedValue('id')
    renderWithProviders(<Dashboard />)
    const button = await screen.findByRole('button', { name: /New expense/ })
    await waitFor(() => expect(button).toBeEnabled())
    await userEvent.click(button)
    await userEvent.type(screen.getByLabelText('Expense name'), 'Pizza')
    await userEvent.type(screen.getByLabelText('Amount'), '12')
    await userEvent.click(screen.getByRole('button', { name: 'Save expense' }))
    expect(await within(await table()).findByText('Pizza')).toBeInTheDocument()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('edits an expense through the dialog', async () => {
    expensesSvc.listExpenses.mockResolvedValue([makeExpense()])
    renderWithProviders(<Dashboard />)
    const t = await table()
    await userEvent.click(await within(t).findByRole('button', { name: 'Edit Groceries' }))
    expect(screen.getByRole('dialog', { name: 'Edit expense' })).toBeInTheDocument()
    expect(screen.getByLabelText('Expense name')).toHaveValue('Groceries')
  })

  it('deletes an expense after confirmation', async () => {
    expensesSvc.listExpenses.mockResolvedValueOnce([makeExpense()]).mockResolvedValue([])
    expensesSvc.deleteExpense.mockResolvedValue(undefined)
    renderWithProviders(<Dashboard />)
    const t = await table()
    await userEvent.click(await within(t).findByRole('button', { name: 'Delete Groceries' }))
    await userEvent.click(screen.getByRole('button', { name: 'Delete expense' }))
    expect(await screen.findByText('No expenses yet')).toBeInTheDocument()
    expect(expensesSvc.deleteExpense.mock.calls[0][0]).toBe('exp-1')
  })

  it.each(['mobile', 'desktop'])('deletes from the %s edit dialog only after confirmation', async (layout) => {
    expensesSvc.listExpenses.mockResolvedValueOnce([makeExpense()]).mockResolvedValue([])
    expensesSvc.deleteExpense.mockResolvedValue(undefined)
    renderWithProviders(<Dashboard />)
    const expensesTable = await table()
    const container = layout === 'mobile' ? screen.getByRole('list', { name: 'Household expenses' }) : expensesTable
    await userEvent.click(within(container).getByRole('button', { name: 'Edit Groceries' }))
    const editDialog = screen.getByRole('dialog', { name: 'Edit expense' })
    await userEvent.click(within(editDialog).getByRole('button', { name: 'Delete' }))
    expect(screen.queryByRole('dialog', { name: 'Edit expense' })).not.toBeInTheDocument()
    const confirmation = screen.getByRole('dialog', { name: 'Delete expense?' })
    expect(expensesSvc.deleteExpense).not.toHaveBeenCalled()
    await userEvent.click(within(confirmation).getByRole('button', { name: 'Delete expense' }))
    expect(await screen.findByText('No expenses yet')).toBeInTheDocument()
    expect(expensesSvc.deleteExpense.mock.calls[0][0]).toBe('exp-1')
  })

  it('can cancel deletion requested from the edit dialog', async () => {
    expensesSvc.listExpenses.mockResolvedValue([makeExpense()])
    renderWithProviders(<Dashboard />)
    const expensesTable = await table()
    await userEvent.click(within(expensesTable).getByRole('button', { name: 'Edit Groceries' }))
    await userEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Delete' }))
    await userEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Cancel' }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(expensesSvc.deleteExpense).not.toHaveBeenCalled()
    expect(within(expensesTable).getByText('Groceries')).toBeInTheDocument()
  })

  it('opens household settings navigation and profile settings from the header', async () => {
    renderWithProviders(<Dashboard />)
    await screen.findByRole('heading', { name: 'Overview' })
    await userEvent.click(screen.getByRole('button', { name: 'Profile menu' }))
    const settings = screen.getByRole('menuitem', { name: 'Profile settings' })
    await waitFor(() => expect(settings).toBeEnabled())
    await userEvent.click(settings)
    expect(screen.getByRole('dialog', { name: 'Profile settings' })).toBeInTheDocument()
  })
})
