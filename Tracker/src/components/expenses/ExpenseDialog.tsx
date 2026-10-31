import { useMemo, useState } from 'react'
import type { FormEvent } from 'react'
import { useAuth } from '../../context/AuthStore.ts'
import { useCreateExpense, useUpdateExpense } from './hooks/useExpenses.ts'
import type { Expense, ExpenseInput, HouseholdMember } from '../../services/types.ts'
import { Alert } from '../ui/Alert.tsx'
import { Button } from '../ui/Button.tsx'
import { SelectField, TextArea, TextField } from '../ui/Field.tsx'
import { Modal } from '../ui/Modal.tsx'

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

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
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
    <Modal
      open={open}
      as="form"
      onSubmit={handleSubmit}
      title={expense ? 'Edit expense' : 'New expense'}
      onClose={isPending ? undefined : onClose}
      maxWidth="max-w-xl"
      actions={
        <>
          <Button onClick={onClose} disabled={isPending}>Cancel</Button>
          <Button type="submit" variant="contained" disabled={isPending}>
            {isPending ? 'Saving…' : expense ? 'Save changes' : 'Save expense'}
          </Button>
        </>
      }
    >
      <TextField
        label="Expense name"
        value={name}
        onChange={(event) => setName(event.target.value)}
        required
        maxLength={120}
      />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-[1fr_110px]">
        <TextField
          label="Amount"
          type="number"
          value={amount}
          onChange={(event) => setAmount(event.target.value)}
          required
          min={10 ** -currencyDigits(currency)}
          step={10 ** -currencyDigits(currency)}
        />
        <TextField
          label="Currency"
          value={currency}
          onChange={(event) => setCurrency(event.target.value.toUpperCase())}
          required
          maxLength={3}
        />
      </div>
      <TextArea
        label="Description"
        value={description}
        onChange={(event) => setDescription(event.target.value)}
        rows={2}
        maxLength={2000}
      />
      <div className="grid w-full min-w-0 grid-cols-1 gap-4 overflow-hidden sm:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
        <TextField
          label="Date"
          type="date"
          wrapperClassName="w-full min-w-0 overflow-hidden"
          className="w-full max-w-full min-w-0 [appearance:none] [-webkit-appearance:none]"
          value={expenseDate}
          onChange={(event) => setExpenseDate(event.target.value)}
          required
        />
        <SelectField
          label="Paid by"
          wrapperClassName="min-w-0 max-w-full"
          value={paidBy}
          onChange={(event) => setPaidBy(event.target.value)}
          required
        >
          {members.map((member) => (
            <option key={member.user_id} value={member.user_id}>
              {member.profile.display_name}
            </option>
          ))}
        </SelectField>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <Button
          variant={splitType === 'equal' ? 'contained' : 'outlined'}
          onClick={() => handleSplitTypeChange('equal')}
        >
          Equal split
        </Button>
        <Button
          variant={splitType === 'percentage' ? 'contained' : 'outlined'}
          onClick={() => handleSplitTypeChange('percentage')}
        >
          Percentages
        </Button>
      </div>
      <div>
        <p className="mb-1 text-sm font-medium">Split between</p>
        {members.map((member) => (
          <div key={member.user_id} className="flex items-center justify-between py-1">
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                className="size-4 accent-emerald-700"
                checked={participantIds.includes(member.user_id)}
                onChange={(event) => handleParticipantChange(member.user_id, event.target.checked)}
              />
              {member.profile.display_name}
            </label>
            {splitType === 'percentage' && participantIds.includes(member.user_id) && (
              <TextField
                type="number"
                wrapperClassName="w-28"
                value={percentages[member.user_id] ?? ''}
                onChange={(event) =>
                  setPercentages((current) => ({
                    ...current,
                    [member.user_id]: event.target.value,
                  }))
                }
                min={0}
                max={100}
                step={0.0001}
                aria-label={`${member.profile.display_name} percentage`}
              />
            )}
          </div>
        ))}
        {splitType === 'percentage' && (
          <span
            className={`text-xs ${
              Math.abs(percentageTotal - 100) < 0.00005
                ? 'text-emerald-700 dark:text-emerald-400'
                : 'text-neutral-600 dark:text-neutral-400'
            }`}
          >
            Total: {percentageTotal.toFixed(2)}%
          </span>
        )}
      </div>
      {formError && <Alert severity="error">{formError}</Alert>}
      {(createMutation.error || updateMutation.error) && (
        <Alert severity="error">
          {(createMutation.error ?? updateMutation.error)?.message}
        </Alert>
      )}
    </Modal>
  )
}
