import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { HouseholdInvite } from '../../../src/components/households/HouseholdInvite.tsx'
import { HouseholdPanel } from '../../../src/components/households/HouseholdPanel.tsx'
import { HouseholdSettingsPage } from '../../../src/components/households/HouseholdSettingsPage.tsx'
import { HouseholdSetup } from '../../../src/components/households/HouseholdSetup.tsx'
import { defaultMembers, makeHousehold, makeMember, makeProfile, OTHER } from '../../utils/factories.ts'
import { renderWithProviders } from '../../utils/render.tsx'
import { render } from '@testing-library/react'

const svc = vi.hoisted(() => ({
  getMyHousehold: vi.fn(),
  listHouseholdMembers: vi.fn(),
  createHousehold: vi.fn(),
  joinHousehold: vi.fn(),
  archiveHousehold: vi.fn(),
  leaveHousehold: vi.fn(),
  removeHouseholdMember: vi.fn(),
  regenerateJoinCode: vi.fn(),
  updateHousehold: vi.fn(),
}))
const profileSvc = vi.hoisted(() => ({ getMyProfile: vi.fn(), updateMyProfile: vi.fn() }))
vi.mock('../../../src/services/households.ts', () => svc)
vi.mock('../../../src/services/profiles.ts', () => profileSvc)

beforeEach(() => {
  vi.resetAllMocks()
  profileSvc.getMyProfile.mockResolvedValue(makeProfile())
})

describe('HouseholdInvite', () => {
  it('shows the invite link, QR code and expiry note', () => {
    const { container } = render(<HouseholdInvite joinCode="ABC" />)
    expect(screen.getByText(`${window.location.origin}/?join=ABC`)).toBeInTheDocument()
    expect(container.querySelector('svg')).toBeInTheDocument()
    expect(screen.getByText(/expires in 30 days/)).toBeInTheDocument()
  })

  it('copies the link', async () => {
    const user = userEvent.setup()
    const write = vi.spyOn(navigator.clipboard, 'writeText')
    render(<HouseholdInvite joinCode="ABC" />)
    await user.click(screen.getByRole('button', { name: /Copy invite link/ }))
    expect(write).toHaveBeenCalledWith(`${window.location.origin}/?join=ABC`)
    expect(await screen.findByRole('status')).toHaveTextContent('Invite link copied.')
  })

  it('copies the code', async () => {
    const user = userEvent.setup()
    const write = vi.spyOn(navigator.clipboard, 'writeText')
    render(<HouseholdInvite joinCode="ABC" />)
    await user.click(screen.getByRole('button', { name: 'Copy code instead' }))
    expect(write).toHaveBeenCalledWith('ABC')
    expect(await screen.findByRole('status')).toHaveTextContent('Join code copied.')
  })

  it('explains when copying is unavailable', async () => {
    const user = userEvent.setup()
    vi.spyOn(navigator.clipboard, 'writeText').mockRejectedValue(new Error('denied'))
    render(<HouseholdInvite joinCode="ABC" />)
    await user.click(screen.getByRole('button', { name: 'Copy code instead' }))
    expect(await screen.findByRole('status')).toHaveTextContent('Copy is unavailable. Select the join code to copy it.')
  })
})

