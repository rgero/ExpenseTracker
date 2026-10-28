import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../../context/AuthStore.ts'
import { useMyProfile } from '../profile/hooks/useProfile.ts'
import { ProfileSettingsDialog } from '../profile/ProfileSettingsDialog.tsx'
import { Alert } from '../ui/Alert.tsx'
import { IconButton } from '../ui/Button.tsx'
import { BackIcon, GroupsIcon, LogoutIcon, SettingsIcon, WalletIcon } from '../ui/Icons.tsx'

interface AppHeaderProps {
  page: 'dashboard' | 'household'
}

export function AppHeader({ page }: AppHeaderProps) {
  const { signOut } = useAuth()
  const navigate = useNavigate()
  const profileQuery = useMyProfile()
  const [settingsOpen, setSettingsOpen] = useState(false)
  const navLabel = page === 'dashboard' ? 'Household settings' : 'Back to dashboard'

  return (
    <>
      <div className="mb-10 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <WalletIcon className="text-emerald-700 dark:text-emerald-400" width="1.5em" height="1.5em" />
          <span className="text-xl font-bold">Expense Tracker</span>
        </div>
        <div className="flex items-center">
          <IconButton
            title={navLabel}
            aria-label={navLabel}
            onClick={() => navigate(page === 'dashboard' ? '/household' : '/')}
          >
            {page === 'dashboard' ? <GroupsIcon /> : <BackIcon />}
          </IconButton>
          <IconButton
            title="Profile settings"
            aria-label="Profile settings"
            disabled={!profileQuery.data}
            onClick={() => setSettingsOpen(true)}
          >
            <SettingsIcon />
          </IconButton>
          <IconButton title="Sign out" aria-label="Sign out" onClick={() => void signOut()}>
            <LogoutIcon />
          </IconButton>
        </div>
      </div>
      {profileQuery.error && <Alert severity="error" className="mb-4">{profileQuery.error.message}</Alert>}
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
