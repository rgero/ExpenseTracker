import { getSupabaseClient } from './supabase.ts'
import type { ExpenseSortPreference, Profile, ThemeMode } from './types.ts'

const profileColumns = 'id, display_name, default_currency, theme_mode, expense_sort_by, expense_sort_direction, email, created_at, updated_at'

export interface ProfileInput {
  display_name: string
  default_currency: string
  theme_mode: ThemeMode
}

export async function getMyProfile(): Promise<Profile> {
  const client = getSupabaseClient()
  const { data: userData, error: userError } = await client.auth.getUser()
  if (userError) throw userError
  if (!userData.user) throw new Error('Sign in to load your profile.')

  const { data, error } = await client
    .from('profiles')
    .select(profileColumns)
    .eq('id', userData.user.id)
    .single()
  if (error) throw error
  return data as Profile
}

export async function updateMyProfile(input: ProfileInput): Promise<Profile> {
  const client = getSupabaseClient()
  const { data: userData, error: userError } = await client.auth.getUser()
  if (userError) throw userError
  if (!userData.user) throw new Error('Sign in to update your profile.')

  const displayName = input.display_name.trim()
  const currency = input.default_currency.trim().toUpperCase()
  if (input.theme_mode !== 'light' && input.theme_mode !== 'dark') {
    throw new Error('Choose light or dark mode.')
  }
  if (!displayName || displayName.length > 120) {
    throw new Error('Display name must be between 1 and 120 characters.')
  }
  if (!/^[A-Z]{3}$/.test(currency)) {
    throw new Error('Default currency must be a three-letter currency code.')
  }
  try {
    new Intl.NumberFormat(undefined, { style: 'currency', currency })
  } catch {
    throw new Error('Enter a supported ISO currency code, such as USD or CAD.')
  }

  const { data, error } = await client
    .from('profiles')
    .update({ display_name: displayName, default_currency: currency, theme_mode: input.theme_mode })
    .eq('id', userData.user.id)
    .select(profileColumns)
    .single()
  if (error) throw error
  return data as Profile
}

export async function updateMyExpenseSort(input: ExpenseSortPreference, expectedUserId?: string): Promise<Profile> {
  if (!['name', 'date', 'payer', 'share', 'amount'].includes(input.expense_sort_by)
    || !['asc', 'desc'].includes(input.expense_sort_direction)) {
    throw new Error('Choose a valid expense sort column and direction.')
  }
  const client = getSupabaseClient()
  const { data: userData, error: userError } = await client.auth.getUser()
  if (userError) throw userError
  if (!userData.user) throw new Error('Sign in to update your sorting preference.')
  if (expectedUserId && userData.user.id !== expectedUserId) throw new Error('Your account changed. Please try again.')

  const { data, error } = await client
    .from('profiles')
    .update({ expense_sort_by: input.expense_sort_by, expense_sort_direction: input.expense_sort_direction })
    .eq('id', userData.user.id)
    .select(profileColumns)
    .single()
  if (error) throw error
  return data as Profile
}