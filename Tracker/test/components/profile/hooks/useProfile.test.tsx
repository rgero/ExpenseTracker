import { act, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  profileQueryKey,
  useMyProfile,
  useUpdateMyProfile,
  useUpdateMyExpenseSort,
} from '../../../../src/components/profile/hooks/useProfile.ts'
import { makeProfile, ME } from '../../../utils/factories.ts'
import { renderHookWithProviders } from '../../../utils/render.tsx'

const svc = vi.hoisted(() => ({ getMyProfile: vi.fn(), updateMyProfile: vi.fn(), updateMyExpenseSort: vi.fn() }))
vi.mock('../../../../src/services/profiles.ts', () => svc)

beforeEach(() => {
  svc.getMyProfile.mockReset()
  svc.updateMyProfile.mockReset()
  svc.updateMyExpenseSort.mockReset()
})

describe('useMyProfile', () => {
  it('is idle when signed out', () => {
    const { result } = renderHookWithProviders(() => useMyProfile(), { user: null })
    expect(result.current.fetchStatus).toBe('idle')
    expect(svc.getMyProfile).not.toHaveBeenCalled()
  })

  it('loads the profile when signed in', async () => {
    svc.getMyProfile.mockResolvedValue(makeProfile())
    const { result } = renderHookWithProviders(() => useMyProfile())
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(result.current.data?.display_name).toBe('Me')
  })
})

describe('useUpdateMyProfile', () => {
  const input = { display_name: 'New', default_currency: 'EUR', theme_mode: 'dark' as const }

  it('caches the saved profile and refreshes household members', async () => {
    const saved = makeProfile({ display_name: 'New' })
    svc.updateMyProfile.mockResolvedValue(saved)
    const { result, queryClient } = renderHookWithProviders(() => useUpdateMyProfile())
    const invalidate = vi.spyOn(queryClient, 'invalidateQueries')
    await act(async () => {
      await result.current.mutateAsync(input)
    })
    expect(svc.updateMyProfile.mock.calls[0][0]).toEqual(input)
    expect(queryClient.getQueryData([...profileQueryKey, ME])).toEqual(saved)
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['household-members'] })
  })

  it('surfaces failures', async () => {
    svc.updateMyProfile.mockRejectedValue(new Error('invalid'))
    const { result } = renderHookWithProviders(() => useUpdateMyProfile())
    await act(async () => {
      await result.current.mutateAsync(input).catch(() => {})
    })
    await waitFor(() => expect(result.current.error?.message).toBe('invalid'))
  })

  it('does not replace a newer sort preference with an older settings response', async () => {
    svc.updateMyProfile.mockResolvedValue(makeProfile({ display_name: 'New' }))
    const { result, queryClient } = renderHookWithProviders(() => useUpdateMyProfile())
    queryClient.setQueryData([...profileQueryKey, ME], makeProfile({ expense_sort_by: 'amount' }))
    await act(async () => { await result.current.mutateAsync(input) })
    expect(queryClient.getQueryData([...profileQueryKey, ME])).toMatchObject({ display_name: 'New', expense_sort_by: 'amount' })
  })
})

describe('useUpdateMyExpenseSort', () => {
  const first = { expense_sort_by: 'amount', expense_sort_direction: 'asc' } as const
  const second = { ...first, expense_sort_direction: 'desc' } as const

  it('serializes rapid saves and merges only sort fields into the correct user cache', async () => {
    let finishFirst!: (profile: ReturnType<typeof makeProfile>) => void
    svc.updateMyExpenseSort.mockReturnValueOnce(new Promise((resolve) => { finishFirst = resolve }))
      .mockResolvedValueOnce(makeProfile(second))
    const { result, queryClient } = renderHookWithProviders(() => useUpdateMyExpenseSort())
    queryClient.setQueryData([...profileQueryKey, ME], makeProfile({ display_name: 'Updated elsewhere' }))
    queryClient.setQueryData([...profileQueryKey, 'another-user'], makeProfile({ id: 'another-user' }))
    const invalidate = vi.spyOn(queryClient, 'invalidateQueries')
    act(() => {
      result.current.mutate(first)
      result.current.mutate(second)
    })
    await waitFor(() => expect(svc.updateMyExpenseSort).toHaveBeenCalledTimes(1))
    expect(svc.updateMyExpenseSort).toHaveBeenCalledWith(first, ME)
    await act(async () => { finishFirst(makeProfile(first)) })
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(svc.updateMyExpenseSort).toHaveBeenCalledTimes(2)
    expect(queryClient.getQueryData([...profileQueryKey, ME])).toMatchObject({ ...second, display_name: 'Updated elsewhere' })
    expect(queryClient.getQueryData([...profileQueryKey, 'another-user'])).toEqual(makeProfile({ id: 'another-user' }))
    expect(invalidate).not.toHaveBeenCalled()
  })

  it('keeps the saved cache unchanged when a write fails', async () => {
    svc.updateMyExpenseSort.mockRejectedValue(new Error('offline'))
    const { result, queryClient } = renderHookWithProviders(() => useUpdateMyExpenseSort())
    queryClient.setQueryData([...profileQueryKey, ME], makeProfile())
    await act(async () => { await result.current.mutateAsync(first).catch(() => {}) })
    expect(queryClient.getQueryData([...profileQueryKey, ME])).toEqual(makeProfile())
  })
})
