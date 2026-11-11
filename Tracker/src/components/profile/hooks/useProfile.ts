import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useAuth } from '../../../context/AuthStore.ts'
import { getMyProfile, updateMyExpenseSort, updateMyProfile } from '../../../services/profiles.ts'
import type { ExpenseSortPreference, Profile } from '../../../services/types.ts'

export const profileQueryKey = ['profile', 'me'] as const

export function useMyProfile() {
  const { user } = useAuth()
  return useQuery({
    queryKey: [...profileQueryKey, user?.id],
    queryFn: getMyProfile,
    enabled: Boolean(user),
  })
}

export function useUpdateMyProfile() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: updateMyProfile,
    onSuccess: async (profile) => {
      queryClient.setQueryData<Profile>([...profileQueryKey, profile.id], (current) => ({
        ...profile,
        expense_sort_by: current?.expense_sort_by ?? profile.expense_sort_by,
        expense_sort_direction: current?.expense_sort_direction ?? profile.expense_sort_direction,
      }))
      await queryClient.invalidateQueries({ queryKey: ['household-members'] })
    },
  })
}

export function useUpdateMyExpenseSort() {
  const { user } = useAuth()
  const queryClient = useQueryClient()
  return useMutation({
    scope: { id: `expense-sort-${user?.id}` },
    mutationFn: (preference: ExpenseSortPreference) => updateMyExpenseSort(preference, user?.id),
    onSuccess: (profile) => {
      queryClient.setQueryData<Profile>([...profileQueryKey, profile.id], (current) => ({
        ...(current ?? profile),
        expense_sort_by: profile.expense_sort_by,
        expense_sort_direction: profile.expense_sort_direction,
      }))
    },
  })
}