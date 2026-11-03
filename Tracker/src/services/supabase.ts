import { createClient } from '@supabase/supabase-js'
import type { SupabaseClient } from '@supabase/supabase-js'
import type { ExpenseRow, ExpenseSplit, Household, HouseholdMembership, Profile } from './types.ts'

type Table<Row> = {
  Row: Row
  Insert: Partial<Row>
  Update: Partial<Row>
  Relationships: []
}

export interface Database {
  public: {
    Tables: {
      households: Table<Household>
      profiles: Table<Profile>
      household_members: Table<HouseholdMembership>
      expenses: Table<ExpenseRow>
      expense_splits: Table<ExpenseSplit & { expense_id: string }>
    }
    Views: Record<string, never>
    Functions: {
      household_create: {
        Args: { p_name: string }
        Returns: { household_id: string; join_code: string }[]
      }
      household_join: { Args: { p_code: string }; Returns: string }
      household_update: {
        Args: { p_household_id: string; p_name: string }
        Returns: undefined
      }
      household_remove_member: {
        Args: { p_household_id: string; p_user_id: string }
        Returns: undefined
      }
      household_leave: { Args: Record<string, never>; Returns: undefined }
      household_archive: {
        Args: { p_household_id: string }
        Returns: undefined
      }
      household_regenerate_join_code: {
        Args: { p_household_id: string }
        Returns: string
      }
      expense_create: {
        Args: {
          p_household_id: string
          p_paid_by: string
          p_name: string
          p_description: string | null
          p_amount_minor: number
          p_currency: string
          p_expense_date: string
          p_split_type: 'equal' | 'percentage' | 'amount'
          p_splits: { user_id: string; percentage?: number }[]
        }
        Returns: string
      }
      expense_update: {
        Args: {
          p_expense_id: string
          p_paid_by: string
          p_name: string
          p_description: string | null
          p_amount_minor: number
          p_currency: string
          p_expense_date: string
          p_split_type: 'equal' | 'percentage' | 'amount'
          p_splits: { user_id: string; percentage?: number }[]
        }
        Returns: string
      }
      expense_delete: { Args: { p_expense_id: string }; Returns: undefined }
    }
    Enums: Record<string, never>
    CompositeTypes: Record<string, never>
  }
}

let supabaseClient: SupabaseClient<Database> | null = null

export function isSupabaseConfigured() {
  return Boolean(
    import.meta.env.VITE_SUPABASE_URL &&
      import.meta.env.VITE_SUPABASE_ANON_KEY,
  )
}

export function getSupabaseClient() {
  if (!isSupabaseConfigured()) {
    throw new Error(
      'Supabase is not configured. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.',
    )
  }

  if (!supabaseClient) {
    supabaseClient = createClient<Database>(
      import.meta.env.VITE_SUPABASE_URL,
      import.meta.env.VITE_SUPABASE_ANON_KEY,
    )
  }

  return supabaseClient
}
