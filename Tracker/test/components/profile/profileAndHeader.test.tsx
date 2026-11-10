import { fireEvent, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { AppHeader } from '../../../src/components/header/AppHeader.tsx'
import { ProfileSettingsDialog } from '../../../src/components/profile/ProfileSettingsDialog.tsx'
import { makeProfile } from '../../utils/factories.ts'
import { renderWithProviders } from '../../utils/render.tsx'
import { Route, Routes, useLocation } from 'react-router-dom'

const profileSvc = vi.hoisted(() => ({ getMyProfile: vi.fn(), updateMyProfile: vi.fn() }))
const feedbackSvc = vi.hoisted(() => ({ submitFeedback: vi.fn() }))
vi.mock('../../../src/services/profiles.ts', () => profileSvc)
vi.mock('../../../src/services/apiGithubLogger.ts', () => feedbackSvc)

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
        <button type="button">Outside action</button>
      </>,
      { route },
    )

  it('navigates to household settings from the dashboard', async () => {
    setup('dashboard')
    await userEvent.click(screen.getByRole('button', { name: 'Profile menu' }))
    await userEvent.click(screen.getByRole('menuitem', { name: 'Household settings' }))
    expect(screen.getByTestId('where')).toHaveTextContent('/household')
    expect(screen.queryByRole('menu')).not.toBeInTheDocument()
  })

  it('places feedback above sign out and submits the feedback form', async () => {
    feedbackSvc.submitFeedback.mockResolvedValue(undefined)
    setup('dashboard')
    await userEvent.click(screen.getByRole('button', { name: 'Profile menu' }))
    const menuItems = screen.getAllByRole('menuitem')
    expect(menuItems.map((item) => item.textContent?.trim())).toEqual([
      'Profile settings',
      'Household settings',
      'Give feedback',
      'Sign out',
    ])
    await userEvent.click(screen.getByRole('menuitem', { name: 'Give feedback' }))
    expect(screen.getByRole('dialog', { name: 'Give feedback' })).toBeInTheDocument()
    await userEvent.type(screen.getByLabelText('Title'), 'A suggestion')
    await userEvent.click(screen.getByRole('button', { name: 'Send feedback' }))
    await waitFor(() => expect(feedbackSvc.submitFeedback).toHaveBeenCalledWith({
      title: 'A suggestion',
      description: '',
    }))
    expect(await screen.findByText('Thanks for your feedback.')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Done' }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('requires a non-blank feedback title', async () => {
    setup('dashboard')
    await userEvent.click(screen.getByRole('button', { name: 'Profile menu' }))
    await userEvent.click(screen.getByRole('menuitem', { name: 'Give feedback' }))
    await userEvent.type(screen.getByLabelText('Title'), '   ')
    fireEvent.submit(screen.getByRole('dialog'))
    expect(await screen.findByText('Enter a title for your feedback.')).toBeInTheDocument()
    expect(feedbackSvc.submitFeedback).not.toHaveBeenCalled()
  })

  it('shows feedback submission errors', async () => {
    feedbackSvc.submitFeedback.mockRejectedValue(new Error('feedback failed'))
    setup('dashboard')
    await userEvent.click(screen.getByRole('button', { name: 'Profile menu' }))
    await userEvent.click(screen.getByRole('menuitem', { name: 'Give feedback' }))
    await userEvent.type(screen.getByLabelText('Title'), 'A suggestion')
    await userEvent.click(screen.getByRole('button', { name: 'Send feedback' }))
    expect(await screen.findByText('feedback failed')).toBeInTheDocument()
    expect(screen.getByRole('dialog', { name: 'Give feedback' })).toBeInTheDocument()
  })

  it('navigates back to the dashboard from household settings', async () => {
    setup('household', '/household')
    await userEvent.click(screen.getByRole('button', { name: 'Profile menu' }))
    await userEvent.click(screen.getByRole('menuitem', { name: 'Back to dashboard' }))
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
    await userEvent.click(screen.getByRole('button', { name: 'Profile menu' }))
    await userEvent.click(screen.getByRole('menuitem', { name: 'Sign out' }))
    expect(authValue.signOut).toHaveBeenCalledTimes(1)
    expect(screen.queryByRole('menu')).not.toBeInTheDocument()
  })

  it('enables profile settings once the profile loads and opens the dialog', async () => {
    let resolveProfile!: (profile: ReturnType<typeof makeProfile>) => void
    profileSvc.getMyProfile.mockReturnValue(new Promise((resolve) => { resolveProfile = resolve }))
    setup('dashboard')
    await userEvent.click(screen.getByRole('button', { name: 'Profile menu' }))
    const button = screen.getByRole('menuitem', { name: 'Profile settings' })
    expect(button).toBeDisabled()
    resolveProfile(makeProfile())
    await waitFor(() => expect(button).toBeEnabled())
    await userEvent.click(button)
    expect(screen.queryByRole('menu')).not.toBeInTheDocument()
    expect(screen.getByRole('dialog', { name: 'Profile settings' })).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('shows profile load errors', async () => {
    profileSvc.getMyProfile.mockRejectedValue(new Error('profile failed'))
    setup('dashboard')
    expect(await screen.findByText('profile failed')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Profile menu' }))
    expect(screen.getByRole('menuitem', { name: 'Profile settings' })).toBeDisabled()
    expect(screen.getByRole('menuitem', { name: 'Household settings' })).toBeEnabled()
    expect(screen.getByRole('menuitem', { name: 'Give feedback' })).toBeEnabled()
    expect(screen.getByRole('menuitem', { name: 'Sign out' })).toBeEnabled()
  })

  it('starts collapsed and toggles using the profile button', async () => {
    setup('dashboard')
    const trigger = screen.getByRole('button', { name: 'Profile menu' })
    expect(trigger).toHaveAttribute('aria-expanded', 'false')
    expect(screen.queryByRole('menuitem')).not.toBeInTheDocument()
    await userEvent.click(trigger)
    expect(trigger).toHaveAttribute('aria-expanded', 'true')
    expect(screen.getByRole('menu', { name: 'Profile menu' })).toHaveAttribute('id', trigger.getAttribute('aria-controls'))
    expect(screen.getAllByRole('menuitem')).toHaveLength(4)
    await userEvent.click(trigger)
    expect(trigger).toHaveAttribute('aria-expanded', 'false')
    expect(screen.queryByRole('menu')).not.toBeInTheDocument()
  })

  it('dismisses on outside pointer interaction without stealing focus', async () => {
    setup('dashboard')
    await userEvent.click(screen.getByRole('button', { name: 'Profile menu' }))
    const outside = screen.getByRole('button', { name: 'Outside action' })
    await userEvent.click(outside)
    expect(screen.queryByRole('menu')).not.toBeInTheDocument()
    expect(outside).toHaveFocus()
  })

  it('dismisses on touch outside', async () => {
    setup('dashboard')
    await userEvent.click(screen.getByRole('button', { name: 'Profile menu' }))
    await userEvent.pointer({ keys: '[TouchA]', target: screen.getByTestId('where') })
    expect(screen.queryByRole('menu')).not.toBeInTheDocument()
  })

  it('navigates with arrow keys, Home and End and restores focus on Escape', async () => {
    const { queryClient, authValue } = setup('dashboard')
    await waitFor(() => expect(queryClient.getQueryData(['profile', 'me', authValue.user?.id])).toBeDefined())
    const trigger = screen.getByRole('button', { name: 'Profile menu' })
    trigger.focus()
    await userEvent.keyboard('{ArrowDown}')
    const first = screen.getByRole('menuitem', { name: 'Profile settings' })
    const last = screen.getByRole('menuitem', { name: 'Sign out' })
    expect(first).toHaveFocus()
    await userEvent.keyboard('{ArrowDown}')
    expect(screen.getByRole('menuitem', { name: 'Household settings' })).toHaveFocus()
    await userEvent.keyboard('{End}')
    expect(last).toHaveFocus()
    await userEvent.keyboard('{ArrowDown}')
    expect(first).toHaveFocus()
    await userEvent.keyboard('{ArrowUp}')
    expect(last).toHaveFocus()
    await userEvent.keyboard('{Home}')
    expect(first).toHaveFocus()
    await userEvent.keyboard('{Escape}')
    expect(trigger).toHaveFocus()
    expect(screen.queryByRole('menu')).not.toBeInTheDocument()
  })

  it('opens at the last item with ArrowUp and skips disabled options', async () => {
    profileSvc.getMyProfile.mockReturnValue(new Promise(() => {}))
    setup('dashboard')
    screen.getByRole('button', { name: 'Profile menu' }).focus()
    await userEvent.keyboard('{ArrowUp}')
    expect(screen.getByRole('menuitem', { name: 'Sign out' })).toHaveFocus()
    await userEvent.keyboard('{ArrowUp}')
    expect(screen.getByRole('menuitem', { name: 'Give feedback' })).toHaveFocus()
    await userEvent.keyboard('{ArrowDown}')
    expect(screen.getByRole('menuitem', { name: 'Sign out' })).toHaveFocus()
  })

  it.each(['{Enter}', ' '])('opens and activates options with %s', async (key) => {
    const { queryClient, authValue } = setup('dashboard')
    await waitFor(() => expect(queryClient.getQueryData(['profile', 'me', authValue.user?.id])).toBeDefined())
    screen.getByRole('button', { name: 'Profile menu' }).focus()
    await userEvent.keyboard(key)
    expect(screen.getByRole('menuitem', { name: 'Profile settings' })).toHaveFocus()
    await userEvent.keyboard(key)
    expect(screen.getByRole('dialog', { name: 'Profile settings' })).toBeInTheDocument()
    expect(screen.queryByRole('menu')).not.toBeInTheDocument()
  })

  it.each([false, true])('dismisses on Tab (shift=%s) without trapping focus', async (shift) => {
    setup('dashboard')
    await userEvent.click(screen.getByRole('button', { name: 'Profile menu' }))
    await userEvent.tab({ shift })
    expect(screen.queryByRole('menu')).not.toBeInTheDocument()
    expect(shift ? screen.getByRole('link', { name: 'Capybara' }) : screen.getByRole('button', { name: 'Outside action' })).toHaveFocus()
  })

  it('dismisses when focus moves outside programmatically', async () => {
    setup('dashboard')
    await userEvent.click(screen.getByRole('button', { name: 'Profile menu' }))
    const outside = screen.getByRole('button', { name: 'Outside action' })
    fireEvent.focusOut(screen.getByRole('menuitem', { name: 'Household settings' }), { relatedTarget: outside })
    expect(screen.queryByRole('menu')).not.toBeInTheDocument()
  })
})
