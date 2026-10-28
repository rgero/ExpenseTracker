import AccountBalanceWalletOutlinedIcon from '@mui/icons-material/AccountBalanceWalletOutlined'
import ArrowBackOutlinedIcon from '@mui/icons-material/ArrowBackOutlined'
import GroupsOutlinedIcon from '@mui/icons-material/GroupsOutlined'
import LogoutOutlinedIcon from '@mui/icons-material/LogoutOutlined'
import SettingsOutlinedIcon from '@mui/icons-material/SettingsOutlined'
import { Alert, Box, IconButton, Typography } from '@mui/material'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../../context/AuthStore.ts'
import { useMyProfile } from '../profile/hooks/useProfile.ts'
import { ProfileSettingsDialog } from '../profile/ProfileSettingsDialog.tsx'

interface AppHeaderProps {
  page: 'dashboard' | 'household'
}

export function AppHeader({ page }: AppHeaderProps) {
  const { signOut } = useAuth()
  const navigate = useNavigate()
  const profileQuery = useMyProfile()
  const [settingsOpen, setSettingsOpen] = useState(false)

  return (
    <>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 2, mb: 5 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
          <AccountBalanceWalletOutlinedIcon color="success" />
          <Typography variant="h6" sx={{ fontWeight: 700 }}>Expense Tracker</Typography>
        </Box>
        <Box sx={{ display: 'flex', alignItems: 'center' }}>
          <IconButton
            title={page === 'dashboard' ? 'Household settings' : 'Back to dashboard'}
            aria-label={page === 'dashboard' ? 'Household settings' : 'Back to dashboard'}
            onClick={() => navigate(page === 'dashboard' ? '/household' : '/')}
          >
            {page === 'dashboard' ? <GroupsOutlinedIcon /> : <ArrowBackOutlinedIcon />}
          </IconButton>
          <IconButton
            title="Profile settings"
            aria-label="Profile settings"
            disabled={!profileQuery.data}
            onClick={() => setSettingsOpen(true)}
          >
            <SettingsOutlinedIcon />
          </IconButton>
          <IconButton title="Sign out" aria-label="Sign out" onClick={() => void signOut()}>
            <LogoutOutlinedIcon />
          </IconButton>
        </Box>
      </Box>
      {profileQuery.error && <Alert severity="error" sx={{ mb: 2 }}>{profileQuery.error.message}</Alert>}
      {settingsOpen && profileQuery.data && (
        <ProfileSettingsDialog
          open={settingsOpen}
          profile={profileQuery.data}
          onClose={() => setSettingsOpen(false)}
        />
      )}
    </>
  )
}