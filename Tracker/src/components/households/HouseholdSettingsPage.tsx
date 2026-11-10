import { useNavigate } from 'react-router-dom'
import { AppHeader } from '../header/AppHeader.tsx'
import { Alert } from '../ui/Alert.tsx'
import { Button } from '../ui/Button.tsx'
import { Card } from '../ui/Card.tsx'
import { Spinner } from '../ui/Spinner.tsx'
import { HouseholdPanel } from './HouseholdPanel.tsx'
import { useHouseholdMembers, useMyHousehold } from './hooks/useHousehold.ts'

export function HouseholdSettingsPage() {
  const navigate = useNavigate()
  const householdQuery = useMyHousehold()
  const household = householdQuery.data
  const membersQuery = useHouseholdMembers(household?.household.id)

  return (
    <main className="min-h-screen px-4 py-8 md:px-10">
      <div className="mx-auto max-w-[1120px]">
        <AppHeader page="household" />
        <p className="text-xs uppercase tracking-widest text-neutral-600 dark:text-neutral-400">Household</p>
        <h1 className="mb-6 text-4xl font-bold">Settings</h1>

        {householdQuery.isLoading ? (
          <Spinner label="Loading household" />
        ) : householdQuery.error ? (
          <Alert severity="error">{householdQuery.error.message}</Alert>
        ) : !household ? (
          <Card className="p-6">
            <p className="mb-4">Create or join a household from the dashboard to manage its settings.</p>
            <Button variant="contained" onClick={() => navigate('/')}>Go to dashboard</Button>
          </Card>
        ) : membersQuery.error ? (
          <Alert severity="error">{membersQuery.error.message}</Alert>
        ) : membersQuery.isLoading ? (
          <Spinner label="Loading household members" />
        ) : (
          <HouseholdPanel household={household} members={membersQuery.data ?? []} />
        )}
      </div>
    </main>
  )
}
