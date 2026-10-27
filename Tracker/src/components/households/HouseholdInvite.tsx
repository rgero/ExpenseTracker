import ContentCopyOutlinedIcon from '@mui/icons-material/ContentCopyOutlined'
import { Box, Button, Paper, Typography } from '@mui/material'
import { QRCodeSVG } from 'qrcode.react'
import { useState } from 'react'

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
    <Box sx={{ display: 'grid', gap: 1.5, justifyItems: 'start' }}>
      <Typography variant="body2">
        Anyone with this invite can join until it expires in 30 days.
      </Typography>
      <Box sx={{ bgcolor: '#fff', p: 1, lineHeight: 0, borderRadius: 1 }}>
        <QRCodeSVG value={inviteLink} size={184} level="M" title="Household join link QR code" />
      </Box>
      <Typography variant="caption" color="text.secondary">Invite link</Typography>
      <Paper variant="outlined" sx={{ width: '100%', p: 1.5, overflowWrap: 'anywhere' }}>
        <Typography variant="body2" sx={{ fontFamily: 'monospace' }}>{inviteLink}</Typography>
      </Paper>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
        <Button
          size="small"
          variant="outlined"
          startIcon={<ContentCopyOutlinedIcon />}
          onClick={() => void copyText(inviteLink, 'Invite link')}
        >
          Copy invite link
        </Button>
        <Button
          size="small"
          onClick={() => void copyText(joinCode, 'Join code')}
        >
          Copy code instead
        </Button>
      </Box>
      {copyMessage && <Typography variant="caption" role="status">{copyMessage}</Typography>}
    </Box>
  )
}