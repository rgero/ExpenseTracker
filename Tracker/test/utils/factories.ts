import type { User } from '@supabase/supabase-js'
import type { HouseholdWithMembership } from '../../src/services/households.ts'
import type { Expense, HouseholdMember, Profile } from '../../src/services/types.ts'

export const ME = 'user-me'
export const OTHER = 'user-other'

export const makeUser = (id = ME): User => ({ id, email: `${id}@example.com` }) as User

export function makeProfile(overrides: Partial<Profile> = {}): Profile {
  return {
    id: ME,
    display_name: 'Me',
    default_currency: 'USD',
    theme_mode: 'light',
    expense_sort_by: 'date',
    expense_sort_direction: 'desc',
    email: 'me@example.com',
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
    ...overrides,
  }
}

export function makeMember(overrides: Partial<HouseholdMember> & { name?: string } = {}): HouseholdMember {
  const { name, ...rest } = overrides
  const userId = rest.user_id ?? ME
  return {
    household_id: 'hh-1',
    user_id: userId,
    role: 'member',
    joined_at: '2026-01-01T00:00:00Z',
    left_at: null,
    profile: { id: userId, display_name: name ?? (userId === ME ? 'Me' : 'Other'), email: null },
    ...rest,
  }
}

export const defaultMembers = () => [
  makeMember({ user_id: ME, role: 'admin', name: 'Me' }),
  makeMember({ user_id: OTHER, name: 'Other' }),
]

export function makeExpense(overrides: Partial<Expense> = {}): Expense {
  return {
    id: 'exp-1',
    household_id: 'hh-1',
    created_by: ME,
    paid_by: ME,
    name: 'Groceries',
    description: null,
    amount_minor: 50000,
    currency: 'USD',
    expense_date: '2026-03-15',
    split_type: 'equal',
    created_at: '2026-03-15T00:00:00Z',
    updated_at: '2026-03-15T00:00:00Z',
    expense_splits: [
      { user_id: ME, share_minor: 25000, percentage: null },
      { user_id: OTHER, share_minor: 25000, percentage: null },
    ],
    ...overrides,
  }
}

export function makeHousehold(role: 'admin' | 'member' = 'admin'): HouseholdWithMembership {
  return {
    household: {
      id: 'hh-1',
      name: 'Home',
      created_by: ME,
      archived_at: null,
      created_at: '2026-01-01T00:00:00Z',
      updated_at: '2026-01-01T00:00:00Z',
    },
    membership: {
      household_id: 'hh-1',
      user_id: ME,
      role,
      joined_at: '2026-01-01T00:00:00Z',
      left_at: null,
    },
  }
}
