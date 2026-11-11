export type HouseholdRole = 'admin' | 'member'
export type ThemeMode = 'light' | 'dark'
export type ExpenseSortField = 'name' | 'date' | 'payer' | 'share' | 'amount'
export type SortDirection = 'asc' | 'desc'

export interface ExpenseSortPreference {
  expense_sort_by: ExpenseSortField
  expense_sort_direction: SortDirection
}

export interface Household extends Record<string, unknown> {
  id: string
  name: string
  created_by: string
  archived_at: string | null
  created_at: string
  updated_at: string
}

export interface HouseholdMembership extends Record<string, unknown> {
  household_id: string
  user_id: string
  role: HouseholdRole
  joined_at: string
  left_at: string | null
}

export interface Profile extends Record<string, unknown> {
  id: string
  display_name: string
  default_currency: string
  theme_mode: ThemeMode
  expense_sort_by: ExpenseSortField
  expense_sort_direction: SortDirection
  email: string | null
  created_at: string
  updated_at: string
}

export interface HouseholdMember extends HouseholdMembership {
  profile: Pick<Profile, 'id' | 'display_name' | 'email'>
}

export interface ExpenseSplit extends Record<string, unknown> {
  user_id: string
  share_minor: number
  percentage: number | null
}

export interface ExpenseRow extends Record<string, unknown> {
  id: string
  household_id: string
  created_by: string
  paid_by: string
  name: string
  description: string | null
  amount_minor: number
  currency: string
  expense_date: string
  split_type: 'equal' | 'percentage' | 'amount'
  created_at: string
  updated_at: string
}

export interface Expense extends ExpenseRow {
  expense_splits: ExpenseSplit[]
}

export interface ExpenseSplitInput {
  user_id: string
  percentage?: number
  amount_minor?: number
}

export interface ExpenseInput {
  household_id: string
  paid_by: string
  name: string
  description?: string | null
  amount_minor: number
  currency: string
  expense_date: string
  split_type: 'equal' | 'percentage' | 'amount'
  splits: ExpenseSplitInput[]
}

export interface CreatedHousehold {
  household_id: string
  join_code: string
}