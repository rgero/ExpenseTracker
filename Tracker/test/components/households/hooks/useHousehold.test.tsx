import { act, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  householdQueryKey,
  useArchiveHousehold,
  useCreateHousehold,
  useHouseholdMembers,
  useJoinHousehold,
  useLeaveHousehold,
  useMyHousehold,
  useRegenerateJoinCode,
  useRemoveHouseholdMember,
  useUpdateHousehold,
} from '../../../../src/components/households/hooks/useHousehold.ts'
import { defaultMembers, makeHousehold } from '../../../utils/factories.ts'
import { renderHookWithProviders } from '../../../utils/render.tsx'

const svc = vi.hoisted(() => ({
  archiveHousehold: vi.fn(),
  createHousehold: vi.fn(),
  getMyHousehold: vi.fn(),
  leaveHousehold: vi.fn(),
  joinHousehold: vi.fn(),
  listHouseholdMembers: vi.fn(),
  removeHouseholdMember: vi.fn(),
  regenerateJoinCode: vi.fn(),
  updateHousehold: vi.fn(),
}))
vi.mock('../../../../src/services/households.ts', () => svc)

beforeEach(() => {
  Object.values(svc).forEach((fn) => fn.mockReset())
})

describe('queries', () => {
  it('useMyHousehold loads the household', async () => {
    svc.getMyHousehold.mockResolvedValue(makeHousehold())
    const { result } = renderHookWithProviders(() => useMyHousehold())
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(result.current.data?.household.name).toBe('Home')
  })

  it('useMyHousehold supports no household', async () => {
    svc.getMyHousehold.mockResolvedValue(null)
    const { result } = renderHookWithProviders(() => useMyHousehold())
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(result.current.data).toBeNull()
  })

  it('useHouseholdMembers is idle without an id', () => {
    const { result } = renderHookWithProviders(() => useHouseholdMembers(undefined))
    expect(result.current.fetchStatus).toBe('idle')
  })

  it('useHouseholdMembers loads members', async () => {
    svc.listHouseholdMembers.mockResolvedValue(defaultMembers())
    const { result } = renderHookWithProviders(() => useHouseholdMembers('hh-1'))
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(svc.listHouseholdMembers).toHaveBeenCalledWith('hh-1')
    expect(result.current.data).toHaveLength(2)
  })
})

describe('mutations that refresh the household', () => {
  it.each([
    ['join', () => useJoinHousehold(), svc.joinHousehold, (m: ReturnType<typeof useJoinHousehold>) => m.mutateAsync('code'), ['code']],
    ['update', () => useUpdateHousehold(), svc.updateHousehold, (m: ReturnType<typeof useUpdateHousehold>) => m.mutateAsync({ householdId: 'hh-1', name: 'New' }), ['hh-1', 'New']],
    ['leave', () => useLeaveHousehold(), svc.leaveHousehold, (m: ReturnType<typeof useLeaveHousehold>) => m.mutateAsync(), []],
  ] as const)('%s calls the service and invalidates the household', async (_n, useHook, fn, run, args) => {
    fn.mockResolvedValue(undefined)
    const { result, queryClient } = renderHookWithProviders(useHook as () => never)
    const invalidate = vi.spyOn(queryClient, 'invalidateQueries')
    await act(async () => {
      await (run as (m: never) => Promise<unknown>)(result.current)
    })
    expect(fn.mock.calls[0].slice(0, args.length)).toEqual(args)
    expect(invalidate).toHaveBeenCalledWith({ queryKey: householdQueryKey })
  })

  it('remove member invalidates household and members', async () => {
    svc.removeHouseholdMember.mockResolvedValue(undefined)
    const { result, queryClient } = renderHookWithProviders(() => useRemoveHouseholdMember('hh-1'))
    const invalidate = vi.spyOn(queryClient, 'invalidateQueries')
    await act(async () => {
      await result.current.mutateAsync('u2')
    })
    expect(svc.removeHouseholdMember).toHaveBeenCalledWith('hh-1', 'u2')
    expect(invalidate).toHaveBeenCalledWith({ queryKey: householdQueryKey })
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['household-members', 'hh-1'] })
  })

  it('archive invalidates household and expenses', async () => {
    svc.archiveHousehold.mockResolvedValue(undefined)
    const { result, queryClient } = renderHookWithProviders(() => useArchiveHousehold())
    const invalidate = vi.spyOn(queryClient, 'invalidateQueries')
    await act(async () => {
      await result.current.mutateAsync('hh-1')
    })
    expect(svc.archiveHousehold.mock.calls[0][0]).toBe('hh-1')
    expect(invalidate).toHaveBeenCalledWith({ queryKey: householdQueryKey })
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['expenses'] })
  })

  it('does not invalidate when a mutation fails', async () => {
    svc.joinHousehold.mockRejectedValue(new Error('expired'))
    const { result, queryClient } = renderHookWithProviders(() => useJoinHousehold())
    const invalidate = vi.spyOn(queryClient, 'invalidateQueries')
    await act(async () => {
      await result.current.mutateAsync('x').catch(() => {})
    })
    expect(invalidate).not.toHaveBeenCalled()
  })
})

describe('mutations without refresh', () => {
  it('create returns the service result', async () => {
    svc.createHousehold.mockResolvedValue({ household_id: 'hh-1', join_code: 'abc' })
    const { result } = renderHookWithProviders(() => useCreateHousehold())
    let value: unknown
    await act(async () => {
      value = await result.current.mutateAsync('Home')
    })
    expect(value).toEqual({ household_id: 'hh-1', join_code: 'abc' })
  })

  it('regenerate join code returns the new code', async () => {
    svc.regenerateJoinCode.mockResolvedValue('newcode')
    const { result } = renderHookWithProviders(() => useRegenerateJoinCode())
    let value: unknown
    await act(async () => {
      value = await result.current.mutateAsync('hh-1')
    })
    expect(value).toBe('newcode')
  })
})
