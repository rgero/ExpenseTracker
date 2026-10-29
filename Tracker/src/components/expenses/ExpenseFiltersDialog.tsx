import type { HouseholdMember } from '../../services/types.ts'
import { Button } from '../ui/Button.tsx'
import { Modal } from '../ui/Modal.tsx'
import { ExpenseFilters } from './ExpenseFilters.tsx'
import { emptyFilters, hasActiveFilters, type ExpenseFilterValues } from './expenseUtils.ts'

export function ExpenseFiltersDialog({open, filters, members, onChange, onClose}: {
  open: boolean
  filters: ExpenseFilterValues
  members: HouseholdMember[]
  onChange: (filters: ExpenseFilterValues) => void
  onClose: () => void
}) {
  return (
    <Modal
      open={open}
      title="Expense filters"
      maxWidth="max-w-lg"
      onClose={onClose}
      actions={
        <>
          <Button disabled={!hasActiveFilters(filters)} onClick={() => onChange(emptyFilters)}>
            Clear filters
          </Button>
          <Button variant="contained" onClick={onClose}>Done</Button>
        </>
      }
    >
      <ExpenseFilters filters={filters} members={members} onChange={onChange} />
    </Modal>
  )
}