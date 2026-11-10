import { LogoutIcon } from '../ui/Icons.tsx'

export function SignOutOption({ onClick }: { onClick: () => void }) {
  return (
    <button type="button" role="menuitem" tabIndex={-1} onClick={onClick}>
      <LogoutIcon />
      Sign out
    </button>
  )
}
