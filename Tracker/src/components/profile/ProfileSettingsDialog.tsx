import { useState } from 'react'
import type { FormEvent } from 'react'
import { useUpdateMyProfile } from './hooks/useProfile.ts'
import type { Profile } from '../../services/types.ts'
import { Alert } from '../ui/Alert.tsx'
import { Button } from '../ui/Button.tsx'
import { TextField } from '../ui/Field.tsx'
import { Modal } from '../ui/Modal.tsx'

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

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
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
    <Modal
      open={open}
      as="form"
      onSubmit={handleSubmit}
      title="Profile settings"
      onClose={updateMutation.isPending ? undefined : onClose}
      actions={
        <>
          <Button onClick={onClose} disabled={updateMutation.isPending}>Cancel</Button>
          <Button type="submit" variant="contained" disabled={updateMutation.isPending}>
            {updateMutation.isPending ? 'Saving…' : 'Save settings'}
          </Button>
        </>
      }
    >
      <TextField
        label="Display name"
        value={displayName}
        onChange={(event) => setDisplayName(event.target.value)}
        required
        autoComplete="name"
        maxLength={120}
      />
      <TextField
        label="Default currency"
        value={defaultCurrency}
        onChange={(event) => setDefaultCurrency(event.target.value.toUpperCase())}
        required
        helperText="Used to prefill new expenses. Existing expenses keep their currency."
        maxLength={3}
        minLength={3}
      />
      <label className="flex items-center gap-3">
        <input
          type="checkbox"
          role="switch"
          className="size-4 accent-emerald-700"
          checked={themeMode === 'dark'}
          onChange={(event) => setThemeMode(event.target.checked ? 'dark' : 'light')}
          disabled={updateMutation.isPending}
        />
        Dark mode
      </label>
      {formError && <Alert severity="error">{formError}</Alert>}
      {updateMutation.error && <Alert severity="error">{updateMutation.error.message}</Alert>}
    </Modal>
  )
}
