import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../../context/AuthStore.ts'
import { useMyProfile } from '../profile/hooks/useProfile.ts'
import { ProfileSettingsDialog } from '../profile/ProfileSettingsDialog.tsx'
import { Alert } from '../ui/Alert.tsx'
import { FeedbackDialog } from './FeedbackDialog.tsx'
import { FeedbackOption } from './FeedbackOption.tsx'
import { HouseholdNavigationOption } from './HouseholdNavigationOption.tsx'
import { ProfileMenu } from './ProfileMenu.tsx'
import { ProfileSettingsOption } from './ProfileSettingsOption.tsx'
import { SignOutOption } from './SignOutOption.tsx'

interface AppHeaderProps {
  page: 'dashboard' | 'household'
}

export function AppHeader({ page }: AppHeaderProps) {
  const { signOut } = useAuth()
  const navigate = useNavigate()
  const profileQuery = useMyProfile()
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [feedbackOpen, setFeedbackOpen] = useState(false)

  return (
    <>
      <div className="mb-10 flex items-center justify-between gap-4">
        <Link to="/" className="flex items-center gap-3 text-inherit no-underline">
          <img src="/capybara.ico" alt="" className="size-8 object-contain" />
          <span className="text-xl font-bold">Capybara</span>
        </Link>
        <ProfileMenu>
          <ProfileSettingsOption
            disabled={!profileQuery.data}
            onClick={() => setSettingsOpen(true)}
          />
          <HouseholdNavigationOption
            page={page}
            onClick={() => navigate(page === 'dashboard' ? '/household' : '/')}
          />
          <FeedbackOption onClick={() => setFeedbackOpen(true)} />
          <SignOutOption onClick={() => void signOut()} />
        </ProfileMenu>
      </div>
      {profileQuery.error && <Alert severity="error" className="mb-4">{profileQuery.error.message}</Alert>}
      {settingsOpen && profileQuery.data && (
        <ProfileSettingsDialog
          open={settingsOpen}
          profile={profileQuery.data}
          onClose={() => setSettingsOpen(false)}
        />
      )}
      {feedbackOpen && <FeedbackDialog open onClose={() => setFeedbackOpen(false)} />}
    </>
  )
}
