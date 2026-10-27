import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  archiveHousehold,
  createHousehold,
  getMyHousehold,
  leaveHousehold,
  joinHousehold,
  listHouseholdMembers,
  removeHouseholdMember,
  regenerateJoinCode,
  updateHousehold,
} from '../../../services/households.ts'

export const householdQueryKey = ['household', 'mine'] as const

export function useMyHousehold() {
  return useQuery({
    queryKey: householdQueryKey,
    queryFn: getMyHousehold,
  })
}

export function useHouseholdMembers(householdId: string | undefined) {
  return useQuery({
    queryKey: ['household-members', householdId ?? ''],
    queryFn: () => listHouseholdMembers(householdId!),
    enabled: Boolean(householdId),
  })
}

function useRefreshHousehold() {
  const queryClient = useQueryClient()
  return () => queryClient.invalidateQueries({ queryKey: householdQueryKey })
}

export function useCreateHousehold() {
  return useMutation({
    mutationFn: createHousehold,
  })
}

export function useJoinHousehold() {
  const refresh = useRefreshHousehold()
  return useMutation({
    mutationFn: joinHousehold,
    onSuccess: refresh,
  })
}

export function useUpdateHousehold() {
  const refresh = useRefreshHousehold()
  return useMutation({
    mutationFn: ({ householdId, name }: { householdId: string; name: string }) =>
      updateHousehold(householdId, name),
    onSuccess: refresh,
  })
}

export function useRemoveHouseholdMember(householdId: string) {
  const refresh = useRefreshHousehold()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (userId: string) => removeHouseholdMember(householdId, userId),
    onSuccess: async () => {
      await refresh()
      await queryClient.invalidateQueries({ queryKey: ['household-members', householdId] })
    },
  })
}

export function useLeaveHousehold() {
  const refresh = useRefreshHousehold()
  return useMutation({
    mutationFn: leaveHousehold,
    onSuccess: refresh,
  })
}

export function useArchiveHousehold() {
  const refresh = useRefreshHousehold()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: archiveHousehold,
    onSuccess: async () => {
      await refresh()
      await queryClient.invalidateQueries({ queryKey: ['expenses'] })
    },
  })
}

export function useRegenerateJoinCode() {
  return useMutation({
    mutationFn: regenerateJoinCode,
  })
}