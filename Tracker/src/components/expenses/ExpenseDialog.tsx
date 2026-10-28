import {
  Alert,
  Box,
  Button,
  Checkbox,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  MenuItem,
  TextField,
  Typography,
} from '@mui/material'
import { useMemo, useState } from 'react'
import { useAuth } from '../../context/AuthStore.ts'
import { useCreateExpense, useUpdateExpense } from './hooks/useExpenses.ts'
import type { Expense, ExpenseInput, HouseholdMember } from '../../services/types.ts'

interface ExpenseDialogProps {
  open: boolean
  householdId: string
  members: HouseholdMember[]
  defaultCurrency: string
  expense?: Expense
  onClose: () => void
}

const DEFAULT_EXPENSE_DATE = new Date().toISOString().slice(0, 10)

function evenlySplitPercentages(userIds: string[]) {
  const sortedIds = [...userIds].sort()
  return Object.fromEntries(
    sortedIds.map((userId, index) => [
      userId,
      index === sortedIds.length - 1
        ? (100 - (100 / sortedIds.length) * (sortedIds.length - 1)).toFixed(4)
        : (100 / sortedIds.length).toFixed(4),
    ]),
  )
}

function currencyDigits(currency: string) {
  try {
    return new Intl.NumberFormat(undefined, {
      style: 'currency',
      currency,
    }).resolvedOptions().maximumFractionDigits ?? 2
  } catch {
    return 2
  }
}

