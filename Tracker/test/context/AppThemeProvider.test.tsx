import { waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { AppThemeProvider } from '../../src/context/AppThemeProvider.tsx'
import { makeProfile } from '../utils/factories.ts'
import { renderWithProviders } from '../utils/render.tsx'
import { mockMatchMedia } from '../setup.ts'

const getMyProfile = vi.hoisted(() => vi.fn())
vi.mock('../../src/services/profiles.ts', () => ({
  getMyProfile,
  updateMyProfile: vi.fn(),
}))

const isDark = () => document.documentElement.classList.contains('dark')

beforeEach(() => {
  getMyProfile.mockReset()
})

describe('AppThemeProvider', () => {
  it('renders its children', () => {
    getMyProfile.mockResolvedValue(makeProfile())
    const { getByText } = renderWithProviders(<AppThemeProvider>hello</AppThemeProvider>)
    expect(getByText('hello')).toBeInTheDocument()
  })

  it('follows the system preference while signed out', () => {
    mockMatchMedia(true)
    renderWithProviders(<AppThemeProvider>x</AppThemeProvider>, { user: null })
    expect(isDark()).toBe(true)
    expect(getMyProfile).not.toHaveBeenCalled()
  })

  it('uses light when the system is light and there is no profile', () => {
    mockMatchMedia(false)
    renderWithProviders(<AppThemeProvider>x</AppThemeProvider>, { user: null })
    expect(isDark()).toBe(false)
  })

  it('profile theme_mode dark overrides a light system', async () => {
    mockMatchMedia(false)
    getMyProfile.mockResolvedValue(makeProfile({ theme_mode: 'dark' }))
    renderWithProviders(<AppThemeProvider>x</AppThemeProvider>)
    await waitFor(() => expect(isDark()).toBe(true))
  })

  it('profile theme_mode light overrides a dark system', async () => {
    mockMatchMedia(true)
    getMyProfile.mockResolvedValue(makeProfile({ theme_mode: 'light' }))
    renderWithProviders(<AppThemeProvider>x</AppThemeProvider>)
    await waitFor(() => expect(isDark()).toBe(false))
  })

  it('reacts to system preference changes when no profile is set', () => {
    const media = mockMatchMedia(false)
    renderWithProviders(<AppThemeProvider>x</AppThemeProvider>, { user: null })
    expect(isDark()).toBe(false)
    media.set(true)
    expect(isDark()).toBe(true)
  })
})
