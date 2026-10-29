import { fireEvent, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { AppHeader } from '../../../src/components/app/AppHeader.tsx'
import { ProfileSettingsDialog } from '../../../src/components/profile/ProfileSettingsDialog.tsx'
import { makeProfile } from '../../utils/factories.ts'
import { renderWithProviders } from '../../utils/render.tsx'
import { Route, Routes, useLocation } from 'react-router-dom'

const profileSvc = vi.hoisted(() => ({ getMyProfile: vi.fn(), updateMyProfile: vi.fn() }))
vi.mock('../../../src/services/profiles.ts', () => profileSvc)

beforeEach(() => {
  vi.resetAllMocks()
  profileSvc.getMyProfile.mockResolvedValue(makeProfile())
})

describe('ProfileSettingsDialog', () => {
  const setup = (profile = makeProfile()) => {
    const onClose = vi.fn()
    renderWithProviders(<ProfileSettingsDialog open profile={profile} onClose={onClose} />)
    return { onClose }
  }

  it('prefills the profile values', () => {
    setup(makeProfile({ display_name: 'Ann', default_currency: 'EUR', theme_mode: 'dark' }))
    expect(screen.getByLabelText('Display name')).toHaveValue('Ann')
    expect(screen.getByLabelText('Default currency')).toHaveValue('EUR')
    expect(screen.getByRole('switch', { name: 'Dark mode' })).toBeChecked()
  })

  it('saves normalized values and closes', async () => {
    profileSvc.updateMyProfile.mockResolvedValue(makeProfile())
    const { onClose } = setup()
    await userEvent.clear(screen.getByLabelText('Display name'))
    await userEvent.type(screen.getByLabelText('Display name'), '  Bob  ')
    await userEvent.clear(screen.getByLabelText('Default currency'))
    await userEvent.type(screen.getByLabelText('Default currency'), 'cad')
    await userEvent.click(screen.getByRole('switch', { name: 'Dark mode' }))
    await userEvent.click(screen.getByRole('button', { name: 'Save settings' }))
    await waitFor(() => expect(onClose).toHaveBeenCalled())
    expect(profileSvc.updateMyProfile.mock.calls[0][0]).toEqual({
      display_name: 'Bob',
      default_currency: 'CAD',
      theme_mode: 'dark',
    })
  })

  it('validates the display name', async () => {
    setup()
    await userEvent.clear(screen.getByLabelText('Display name'))
    await userEvent.type(screen.getByLabelText('Display name'), '   ')
    fireEvent.submit(screen.getByRole('dialog'))
    expect(await screen.findByText('Display name must be between 1 and 120 characters.')).toBeInTheDocument()
    expect(profileSvc.updateMyProfile).not.toHaveBeenCalled()
  })

  it('validates the currency code', async () => {
    setup()
    await userEvent.clear(screen.getByLabelText('Default currency'))
    await userEvent.type(screen.getByLabelText('Default currency'), 'U1')
    fireEvent.submit(screen.getByRole('dialog'))
    expect(await screen.findByText(/three-letter currency code/)).toBeInTheDocument()
    expect(profileSvc.updateMyProfile).not.toHaveBeenCalled()
  })

  it('shows save errors and stays open', async () => {
    profileSvc.updateMyProfile.mockRejectedValue(new Error('save failed'))
    const { onClose } = setup()
    await userEvent.click(screen.getByRole('button', { name: 'Save settings' }))
    expect(await screen.findByText('save failed')).toBeInTheDocument()
    expect(onClose).not.toHaveBeenCalled()
  })

  it('cancel closes without saving', async () => {
    const { onClose } = setup()
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(onClose).toHaveBeenCalled()
    expect(profileSvc.updateMyProfile).not.toHaveBeenCalled()
  })
})

describe('AppHeader', () => {
  function Where() {
    return <p data-testid="where">{useLocation().pathname}</p>
  }
  const setup = (page: 'dashboard' | 'household', route = '/') =>
    renderWithProviders(
      <>
        <AppHeader page={page} />
        <Routes>
          <Route path="*" element={<Where />} />
        </Routes>
      </>,
      { route },
    )

  it('navigates to household settings from the dashboard', async () => {
    setup('dashboard')
    await userEvent.click(screen.getByRole('button', { name: 'Household settings' }))
    expect(screen.getByTestId('where')).toHaveTextContent('/household')
  })

  it('navigates back to the dashboard from household settings', async () => {
    setup('household', '/household')
    await userEvent.click(screen.getByRole('button', { name: 'Back to dashboard' }))
    expect(screen.getByTestId('where')).toHaveTextContent('/')
    expect(screen.getByTestId('where').textContent).toBe('/')
  })

  it('navigates to the root page from the Capybara brand', async () => {
    setup('household', '/household')
    await userEvent.click(screen.getByRole('link', { name: 'Capybara' }))
    expect(screen.getByTestId('where')).toHaveTextContent('/')
  })

  it('signs out', async () => {
    const { authValue } = setup('dashboard')
    await userEvent.click(screen.getByRole('button', { name: 'Sign out' }))
    expect(authValue.signOut).toHaveBeenCalled()
  })

  it('enables profile settings once the profile loads and opens the dialog', async () => {
    setup('dashboard')
    const button = screen.getByRole('button', { name: 'Profile settings' })
    expect(button).toBeDisabled()
    await waitFor(() => expect(button).toBeEnabled())
    await userEvent.click(button)
    expect(screen.getByRole('dialog', { name: 'Profile settings' })).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('shows profile load errors', async () => {
    profileSvc.getMyProfile.mockRejectedValue(new Error('profile failed'))
    setup('dashboard')
    expect(await screen.findByText('profile failed')).toBeInTheDocument()
  })
})
