import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClientProvider } from '@tanstack/react-query'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import App from '../../../src/components/app/App.tsx'
import { AuthContext, type AuthContextValue } from '../../../src/context/AuthStore.ts'
import { makeUser } from '../../utils/factories.ts'
import { createTestQueryClient } from '../../utils/render.tsx'

vi.mock('../../../src/components/dashboard/Dashboard.tsx', () => ({
  Dashboard: () => <p>dashboard page</p>,
}))
vi.mock('../../../src/components/households/HouseholdSettingsPage.tsx', () => ({
  HouseholdSettingsPage: () => <p>household page</p>,
}))

function renderApp(auth: Partial<AuthContextValue> = {}, path = '/') {
  window.history.replaceState({}, '', path)
  const value: AuthContextValue = {
    user: null,
    isLoading: false,
    isConfigured: true,
    signInWithDiscord: vi.fn().mockResolvedValue(undefined),
    signOut: vi.fn().mockResolvedValue(undefined),
    ...auth,
  }
  render(
    <AuthContext.Provider value={value}>
      <QueryClientProvider client={createTestQueryClient()}>
        <App />
      </QueryClientProvider>
    </AuthContext.Provider>,
  )
  return value
}

beforeEach(() => {
  window.history.replaceState({}, '', '/')
})

describe('App', () => {
  it('asks for configuration when Supabase is not set up', () => {
    renderApp({ isConfigured: false })
    expect(screen.getByRole('alert')).toHaveTextContent('VITE_SUPABASE_URL')
    expect(screen.getByRole('alert')).toHaveTextContent('VITE_SUPABASE_ANON_KEY')
  })

  it('shows a spinner while the session loads', () => {
    renderApp({ isLoading: true })
    expect(screen.getByRole('progressbar', { name: 'Loading session' })).toBeInTheDocument()
  })

  it('shows the sign-in screen when signed out', () => {
    renderApp()
    expect(screen.getByRole('heading', { name: 'Expense Tracker' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Continue with Discord' })).toBeInTheDocument()
  })

  it('starts the Discord sign-in', async () => {
    const value = renderApp()
    await userEvent.click(screen.getByRole('button', { name: 'Continue with Discord' }))
    expect(value.signInWithDiscord).toHaveBeenCalledTimes(1)
  })

  it('shows sign-in errors and clears them on retry', async () => {
    const signInWithDiscord = vi.fn().mockRejectedValueOnce(new Error('discord down')).mockResolvedValue(undefined)
    renderApp({ signInWithDiscord })
    await userEvent.click(screen.getByRole('button', { name: 'Continue with Discord' }))
    expect(await screen.findByText('discord down')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Continue with Discord' }))
    await vi.waitFor(() => expect(screen.queryByText('discord down')).not.toBeInTheDocument())
  })

  it('falls back to a generic message for non-Error failures', async () => {
    renderApp({ signInWithDiscord: vi.fn().mockRejectedValue('nope') })
    await userEvent.click(screen.getByRole('button', { name: 'Continue with Discord' }))
    expect(await screen.findByText('Unable to sign in.')).toBeInTheDocument()
  })

  it('shows the dashboard at / when signed in', () => {
    renderApp({ user: makeUser() })
    expect(screen.getByText('dashboard page')).toBeInTheDocument()
  })

  it('shows household settings at /household', () => {
    renderApp({ user: makeUser() }, '/household')
    expect(screen.getByText('household page')).toBeInTheDocument()
  })

  it('redirects unknown routes to the dashboard', () => {
    renderApp({ user: makeUser() }, '/nope')
    expect(screen.getByText('dashboard page')).toBeInTheDocument()
    expect(window.location.pathname).toBe('/')
  })
})
