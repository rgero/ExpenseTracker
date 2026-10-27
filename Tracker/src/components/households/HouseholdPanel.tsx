import PersonRemoveOutlinedIcon from '@mui/icons-material/PersonRemoveOutlined'
import {
  Alert,
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Paper,
  TextField,
  Typography,
} from '@mui/material'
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

interface HouseholdPanelProps {
  household: HouseholdWithMembership
  members: HouseholdMember[]
}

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
    <Paper variant="outlined" sx={{ p: { xs: 2, sm: 3 }, borderRadius: 2, mb: 3 }}>
      <Typography variant="h6" sx={{ fontWeight: 700, mb: 2 }}>
        Household settings
      </Typography>

      {isAdmin ? (
        <Box
          component="form"
          onSubmit={(event) => {
            event.preventDefault()
            updateMutation.mutate({
              householdId: household.household.id,
              name: name.trim(),
            })
          }}
          sx={{ display: 'flex', gap: 1, mb: 3, flexWrap: 'wrap' }}
        >
          <TextField
            label="Household name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            required
            size="small"
            sx={{ flex: '1 1 220px' }}
            slotProps={{ htmlInput: { maxLength: 80 } }}
          />
          <Button type="submit" variant="outlined" disabled={!name.trim() || updateMutation.isPending}>
            Save name
          </Button>
        </Box>
      ) : (
        <Typography color="text.secondary" sx={{ mb: 3 }}>
          {household.household.name}
        </Typography>
      )}

      <Typography variant="subtitle2" sx={{ mb: 1 }}>
        Members
      </Typography>
      <Box sx={{ display: 'grid', gap: 1, mb: 3 }}>
        {members.map((member) => (
          <Box
            key={member.user_id}
            sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 2 }}
          >
            <Box>
              <Typography>{member.profile.display_name}</Typography>
              <Typography color="text.secondary" variant="body2">
                {member.role === 'admin' ? 'Administrator' : 'Member'}
              </Typography>
            </Box>
            {isAdmin && member.role === 'member' && (
              <Button
                color="error"
                size="small"
                title={`Remove ${member.profile.display_name}`}
                aria-label={`Remove ${member.profile.display_name} from household`}
                disabled={removeMemberMutation.isPending}
                onClick={() => setMemberToRemove(member)}
              >
                <PersonRemoveOutlinedIcon fontSize="small" />
              </Button>
            )}
          </Box>
        ))}
      </Box>

      {isAdmin && (
        <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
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
          <Button color="error" onClick={() => setArchiveOpen(true)}>
            Archive household
          </Button>
        </Box>
      )}
      {canLeave && (
        <Button color="error" sx={{ mt: 1 }} onClick={() => setLeaveOpen(true)}>
          Leave household
        </Button>
      )}
      {isAdmin && !canLeave && (
        <Typography color="text.secondary" variant="caption" sx={{ display: 'block', mt: 1 }}>
          Assign another administrator before leaving this household.
        </Typography>
      )}

      {joinCode && (
        <Alert severity="success" sx={{ mt: 2 }}>
          <HouseholdInvite joinCode={joinCode} />
        </Alert>
      )}
      {(updateMutation.error || inviteMutation.error || archiveMutation.error || removeMemberMutation.error || leaveMutation.error) && (
        <Alert severity="error" sx={{ mt: 2 }}>
          {(updateMutation.error ?? inviteMutation.error ?? archiveMutation.error ?? removeMemberMutation.error ?? leaveMutation.error)?.message}
        </Alert>
      )}

      <Dialog open={archiveOpen} onClose={() => setArchiveOpen(false)}>
        <DialogTitle>Archive this household?</DialogTitle>
        <DialogContent>
          <Typography color="text.secondary">
            The household will become inactive, its expense history will be retained, and its members can join or create another household.
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setArchiveOpen(false)}>Cancel</Button>
          <Button
            color="error"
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
        </DialogActions>
      </Dialog>
      <Dialog open={Boolean(memberToRemove)} onClose={() => setMemberToRemove(null)}>
        <DialogTitle>Remove household member?</DialogTitle>
        <DialogContent>
          <Typography color="text.secondary">
            {memberToRemove?.profile.display_name} will lose access to this household.
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setMemberToRemove(null)}>Cancel</Button>
          <Button
            color="error"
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
        </DialogActions>
      </Dialog>
      <Dialog open={leaveOpen} onClose={() => setLeaveOpen(false)}>
        <DialogTitle>Leave this household?</DialogTitle>
        <DialogContent>
          <Typography color="text.secondary">
            You will lose access to this household and may join another one. The household history will be retained.
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setLeaveOpen(false)}>Cancel</Button>
          <Button
            color="error"
            variant="contained"
            disabled={leaveMutation.isPending}
            onClick={() => leaveMutation.mutate(undefined, {
              onSuccess: () => setLeaveOpen(false),
            })}
          >
            Leave household
          </Button>
        </DialogActions>
      </Dialog>
    </Paper>
  )
}