export function ExpenseDialog({
  open,
  householdId,
  members,
  defaultCurrency,
  expense,
  onClose,
}: ExpenseDialogProps) {
  const { user } = useAuth()
  const createMutation = useCreateExpense(householdId)
  const updateMutation = useUpdateExpense(householdId)
  const initialParticipantIds = expense
    ? expense.expense_splits.map((split) => split.user_id)
    : members.map((member) => member.user_id)
  const [name, setName] = useState(expense?.name ?? '')
  const [description, setDescription] = useState(expense?.description ?? '')
  const [amount, setAmount] = useState(() => {
    if (!expense) return ''
    const digits = currencyDigits(expense.currency)
    return (expense.amount_minor / 10 ** digits).toFixed(digits)
  })
  const [currency, setCurrency] = useState(expense?.currency ?? defaultCurrency)
  const [expenseDate, setExpenseDate] = useState(expense?.expense_date ?? DEFAULT_EXPENSE_DATE)
  const [paidBy, setPaidBy] = useState(expense?.paid_by ?? user?.id ?? '')
  const [splitType, setSplitType] = useState<'equal' | 'percentage'>(expense?.split_type ?? 'equal')
  const [participantIds, setParticipantIds] = useState<string[]>(initialParticipantIds)
  const [percentages, setPercentages] = useState<Record<string, string>>(() =>
    expense
      ? Object.fromEntries(
          expense.expense_splits.map((split) => [
            split.user_id,
            split.percentage?.toFixed(4) ?? '',
          ]),
        )
      : evenlySplitPercentages(initialParticipantIds),
  )
  const [formError, setFormError] = useState('')
  const isPending = createMutation.isPending || updateMutation.isPending

  const selectedMembers = useMemo(
    () => members.filter((member) => participantIds.includes(member.user_id)),
    [members, participantIds],
  )
  const percentageTotal = selectedMembers.reduce(
    (total, member) => total + (Number(percentages[member.user_id]) || 0),
    0,
  )

  function handleSplitTypeChange(nextType: 'equal' | 'percentage') {
    setSplitType(nextType)
    if (nextType === 'percentage') {
      setPercentages(evenlySplitPercentages(participantIds))
    }
  }

  function handleParticipantChange(userId: string, checked: boolean) {
    const nextIds = checked
      ? [...participantIds, userId]
      : participantIds.filter((id) => id !== userId)
    setParticipantIds(nextIds)
    if (splitType === 'percentage') setPercentages(evenlySplitPercentages(nextIds))
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setFormError('')

    const normalizedCurrency = currency.trim().toUpperCase()
    const amountValue = Number(amount)
    if (!/^[A-Z]{3}$/.test(normalizedCurrency)) {
      setFormError('Enter a three-letter currency code.')
      return
    }
    if (!Number.isFinite(amountValue) || amountValue <= 0) {
      setFormError('Enter an amount greater than zero.')
      return
    }
    if (!paidBy || participantIds.length === 0) {
      setFormError('Choose a payer and at least one participant.')
      return
    }

    const digits = currencyDigits(normalizedCurrency)
    const amountMinor = Math.round(amountValue * 10 ** digits)
    if (!Number.isSafeInteger(amountMinor)) {
      setFormError('This amount is too large to store safely.')
      return
    }
    if (Math.abs(amountValue * 10 ** digits - amountMinor) > 0.000001) {
      setFormError(`This currency supports ${digits} decimal places.`)
      return
    }

    if (splitType === 'percentage' && Math.abs(percentageTotal - 100) > 0.00005) {
      setFormError('Participant percentages must total 100%.')
      return
    }

    const input: ExpenseInput = {
      household_id: householdId,
      paid_by: paidBy,
      name: name.trim(),
      description: description.trim() || null,
      amount_minor: amountMinor,
      currency: normalizedCurrency,
      expense_date: expenseDate,
      split_type: splitType,
      splits: participantIds.map((userId) => ({
        user_id: userId,
        ...(splitType === 'percentage'
          ? { percentage: Number(percentages[userId]) }
          : {}),
      })),
    }

    const callbacks = { onSuccess: onClose }
    if (expense) {
      updateMutation.mutate({ expenseId: expense.id, input }, callbacks)
    } else {
      createMutation.mutate(input, callbacks)
    }
  }

  return (
    <Dialog
      open={open}
      onClose={isPending ? undefined : onClose}
      fullWidth
      maxWidth="sm"
      sx={{ '& .MuiDialog-paper': { m: { xs: 2, sm: 4 }, width: { xs: 'calc(100% - 32px)', sm: 'calc(100% - 64px)' } } }}
    >
      <Box component="form" onSubmit={handleSubmit}>
        <DialogTitle>{expense ? 'Edit expense' : 'New expense'}</DialogTitle>
        <DialogContent sx={{ display: 'grid', gap: 2, px: { xs: 2, sm: 3 }, pt: '12px !important' }}>
          <TextField
            label="Expense name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            required
            slotProps={{ htmlInput: { maxLength: 120 } }}
          />
          <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 110px' }, gap: 2 }}>
            <TextField
              label="Amount"
              type="number"
              value={amount}
              onChange={(event) => setAmount(event.target.value)}
              required
              slotProps={{ htmlInput: { min: 0.01, step: 10 ** -currencyDigits(currency) } }}
            />
            <TextField
              label="Currency"
              value={currency}
              onChange={(event) => setCurrency(event.target.value.toUpperCase())}
              required
              slotProps={{ htmlInput: { maxLength: 3 } }}
            />
          </Box>
          <TextField
            label="Description"
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            multiline
            minRows={2}
            slotProps={{ htmlInput: { maxLength: 2000 } }}
          />
          <Box sx={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1.2fr) minmax(0, 1fr)', gap: { xs: 1, sm: 2 } }}>
            <TextField
              label="Date"
              type="date"
              value={expenseDate}
              onChange={(event) => setExpenseDate(event.target.value)}
              required
              sx={{ minWidth: 0, '& input': { minWidth: 0, px: { xs: 1, sm: 1.75 }, fontSize: { xs: '0.875rem', sm: '1rem' } } }}
              slotProps={{ inputLabel: { shrink: true } }}
            />
            <TextField
              select
              label="Paid by"
              value={paidBy}
              onChange={(event) => setPaidBy(event.target.value)}
              required
              sx={{ minWidth: 0 }}
            >
              {members.map((member) => (
                <MenuItem key={member.user_id} value={member.user_id}>
                  {member.profile.display_name}
                </MenuItem>
              ))}
            </TextField>
          </Box>
          <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 1 }}>
            <Button
              type="button"
              variant={splitType === 'equal' ? 'contained' : 'outlined'}
              onClick={() => handleSplitTypeChange('equal')}
            >
              Equal split
            </Button>
            <Button
              type="button"
              variant={splitType === 'percentage' ? 'contained' : 'outlined'}
              onClick={() => handleSplitTypeChange('percentage')}
            >
              Percentages
            </Button>
          </Box>
          <Box>
            <Typography variant="subtitle2" sx={{ mb: 0.5 }}>
              Split between
            </Typography>
            {members.map((member) => (
              <Box
                key={member.user_id}
                sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}
              >
                <FormControlLabel
                  control={
                    <Checkbox
                      checked={participantIds.includes(member.user_id)}
                      onChange={(event) => handleParticipantChange(member.user_id, event.target.checked)}
                    />
                  }
                  label={member.profile.display_name}
                />
                {splitType === 'percentage' && participantIds.includes(member.user_id) && (
                  <TextField
                    type="number"
                    value={percentages[member.user_id] ?? ''}
                    onChange={(event) =>
                      setPercentages((current) => ({
                        ...current,
                        [member.user_id]: event.target.value,
                      }))
                    }
                    sx={{ width: 110 }}
                    slotProps={{ htmlInput: { min: 0, max: 100, step: 0.0001, 'aria-label': `${member.profile.display_name} percentage` } }}
                  />
                )}
              </Box>
            ))}
            {splitType === 'percentage' && (
              <Typography color={Math.abs(percentageTotal - 100) < 0.00005 ? 'success.main' : 'text.secondary'} variant="caption">
                Total: {percentageTotal.toFixed(2)}%
              </Typography>
            )}
          </Box>
          {formError && <Alert severity="error">{formError}</Alert>}
          {(createMutation.error || updateMutation.error) && (
            <Alert severity="error">
              {(createMutation.error ?? updateMutation.error)?.message}
            </Alert>
          )}
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button type="button" onClick={onClose} disabled={isPending}>Cancel</Button>
          <Button type="submit" variant="contained" disabled={isPending}>
            {isPending ? 'Saving…' : expense ? 'Save changes' : 'Save expense'}
          </Button>
        </DialogActions>
      </Box>
    </Dialog>
  )
}