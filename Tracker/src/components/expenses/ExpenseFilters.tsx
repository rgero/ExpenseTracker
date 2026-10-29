import type { HouseholdMember } from '../../services/types.ts'
import { SelectField, TextField } from '../ui/Field.tsx'
import type { ExpenseFilterValues } from './expenseUtils.ts'

export function ExpenseFilters({filters, members, onChange}: {
  filters: ExpenseFilterValues
  members: HouseholdMember[]
  onChange: (filters: ExpenseFilterValues) => void
}) {
  const update = (patch: Partial<ExpenseFilterValues>) => onChange({ ...filters, ...patch })

  return (
    <div className="flex flex-col items-stretch gap-3">
      <TextField
        label="Search expenses"
        value={filters.search}
        onChange={(event) => update({ search: event.target.value })}
      />
      <SelectField
        label="Paid by"
        value={filters.payer}
        onChange={(event) => update({ payer: event.target.value })}
      >
        <option value="">Anyone</option>
        {members.map((member) => (
          <option key={member.user_id} value={member.user_id}>{member.profile.display_name}</option>
        ))}
      </SelectField>
      <TextField
        type="date"
        label="From"
        value={filters.dateFrom}
        onChange={(event) => update({ dateFrom: event.target.value })}
      />
      <TextField
        type="date"
        label="To"
        value={filters.dateTo}
        onChange={(event) => update({ dateTo: event.target.value })}
      />
    </div>
  )
}
