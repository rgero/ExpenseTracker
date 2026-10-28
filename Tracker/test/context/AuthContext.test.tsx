import { act, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { User } from '@supabase/supabase-js'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AuthProvider } from '../../src/context/AuthContext.tsx'
import { useAuth } from '../../src/context/AuthStore.ts'
import { makeUser } from '../utils/factories.ts'

const state = vi.hoisted(() => ({ configured: true }))

const auth = {
  onAuthStateChange: vi.fn(),
  getSession: vi.fn(),
  signInWithOAuth: vi.fn(),
  signOut: vi.fn(),
}
const unsubscribe = vi.fn()

vi.mock('../../src/services/supabase.ts', () => ({
  isSupabaseConfigured: () => state.configured,
  getSupabaseClient: () => ({ auth }),
}))

let authListener: ((event: string, session: { user: User } | null) => void) | undefined

function Probe() {
  const value = useAuth()
  return (
    <div>
      <p>{value.isLoading ? 'loading' : 'ready'}</p>
      <p>{value.isConfigured ? 'configured' : 'unconfigured'}</p>
      <p>{value.user ? `user:${value.user.id}` : 'anonymous'}</p>
      <button onClick={() => void value.signInWithDiscord().catch((e: Error) => screen.getByTestId('err').append(e.message))}>
        sign in
      </button>
      <button onClick={() => void value.signOut().catch((e: Error) => screen.getByTestId('err').append(e.message))}>
        sign out
      </button>
      <span data-testid="err" />
    </div>
  )
}

const renderProvider = () => render(<AuthProvider><Probe /></AuthProvider>)

beforeEach(() => {
  state.configured = true
  authListener = undefined
  vi.clearAllMocks()
  auth.onAuthStateChange.mockImplementation((listener) => {
    authListener = listener
    return { data: { subscription: { unsubscribe } } }
  })
  auth.getSession.mockResolvedValue({ data: { session: null }, error: null })
  auth.signInWithOAuth.mockResolvedValue({ error: null })
  auth.signOut.mockResolvedValue({ error: null })
})

afterEach(() => {
  vi.unstubAllEnvs()
  window.history.replaceState({}, '', '/')
})

describe('AuthProvider session', () => {
  it('reports unconfigured without touching Supabase', () => {
    state.configured = false
    renderProvider()
    expect(screen.getByText('unconfigured')).toBeInTheDocument()
    expect(screen.getByText('ready')).toBeInTheDocument()
    expect(auth.getSession).not.toHaveBeenCalled()
  })

  it('starts loading then resolves to anonymous', async () => {
    renderProvider()
    expect(screen.getByText('loading')).toBeInTheDocument()
    expect(await screen.findByText('anonymous')).toBeInTheDocument()
    expect(screen.getByText('ready')).toBeInTheDocument()
  })

  it('restores an existing session', async () => {
    auth.getSession.mockResolvedValue({ data: { session: { user: makeUser('abc') } }, error: null })
    renderProvider()
    expect(await screen.findByText('user:abc')).toBeInTheDocument()
  })

  it('logs session restore errors and stays anonymous', async () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {})
    auth.getSession.mockResolvedValue({ data: { session: null }, error: new Error('bad') })
    renderProvider()
    expect(await screen.findByText('ready')).toBeInTheDocument()
    expect(spy).toHaveBeenCalled()
    spy.mockRestore()
  })

  it('reacts to auth state changes', async () => {
    renderProvider()
    await screen.findByText('ready')
    act(() => authListener!('SIGNED_IN', { user: makeUser('new') }))
    expect(screen.getByText('user:new')).toBeInTheDocument()
    act(() => authListener!('SIGNED_OUT', null))
    expect(screen.getByText('anonymous')).toBeInTheDocument()
  })

  it('unsubscribes on unmount', async () => {
    const { unmount } = renderProvider()
    await screen.findByText('ready')
    unmount()
    expect(unsubscribe).toHaveBeenCalled()
  })
})

describe('signInWithDiscord', () => {
  it('redirects back to the current page by default', async () => {
    vi.stubEnv('VITE_AUTH_REDIRECT_URL', '')
    renderProvider()
    await userEvent.click(screen.getByRole('button', { name: 'sign in' }))
    expect(auth.signInWithOAuth).toHaveBeenCalledWith({
      provider: 'discord',
      options: { redirectTo: window.location.href },
    })
  })

  it('uses the configured redirect and preserves the join code', async () => {
    vi.stubEnv('VITE_AUTH_REDIRECT_URL', 'https://app.example.com/home')
    window.history.replaceState({}, '', '/?join=CODE123')
    renderProvider()
    await userEvent.click(screen.getByRole('button', { name: 'sign in' }))
    expect(auth.signInWithOAuth).toHaveBeenCalledWith({
      provider: 'discord',
      options: { redirectTo: 'https://app.example.com/home?join=CODE123' },
    })
  })

  it('uses the configured redirect as-is without a join code', async () => {
    vi.stubEnv('VITE_AUTH_REDIRECT_URL', 'https://app.example.com/home')
    renderProvider()
    await userEvent.click(screen.getByRole('button', { name: 'sign in' }))
    expect(auth.signInWithOAuth).toHaveBeenCalledWith({
      provider: 'discord',
      options: { redirectTo: 'https://app.example.com/home' },
    })
  })

  it('rejects non-http redirect URLs', async () => {
    vi.stubEnv('VITE_AUTH_REDIRECT_URL', 'ftp://example.com')
    renderProvider()
    await userEvent.click(screen.getByRole('button', { name: 'sign in' }))
    await waitFor(() => expect(screen.getByTestId('err')).toHaveTextContent('HTTP or HTTPS'))
    expect(auth.signInWithOAuth).not.toHaveBeenCalled()
  })

  it('surfaces OAuth errors', async () => {
    auth.signInWithOAuth.mockResolvedValue({ error: new Error('oauth failed') })
    renderProvider()
    await userEvent.click(screen.getByRole('button', { name: 'sign in' }))
    await waitFor(() => expect(screen.getByTestId('err')).toHaveTextContent('oauth failed'))
  })
})

describe('signOut', () => {
  it('signs out through Supabase', async () => {
    renderProvider()
    await userEvent.click(screen.getByRole('button', { name: 'sign out' }))
    expect(auth.signOut).toHaveBeenCalled()
  })

  it('surfaces sign out errors', async () => {
    auth.signOut.mockResolvedValue({ error: new Error('sign out failed') })
    renderProvider()
    await userEvent.click(screen.getByRole('button', { name: 'sign out' }))
    await waitFor(() => expect(screen.getByTestId('err')).toHaveTextContent('sign out failed'))
  })
})

describe('useAuth', () => {
  it('throws outside the provider', () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {})
    expect(() => render(<Probe />)).toThrow('useAuth must be used within AuthProvider')
    spy.mockRestore()
  })
})
