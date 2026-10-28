import { act, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  expensesQueryKey,
  useCreateExpense,
  useDeleteExpense,
  useExpenses,
  useUpdateExpense,
} from '../../../../src/components/expenses/hooks/useExpenses.ts'
import type { ExpenseInput } from '../../../../src/services/types.ts'
import { makeExpense } from '../../../utils/factories.ts'
import { renderHookWithProviders } from '../../../utils/render.tsx'

const svc = vi.hoisted(() => ({
  listExpenses: vi.fn(),
  createExpense: vi.fn(),
  updateExpense: vi.fn(),
  deleteExpense: vi.fn(),
}))
vi.mock('../../../../src/services/expenses.ts', () => svc)

const input = { household_id: 'hh-1' } as ExpenseInput

beforeEach(() => {
  Object.values(svc).forEach((fn) => fn.mockReset())
})

describe('useExpenses', () => {
  it('stays idle without a household id', () => {
    const { result } = renderHookWithProviders(() => useExpenses(undefined))
    expect(result.current.fetchStatus).toBe('idle')
    expect(svc.listExpenses).not.toHaveBeenCalled()
  })

  it('loads expenses for a household', async () => {
    svc.listExpenses.mockResolvedValue([makeExpense()])
    const { result } = renderHookWithProviders(() => useExpenses('hh-1'))
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(svc.listExpenses).toHaveBeenCalledWith('hh-1')
    expect(result.current.data).toHaveLength(1)
  })

  it('exposes errors', async () => {
    svc.listExpenses.mockRejectedValue(new Error('boom'))
    const { result } = renderHookWithProviders(() => useExpenses('hh-1'))
    await waitFor(() => expect(result.current.isError).toBe(true))
    expect(result.current.error?.message).toBe('boom')
  })
})

describe('expense mutations', () => {
  it.each([
    ['create', () => useCreateExpense('hh-1'), svc.createExpense, (m: ReturnType<typeof useCreateExpense>) => m.mutateAsync(input), [input]],
    ['update', () => useUpdateExpense('hh-1'), svc.updateExpense, (m: ReturnType<typeof useUpdateExpense>) => m.mutateAsync({ expenseId: 'e1', input }), ['e1', input]],
    ['delete', () => useDeleteExpense('hh-1'), svc.deleteExpense, (m: ReturnType<typeof useDeleteExpense>) => m.mutateAsync('e1'), ['e1']],
  ] as const)('%s calls the service and invalidates the expense list', async (_name, useHook, fn, run, args) => {
    fn.mockResolvedValue('ok')
    const { result, queryClient } = renderHookWithProviders(useHook as () => never)
    const invalidate = vi.spyOn(queryClient, 'invalidateQueries')
    await act(async () => {
      await (run as (m: never) => Promise<unknown>)(result.current)
    })
    expect(fn.mock.calls[0].slice(0, args.length)).toEqual(args)
    expect(invalidate).toHaveBeenCalledWith({ queryKey: expensesQueryKey('hh-1') })
  })

  it('does not invalidate when the service fails', async () => {
    svc.createExpense.mockRejectedValue(new Error('nope'))
    const { result, queryClient } = renderHookWithProviders(() => useCreateExpense('hh-1'))
    const invalidate = vi.spyOn(queryClient, 'invalidateQueries')
    await act(async () => {
      await result.current.mutateAsync(input).catch(() => {})
    })
    expect(invalidate).not.toHaveBeenCalled()
  })
})
