import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { Dashboard } from '../../../src/components/dashboard/Dashboard.tsx'
import { defaultMembers, makeExpense, makeHousehold, makeProfile, OTHER } from '../../utils/factories.ts'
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
const profileSvc = vi.hoisted(() => ({ getMyProfile: vi.fn(), updateMyProfile: vi.fn() }))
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
  expensesSvc.listExpenses.mockResolvedValue([])
})

const table = () => screen.findByRole('table', { name: 'Recent household expenses' })
const openExpenseFilters = async () => {
  await userEvent.click(screen.getByRole('button', { name: 'Filter expenses' }))
  return screen.findByRole('dialog', { name: 'Expense filters' })
}

describe('Dashboard states', () => {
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
    await screen.findByRole('heading', { name: 'Recent expenses' })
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
    expect(screen.getByRole('heading', { name: 'Recent expenses' })).toBeInTheDocument()
    expect(screen.getByText('Owed to you').closest('div')).toHaveTextContent('25.00')
  })

  it('caps the unfiltered list at 10 but counts every expense in balances', async () => {
    expensesSvc.listExpenses.mockResolvedValue(manyExpenses(12))
    renderWithProviders(<Dashboard />)
    const rows = within(await table()).getAllByRole('row')
    expect(rows).toHaveLength(11)
    expect(screen.getByText('Owed to you').closest('div')).toHaveTextContent('300.00')
  })

  it('shows every match when filtering, beyond 10', async () => {
    expensesSvc.listExpenses.mockResolvedValue(manyExpenses(12))
    renderWithProviders(<Dashboard />)
    await table()
    await openExpenseFilters()
    await userEvent.type(screen.getByLabelText('Search expenses'), 'expense')
    expect(screen.getByRole('heading', { name: 'Matching expenses' })).toBeInTheDocument()
    expect(within(screen.getByRole('table')).getAllByRole('row')).toHaveLength(13)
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
