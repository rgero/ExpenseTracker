import { getSupabaseClient } from './supabase.ts'
import type { CreatedHousehold, Household, HouseholdMember, HouseholdMembership, Profile } from './types.ts'

export interface HouseholdWithMembership {
  household: Household
  membership: HouseholdMembership
}

export async function getMyHousehold(): Promise<HouseholdWithMembership | null> {
  const client = getSupabaseClient()
  const { data: userData, error: userError } = await client.auth.getUser()
  if (userError) throw userError
  if (!userData.user) return null

  const { data: membership, error: membershipError } = await client
    .from('household_members')
    .select('household_id, user_id, role, joined_at, left_at')
    .eq('user_id', userData.user.id)
    .is('left_at', null)
    .maybeSingle()
  if (membershipError) throw membershipError
  if (!membership) return null

  const { data: household, error: householdError } = await client
    .from('households')
    .select('*')
    .eq('id', membership.household_id)
    .single()
  if (householdError) throw householdError

  return {
    household: household as Household,
    membership: membership as HouseholdMembership,
  }
}

export async function listHouseholdMembers(householdId: string): Promise<HouseholdMember[]> {
  const client = getSupabaseClient()
  const { data: memberships, error: membershipError } = await client
    .from('household_members')
    .select('household_id, user_id, role, joined_at, left_at')
    .eq('household_id', householdId)
    .is('left_at', null)
  if (membershipError) throw membershipError
  if (!memberships?.length) return []

  const { data: profiles, error: profileError } = await client
    .from('profiles')
    .select('id, display_name, email, created_at, updated_at')
    .in('id', memberships.map((membership) => membership.user_id))
  if (profileError) throw profileError

  const profileById = new Map(
    (profiles ?? []).map((profile) => [profile.id, profile as Profile]),
  )
  return memberships.map((membership) => ({
    ...(membership as HouseholdMembership),
    profile: profileById.get(membership.user_id) ?? {
      id: membership.user_id,
      display_name: 'Household member',
      email: null,
    },
  }))
}

export async function createHousehold(name: string): Promise<CreatedHousehold> {
  const { data, error } = await getSupabaseClient().rpc('household_create', {
    p_name: name,
  })
  if (error) throw error
  const created = data?.[0]
  if (!created) throw new Error('Household creation returned no result.')
  return created as CreatedHousehold
}

export async function updateHousehold(householdId: string, name: string) {
  const { error } = await getSupabaseClient().rpc('household_update', {
    p_household_id: householdId,
    p_name: name,
  })
  if (error) throw error
}

export async function removeHouseholdMember(householdId: string, userId: string) {
  const { error } = await getSupabaseClient().rpc('household_remove_member', {
    p_household_id: householdId,
    p_user_id: userId,
  })
  if (error) throw error
}

export async function leaveHousehold() {
  const { error } = await getSupabaseClient().rpc('household_leave')
  if (error) throw error
}

export async function archiveHousehold(householdId: string) {
  const { error } = await getSupabaseClient().rpc('household_archive', {
    p_household_id: householdId,
  })
  if (error) throw error
}

export async function joinHousehold(code: string): Promise<string> {
  const { data, error } = await getSupabaseClient().rpc('household_join', {
    p_code: code,
  })
  if (error) throw error
  if (!data) throw new Error('Household join returned no result.')
  return data
}

export async function regenerateJoinCode(householdId: string): Promise<string> {
  const { data, error } = await getSupabaseClient().rpc(
    'household_regenerate_join_code',
    { p_household_id: householdId },
  )
  if (error) throw error
  if (!data) throw new Error('Join-code regeneration returned no result.')
  return data
}