import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, renderHook } from '@testing-library/react'
import type { User } from '@supabase/supabase-js'
import type { ReactElement, ReactNode } from 'react'
import { MemoryRouter } from 'react-router-dom'
import { vi } from 'vitest'
import { AuthContext, type AuthContextValue } from '../../src/context/AuthStore.ts'
import { makeUser } from './factories.ts'

interface Options {
  user?: User | null
  route?: string
  auth?: Partial<AuthContextValue>
  queryClient?: QueryClient
}

export function createTestQueryClient() {
  return new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: Infinity }, mutations: { retry: false } },
  })
}

function createWrapper({ user = makeUser(), route = '/', auth, queryClient = createTestQueryClient() }: Options) {
  const authValue: AuthContextValue = {
    user,
    isLoading: false,
    isConfigured: true,
    signInWithDiscord: vi.fn().mockResolvedValue(undefined),
    signOut: vi.fn().mockResolvedValue(undefined),
    ...auth,
  }
  const Wrapper = ({ children }: { children: ReactNode }) => (
    <AuthContext.Provider value={authValue}>
      <QueryClientProvider client={queryClient}>
        <MemoryRouter initialEntries={[route]}>{children}</MemoryRouter>
      </QueryClientProvider>
    </AuthContext.Provider>
  )
  return { Wrapper, queryClient, authValue }
}

export function renderWithProviders(ui: ReactElement, options: Options = {}) {
  const { Wrapper, queryClient, authValue } = createWrapper(options)
  return { ...render(ui, { wrapper: Wrapper }), queryClient, authValue }
}

export function renderHookWithProviders<T>(hook: () => T, options: Options = {}) {
  const { Wrapper, queryClient, authValue } = createWrapper(options)
  return { ...renderHook(hook, { wrapper: Wrapper }), queryClient, authValue }
}
