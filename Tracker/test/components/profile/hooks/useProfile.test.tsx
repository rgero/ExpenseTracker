import { act, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  profileQueryKey,
  useMyProfile,
  useUpdateMyProfile,
} from '../../../../src/components/profile/hooks/useProfile.ts'
import { makeProfile, ME } from '../../../utils/factories.ts'
import { renderHookWithProviders } from '../../../utils/render.tsx'

const svc = vi.hoisted(() => ({ getMyProfile: vi.fn(), updateMyProfile: vi.fn() }))
vi.mock('../../../../src/services/profiles.ts', () => svc)

beforeEach(() => {
  svc.getMyProfile.mockReset()
  svc.updateMyProfile.mockReset()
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
})
