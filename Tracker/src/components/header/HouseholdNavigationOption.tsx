import { BackIcon, GroupsIcon } from '../ui/Icons.tsx'

interface HouseholdNavigationOptionProps {
  page: 'dashboard' | 'household'
  onClick: () => void
}

export function HouseholdNavigationOption({ page, onClick }: HouseholdNavigationOptionProps) {
  return (
    <button type="button" role="menuitem" tabIndex={-1} onClick={onClick}>
      {page === 'dashboard' ? <GroupsIcon /> : <BackIcon />}
      {page === 'dashboard' ? 'Household settings' : 'Back to dashboard'}
    </button>
  )
}
