import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { ExpenseActions } from '../../../src/components/expenses/ExpenseActions.tsx'
import { ExpenseFilters } from '../../../src/components/expenses/ExpenseFilters.tsx'
import { ExpenseList } from '../../../src/components/expenses/ExpenseList.tsx'
import { emptyFilters, type ExpenseFilterValues } from '../../../src/components/expenses/expenseUtils.ts'
import { BalanceCards } from '../../../src/components/dashboard/BalanceCards.tsx'
import { defaultMembers, makeExpense, ME, OTHER } from '../../utils/factories.ts'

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

  it('keeps the clear button rendered but disabled until a filter is set', async () => {
    render(<Harness />)
    const clear = screen.getByRole('button', { name: 'Clear filters' })
    expect(clear).toBeDisabled()
    await userEvent.type(screen.getByLabelText('Search expenses'), 'x')
    expect(clear).toBeEnabled()
  })

  it('clears every filter', async () => {
    const onChange = vi.fn()
    render(<Harness initial={{ search: 'x', payer: ME, dateFrom: '2026-01-01', dateTo: '2026-02-01' }} onChange={onChange} />)
    await userEvent.click(screen.getByRole('button', { name: 'Clear filters' }))
    expect(onChange).toHaveBeenCalledWith(emptyFilters)
    expect(screen.getByLabelText('Search expenses')).toHaveValue('')
    expect(screen.getByLabelText('Paid by')).toHaveValue('')
    expect(screen.getByRole('button', { name: 'Clear filters' })).toBeDisabled()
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
    makeExpense({ id: '2', name: 'Rent', paid_by: OTHER, amount_minor: 100000, expense_splits: [{ user_id: ME, share_minor: 100000, percentage: null }] }),
  ]
  const setup = () => {
    const onEdit = vi.fn()
    const onDelete = vi.fn()
    render(<ExpenseList expenses={expenses} members={defaultMembers()} deleting={false} onEdit={onEdit} onDelete={onDelete} />)
    return { onEdit, onDelete }
  }

  it('renders a row per expense in the table', () => {
    setup()
    const table = screen.getByRole('table', { name: 'Recent household expenses' })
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
    const list = screen.getByRole('list', { name: 'Recent household expenses' })
    expect(within(list).getAllByRole('listitem')).toHaveLength(2)
    expect(within(list).getByText('Paid by Other')).toBeInTheDocument()
  })

  it('falls back to "Member" for unknown payers', () => {
    render(<ExpenseList expenses={[makeExpense({ paid_by: 'ghost' })]} members={defaultMembers()} deleting={false} onEdit={vi.fn()} onDelete={vi.fn()} />)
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
})

describe('BalanceCards', () => {
  it('shows "No balance" for every card without expenses', () => {
    render(<BalanceCards expenses={[]} currentUserId={ME} />)
    expect(screen.getAllByText('No balance')).toHaveLength(3)
  })

  it('shows owed, owes and net per currency', () => {
    const expenses = [
      makeExpense({ id: 'a' }),
      makeExpense({ id: 'b', paid_by: OTHER, amount_minor: 1000, expense_splits: [{ user_id: ME, share_minor: 400, percentage: null }, { user_id: OTHER, share_minor: 600, percentage: null }] }),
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
