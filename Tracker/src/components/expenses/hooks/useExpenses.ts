import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  createExpense,
  deleteExpense,
  listExpenses,
  updateExpense,
} from '../../../services/expenses.ts'
import type { ExpenseInput } from '../../../services/types.ts'

export const expensesQueryKey = (householdId: string) =>
  ['expenses', householdId] as const

export function useExpenses(householdId: string | undefined) {
  return useQuery({
    queryKey: expensesQueryKey(householdId ?? ''),
    queryFn: () => listExpenses(householdId!),
    enabled: Boolean(householdId),
  })
}

function useRefreshExpenses(householdId: string) {
  const queryClient = useQueryClient()
  return () => queryClient.invalidateQueries({ queryKey: expensesQueryKey(householdId) })
}

export function useCreateExpense(householdId: string) {
  const refresh = useRefreshExpenses(householdId)
  return useMutation({
    mutationFn: (input: ExpenseInput) => createExpense(input),
    onSuccess: refresh,
  })
}

export function useUpdateExpense(householdId: string) {
  const refresh = useRefreshExpenses(householdId)
  return useMutation({
    mutationFn: ({ expenseId, input }: { expenseId: string; input: ExpenseInput }) =>
      updateExpense(expenseId, input),
    onSuccess: refresh,
  })
}

export function useDeleteExpense(householdId: string) {
  const refresh = useRefreshExpenses(householdId)
  return useMutation({
    mutationFn: deleteExpense,
    onSuccess: refresh,
  })
}