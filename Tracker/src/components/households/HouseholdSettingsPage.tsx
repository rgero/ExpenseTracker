import { Alert, Box, Button, CircularProgress, Paper, Typography } from '@mui/material'
import { useNavigate } from 'react-router-dom'
import { AppHeader } from '../app/AppHeader.tsx'
import { HouseholdPanel } from './HouseholdPanel.tsx'
import { useHouseholdMembers, useMyHousehold } from './hooks/useHousehold.ts'

export function HouseholdSettingsPage() {
  const navigate = useNavigate()
  const householdQuery = useMyHousehold()
  const household = householdQuery.data
  const membersQuery = useHouseholdMembers(household?.household.id)

  return (
    <Box component="main" sx={{ minHeight: '100vh', px: { xs: 2, md: 5 }, py: 4 }}>
      <Box sx={{ maxWidth: 1120, mx: 'auto' }}>
        <AppHeader page="household" />
        <Typography variant="overline" color="text.secondary">Household</Typography>
        <Typography variant="h4" component="h1" sx={{ fontWeight: 700, mb: 3 }}>
          Settings
        </Typography>

        {householdQuery.isLoading ? (
          <CircularProgress aria-label="Loading household" />
        ) : householdQuery.error ? (
          <Alert severity="error">{householdQuery.error.message}</Alert>
        ) : !household ? (
          <Paper variant="outlined" sx={{ p: 3, borderRadius: 2 }}>
            <Typography sx={{ mb: 2 }}>Create or join a household from the dashboard to manage its settings.</Typography>
            <Button variant="contained" onClick={() => navigate('/')}>Go to dashboard</Button>
          </Paper>
        ) : membersQuery.error ? (
          <Alert severity="error">{membersQuery.error.message}</Alert>
        ) : membersQuery.isLoading ? (
          <CircularProgress aria-label="Loading household members" />
        ) : (
          <HouseholdPanel household={household} members={membersQuery.data ?? []} />
        )}
      </Box>
    </Box>
  )
}