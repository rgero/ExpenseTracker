import { useState } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { useAuth } from '../../context/AuthStore.ts'
import { Dashboard } from '../dashboard/Dashboard.tsx'
import { HouseholdSettingsPage } from '../households/HouseholdSettingsPage.tsx'
import { Alert } from '../ui/Alert.tsx'
import { Button } from '../ui/Button.tsx'
import { Card } from '../ui/Card.tsx'
import { Spinner } from '../ui/Spinner.tsx'

export default function App() {
  const { user, isLoading, isConfigured, signInWithDiscord } = useAuth()
  const [authError, setAuthError] = useState('')

  if (!isConfigured) {
    return (
      <div className="mx-auto max-w-[560px] p-6 pt-16 md:pt-28">
        <Alert severity="warning">
          Configure <code>VITE_SUPABASE_URL</code> and <code>VITE_SUPABASE_ANON_KEY</code> to connect this app.
        </Alert>
      </div>
    )
  }

  if (isLoading) {
    return <Spinner label="Loading session" className="mx-auto mt-24" />
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-[420px] px-4 pt-20 md:pt-32">
        <Card className="p-8 text-center">
          <h1 className="mb-2 text-2xl font-bold">Expense Tracker</h1>
          <p className="mb-6 text-neutral-600 dark:text-neutral-400">
            Sign in to manage your household expenses.
          </p>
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
          {authError && <Alert severity="error" className="mt-4 text-left">{authError}</Alert>}
        </Card>
      </div>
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
