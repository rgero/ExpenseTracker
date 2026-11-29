import { fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { ExpenseActions } from '../../../src/components/expenses/ExpenseActions.tsx'
import { ExpenseFilters } from '../../../src/components/expenses/ExpenseFilters.tsx'
import { ExpenseList } from '../../../src/components/expenses/ExpenseList.tsx'
import { emptyFilters, type ExpenseFilterValues } from '../../../src/components/expenses/expenseUtils.ts'
import { BalanceCards } from '../../../src/components/dashboard/BalanceCards.tsx'
import { defaultMembers, makeExpense, ME, OTHER } from '../../utils/factories.ts'
import type { ExpenseSortPreference } from '../../../src/services/types.ts'

describe('ExpenseFilters', () => {
  function Harness({ initial = emptyFilters, onChange }: { initial?: ExpenseFilterValues; onChange?: (f: ExpenseFilterValues) => void }) {
    const [filters, setFilters] = useState(initial)
    return (
      <ExpenseFilters
        filters={filters}
        members={defaultMembers()}
        onChange={(next) => {
          setFilters(next)
          onChange?.(next)
        }}
      />
    )
  }

  it('lists members in the payer select', () => {
    render(<Harness />)
    const options = within(screen.getByLabelText('Paid by')).getAllByRole('option').map((o) => o.textContent)
    expect(options).toEqual(['Anyone', 'Me', 'Other'])
  })

  it('stacks controls vertically inside the filter dialog', () => {
    render(<Harness />)
    expect(screen.getByLabelText('Search expenses').parentElement?.parentElement).toHaveClass('flex-col')
    expect(screen.getByLabelText('Search expenses')).toHaveClass('w-full')
  })

  it('reports search changes', async () => {
    const onChange = vi.fn()
    render(<Harness onChange={onChange} />)
    await userEvent.type(screen.getByLabelText('Search expenses'), 'a')
    expect(onChange).toHaveBeenLastCalledWith({ ...emptyFilters, search: 'a' })
  })

  it('reports payer changes', async () => {
    const onChange = vi.fn()
    render(<Harness onChange={onChange} />)
    await userEvent.selectOptions(screen.getByLabelText('Paid by'), 'Other')
    expect(onChange).toHaveBeenLastCalledWith({ ...emptyFilters, payer: OTHER })
  })

  it('reports date changes', async () => {
    const onChange = vi.fn()
    render(<Harness onChange={onChange} />)
    await userEvent.type(screen.getByLabelText('From'), '2026-01-02')
    expect(onChange).toHaveBeenLastCalledWith({ ...emptyFilters, dateFrom: '2026-01-02' })
    await userEvent.type(screen.getByLabelText('To'), '2026-02-03')
    expect(onChange).toHaveBeenLastCalledWith({ ...emptyFilters, dateFrom: '2026-01-02', dateTo: '2026-02-03' })
  })

})

describe('ExpenseActions', () => {
  it('calls onEdit and onDelete with the expense', async () => {
    const expense = makeExpense()
    const onEdit = vi.fn()
    const onDelete = vi.fn()
    render(<ExpenseActions expense={expense} deleting={false} onEdit={onEdit} onDelete={onDelete} />)
    await userEvent.click(screen.getByRole('button', { name: 'Edit Groceries' }))
    await userEvent.click(screen.getByRole('button', { name: 'Delete Groceries' }))
    expect(onEdit).toHaveBeenCalledWith(expense)
    expect(onDelete).toHaveBeenCalledWith(expense)
  })

  it('disables delete while deleting', () => {
    render(<ExpenseActions expense={makeExpense()} deleting onEdit={vi.fn()} onDelete={vi.fn()} />)
    expect(screen.getByRole('button', { name: 'Delete Groceries' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Edit Groceries' })).toBeEnabled()
  })
})

describe('ExpenseList', () => {
  const expenses = [
    makeExpense({ id: '1', name: 'Groceries' }),
    makeExpense({ id: '2', name: 'Rent', paid_by: OTHER, amount_minor: 1000000, expense_splits: [{ user_id: ME, share_minor: 600000, percentage: null }] }),
  ]
  const setup = () => {
    const onEdit = vi.fn()
    const onDelete = vi.fn()
    render(<ExpenseList expenses={expenses} members={defaultMembers()} currentUserId={ME} deleting={false} onEdit={onEdit} onDelete={onDelete} />)
    return { onEdit, onDelete }
  }

  it('renders a row per expense in the table', () => {
    setup()
    const table = screen.getByRole('table', { name: 'Household expenses' })
    expect(within(table).getAllByRole('row')).toHaveLength(3)
    expect(within(table).getByText('Groceries')).toBeInTheDocument()
    expect(within(table).getByText('$1,000.00')).toBeInTheDocument()
  })

  it('shows payer names and participant counts', () => {
    setup()
    const table = screen.getByRole('table')
    const rentRow = within(table).getByText('Rent').closest('tr')!
    expect(within(rentRow).getByText('Other')).toBeInTheDocument()
    expect(within(rentRow).getByText('1 participant')).toBeInTheDocument()
    const groceriesRow = within(table).getByText('Groceries').closest('tr')!
    expect(within(groceriesRow).getByText('2 participants')).toBeInTheDocument()
  })

  it('renders the mobile list too', () => {
    setup()
    const list = screen.getByRole('list', { name: 'Household expenses' })
    expect(within(list).getAllByRole('listitem')).toHaveLength(2)
    expect(within(list).getByText('Paid by Other')).toBeInTheDocument()
  })

  it('edits mobile expenses only on activation, not on a scrolling gesture', async () => {
    const { onEdit, onDelete } = setup()
    const list = screen.getByRole('list', { name: 'Household expenses' })
    expect(within(list).queryByRole('button', { name: 'Delete Rent' })).not.toBeInTheDocument()
    const card = within(list).getByRole('button', { name: 'Edit Rent' })
    expect(card).toHaveClass('touch-pan-y')
    fireEvent.touchStart(card, { touches: [{ clientX: 100, clientY: 200 }] })
    fireEvent.touchMove(card, { touches: [{ clientX: 100, clientY: 100 }] })
    fireEvent.touchEnd(card)
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(onEdit).not.toHaveBeenCalled()
    expect(onDelete).not.toHaveBeenCalled()

    await userEvent.click(card)
    expect(onEdit).toHaveBeenCalledWith(expenses[1])
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(onDelete).not.toHaveBeenCalled()
  })

  it('supports keyboard activation of mobile editing', async () => {
    const { onEdit, onDelete } = setup()
    const card = within(screen.getByRole('list')).getByRole('button', { name: 'Edit Rent' })
    card.focus()
    await userEvent.keyboard('{Enter}')
    expect(onEdit).toHaveBeenCalledWith(expenses[1])
    expect(onDelete).not.toHaveBeenCalled()
  })

  it('shows your share for each expense and a dash when you are not a participant', () => {
    render(
      <ExpenseList
        expenses={[
          makeExpense({ id: '1', name: 'Groceries' }),
          makeExpense({ id: '2', name: 'Solo', expense_splits: [{ user_id: OTHER, share_minor: 5000, percentage: null }] }),
        ]}
        members={defaultMembers()}
        currentUserId={ME}
        deleting={false}
        onEdit={vi.fn()}
        onDelete={vi.fn()}
      />,
    )
    const table = screen.getByRole('table')
    const groceriesRow = within(table).getByText('Groceries').closest('tr')!
    expect(within(groceriesRow).getByText('$25.00')).toBeInTheDocument()
    const soloRow = within(table).getByText('Solo').closest('tr')!
    expect(within(soloRow).getByText('-')).toBeInTheDocument()
    const list = screen.getByRole('list', { name: 'Household expenses' })
    expect(within(list).getByText('$25.00')).toBeInTheDocument()
    expect(within(list).getByText('-')).toBeInTheDocument()
    const shareLabels = within(list).getAllByText('Your share:')
    expect(shareLabels).toHaveLength(2)
    for (const label of shareLabels) {
      expect(label).toHaveClass('sr-only')
      expect(label.parentElement).not.toHaveAttribute('title')
      expect(label.parentElement?.parentElement).toHaveClass('text-right', 'tabular-nums')
    }
  })

  it('falls back to "Member" for unknown payers', () => {
    render(<ExpenseList expenses={[makeExpense({ paid_by: 'ghost' })]} members={defaultMembers()} currentUserId={ME} deleting={false} onEdit={vi.fn()} onDelete={vi.fn()} />)
    expect(within(screen.getByRole('table')).getByText('Member')).toBeInTheDocument()
  })

  it('wires edit and delete to the right expense', async () => {
    const { onEdit, onDelete } = setup()
    const table = screen.getByRole('table')
    await userEvent.click(within(table).getByRole('button', { name: 'Edit Rent' }))
    await userEvent.click(within(table).getByRole('button', { name: 'Delete Groceries' }))
    expect(onEdit).toHaveBeenCalledWith(expenses[1])
    expect(onDelete).toHaveBeenCalledWith(expenses[0])
  })

  it('supports header keyboard sorting, aria-sort and equivalent mobile controls', async () => {
    function Harness() {
      const [sort, setSort] = useState<ExpenseSortPreference>({ expense_sort_by: 'date', expense_sort_direction: 'desc' })
      return <ExpenseList expenses={expenses} members={defaultMembers()} currentUserId={ME} deleting={false} onEdit={vi.fn()} onDelete={vi.fn()} sort={sort} onSortChange={setSort} />
    }
    render(<Harness />)
    const header = screen.getByRole('columnheader', { name: 'Date' })
    expect(header).toHaveAttribute('aria-sort', 'descending')
    const expenseButton = screen.getByRole('button', { name: 'Sort by Expense ascending' })
    expenseButton.focus()
    await userEvent.keyboard('{Enter}')
    expect(expenseButton.closest('th')).toHaveAttribute('aria-sort', 'ascending')
    expect(header).not.toHaveAttribute('aria-sort')
    await userEvent.click(screen.getByRole('button', { name: 'Sort by Expense descending' }))
    expect(expenseButton.closest('th')).toHaveAttribute('aria-sort', 'descending')
    await userEvent.selectOptions(screen.getByLabelText('Sort expenses by'), 'amount')
    expect(screen.getByRole('columnheader', { name: 'Amount' })).toHaveAttribute('aria-sort', 'ascending')
    await userEvent.click(screen.getByRole('button', { name: 'Sort descending' }))
    expect(screen.getByRole('columnheader', { name: 'Amount' })).toHaveAttribute('aria-sort', 'descending')
    expect(within(screen.getByRole('columnheader', { name: 'Actions' })).queryByRole('button')).not.toBeInTheDocument()
  })

  it('disables sorting while preferences load', () => {
    render(<ExpenseList expenses={expenses} members={defaultMembers()} currentUserId={ME} deleting={false} onEdit={vi.fn()} onDelete={vi.fn()} onSortChange={vi.fn()} sortDisabled />)
    expect(screen.getByRole('button', { name: 'Sort by Date ascending' })).toBeDisabled()
    expect(screen.getByLabelText('Sort expenses by')).toBeDisabled()
  })
})

describe('BalanceCards', () => {
  it('features net balance above two compact mobile cards while preserving the desktop grid', () => {
    render(<BalanceCards expenses={[makeExpense()]} currentUserId={ME} />)
    expect(screen.getByLabelText('Balance summary')).toHaveClass('grid-cols-2', 'sm:grid-cols-3')
    expect(screen.getByText('Net balance').closest('div')).toHaveClass('order-first', 'col-span-2', 'sm:order-none', 'sm:col-span-1')
    expect(screen.getByText('Owed to you').closest('div')).toHaveClass('min-w-0', 'p-3', 'sm:p-5')
    expect(screen.getByText('You owe').closest('div')).toHaveClass('min-w-0', 'p-3', 'sm:p-5')
  })

  it('shows "No balance" for every card without expenses', () => {
    render(<BalanceCards expenses={[]} currentUserId={ME} />)
    expect(screen.getAllByText('No balance')).toHaveLength(3)
  })

  it('shows owed, owes and net per currency', () => {
    const expenses = [
      makeExpense({ id: 'a' }),
      makeExpense({ id: 'b', paid_by: OTHER, amount_minor: 10000, expense_splits: [{ user_id: ME, share_minor: 4000, percentage: null }, { user_id: OTHER, share_minor: 6000, percentage: null }] }),
    ]
    render(<BalanceCards expenses={expenses} currentUserId={ME} />)
    const card = (label: string) => screen.getByText(label).closest('div')!
    expect(within(card('Owed to you')).getByText(/25\.00/)).toBeInTheDocument()
    expect(within(card('You owe')).getByText(/4\.00/)).toBeInTheDocument()
    expect(within(card('Net balance')).getByText(/21\.00/)).toBeInTheDocument()
  })

  it('lists currencies separately in sorted order', () => {
    const expenses = [makeExpense({ id: 'a', currency: 'USD' }), makeExpense({ id: 'b', currency: 'EUR' })]
    render(<BalanceCards expenses={expenses} currentUserId={ME} />)
    const owed = screen.getByText('Owed to you').closest('div')!
    const codes = within(owed).getAllByText(/^(EUR|USD)$/).map((n) => n.textContent)
    expect(codes).toEqual(['EUR', 'USD'])
  })
})
