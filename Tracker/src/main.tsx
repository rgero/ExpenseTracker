import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './components/app/App.tsx'
import { AuthProvider } from './context/AuthContext.tsx'
import { AppThemeProvider } from './context/AppThemeProvider.tsx'
import { QueryProvider } from './context/QueryProvider.tsx'
import './index.css'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AuthProvider>
      <QueryProvider>
        <AppThemeProvider>
          <App />
        </AppThemeProvider>
      </QueryProvider>
    </AuthProvider>
  </StrictMode>,
)
