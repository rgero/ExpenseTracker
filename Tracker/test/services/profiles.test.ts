import { beforeEach, describe, expect, it, vi } from 'vitest'
import { getMyProfile, updateMyExpenseSort, updateMyProfile } from '../../src/services/profiles.ts'
import { createFakeSupabase } from '../utils/supabaseMock.ts'

const fake = createFakeSupabase()
vi.mock('../../src/services/supabase.ts', () => ({
  getSupabaseClient: () => fake.client,
}))

const valid = { display_name: ' Ann ', default_currency: 'cad', theme_mode: 'dark' as const }

describe('updateMyExpenseSort', () => {
  const preference = { expense_sort_by: 'amount', expense_sort_direction: 'desc' } as const

  it('updates only sorting fields on the current user profile', async () => {
    fake.queueTable('profiles', { data: { id: 'user-me', ...preference } })
    expect(await updateMyExpenseSort(preference)).toEqual({ id: 'user-me', ...preference })
    const [query] = fake.queriesFor('profiles')
    expect(fake.callArgs(query, 'update')).toEqual([preference])
    expect(fake.callArgs(query, 'eq')).toEqual(['id', 'user-me'])
    expect(fake.callArgs(query, 'select')?.[0]).toContain('expense_sort_direction')
  })

  it('accepts the share column', async () => {
    const sharePreference = { expense_sort_by: 'share', expense_sort_direction: 'asc' } as const
    fake.queueTable('profiles', { data: { id: 'user-me', ...sharePreference } })
    expect(await updateMyExpenseSort(sharePreference)).toEqual({ id: 'user-me', ...sharePreference })
  })

  it('rejects invalid columns and directions', async () => {
    await expect(updateMyExpenseSort({ ...preference, expense_sort_by: 'actions' as never })).rejects.toThrow('valid')
    await expect(updateMyExpenseSort({ ...preference, expense_sort_direction: 'up' as never })).rejects.toThrow('valid')
    expect(fake.client.from).not.toHaveBeenCalled()
  })

  it('requires authentication and surfaces auth and database errors', async () => {
    fake.setUser(null)
    await expect(updateMyExpenseSort(preference)).rejects.toThrow('Sign in')
    fake.setUserError(new Error('auth down'))
    await expect(updateMyExpenseSort(preference)).rejects.toThrow('auth down')
    fake.setUserError(null)
    fake.setUser({ id: 'user-me' })
    fake.queueTable('profiles', { error: new Error('save failed') })
    await expect(updateMyExpenseSort(preference)).rejects.toThrow('save failed')
  })

  it('does not save a queued preference into a different account', async () => {
    await expect(updateMyExpenseSort(preference, 'previous-user')).rejects.toThrow('account changed')
    expect(fake.client.from).not.toHaveBeenCalled()
  })
})

beforeEach(() => {
  fake.client.from.mockClear()
  fake.queries.length = 0
  fake.setUser({ id: 'user-me' })
  fake.setUserError(null)
})

describe('getMyProfile', () => {
  it('requires a signed-in user', async () => {
    fake.setUser(null)
    await expect(getMyProfile()).rejects.toThrow('Sign in')
  })

  it('throws the user lookup error', async () => {
    fake.setUserError(new Error('auth down'))
    await expect(getMyProfile()).rejects.toThrow('auth down')
  })

  it('loads the profile for the current user', async () => {
    fake.queueTable('profiles', { data: { id: 'user-me', display_name: 'Me' } })
    expect(await getMyProfile()).toEqual({ id: 'user-me', display_name: 'Me' })
    const [query] = fake.queriesFor('profiles')
    expect(fake.callArgs(query, 'eq')).toEqual(['id', 'user-me'])
  })

  it('throws query errors', async () => {
    fake.queueTable('profiles', { error: new Error('missing') })
    await expect(getMyProfile()).rejects.toThrow('missing')
  })
})

describe('updateMyProfile', () => {
  it('trims the name, upper-cases the currency and saves', async () => {
    fake.queueTable('profiles', { data: { id: 'user-me' } })
    await updateMyProfile(valid)
    const [query] = fake.queriesFor('profiles')
    expect(fake.callArgs(query, 'update')).toEqual([
      { display_name: 'Ann', default_currency: 'CAD', theme_mode: 'dark' },
    ])
    expect(fake.callArgs(query, 'eq')).toEqual(['id', 'user-me'])
  })

  it('requires a signed-in user', async () => {
    fake.setUser(null)
    await expect(updateMyProfile(valid)).rejects.toThrow('Sign in')
  })

  it.each([
    [{ ...valid, theme_mode: 'blue' as never }, 'light or dark'],
    [{ ...valid, display_name: '   ' }, 'between 1 and 120'],
    [{ ...valid, display_name: 'x'.repeat(121) }, 'between 1 and 120'],
    [{ ...valid, default_currency: 'US' }, 'three-letter'],
    [{ ...valid, default_currency: 'U$D' }, 'three-letter'],
  ])('rejects invalid input %#', async (input, message) => {
    await expect(updateMyProfile(input)).rejects.toThrow(message)
    expect(fake.client.from).not.toHaveBeenCalled()
  })

  it('throws update errors', async () => {
    fake.queueTable('profiles', { error: new Error('rls') })
    await expect(updateMyProfile(valid)).rejects.toThrow('rls')
  })
})
