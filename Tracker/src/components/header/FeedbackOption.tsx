import { FeedbackIcon } from '../ui/Icons.tsx'

export function FeedbackOption({ onClick }: { onClick: () => void }) {
  return (
    <button type="button" role="menuitem" tabIndex={-1} onClick={onClick}>
      <FeedbackIcon />
      Give feedback
    </button>
  )
}
