import { useEffect, type PropsWithChildren } from 'react'
import { useMyProfile } from '../components/profile/hooks/useProfile.ts'

export function AppThemeProvider({ children }: PropsWithChildren) {
  const profileQuery = useMyProfile()
  const profileMode = profileQuery.data?.theme_mode

  useEffect(() => {
    const media = window.matchMedia('(prefers-color-scheme: dark)')
    const apply = () => {
      const dark = (profileMode ?? (media.matches ? 'dark' : 'light')) === 'dark'
      document.documentElement.classList.toggle('dark', dark)
    }
    apply()
    media.addEventListener('change', apply)
    return () => media.removeEventListener('change', apply)
  }, [profileMode])

  return children
}
