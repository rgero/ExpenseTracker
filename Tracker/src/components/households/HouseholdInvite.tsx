import { QRCodeSVG } from 'qrcode.react'
import { useState } from 'react'
import { Button } from '../ui/Button.tsx'
import { Card } from '../ui/Card.tsx'
import { CopyIcon } from '../ui/Icons.tsx'

interface HouseholdInviteProps {
  joinCode: string
}

export function HouseholdInvite({ joinCode }: HouseholdInviteProps) {
  const [copyMessage, setCopyMessage] = useState('')
  const inviteUrl = new URL('/', window.location.origin)
  inviteUrl.searchParams.set('join', joinCode)
  const inviteLink = inviteUrl.toString()

  async function copyText(text: string, label: string) {
    try {
      await navigator.clipboard.writeText(text)
      setCopyMessage(`${label} copied.`)
    } catch {
      setCopyMessage(`Copy is unavailable. Select the ${label.toLowerCase()} to copy it.`)
    }
  }

  return (
    <div className="grid justify-items-start gap-3">
      <p className="text-sm">Anyone with this invite can join until it expires in 30 days.</p>
      <div className="rounded bg-white p-2 leading-none">
        <QRCodeSVG value={inviteLink} size={184} level="M" title="Household join link QR code" />
      </div>
      <span className="text-xs text-neutral-600 dark:text-neutral-400">Invite link</span>
      <Card className="w-full p-3 break-words">
        <p className="font-mono text-sm">{inviteLink}</p>
      </Card>
      <div className="flex flex-wrap items-center gap-2">
        <Button size="sm" variant="outlined" onClick={() => void copyText(inviteLink, 'Invite link')}>
          <CopyIcon /> Copy invite link
        </Button>
        <Button size="sm" onClick={() => void copyText(joinCode, 'Join code')}>
          Copy code instead
        </Button>
      </div>
      {copyMessage && <span className="text-xs" role="status">{copyMessage}</span>}
    </div>
  )
}
