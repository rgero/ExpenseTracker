import { useEffect, useState } from 'react'
import type { PropsWithChildren } from 'react'
import type { User } from '@supabase/supabase-js'
import { getSupabaseClient, isSupabaseConfigured } from '../services/supabase.ts'
import { AuthContext } from './AuthStore.ts'

export function AuthProvider({ children }: PropsWithChildren) {
  const isConfigured = isSupabaseConfigured()
  const [user, setUser] = useState<User | null>(null)
  const [isLoading, setIsLoading] = useState(isConfigured)

  useEffect(() => {
    if (!isConfigured) return

    const client = getSupabaseClient()
    let active = true
    const { data: authListener } = client.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null)
      setIsLoading(false)
    })

    void client.auth.getSession().then(({ data, error }) => {
      if (!active) return
      if (error) console.error('Unable to restore the Supabase session.', error)
      setUser(data.session?.user ?? null)
      setIsLoading(false)
    })

    return () => {
      active = false
      authListener.subscription.unsubscribe()
    }
  }, [isConfigured])

  async function signInWithDiscord() {
    const configuredRedirect = import.meta.env.VITE_AUTH_REDIRECT_URL?.trim()
    let redirectTo = window.location.href
    if (configuredRedirect) {
      const redirectUrl = new URL(configuredRedirect)
      if (redirectUrl.protocol !== 'http:' && redirectUrl.protocol !== 'https:') {
        throw new Error('VITE_AUTH_REDIRECT_URL must be an absolute HTTP or HTTPS URL.')
      }
      const joinCode = new URL(window.location.href).searchParams.get('join')
      if (joinCode) redirectUrl.searchParams.set('join', joinCode)
      redirectTo = redirectUrl.href
    }

    const { error } = await getSupabaseClient().auth.signInWithOAuth({
      provider: 'discord',
      options: { redirectTo },
    })
    if (error) throw error
  }

  async function signOut() {
    const { error } = await getSupabaseClient().auth.signOut()
    if (error) throw error
  }

  return (
    <AuthContext.Provider
      value={{ user, isLoading, isConfigured, signInWithDiscord, signOut }}
    >
      {children}
    </AuthContext.Provider>
  )
}