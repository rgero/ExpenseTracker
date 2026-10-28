import { createTheme, CssBaseline, ThemeProvider, useMediaQuery } from '@mui/material'
import type { PropsWithChildren } from 'react'
import { useMyProfile } from '../components/profile/hooks/useProfile.ts'

export function AppThemeProvider({ children }: PropsWithChildren) {
  const profileQuery = useMyProfile()
  const prefersDark = useMediaQuery('(prefers-color-scheme: dark)')
  const mode = profileQuery.data?.theme_mode ?? (prefersDark ? 'dark' : 'light')
  const theme = createTheme({
    palette: {
      mode,
      background: {
        default: mode === 'dark' ? '#171918' : '#f5f6f3',
        paper: mode === 'dark' ? '#222624' : '#ffffff',
      },
      ...(mode === 'light' && { text: { primary: '#242a28' } }),
    },
    typography: {
      fontFamily: "'Aptos', 'Segoe UI', sans-serif",
    },
    components: {
      MuiCssBaseline: {
        styleOverrides: {
          ':root': { colorScheme: mode },
        },
      },
    },
  })

  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      {children}
    </ThemeProvider>
  )
}