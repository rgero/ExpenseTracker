import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { getMyProfile, updateMyProfile } from '../../../services/profiles.ts'

export const profileQueryKey = ['profile', 'me'] as const

export function useMyProfile() {
  return useQuery({
    queryKey: profileQueryKey,
    queryFn: getMyProfile,
  })
}

export function useUpdateMyProfile() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: updateMyProfile,
    onSuccess: async (profile) => {
      queryClient.setQueryData(profileQueryKey, profile)
      await queryClient.invalidateQueries({ queryKey: ['household-members'] })
    },
  })
}