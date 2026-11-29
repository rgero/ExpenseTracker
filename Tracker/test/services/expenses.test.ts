import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  createExpense,
  deleteExpense,
  listExpenses,
  updateExpense,
} from '../../src/services/expenses.ts'
import type { ExpenseInput } from '../../src/services/types.ts'
import { createFakeSupabase } from '../utils/supabaseMock.ts'

const fake = createFakeSupabase()
vi.mock('../../src/services/supabase.ts', () => ({
  getSupabaseClient: () => fake.client,
}))

const baseInput: ExpenseInput = {
  household_id: 'hh-1',
  paid_by: 'u1',
  name: 'Lunch',
  amount_minor: 12000,
  currency: 'usd',
  expense_date: '2026-03-01',
  split_type: 'equal',
  splits: [{ user_id: 'u1', percentage: 60 }, { user_id: 'u2', percentage: 40 }],
}

beforeEach(() => {
  fake.client.rpc.mockClear()
  fake.client.from.mockClear()
  fake.queries.length = 0
})

describe('listExpenses', () => {
  it('returns an empty list without querying splits when there are no expenses', async () => {
    fake.queueTable('expenses', { data: [] })
    expect(await listExpenses('hh-1')).toEqual([])
    expect(fake.client.from).toHaveBeenCalledTimes(1)
  })

  it('filters by household and orders newest first', async () => {
    fake.queueTable('expenses', { data: [] })
    await listExpenses('hh-1')
    const [query] = fake.queriesFor('expenses')
    expect(fake.callArgs(query, 'eq')).toEqual(['household_id', 'hh-1'])
    expect(query.calls.filter(([name]) => name === 'order').map(([, args]) => args[0])).toEqual([
      'expense_date',
      'created_at',
    ])
  })

  it('attaches the matching splits to each expense', async () => {
    fake.queueTable('expenses', { data: [{ id: 'e1' }, { id: 'e2' }] })
    fake.queueTable('expense_splits', {
      data: [
        { expense_id: 'e1', user_id: 'u1', share_minor: 100, percentage: null },
        { expense_id: 'e2', user_id: 'u2', share_minor: 200, percentage: 50 },
      ],
    })
    const result = await listExpenses('hh-1')
    expect(result[0].expense_splits).toEqual([{ user_id: 'u1', share_minor: 100, percentage: null }])
    expect(result[1].expense_splits).toEqual([{ user_id: 'u2', share_minor: 200, percentage: 50 }])
  })

  it('throws when the expenses query fails', async () => {
    fake.queueTable('expenses', { error: new Error('boom') })
    await expect(listExpenses('hh-1')).rejects.toThrow('boom')
  })

  it('throws when the splits query fails', async () => {
    fake.queueTable('expenses', { data: [{ id: 'e1' }] })
    fake.queueTable('expense_splits', { error: new Error('split boom') })
    await expect(listExpenses('hh-1')).rejects.toThrow('split boom')
  })
})

describe('createExpense', () => {
  it('maps input to rpc params and upper-cases the currency', async () => {
    fake.setRpc('expense_create', { data: 'new-id' })
    expect(await createExpense(baseInput)).toBe('new-id')
    expect(fake.client.rpc).toHaveBeenCalledWith('expense_create', expect.objectContaining({
      p_household_id: 'hh-1',
      p_paid_by: 'u1',
      p_name: 'Lunch',
      p_description: null,
      p_amount_minor: 12000,
      p_currency: 'USD',
      p_split_type: 'equal',
    }))
  })

  it('omits percentages for equal splits', async () => {
    fake.setRpc('expense_create', { data: 'id' })
    await createExpense(baseInput)
    const params = fake.client.rpc.mock.calls[0][1] as { p_splits: unknown[] }
    expect(params.p_splits).toEqual([{ user_id: 'u1' }, { user_id: 'u2' }])
  })

  it('includes percentages for percentage splits', async () => {
    fake.setRpc('expense_create', { data: 'id' })
    await createExpense({ ...baseInput, split_type: 'percentage' })
    const params = fake.client.rpc.mock.calls[0][1] as { p_splits: unknown[] }
    expect(params.p_splits).toEqual([
      { user_id: 'u1', percentage: 60 },
      { user_id: 'u2', percentage: 40 },
    ])
  })

  it('includes minor-unit amounts for amount splits', async () => {
    fake.setRpc('expense_create', { data: 'id' })
    await createExpense({
      ...baseInput,
      split_type: 'amount',
      splits: [{ user_id: 'u1', amount_minor: 7000 }, { user_id: 'u2', amount_minor: 5000 }],
    })
    const params = fake.client.rpc.mock.calls[0][1] as { p_splits: unknown[] }
    expect(params.p_splits).toEqual([
      { user_id: 'u1', amount_minor: 7000 },
      { user_id: 'u2', amount_minor: 5000 },
    ])
  })

  it('throws the rpc error', async () => {
    fake.setRpc('expense_create', { error: new Error('denied') })
    await expect(createExpense(baseInput)).rejects.toThrow('denied')
  })

  it('throws when no id is returned', async () => {
    fake.setRpc('expense_create', { data: null })
    await expect(createExpense(baseInput)).rejects.toThrow('returned no result')
  })
})

describe('updateExpense', () => {
  it('sends the expense id and mapped fields', async () => {
    fake.setRpc('expense_update', { data: 'e1' })
    expect(await updateExpense('e1', { ...baseInput, description: 'Notes' })).toBe('e1')
    expect(fake.client.rpc).toHaveBeenCalledWith('expense_update', expect.objectContaining({
      p_expense_id: 'e1',
      p_description: 'Notes',
      p_currency: 'USD',
    }))
  })

  it('throws on error and on empty result', async () => {
    fake.setRpc('expense_update', { error: new Error('nope') })
    await expect(updateExpense('e1', baseInput)).rejects.toThrow('nope')
    fake.setRpc('expense_update', { data: null })
    await expect(updateExpense('e1', baseInput)).rejects.toThrow('returned no result')
  })
})

describe('deleteExpense', () => {
  it('calls the delete rpc', async () => {
    fake.setRpc('expense_delete', {})
    await deleteExpense('e1')
    expect(fake.client.rpc).toHaveBeenCalledWith('expense_delete', { p_expense_id: 'e1' })
  })

  it('throws the rpc error', async () => {
    fake.setRpc('expense_delete', { error: new Error('cannot delete') })
    await expect(deleteExpense('e1')).rejects.toThrow('cannot delete')
  })
})