describe('HouseholdSetup', () => {
  it('defaults to creating a household', () => {
    renderWithProviders(<HouseholdSetup onCreated={vi.fn()} />)
    expect(screen.getByLabelText('Household name')).toBeInTheDocument()
    expect(screen.queryByLabelText('Join code')).not.toBeInTheDocument()
  })

  it('disables submit until a name is entered', async () => {
    renderWithProviders(<HouseholdSetup onCreated={vi.fn()} />)
    const submit = screen.getAllByRole('button', { name: 'Create household' }).at(-1)!
    expect(submit).toBeDisabled()
    await userEvent.type(screen.getByLabelText('Household name'), '  ')
    expect(submit).toBeDisabled()
    await userEvent.type(screen.getByLabelText('Household name'), 'Flat')
    expect(submit).toBeEnabled()
  })

  it('creates a household with a trimmed name and reports the code', async () => {
    svc.createHousehold.mockResolvedValue({ household_id: 'hh-1', join_code: 'CODE' })
    const onCreated = vi.fn()
    renderWithProviders(<HouseholdSetup onCreated={onCreated} />)
    await userEvent.type(screen.getByLabelText('Household name'), ' Flat ')
    await userEvent.click(screen.getAllByRole('button', { name: 'Create household' }).at(-1)!)
    await waitFor(() => expect(onCreated).toHaveBeenCalledWith('CODE'))
    expect(svc.createHousehold.mock.calls[0][0]).toBe('Flat')
  })

  it('shows creation errors', async () => {
    svc.createHousehold.mockRejectedValue(new Error('name taken'))
    renderWithProviders(<HouseholdSetup onCreated={vi.fn()} />)
    await userEvent.type(screen.getByLabelText('Household name'), 'Flat')
    await userEvent.click(screen.getAllByRole('button', { name: 'Create household' }).at(-1)!)
    expect(await screen.findByText('name taken')).toBeInTheDocument()
  })

  it('switches to join mode and joins with a trimmed code', async () => {
    svc.joinHousehold.mockResolvedValue('hh-1')
    renderWithProviders(<HouseholdSetup onCreated={vi.fn()} />)
    await userEvent.click(screen.getByRole('button', { name: 'Join household' }))
    await userEvent.type(screen.getByLabelText('Join code'), ' XYZ ')
    await userEvent.click(screen.getAllByRole('button', { name: 'Join household' }).at(-1)!)
    await waitFor(() => expect(svc.joinHousehold).toHaveBeenCalled())
    expect(svc.joinHousehold.mock.calls[0][0]).toBe('XYZ')
  })

  it('opens in join mode with the code prefilled from ?join=', () => {
    renderWithProviders(<HouseholdSetup onCreated={vi.fn()} />, { route: '/?join=INVITE1' })
    expect(screen.getByLabelText('Join code')).toHaveValue('INVITE1')
  })

  it('shows join errors', async () => {
    svc.joinHousehold.mockRejectedValue(new Error('invite expired'))
    renderWithProviders(<HouseholdSetup onCreated={vi.fn()} />, { route: '/?join=OLD' })
    await userEvent.click(screen.getAllByRole('button', { name: 'Join household' }).at(-1)!)
    expect(await screen.findByText('invite expired')).toBeInTheDocument()
  })
})

