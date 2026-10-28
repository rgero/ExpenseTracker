import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useAuth } from '../../../context/AuthStore.ts'
import { getMyProfile, updateMyProfile } from '../../../services/profiles.ts'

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
      queryClient.setQueryData([...profileQueryKey, profile.id], profile)
      await queryClient.invalidateQueries({ queryKey: ['household-members'] })
    },
  })
}