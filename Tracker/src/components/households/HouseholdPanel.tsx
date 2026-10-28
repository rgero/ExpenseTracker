import { useState } from 'react'
import type { HouseholdMember } from '../../services/types.ts'
import type { HouseholdWithMembership } from '../../services/households.ts'
import {
  useArchiveHousehold,
  useLeaveHousehold,
  useRemoveHouseholdMember,
  useRegenerateJoinCode,
  useUpdateHousehold,
} from './hooks/useHousehold.ts'
import { HouseholdInvite } from './HouseholdInvite.tsx'
import { Alert } from '../ui/Alert.tsx'
import { Button } from '../ui/Button.tsx'
import { Card } from '../ui/Card.tsx'
import { TextField } from '../ui/Field.tsx'
import { PersonRemoveIcon } from '../ui/Icons.tsx'
import { Modal } from '../ui/Modal.tsx'

interface HouseholdPanelProps {
  household: HouseholdWithMembership
  members: HouseholdMember[]
}

const muted = 'text-neutral-600 dark:text-neutral-400'

export function HouseholdPanel({ household, members }: HouseholdPanelProps) {
  const [name, setName] = useState(household.household.name)
  const [joinCode, setJoinCode] = useState('')
  const [archiveOpen, setArchiveOpen] = useState(false)
  const [memberToRemove, setMemberToRemove] = useState<HouseholdMember | null>(null)
  const [leaveOpen, setLeaveOpen] = useState(false)
  const updateMutation = useUpdateHousehold()
  const archiveMutation = useArchiveHousehold()
  const inviteMutation = useRegenerateJoinCode()
  const removeMemberMutation = useRemoveHouseholdMember(household.household.id)
  const leaveMutation = useLeaveHousehold()
  const isAdmin = household.membership.role === 'admin'
  const adminCount = members.filter((member) => member.role === 'admin').length
  const canLeave = !isAdmin || adminCount > 1

  return (
    <Card className="mb-6 p-4 sm:p-6">
      <h2 className="mb-4 text-xl font-bold">Household settings</h2>

      {isAdmin ? (
        <form
          onSubmit={(event) => {
            event.preventDefault()
            updateMutation.mutate({
              householdId: household.household.id,
              name: name.trim(),
            })
          }}
          className="mb-6 flex flex-wrap items-end gap-2"
        >
          <TextField
            label="Household name"
            wrapperClassName="flex-[1_1_220px]"
            value={name}
            onChange={(event) => setName(event.target.value)}
            required
            maxLength={80}
          />
          <Button type="submit" variant="outlined" disabled={!name.trim() || updateMutation.isPending}>
            Save name
          </Button>
        </form>
      ) : (
        <p className={`mb-6 ${muted}`}>{household.household.name}</p>
      )}

      <h3 className="mb-2 text-sm font-medium">Members</h3>
      <div className="mb-6 grid gap-2">
        {members.map((member) => (
          <div key={member.user_id} className="flex items-center justify-between gap-4">
            <div>
              <p>{member.profile.display_name}</p>
              <p className={`text-sm ${muted}`}>{member.role === 'admin' ? 'Administrator' : 'Member'}</p>
            </div>
            {isAdmin && member.role === 'member' && (
              <Button
                tone="error"
                size="sm"
                title={`Remove ${member.profile.display_name}`}
                aria-label={`Remove ${member.profile.display_name} from household`}
                disabled={removeMemberMutation.isPending}
                onClick={() => setMemberToRemove(member)}
              >
                <PersonRemoveIcon />
              </Button>
            )}
          </div>
        ))}
      </div>

      {isAdmin && (
        <div className="flex flex-wrap gap-2">
          <Button
            variant="outlined"
            disabled={inviteMutation.isPending}
            onClick={() => {
              setJoinCode('')
              inviteMutation.mutate(household.household.id, {
                onSuccess: setJoinCode,
              })
            }}
          >
            {inviteMutation.isPending ? 'Generating…' : 'Generate invite link'}
          </Button>
          <Button tone="error" onClick={() => setArchiveOpen(true)}>
            Archive household
          </Button>
        </div>
      )}
      {canLeave && (
        <Button tone="error" className="mt-2" onClick={() => setLeaveOpen(true)}>
          Leave household
        </Button>
      )}
      {isAdmin && !canLeave && (
        <p className={`mt-2 block text-xs ${muted}`}>
          Assign another administrator before leaving this household.
        </p>
      )}

      {joinCode && (
        <Alert severity="success" className="mt-4">
          <HouseholdInvite joinCode={joinCode} />
        </Alert>
      )}
      {(updateMutation.error || inviteMutation.error || archiveMutation.error || removeMemberMutation.error || leaveMutation.error) && (
        <Alert severity="error" className="mt-4">
          {(updateMutation.error ?? inviteMutation.error ?? archiveMutation.error ?? removeMemberMutation.error ?? leaveMutation.error)?.message}
        </Alert>
      )}

      <Modal
        open={archiveOpen}
        title="Archive this household?"
        onClose={() => setArchiveOpen(false)}
        actions={
          <>
            <Button onClick={() => setArchiveOpen(false)}>Cancel</Button>
            <Button
              tone="error"
              variant="contained"
              disabled={archiveMutation.isPending}
              onClick={() =>
                archiveMutation.mutate(household.household.id, {
                  onSuccess: () => setArchiveOpen(false),
                })
              }
            >
              Archive
            </Button>
          </>
        }
      >
        <p className={muted}>
          The household will become inactive, its expense history will be retained, and its members can join or create another household.
        </p>
      </Modal>
      <Modal
        open={Boolean(memberToRemove)}
        title="Remove household member?"
        onClose={() => setMemberToRemove(null)}
        actions={
          <>
            <Button onClick={() => setMemberToRemove(null)}>Cancel</Button>
            <Button
              tone="error"
              variant="contained"
              disabled={removeMemberMutation.isPending}
              onClick={() => {
                if (!memberToRemove) return
                removeMemberMutation.mutate(memberToRemove.user_id, {
                  onSuccess: () => setMemberToRemove(null),
                })
              }}
            >
              Remove member
            </Button>
          </>
        }
      >
        <p className={muted}>{memberToRemove?.profile.display_name} will lose access to this household.</p>
      </Modal>
      <Modal
        open={leaveOpen}
        title="Leave this household?"
        onClose={() => setLeaveOpen(false)}
        actions={
          <>
            <Button onClick={() => setLeaveOpen(false)}>Cancel</Button>
            <Button
              tone="error"
              variant="contained"
              disabled={leaveMutation.isPending}
              onClick={() => leaveMutation.mutate(undefined, {
                onSuccess: () => setLeaveOpen(false),
              })}
            >
              Leave household
            </Button>
          </>
        }
      >
        <p className={muted}>
          You will lose access to this household and may join another one. The household history will be retained.
        </p>
      </Modal>
    </Card>
  )
}
