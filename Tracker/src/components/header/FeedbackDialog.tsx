import { useState } from 'react'
import type { FormEvent } from 'react'
import { submitFeedback } from '../../services/apiGithubLogger.ts'
import { Alert } from '../ui/Alert.tsx'
import { Button } from '../ui/Button.tsx'
import { TextArea, TextField } from '../ui/Field.tsx'
import { Modal } from '../ui/Modal.tsx'

interface FeedbackDialogProps {
  open: boolean
  onClose: () => void
}

export function FeedbackDialog({ open, onClose }: FeedbackDialogProps) {
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [isPending, setIsPending] = useState(false)
  const [submitted, setSubmitted] = useState(false)
  const [error, setError] = useState('')

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (isPending || submitted) return

    const normalizedTitle = title.trim()
    if (!normalizedTitle) {
      setError('Enter a title for your feedback.')
      return
    }

    setError('')
    setIsPending(true)
    try {
      await submitFeedback({ title: normalizedTitle, description: description.trim() })
      setSubmitted(true)
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : 'Unable to send feedback. Please try again.')
    } finally {
      setIsPending(false)
    }
  }

  return (
    <Modal
      open={open}
      as="form"
      onSubmit={handleSubmit}
      title="Give feedback"
      onClose={isPending ? undefined : onClose}
      actions={
        submitted ? (
          <Button variant="contained" onClick={onClose}>Done</Button>
        ) : (
          <>
            <Button onClick={onClose} disabled={isPending}>Cancel</Button>
            <Button type="submit" variant="contained" disabled={isPending}>
              {isPending ? 'Sending…' : 'Send feedback'}
            </Button>
          </>
        )
      }
    >
      {submitted ? (
        <Alert severity="success">Thanks for your feedback.</Alert>
      ) : (
        <>
          <TextField
            label="Title"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            required
            maxLength={120}
            autoFocus
          />
          <TextArea
            label="Description (optional)"
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            rows={5}
          />
          {error && <Alert severity="error">{error}</Alert>}
        </>
      )}
    </Modal>
  )
}
