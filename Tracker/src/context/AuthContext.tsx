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
    const { error } = await getSupabaseClient().auth.signInWithOAuth({
      provider: 'discord',
      options: { redirectTo: window.location.href },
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