describe('HouseholdPanel (admin)', () => {
  const members = [...defaultMembers(), makeMember({ user_id: 'u3', name: 'Third' })]
  const setup = (list = members) => renderWithProviders(<HouseholdPanel household={makeHousehold('admin')} members={list} />)

  it('lists members with roles', () => {
    setup()
    expect(screen.getByText('Third')).toBeInTheDocument()
    expect(screen.getByText('Administrator')).toBeInTheDocument()
    expect(screen.getAllByText('Member')).toHaveLength(2)
  })

  it('renames the household', async () => {
    svc.updateHousehold.mockResolvedValue(undefined)
    setup()
    const input = screen.getByLabelText('Household name')
    expect(input).toHaveValue('Home')
    await userEvent.clear(input)
    await userEvent.type(input, ' Castle ')
    await userEvent.click(screen.getByRole('button', { name: 'Save name' }))
    await waitFor(() => expect(svc.updateHousehold).toHaveBeenCalled())
    expect(svc.updateHousehold.mock.calls[0].slice(0, 2)).toEqual(['hh-1', 'Castle'])
  })

  it('disables saving a blank name', async () => {
    setup()
    await userEvent.clear(screen.getByLabelText('Household name'))
    expect(screen.getByRole('button', { name: 'Save name' })).toBeDisabled()
  })

  it('only offers removal for non-admin members', () => {
    setup()
    expect(screen.getByRole('button', { name: 'Remove Other from household' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Remove Me from household' })).not.toBeInTheDocument()
  })

  it('removes a member after confirmation', async () => {
    svc.removeHouseholdMember.mockResolvedValue(undefined)
    setup()
    await userEvent.click(screen.getByRole('button', { name: 'Remove Other from household' }))
    const dialog = screen.getByRole('dialog', { name: 'Remove household member?' })
    expect(within(dialog).getByText(/Other will lose access/)).toBeInTheDocument()
    await userEvent.click(within(dialog).getByRole('button', { name: 'Remove member' }))
    await waitFor(() => expect(svc.removeHouseholdMember).toHaveBeenCalled())
    expect(svc.removeHouseholdMember.mock.calls[0].slice(0, 2)).toEqual(['hh-1', OTHER])
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  })

  it('cancelling removal does nothing', async () => {
    setup()
    await userEvent.click(screen.getByRole('button', { name: 'Remove Other from household' }))
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(svc.removeHouseholdMember).not.toHaveBeenCalled()
  })

  it('generates an invite link', async () => {
    svc.regenerateJoinCode.mockResolvedValue('FRESH')
    setup()
    await userEvent.click(screen.getByRole('button', { name: 'Generate invite link' }))
    expect(await screen.findByText(/join=FRESH/)).toBeInTheDocument()
  })

  it('archives after confirmation', async () => {
    svc.archiveHousehold.mockResolvedValue(undefined)
    setup()
    await userEvent.click(screen.getByRole('button', { name: 'Archive household' }))
    const dialog = screen.getByRole('dialog', { name: 'Archive this household?' })
    await userEvent.click(within(dialog).getByRole('button', { name: 'Archive' }))
    await waitFor(() => expect(svc.archiveHousehold).toHaveBeenCalled())
    expect(svc.archiveHousehold.mock.calls[0][0]).toBe('hh-1')
  })

  it('shows service errors', async () => {
    svc.regenerateJoinCode.mockRejectedValue(new Error('not allowed'))
    setup()
    await userEvent.click(screen.getByRole('button', { name: 'Generate invite link' }))
    expect(await screen.findByText('not allowed')).toBeInTheDocument()
  })

  it('blocks the sole administrator from leaving', () => {
    setup()
    expect(screen.queryByRole('button', { name: 'Leave household' })).not.toBeInTheDocument()
    expect(screen.getByText(/Assign another administrator/)).toBeInTheDocument()
  })

  it('lets an admin leave when another admin exists', async () => {
    svc.leaveHousehold.mockResolvedValue(undefined)
    setup([makeMember({ user_id: 'user-me', role: 'admin' }), makeMember({ user_id: OTHER, role: 'admin' })])
    expect(screen.queryByText(/Assign another administrator/)).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Leave household' }))
    const dialog = screen.getByRole('dialog', { name: 'Leave this household?' })
    await userEvent.click(within(dialog).getByRole('button', { name: 'Leave household' }))
    await waitFor(() => expect(svc.leaveHousehold).toHaveBeenCalled())
  })
})

describe('HouseholdPanel (member)', () => {
  const setup = () => renderWithProviders(<HouseholdPanel household={makeHousehold('member')} members={defaultMembers()} />)

  it('shows the name read-only and hides admin controls', () => {
    setup()
    expect(screen.queryByLabelText('Household name')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Generate invite link' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Archive household' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /^Remove / })).not.toBeInTheDocument()
    expect(screen.getByText('Home')).toBeInTheDocument()
  })

  it('can leave the household', async () => {
    svc.leaveHousehold.mockResolvedValue(undefined)
    setup()
    await userEvent.click(screen.getByRole('button', { name: 'Leave household' }))
    const dialog = screen.getByRole('dialog', { name: 'Leave this household?' })
    await userEvent.click(within(dialog).getByRole('button', { name: 'Leave household' }))
    await waitFor(() => expect(svc.leaveHousehold).toHaveBeenCalled())
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  })
})

describe('HouseholdSettingsPage', () => {
  it('shows a spinner while loading', () => {
    svc.getMyHousehold.mockReturnValue(new Promise(() => {}))
    renderWithProviders(<HouseholdSettingsPage />)
    expect(screen.getByRole('progressbar', { name: 'Loading household' })).toBeInTheDocument()
  })

  it('shows household errors', async () => {
    svc.getMyHousehold.mockRejectedValue(new Error('cannot load'))
    renderWithProviders(<HouseholdSettingsPage />)
    expect(await screen.findByText('cannot load')).toBeInTheDocument()
  })

  it('points users without a household to the dashboard', async () => {
    svc.getMyHousehold.mockResolvedValue(null)
    renderWithProviders(<HouseholdSettingsPage />)
    expect(await screen.findByText(/Create or join a household/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Go to dashboard' })).toBeInTheDocument()
  })

  it('shows member load errors', async () => {
    svc.getMyHousehold.mockResolvedValue(makeHousehold())
    svc.listHouseholdMembers.mockRejectedValue(new Error('members failed'))
    renderWithProviders(<HouseholdSettingsPage />)
    expect(await screen.findByText('members failed')).toBeInTheDocument()
  })

  it('renders the settings panel with members', async () => {
    svc.getMyHousehold.mockResolvedValue(makeHousehold())
    svc.listHouseholdMembers.mockResolvedValue(defaultMembers())
    renderWithProviders(<HouseholdSettingsPage />)
    expect(await screen.findByRole('heading', { name: 'Household settings' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Settings' })).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Profile menu' }))
    expect(screen.getByRole('menuitem', { name: 'Back to dashboard' })).toBeInTheDocument()
    expect(screen.getByText('Other')).toBeInTheDocument()
  })
})
