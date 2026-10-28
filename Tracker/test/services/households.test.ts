import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  archiveHousehold,
  createHousehold,
  getMyHousehold,
  joinHousehold,
  leaveHousehold,
  listHouseholdMembers,
  regenerateJoinCode,
  removeHouseholdMember,
  updateHousehold,
} from '../../src/services/households.ts'
import { createFakeSupabase } from '../utils/supabaseMock.ts'

const fake = createFakeSupabase()
vi.mock('../../src/services/supabase.ts', () => ({
  getSupabaseClient: () => fake.client,
}))

beforeEach(() => {
  fake.client.rpc.mockClear()
  fake.client.from.mockClear()
  fake.queries.length = 0
  fake.setUser({ id: 'user-me' })
  fake.setUserError(null)
})

describe('getMyHousehold', () => {
  it('returns null when signed out', async () => {
    fake.setUser(null)
    expect(await getMyHousehold()).toBeNull()
    expect(fake.client.from).not.toHaveBeenCalled()
  })

  it('throws when the user lookup fails', async () => {
    fake.setUserError(new Error('auth down'))
    await expect(getMyHousehold()).rejects.toThrow('auth down')
  })

  it('returns null when there is no active membership', async () => {
    fake.queueTable('household_members', { data: null })
    expect(await getMyHousehold()).toBeNull()
    const [query] = fake.queriesFor('household_members')
    expect(fake.callArgs(query, 'eq')).toEqual(['user_id', 'user-me'])
    expect(fake.callArgs(query, 'is')).toEqual(['left_at', null])
  })

  it('returns the household with its membership', async () => {
    const membership = { household_id: 'hh-1', user_id: 'user-me', role: 'admin' }
    const household = { id: 'hh-1', name: 'Home' }
    fake.queueTable('household_members', { data: membership })
    fake.queueTable('households', { data: household })
    expect(await getMyHousehold()).toEqual({ household, membership })
  })

  it('throws membership and household query errors', async () => {
    fake.queueTable('household_members', { error: new Error('membership failed') })
    await expect(getMyHousehold()).rejects.toThrow('membership failed')

    fake.queueTable('household_members', { data: { household_id: 'hh-1' } })
    fake.queueTable('households', { error: new Error('household failed') })
    await expect(getMyHousehold()).rejects.toThrow('household failed')
  })
})

describe('listHouseholdMembers', () => {
  it('returns an empty list when there are no members', async () => {
    fake.queueTable('household_members', { data: [] })
    expect(await listHouseholdMembers('hh-1')).toEqual([])
  })

  it('joins profiles and falls back for missing ones', async () => {
    fake.queueTable('household_members', {
      data: [{ user_id: 'u1', role: 'admin' }, { user_id: 'u2', role: 'member' }],
    })
    fake.queueTable('profiles', { data: [{ id: 'u1', display_name: 'Ann', email: 'a@x.com' }] })
    const result = await listHouseholdMembers('hh-1')
    expect(result[0].profile.display_name).toBe('Ann')
    expect(result[1].profile).toEqual({ id: 'u2', display_name: 'Household member', email: null })
  })

  it('throws query errors', async () => {
    fake.queueTable('household_members', { error: new Error('members failed') })
    await expect(listHouseholdMembers('hh-1')).rejects.toThrow('members failed')

    fake.queueTable('household_members', { data: [{ user_id: 'u1' }] })
    fake.queueTable('profiles', { error: new Error('profiles failed') })
    await expect(listHouseholdMembers('hh-1')).rejects.toThrow('profiles failed')
  })
})

describe('createHousehold', () => {
  it('returns the first created row', async () => {
    fake.setRpc('household_create', { data: [{ household_id: 'hh-1', join_code: 'abc' }] })
    expect(await createHousehold('Home')).toEqual({ household_id: 'hh-1', join_code: 'abc' })
    expect(fake.client.rpc).toHaveBeenCalledWith('household_create', { p_name: 'Home' })
  })

  it('throws on empty result and on error', async () => {
    fake.setRpc('household_create', { data: [] })
    await expect(createHousehold('Home')).rejects.toThrow('returned no result')
    fake.setRpc('household_create', { error: new Error('bad') })
    await expect(createHousehold('Home')).rejects.toThrow('bad')
  })
})

describe('simple household rpc calls', () => {
  it.each([
    ['updateHousehold', 'household_update', () => updateHousehold('hh-1', 'New'), { p_household_id: 'hh-1', p_name: 'New' }],
    ['removeHouseholdMember', 'household_remove_member', () => removeHouseholdMember('hh-1', 'u2'), { p_household_id: 'hh-1', p_user_id: 'u2' }],
    ['archiveHousehold', 'household_archive', () => archiveHousehold('hh-1'), { p_household_id: 'hh-1' }],
  ])('%s calls %s and propagates errors', async (_label, rpc, run, params) => {
    fake.setRpc(rpc, {})
    await run()
    expect(fake.client.rpc).toHaveBeenCalledWith(rpc, params)

    fake.setRpc(rpc, { error: new Error('denied') })
    await expect(run()).rejects.toThrow('denied')
  })

  it('leaveHousehold calls household_leave and propagates errors', async () => {
    fake.setRpc('household_leave', {})
    await leaveHousehold()
    expect(fake.client.rpc).toHaveBeenCalledWith('household_leave')
    fake.setRpc('household_leave', { error: new Error('last admin') })
    await expect(leaveHousehold()).rejects.toThrow('last admin')
  })
})

describe('joinHousehold and regenerateJoinCode', () => {
  it('joinHousehold returns the household id', async () => {
    fake.setRpc('household_join', { data: 'hh-9' })
    expect(await joinHousehold('code')).toBe('hh-9')
    expect(fake.client.rpc).toHaveBeenCalledWith('household_join', { p_code: 'code' })
  })

  it('joinHousehold throws on error and empty result', async () => {
    fake.setRpc('household_join', { error: new Error('expired') })
    await expect(joinHousehold('x')).rejects.toThrow('expired')
    fake.setRpc('household_join', { data: null })
    await expect(joinHousehold('x')).rejects.toThrow('returned no result')
  })

  it('regenerateJoinCode returns the new code', async () => {
    fake.setRpc('household_regenerate_join_code', { data: 'newcode' })
    expect(await regenerateJoinCode('hh-1')).toBe('newcode')
    expect(fake.client.rpc).toHaveBeenCalledWith('household_regenerate_join_code', { p_household_id: 'hh-1' })
  })

  it('regenerateJoinCode throws on error and empty result', async () => {
    fake.setRpc('household_regenerate_join_code', { error: new Error('forbidden') })
    await expect(regenerateJoinCode('hh-1')).rejects.toThrow('forbidden')
    fake.setRpc('household_regenerate_join_code', { data: null })
    await expect(regenerateJoinCode('hh-1')).rejects.toThrow('returned no result')
  })
})
