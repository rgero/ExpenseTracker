import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { Alert } from '../../../src/components/ui/Alert.tsx'
import { Button, IconButton } from '../../../src/components/ui/Button.tsx'
import { Card } from '../../../src/components/ui/Card.tsx'
import { SelectField, TextArea, TextField } from '../../../src/components/ui/Field.tsx'
import { Modal } from '../../../src/components/ui/Modal.tsx'
import { Spinner } from '../../../src/components/ui/Spinner.tsx'

describe('Button', () => {
  it('defaults to type=button and fires onClick', async () => {
    const onClick = vi.fn()
    render(<Button onClick={onClick}>Go</Button>)
    const button = screen.getByRole('button', { name: 'Go' })
    expect(button).toHaveAttribute('type', 'button')
    await userEvent.click(button)
    expect(onClick).toHaveBeenCalledTimes(1)
  })

  it('does not fire when disabled', async () => {
    const onClick = vi.fn()
    render(<Button disabled onClick={onClick}>Go</Button>)
    await userEvent.click(screen.getByRole('button', { name: 'Go' }))
    expect(onClick).not.toHaveBeenCalled()
  })

  it('supports submit type and fullWidth', () => {
    render(<Button type="submit" fullWidth>Save</Button>)
    const button = screen.getByRole('button', { name: 'Save' })
    expect(button).toHaveAttribute('type', 'submit')
    expect(button).toHaveClass('w-full')
  })

  it('applies the error tone', () => {
    render(<Button tone="error" variant="contained">Delete</Button>)
    expect(screen.getByRole('button', { name: 'Delete' })).toHaveClass('bg-red-700')
  })
})

describe('IconButton', () => {
  it('is accessible by label and clickable', async () => {
    const onClick = vi.fn()
    render(<IconButton aria-label="Edit" onClick={onClick} />)
    await userEvent.click(screen.getByRole('button', { name: 'Edit' }))
    expect(onClick).toHaveBeenCalled()
  })

  it('applies the error tone', () => {
    render(<IconButton aria-label="Delete" tone="error" />)
    expect(screen.getByRole('button', { name: 'Delete' })).toHaveClass('text-red-700')
  })
})

describe('Alert', () => {
  it.each(['error', 'warning', 'success'] as const)('renders %s alerts with role=alert', (severity) => {
    render(<Alert severity={severity}>Message</Alert>)
    expect(screen.getByRole('alert')).toHaveTextContent('Message')
  })
})

describe('Card', () => {
  it('renders children and merges class names', () => {
    render(<Card className="extra" data-testid="card">Body</Card>)
    const card = screen.getByTestId('card')
    expect(card).toHaveTextContent('Body')
    expect(card).toHaveClass('extra')
  })
})

describe('Fields', () => {
  it('TextField associates its label and shows helper text', async () => {
    const onChange = vi.fn()
    render(<TextField label="Name" helperText="Required" onChange={onChange} />)
    await userEvent.type(screen.getByLabelText('Name'), 'ab')
    expect(onChange).toHaveBeenCalledTimes(2)
    expect(screen.getByText('Required')).toBeInTheDocument()
  })

  it('renders without a label', () => {
    render(<TextField placeholder="bare" />)
    expect(screen.getByPlaceholderText('bare')).toBeInTheDocument()
    expect(screen.queryByRole('label')).not.toBeInTheDocument()
  })

  it('TextArea associates its label', () => {
    render(<TextArea label="Notes" defaultValue="hi" />)
    expect(screen.getByLabelText('Notes')).toHaveValue('hi')
  })

  it('SelectField lets the user pick an option', async () => {
    render(
      <SelectField label="Who" defaultValue="a">
        <option value="a">Ann</option>
        <option value="b">Bob</option>
      </SelectField>,
    )
    await userEvent.selectOptions(screen.getByLabelText('Who'), 'Bob')
    expect(screen.getByLabelText('Who')).toHaveValue('b')
  })

  it('gives each field a unique id', () => {
    render(<><TextField label="A" /><TextField label="B" /></>)
    expect(screen.getByLabelText('A').id).not.toBe(screen.getByLabelText('B').id)
  })
})

describe('Modal', () => {
  it('renders nothing when closed', () => {
    render(<Modal open={false} title="T">Body</Modal>)
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('renders an accessible dialog with content and actions', () => {
    render(<Modal open title="Title" actions={<button>Act</button>}>Body</Modal>)
    expect(screen.getByRole('dialog', { name: 'Title' })).toBeInTheDocument()
    expect(screen.getByText('Body')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Act' })).toBeInTheDocument()
  })

  it('closes on Escape', async () => {
    const onClose = vi.fn()
    render(<Modal open title="T" onClose={onClose}>Body</Modal>)
    await userEvent.keyboard('{Escape}')
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('closes on backdrop mousedown but not on dialog mousedown', async () => {
    const onClose = vi.fn()
    render(<Modal open title="T" onClose={onClose}>Body</Modal>)
    await userEvent.click(screen.getByRole('dialog'))
    expect(onClose).not.toHaveBeenCalled()
    await userEvent.click(screen.getByRole('dialog').parentElement!)
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('is not dismissible without onClose', async () => {
    render(<Modal open title="T">Body</Modal>)
    await userEvent.keyboard('{Escape}')
    await userEvent.click(screen.getByRole('dialog').parentElement!)
    expect(screen.getByRole('dialog')).toBeInTheDocument()
  })

  it('ignores Escape while closed', async () => {
    const onClose = vi.fn()
    render(<Modal open={false} title="T" onClose={onClose}>Body</Modal>)
    await userEvent.keyboard('{Escape}')
    expect(onClose).not.toHaveBeenCalled()
  })

  it('submits when rendered as a form', async () => {
    const onSubmit = vi.fn((event: { preventDefault: () => void }) => event.preventDefault())
    render(
      <Modal open as="form" title="T" onSubmit={onSubmit} actions={<button type="submit">Save</button>}>
        Body
      </Modal>,
    )
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    expect(onSubmit).toHaveBeenCalledTimes(1)
  })
})

describe('Spinner', () => {
  it('exposes a labelled progressbar', () => {
    render(<Spinner label="Loading" />)
    expect(screen.getByRole('progressbar', { name: 'Loading' })).toBeInTheDocument()
  })
})
