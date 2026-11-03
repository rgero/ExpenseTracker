import { getSupabaseClient } from './supabase.ts'
import type { Expense, ExpenseInput } from './types.ts'

function toRpcSplits(input: ExpenseInput) {
  return input.splits.map((split) => ({
    user_id: split.user_id,
    ...(input.split_type === 'percentage'
      ? { percentage: split.percentage }
      : input.split_type === 'amount'
        ? { amount_minor: split.amount_minor }
        : {}),
  }))
}

export async function listExpenses(householdId: string): Promise<Expense[]> {
  const client = getSupabaseClient()
  const { data: expenses, error } = await client
    .from('expenses')
    .select('*')
    .eq('household_id', householdId)
    .order('expense_date', { ascending: false })
    .order('created_at', { ascending: false })
  if (error) throw error
  if (!expenses?.length) return []

  const { data: splits, error: splitError } = await client
    .from('expense_splits')
    .select('expense_id, user_id, share_minor, percentage')
    .in('expense_id', expenses.map((expense) => expense.id))
  if (splitError) throw splitError

  return expenses.map((expense) => ({
    ...expense,
    expense_splits: (splits ?? [])
      .filter((split) => split.expense_id === expense.id)
      .map(({ user_id, share_minor, percentage }) => ({
        user_id,
        share_minor,
        percentage,
      })),
  }))
}

export async function createExpense(input: ExpenseInput): Promise<string> {
  const { data, error } = await getSupabaseClient().rpc('expense_create', {
    p_household_id: input.household_id,
    p_paid_by: input.paid_by,
    p_name: input.name,
    p_description: input.description ?? null,
    p_amount_minor: input.amount_minor,
    p_currency: input.currency.toUpperCase(),
    p_expense_date: input.expense_date,
    p_split_type: input.split_type,
    p_splits: toRpcSplits(input),
  })
  if (error) throw error
  if (!data) throw new Error('Expense creation returned no result.')
  return data
}

export async function updateExpense(
  expenseId: string,
  input: ExpenseInput,
): Promise<string> {
  const { data, error } = await getSupabaseClient().rpc('expense_update', {
    p_expense_id: expenseId,
    p_paid_by: input.paid_by,
    p_name: input.name,
    p_description: input.description ?? null,
    p_amount_minor: input.amount_minor,
    p_currency: input.currency.toUpperCase(),
    p_expense_date: input.expense_date,
    p_split_type: input.split_type,
    p_splits: toRpcSplits(input),
  })
  if (error) throw error
  if (!data) throw new Error('Expense update returned no result.')
  return data
}

export async function deleteExpense(expenseId: string) {
  const { error } = await getSupabaseClient().rpc('expense_delete', {
    p_expense_id: expenseId,
  })
  if (error) throw error
}