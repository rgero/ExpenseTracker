import { fireEvent, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { DeleteExpenseDialog } from '../../../src/components/expenses/DeleteExpenseDialog.tsx'
import { ExpenseDialog } from '../../../src/components/expenses/ExpenseDialog.tsx'
import { defaultMembers, makeExpense, ME, OTHER } from '../../utils/factories.ts'
import { renderWithProviders } from '../../utils/render.tsx'

const svc = vi.hoisted(() => ({
  listExpenses: vi.fn(),
  createExpense: vi.fn(),
  updateExpense: vi.fn(),
  deleteExpense: vi.fn(),
}))
vi.mock('../../../src/services/expenses.ts', () => svc)

beforeEach(() => {
  Object.values(svc).forEach((fn) => fn.mockReset())
})

function renderDialog(props: Partial<React.ComponentProps<typeof ExpenseDialog>> = {}) {
  const onClose = vi.fn()
  const utils = renderWithProviders(
    <ExpenseDialog open householdId="hh-1" members={defaultMembers()} defaultCurrency="USD" onClose={onClose} {...props} />,
  )
  return { onClose, ...utils }
}

const submitForm = () => fireEvent.submit(screen.getByRole('dialog'))

async function fillBasics(name = 'Dinner', amount = '20') {
  await userEvent.type(screen.getByLabelText('Expense name'), name)
  await userEvent.type(screen.getByLabelText('Amount'), amount)
}

describe('ExpenseDialog (new)', () => {
  it('renders nothing when closed', () => {
    renderDialog({ open: false })
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('starts with defaults: current user as payer, everyone participating, default currency', () => {
    renderDialog()
    expect(screen.queryByRole('button', { name: 'Delete' })).not.toBeInTheDocument()
    expect(screen.getByRole('dialog', { name: 'New expense' })).toBeInTheDocument()
    expect(screen.getByLabelText('Date')).toHaveValue(
      `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, '0')}-${String(new Date().getDate()).padStart(2, '0')}`,
    )
    expect(screen.getByLabelText('Currency')).toHaveValue('USD')
    expect(screen.getByLabelText('Paid by')).toHaveValue(ME)
    expect(screen.getByRole('checkbox', { name: 'Me' })).toBeChecked()
    expect(screen.getByRole('checkbox', { name: 'Other' })).toBeChecked()
    expect(screen.queryByLabelText('Me percentage')).not.toBeInTheDocument()
  })

  it('uses the local date when UTC is already on the next day', () => {
    vi.stubEnv('TZ', 'America/Los_Angeles')
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-03-15T01:00:00.000Z'))

    try {
      renderDialog()
      expect(screen.getByLabelText('Date')).toHaveValue('2026-03-14')
    } finally {
      vi.useRealTimers()
      vi.unstubAllEnvs()
    }
  })

  it('creates an equal-split expense and closes on success', async () => {
    svc.createExpense.mockResolvedValue('new')
    const { onClose } = renderDialog()
    await fillBasics()
    await userEvent.type(screen.getByLabelText('Description'), '  notes ')
    await userEvent.click(screen.getByRole('button', { name: 'Save expense' }))
    await waitFor(() => expect(onClose).toHaveBeenCalled())
    const input = svc.createExpense.mock.calls[0][0]
    expect(input).toMatchObject({
      household_id: 'hh-1',
      paid_by: ME,
      name: 'Dinner',
      description: 'notes',
      amount_minor: 20000,
      currency: 'USD',
      split_type: 'equal',
      splits: [{ user_id: ME }, { user_id: OTHER }],
    })
  })

  it('sends null for an empty description and normalizes currency', async () => {
    svc.createExpense.mockResolvedValue('new')
    renderDialog()
    await fillBasics()
    await userEvent.clear(screen.getByLabelText('Currency'))
    await userEvent.type(screen.getByLabelText('Currency'), 'eur')
    await userEvent.selectOptions(screen.getByLabelText('Paid by'), 'Other')
    await userEvent.click(screen.getByRole('button', { name: 'Save expense' }))
    await waitFor(() => expect(svc.createExpense).toHaveBeenCalled())
    expect(svc.createExpense.mock.calls[0][0]).toMatchObject({ description: null, currency: 'EUR', paid_by: OTHER })
  })

  it('handles zero-decimal currencies', async () => {
    svc.createExpense.mockResolvedValue('new')
    renderDialog({ defaultCurrency: 'JPY' })
    await fillBasics('Ramen', '500')
    await userEvent.click(screen.getByRole('button', { name: 'Save expense' }))
    await waitFor(() => expect(svc.createExpense).toHaveBeenCalled())
    expect(svc.createExpense.mock.calls[0][0].amount_minor).toBe(500000)
  })

  it('shows validation errors without calling the service', async () => {
    renderDialog()
    await fillBasics()
    await userEvent.clear(screen.getByLabelText('Currency'))
    await userEvent.type(screen.getByLabelText('Currency'), 'US')
    submitForm()
    expect(await screen.findByText('Enter a three-letter currency code.')).toBeInTheDocument()
    expect(svc.createExpense).not.toHaveBeenCalled()
  })

  it('rejects zero amounts', async () => {
    renderDialog()
    await fillBasics('Free', '0')
    submitForm()
    expect(await screen.findByText('Enter an amount greater than zero.')).toBeInTheDocument()
  })

  it('restricts typed and pasted amounts to two decimal places', async () => {
    svc.createExpense.mockResolvedValue('new')
    renderDialog()
    const user = userEvent.setup()
    const amount = screen.getByLabelText('Amount')
    await user.type(screen.getByLabelText('Expense name'), 'Dinner')
    await user.click(amount)
    await user.paste('1.234')
    expect(amount).toHaveValue(null)
    expect(screen.getByText('This amount supports 2 decimal places.')).toBeInTheDocument()
    await user.type(amount, '1.2345')
    expect(amount).toHaveValue(1.23)
    await user.paste('4')
    expect(amount).toHaveValue(1.23)
    submitForm()
    expect(svc.createExpense).not.toHaveBeenCalled()
    await user.clear(amount)
    await user.type(amount, '1.23')
    expect(screen.queryByText('This amount supports 2 decimal places.')).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Save expense' }))
    await waitFor(() => expect(svc.createExpense).toHaveBeenCalled())
    expect(svc.createExpense.mock.calls[0][0].amount_minor).toBe(1230)
  })

  it('requires at least one participant', async () => {
    renderDialog()
    await fillBasics()
    await userEvent.click(screen.getByRole('checkbox', { name: 'Me' }))
    await userEvent.click(screen.getByRole('checkbox', { name: 'Other' }))
    submitForm()
    expect(await screen.findByText('Choose a payer and at least one participant.')).toBeInTheDocument()
  })

  it('shows service errors and stays open', async () => {
    svc.createExpense.mockRejectedValue(new Error('server said no'))
    const { onClose } = renderDialog()
    await fillBasics()
    await userEvent.click(screen.getByRole('button', { name: 'Save expense' }))
    expect(await screen.findByText('server said no')).toBeInTheDocument()
    expect(onClose).not.toHaveBeenCalled()
  })

  it('disables actions and shows progress while saving', async () => {
    let resolve!: (v: string) => void
    svc.createExpense.mockReturnValue(new Promise((r) => { resolve = r }))
    renderDialog()
    await fillBasics()
    await userEvent.click(screen.getByRole('button', { name: 'Save expense' }))
    expect(await screen.findByRole('button', { name: 'Saving…' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Cancel' })).toBeDisabled()
    resolve('id')
  })

  it('cancel closes the dialog', async () => {
    const { onClose } = renderDialog()
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(onClose).toHaveBeenCalled()
  })
})

describe('ExpenseDialog amount stepping', () => {
  it.each([
    { mode: 'new', expense: undefined },
    { mode: 'edit', expense: makeExpense({ amount_minor: 22220 }) },
  ])('steps by hundredths and saves the result for $mode expenses', async ({ expense }) => {
    svc.createExpense.mockResolvedValue('new')
    svc.updateExpense.mockResolvedValue('exp-1')
    renderDialog({ expense })
    if (!expense) await fillBasics('Dinner', '22.22')
    const amount = screen.getByLabelText('Amount') as HTMLInputElement

    amount.stepUp()
    fireEvent.input(amount)
    expect(amount.value).toBe('22.23')
    amount.stepDown()
    fireEvent.input(amount)
    expect(amount.value).toBe('22.22')
    amount.stepUp()
    fireEvent.input(amount)
    await userEvent.click(screen.getByRole('button', { name: expense ? 'Save changes' : 'Save expense' }))

    if (expense) {
      await waitFor(() => expect(svc.updateExpense).toHaveBeenCalled())
      expect(svc.updateExpense.mock.calls[0][1].amount_minor).toBe(22230)
    } else {
      await waitFor(() => expect(svc.createExpense).toHaveBeenCalled())
      expect(svc.createExpense.mock.calls[0][0].amount_minor).toBe(22230)
    }
  })
})

describe('ExpenseDialog percentages', () => {
  it('splits evenly when switching to percentages', async () => {
    renderDialog()
    await userEvent.click(screen.getByRole('button', { name: 'Percentages' }))
    expect(screen.getByLabelText('Me percentage')).toHaveValue(50)
    expect(screen.getByLabelText('Other percentage')).toHaveValue(50)
    expect(screen.getByText('Total: 100.00%')).toBeInTheDocument()
  })

  it('redistributes when participants change', async () => {
    renderDialog()
    await userEvent.click(screen.getByRole('button', { name: 'Percentages' }))
    await userEvent.click(screen.getByRole('checkbox', { name: 'Other' }))
    expect(screen.getByLabelText('Me percentage')).toHaveValue(100)
    expect(screen.queryByLabelText('Other percentage')).not.toBeInTheDocument()
  })

  it('rejects totals other than 100', async () => {
    renderDialog()
    await fillBasics()
    await userEvent.click(screen.getByRole('button', { name: 'Percentages' }))
    await userEvent.clear(screen.getByLabelText('Me percentage'))
    await userEvent.type(screen.getByLabelText('Me percentage'), '10')
    expect(screen.getByText('Total: 60.00%')).toBeInTheDocument()
    submitForm()
    expect(await screen.findByText('Participant percentages must total 100%.')).toBeInTheDocument()
    expect(svc.createExpense).not.toHaveBeenCalled()
  })

  it('submits percentages when they total 100', async () => {
    svc.createExpense.mockResolvedValue('id')
    renderDialog()
    await fillBasics()
    await userEvent.click(screen.getByRole('button', { name: 'Percentages' }))
    await userEvent.clear(screen.getByLabelText('Me percentage'))
    await userEvent.type(screen.getByLabelText('Me percentage'), '70')
    await userEvent.clear(screen.getByLabelText('Other percentage'))
    await userEvent.type(screen.getByLabelText('Other percentage'), '30')
    await userEvent.click(screen.getByRole('button', { name: 'Save expense' }))
    await waitFor(() => expect(svc.createExpense).toHaveBeenCalled())
    expect(svc.createExpense.mock.calls[0][0]).toMatchObject({
      split_type: 'percentage',
      splits: [{ user_id: ME, percentage: 70 }, { user_id: OTHER, percentage: 30 }],
    })
  })
})

describe('ExpenseDialog amounts', () => {
  it('stores a three-decimal split amount exactly', async () => {
    svc.createExpense.mockResolvedValue('id')
    renderDialog()
    await fillBasics('Shared', '28.93')
    await userEvent.click(screen.getByRole('button', { name: 'By amount' }))
    await userEvent.clear(screen.getByLabelText('Me amount'))
    await userEvent.type(screen.getByLabelText('Me amount'), '28.93')
    await userEvent.clear(screen.getByLabelText('Other amount'))
    await userEvent.type(screen.getByLabelText('Other amount'), '0')
    await userEvent.click(screen.getByRole('button', { name: 'Save expense' }))
    await waitFor(() => expect(svc.createExpense).toHaveBeenCalled())
    expect(svc.createExpense.mock.calls[0][0]).toMatchObject({
      amount_minor: 28930,
      splits: [
        { user_id: ME, amount_minor: 28930 },
        { user_id: OTHER, amount_minor: 0 },
      ],
    })
  })

  it('splits evenly when switching to by amount', async () => {
    renderDialog()
    await fillBasics('Dinner', '20')
    await userEvent.click(screen.getByRole('button', { name: 'By amount' }))
    expect(screen.getByLabelText('Me amount')).toHaveValue(10)
    expect(screen.getByLabelText('Other amount')).toHaveValue(10)
  })

  it('rejects participant amounts that do not total the expense', async () => {
    renderDialog()
    await fillBasics()
    await userEvent.click(screen.getByRole('button', { name: 'By amount' }))
    await userEvent.clear(screen.getByLabelText('Me amount'))
    await userEvent.type(screen.getByLabelText('Me amount'), '5')
    submitForm()
    expect(await screen.findByText('Participant amounts must total the expense amount.')).toBeInTheDocument()
    expect(svc.createExpense).not.toHaveBeenCalled()
  })

  it('submits participant amounts in minor units', async () => {
    svc.createExpense.mockResolvedValue('id')
    renderDialog()
    await fillBasics()
    await userEvent.click(screen.getByRole('button', { name: 'By amount' }))
    await userEvent.clear(screen.getByLabelText('Me amount'))
    await userEvent.type(screen.getByLabelText('Me amount'), '12')
    await userEvent.clear(screen.getByLabelText('Other amount'))
    await userEvent.type(screen.getByLabelText('Other amount'), '8')
    await userEvent.click(screen.getByRole('button', { name: 'Save expense' }))
    await waitFor(() => expect(svc.createExpense).toHaveBeenCalled())
    expect(svc.createExpense.mock.calls[0][0]).toMatchObject({
      split_type: 'amount',
      splits: [{ user_id: ME, amount_minor: 12000 }, { user_id: OTHER, amount_minor: 8000 }],
    })
  })
})

describe('ExpenseDialog (edit)', () => {
  it('requests deletion of the existing expense without saving', async () => {
    const expense = makeExpense()
    const onDelete = vi.fn()
    renderDialog({ expense, onDelete })
    for (const name of ['Delete', 'Cancel', 'Save changes']) {
      expect(screen.getByRole('button', { name })).toHaveClass('px-2.5', 'py-1', 'text-sm', 'min-h-9', 'sm:px-4', 'sm:py-2', 'sm:text-base')
    }
    await userEvent.click(screen.getByRole('button', { name: 'Delete' }))
    expect(onDelete).toHaveBeenCalledWith(expense)
    expect(svc.updateExpense).not.toHaveBeenCalled()
    expect(svc.deleteExpense).not.toHaveBeenCalled()
  })

  it('disables deletion while saving changes', async () => {
    svc.updateExpense.mockReturnValue(new Promise(() => {}))
    const onDelete = vi.fn()
    renderDialog({ expense: makeExpense(), onDelete })
    await userEvent.click(screen.getByRole('button', { name: 'Save changes' }))
    expect(await screen.findByRole('button', { name: 'Saving…' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Delete' })).toBeDisabled()
    expect(onDelete).not.toHaveBeenCalled()
  })

  it('prefills from the expense', () => {
    renderDialog({ expense: makeExpense({ description: 'Weekly', paid_by: OTHER }) })
    expect(screen.getByRole('dialog', { name: 'Edit expense' })).toBeInTheDocument()
    expect(screen.getByLabelText('Expense name')).toHaveValue('Groceries')
    expect(screen.getByLabelText('Description')).toHaveValue('Weekly')
    expect(screen.getByLabelText('Amount')).toHaveValue(50)
    expect(screen.getByLabelText('Date')).toHaveValue('2026-03-15')
    expect(screen.getByLabelText('Paid by')).toHaveValue(OTHER)
    expect(screen.getByRole('button', { name: 'Save changes' })).toBeInTheDocument()
  })

  it('shows two decimals and preserves stored thousandths when unchanged', async () => {
    svc.updateExpense.mockResolvedValue('exp-1')
    renderDialog({
      expense: makeExpense({
        amount_minor: 50001,
        split_type: 'amount',
        expense_splits: [
          { user_id: ME, share_minor: 25001, percentage: null },
          { user_id: OTHER, share_minor: 25000, percentage: null },
        ],
      }),
    })

    expect(screen.getByLabelText('Amount')).toHaveProperty('value', '50.00')
    expect(screen.getByLabelText('Me amount')).toHaveProperty('value', '25.00')
    expect(screen.getByLabelText('Other amount')).toHaveProperty('value', '25.00')

    await userEvent.click(screen.getByRole('button', { name: 'Save changes' }))
    await waitFor(() => expect(svc.updateExpense).toHaveBeenCalled())

    expect(svc.updateExpense.mock.calls[0][1]).toMatchObject({
      amount_minor: 50001,
      splits: [
        { user_id: ME, amount_minor: 25001 },
        { user_id: OTHER, amount_minor: 25000 },
      ],
    })
  })

  it.each([
    { amountMinor: 1004, displayed: '1.00' },
    { amountMinor: 1005, displayed: '1.01' },
  ])('rounds stored thousandths for display without floating-point errors', ({ amountMinor, displayed }) => {
    renderDialog({ expense: makeExpense({ amount_minor: amountMinor }) })
    expect(screen.getByLabelText('Amount')).toHaveProperty('value', displayed)
  })

  it('preserves an unchanged positive amount that displays as zero', async () => {
    svc.updateExpense.mockResolvedValue('exp-1')
    renderDialog({ expense: makeExpense({ amount_minor: 1 }) })
    expect(screen.getByLabelText('Amount')).toHaveProperty('value', '0.00')

    await userEvent.click(screen.getByRole('button', { name: 'Save changes' }))
    await waitFor(() => expect(svc.updateExpense).toHaveBeenCalled())
    expect(svc.updateExpense.mock.calls[0][1].amount_minor).toBe(1)
  })

  it('stores changed edit amounts at three-decimal precision', async () => {
    svc.updateExpense.mockResolvedValue('exp-1')
    renderDialog({ expense: makeExpense() })

    await userEvent.clear(screen.getByLabelText('Amount'))
    await userEvent.type(screen.getByLabelText('Amount'), '51.23')
    await userEvent.click(screen.getByRole('button', { name: 'Save changes' }))
    await waitFor(() => expect(svc.updateExpense).toHaveBeenCalled())

    expect(svc.updateExpense.mock.calls[0][1].amount_minor).toBe(51230)
  })

  it('only checks participants who were in the split', () => {
    renderDialog({ expense: makeExpense({ expense_splits: [{ user_id: ME, share_minor: 5000, percentage: null }] }) })
    expect(screen.getByRole('checkbox', { name: 'Me' })).toBeChecked()
    expect(screen.getByRole('checkbox', { name: 'Other' })).not.toBeChecked()
  })

  it('updates the existing expense', async () => {
    svc.updateExpense.mockResolvedValue('exp-1')
    const { onClose } = renderDialog({ expense: makeExpense() })
    await userEvent.clear(screen.getByLabelText('Expense name'))
    await userEvent.type(screen.getByLabelText('Expense name'), 'Supermarket')
    await userEvent.click(screen.getByRole('button', { name: 'Save changes' }))
    await waitFor(() => expect(onClose).toHaveBeenCalled())
    const [id, input] = svc.updateExpense.mock.calls[0]
    expect(id).toBe('exp-1')
    expect(input).toMatchObject({ name: 'Supermarket', amount_minor: 50000 })
    expect(svc.createExpense).not.toHaveBeenCalled()
  })

  it('prefills stored percentages', () => {
    renderDialog({
      expense: makeExpense({
        split_type: 'percentage',
        expense_splits: [
          { user_id: ME, share_minor: 3500, percentage: 70 },
          { user_id: OTHER, share_minor: 1500, percentage: 30 },
        ],
      }),
    })
    expect(screen.getByLabelText('Me percentage')).toHaveValue(70)
    expect(screen.getByLabelText('Other percentage')).toHaveValue(30)
  })
})

describe('DeleteExpenseDialog', () => {
  const expense = makeExpense()

  it('is closed without an expense', () => {
    renderWithProviders(<DeleteExpenseDialog householdId="hh-1" expense={undefined} onClose={vi.fn()} />)
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('names the expense being deleted', () => {
    renderWithProviders(<DeleteExpenseDialog householdId="hh-1" expense={expense} onClose={vi.fn()} />)
    expect(screen.getByRole('dialog', { name: 'Delete expense?' })).toBeInTheDocument()
    expect(screen.getByText(/Delete "Groceries"\?/)).toBeInTheDocument()
  })

  it('deletes and closes on success', async () => {
    svc.deleteExpense.mockResolvedValue(undefined)
    const onClose = vi.fn()
    renderWithProviders(<DeleteExpenseDialog householdId="hh-1" expense={expense} onClose={onClose} />)
    await userEvent.click(screen.getByRole('button', { name: 'Delete expense' }))
    await waitFor(() => expect(onClose).toHaveBeenCalled())
    expect(svc.deleteExpense.mock.calls[0][0]).toBe('exp-1')
  })

  it('shows an error and stays open on failure', async () => {
    svc.deleteExpense.mockRejectedValue(new Error('cannot delete'))
    const onClose = vi.fn()
    renderWithProviders(<DeleteExpenseDialog householdId="hh-1" expense={expense} onClose={onClose} />)
    await userEvent.click(screen.getByRole('button', { name: 'Delete expense' }))
    expect(await screen.findByText('cannot delete')).toBeInTheDocument()
    expect(onClose).not.toHaveBeenCalled()
  })

  it('cancel closes without deleting', async () => {
    const onClose = vi.fn()
    renderWithProviders(<DeleteExpenseDialog householdId="hh-1" expense={expense} onClose={onClose} />)
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(onClose).toHaveBeenCalled()
    expect(svc.deleteExpense).not.toHaveBeenCalled()
  })

  it('locks the dialog while deleting', async () => {
    svc.deleteExpense.mockReturnValue(new Promise(() => {}))
    const onClose = vi.fn()
    renderWithProviders(<DeleteExpenseDialog householdId="hh-1" expense={expense} onClose={onClose} />)
    await userEvent.click(screen.getByRole('button', { name: 'Delete expense' }))
    expect(await screen.findByRole('button', { name: 'Deleting...' })).toBeDisabled()
    await userEvent.keyboard('{Escape}')
    expect(onClose).not.toHaveBeenCalled()
  })
})
