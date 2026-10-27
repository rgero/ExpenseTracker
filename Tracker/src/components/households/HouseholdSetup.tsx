import { Alert, Box, Button, Paper, TextField, Typography } from '@mui/material'
import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useSearchParams } from 'react-router-dom'
import {
  householdQueryKey,
  useCreateHousehold,
  useJoinHousehold,
} from './hooks/useHousehold.ts'

interface HouseholdSetupProps {
  onCreated: (joinCode: string) => void
}

export function HouseholdSetup({ onCreated }: HouseholdSetupProps) {
  const [searchParams, setSearchParams] = useSearchParams()
  const inviteCode = searchParams.get('join') ?? ''
  const [mode, setMode] = useState<'create' | 'join'>(inviteCode ? 'join' : 'create')
  const [name, setName] = useState('')
  const [code, setCode] = useState(inviteCode)
  const queryClient = useQueryClient()
  const createMutation = useCreateHousehold()
  const joinMutation = useJoinHousehold()
  const error = createMutation.error ?? joinMutation.error

  function handleCreate(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    createMutation.mutate(name.trim(), {
      onSuccess: async (created) => {
        onCreated(created.join_code)
        await queryClient.invalidateQueries({ queryKey: householdQueryKey })
      },
    })
  }

  function handleJoin(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    joinMutation.mutate(code.trim(), {
      onSuccess: () => setSearchParams({}, { replace: true }),
    })
  }

  return (
    <Box sx={{ maxWidth: 520, mx: 'auto', px: 2, pt: { xs: 5, md: 8 } }}>
      <Typography variant="overline" color="text.secondary">
        Household
      </Typography>
      <Typography variant="h4" component="h1" sx={{ fontWeight: 700, mb: 3 }}>
        Get started
      </Typography>
      <Paper variant="outlined" sx={{ p: { xs: 2, sm: 3 }, borderRadius: 2 }}>
        <Box sx={{ display: 'flex', gap: 1, mb: 3 }}>
          <Button
            variant={mode === 'create' ? 'contained' : 'outlined'}
            onClick={() => setMode('create')}
          >
            Create household
          </Button>
          <Button
            variant={mode === 'join' ? 'contained' : 'outlined'}
            onClick={() => setMode('join')}
          >
            Join household
          </Button>
        </Box>

        {mode === 'create' ? (
          <Box component="form" onSubmit={handleCreate} sx={{ display: 'grid', gap: 2 }}>
            <TextField
              label="Household name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              required
              slotProps={{ htmlInput: { maxLength: 80 } }}
            />
            <Button type="submit" variant="contained" disabled={!name.trim() || createMutation.isPending}>
              {createMutation.isPending ? 'Creating…' : 'Create household'}
            </Button>
          </Box>
        ) : (
          <Box component="form" onSubmit={handleJoin} sx={{ display: 'grid', gap: 2 }}>
            <TextField
              label="Join code"
              value={code}
              onChange={(event) => setCode(event.target.value)}
              required
              autoComplete="off"
            />
            <Button type="submit" variant="contained" disabled={!code.trim() || joinMutation.isPending}>
              {joinMutation.isPending ? 'Joining…' : 'Join household'}
            </Button>
          </Box>
        )}

        {error && (
          <Alert severity="error" sx={{ mt: 2 }}>
            {error.message}
          </Alert>
        )}
      </Paper>
    </Box>
  )
}