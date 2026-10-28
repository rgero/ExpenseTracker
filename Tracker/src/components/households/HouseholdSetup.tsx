import { useState } from 'react'
import type { FormEvent } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useSearchParams } from 'react-router-dom'
import {
  householdQueryKey,
  useCreateHousehold,
  useJoinHousehold,
} from './hooks/useHousehold.ts'
import { Alert } from '../ui/Alert.tsx'
import { Button } from '../ui/Button.tsx'
import { Card } from '../ui/Card.tsx'
import { TextField } from '../ui/Field.tsx'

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

  function handleCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    createMutation.mutate(name.trim(), {
      onSuccess: async (created) => {
        onCreated(created.join_code)
        await queryClient.invalidateQueries({ queryKey: householdQueryKey })
      },
    })
  }

  function handleJoin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    joinMutation.mutate(code.trim(), {
      onSuccess: () => setSearchParams({}, { replace: true }),
    })
  }

  return (
    <div className="mx-auto max-w-[520px] px-4 pt-10 md:pt-16">
      <p className="text-xs uppercase tracking-widest text-neutral-600 dark:text-neutral-400">Household</p>
      <h1 className="mb-6 text-4xl font-bold">Get started</h1>
      <Card className="p-4 sm:p-6">
        <div className="mb-6 flex gap-2">
          <Button variant={mode === 'create' ? 'contained' : 'outlined'} onClick={() => setMode('create')}>
            Create household
          </Button>
          <Button variant={mode === 'join' ? 'contained' : 'outlined'} onClick={() => setMode('join')}>
            Join household
          </Button>
        </div>

        {mode === 'create' ? (
          <form onSubmit={handleCreate} className="grid gap-4">
            <TextField
              label="Household name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              required
              maxLength={80}
            />
            <Button type="submit" variant="contained" disabled={!name.trim() || createMutation.isPending}>
              {createMutation.isPending ? 'Creating…' : 'Create household'}
            </Button>
          </form>
        ) : (
          <form onSubmit={handleJoin} className="grid gap-4">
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
          </form>
        )}

        {error && <Alert severity="error" className="mt-4">{error.message}</Alert>}
      </Card>
    </div>
  )
}
