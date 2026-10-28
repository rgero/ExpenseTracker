import {
  Alert,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  Switch,
  TextField,
} from '@mui/material'
import { useState } from 'react'
import { useUpdateMyProfile } from './hooks/useProfile.ts'
import type { Profile } from '../../services/types.ts'

interface ProfileSettingsDialogProps {
  open: boolean
  profile: Profile
  onClose: () => void
}

export function ProfileSettingsDialog({
  open,
  profile,
  onClose,
}: ProfileSettingsDialogProps) {
  const [displayName, setDisplayName] = useState(profile.display_name)
  const [defaultCurrency, setDefaultCurrency] = useState(profile.default_currency)
  const [themeMode, setThemeMode] = useState(profile.theme_mode)
  const [formError, setFormError] = useState('')
  const updateMutation = useUpdateMyProfile()

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setFormError('')

    const normalizedName = displayName.trim()
    const normalizedCurrency = defaultCurrency.trim().toUpperCase()
    if (!normalizedName || normalizedName.length > 120) {
      setFormError('Display name must be between 1 and 120 characters.')
      return
    }
    if (!/^[A-Z]{3}$/.test(normalizedCurrency)) {
      setFormError('Enter a three-letter currency code, such as USD or CAD.')
      return
    }
    try {
      new Intl.NumberFormat(undefined, {
        style: 'currency',
        currency: normalizedCurrency,
      })
    } catch {
      setFormError('Enter a supported ISO currency code, such as USD or CAD.')
      return
    }

    updateMutation.mutate(
      { display_name: normalizedName, default_currency: normalizedCurrency, theme_mode: themeMode },
      { onSuccess: onClose },
    )
  }

  return (
    <Dialog open={open} onClose={updateMutation.isPending ? undefined : onClose} fullWidth maxWidth="xs">
      <form onSubmit={handleSubmit}>
        <DialogTitle>Profile settings</DialogTitle>
        <DialogContent sx={{ display: 'grid', gap: 2, pt: '12px !important' }}>
          <TextField
            label="Display name"
            value={displayName}
            onChange={(event) => setDisplayName(event.target.value)}
            required
            autoComplete="name"
            slotProps={{ htmlInput: { maxLength: 120 } }}
          />
          <TextField
            label="Default currency"
            value={defaultCurrency}
            onChange={(event) => setDefaultCurrency(event.target.value.toUpperCase())}
            required
            helperText="Used to prefill new expenses. Existing expenses keep their currency."
            slotProps={{ htmlInput: { maxLength: 3, minLength: 3 } }}
          />
          <FormControlLabel
            label="Dark mode"
            control={
              <Switch
                checked={themeMode === 'dark'}
                onChange={(_, checked) => setThemeMode(checked ? 'dark' : 'light')}
                disabled={updateMutation.isPending}
              />
            }
          />
          {formError && <Alert severity="error">{formError}</Alert>}
          {updateMutation.error && <Alert severity="error">{updateMutation.error.message}</Alert>}
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button type="button" onClick={onClose} disabled={updateMutation.isPending}>
            Cancel
          </Button>
          <Button type="submit" variant="contained" disabled={updateMutation.isPending}>
            {updateMutation.isPending ? 'Saving…' : 'Save settings'}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  )
}