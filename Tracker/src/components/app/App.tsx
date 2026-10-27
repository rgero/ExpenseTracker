import { Alert, Box, Button, CircularProgress, Paper, Typography } from '@mui/material'
import { useState } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { useAuth } from '../../context/AuthStore.ts'
import { Dashboard } from '../dashboard/Dashboard.tsx'
import { HouseholdSettingsPage } from '../households/HouseholdSettingsPage.tsx'

export default function App() {
  const { user, isLoading, isConfigured, signInWithDiscord } = useAuth()
  const [authError, setAuthError] = useState('')

  if (!isConfigured) {
    return (
      <Box sx={{ maxWidth: 560, mx: 'auto', p: 3, pt: { xs: 8, md: 14 } }}>
        <Alert severity="warning">
          Configure <code>VITE_SUPABASE_URL</code> and <code>VITE_SUPABASE_ANON_KEY</code> to connect this app.
        </Alert>
      </Box>
    )
  }

  if (isLoading) {
    return <CircularProgress aria-label="Loading session" sx={{ display: 'block', mx: 'auto', mt: 12 }} />
  }

  if (!user) {
    return (
      <Box sx={{ maxWidth: 420, mx: 'auto', px: 2, pt: { xs: 10, md: 16 } }}>
        <Paper variant="outlined" sx={{ p: 4, borderRadius: 2, textAlign: 'center' }}>
          <Typography variant="h5" sx={{ fontWeight: 700, mb: 1 }}>
            Expense Tracker
          </Typography>
          <Typography color="text.secondary" sx={{ mb: 3 }}>
            Sign in to manage your household expenses.
          </Typography>
          <Button
            variant="contained"
            fullWidth
            onClick={() => {
              setAuthError('')
              void signInWithDiscord().catch((error: unknown) => {
                setAuthError(error instanceof Error ? error.message : 'Unable to sign in.')
              })
            }}
          >
            Continue with Discord
          </Button>
          {authError && <Alert severity="error" sx={{ mt: 2 }}>{authError}</Alert>}
        </Paper>
      </Box>
    )
  }

  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Dashboard />} />
        <Route path="/household" element={<HouseholdSettingsPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  )
}