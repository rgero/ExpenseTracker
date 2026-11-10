import { SettingsIcon } from '../ui/Icons.tsx'

interface ProfileSettingsOptionProps {
  disabled: boolean
  onClick: () => void
}

export function ProfileSettingsOption({ disabled, onClick }: ProfileSettingsOptionProps) {
  return (
    <button type="button" role="menuitem" tabIndex={-1} disabled={disabled} onClick={onClick}>
      <SettingsIcon />
      Profile settings
    </button>
  )
}
