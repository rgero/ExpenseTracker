import type { HouseholdMember } from '../../services/types.ts'
import { ClearIcon } from '../ui/Icons.tsx'
import { SelectField, TextField } from '../ui/Field.tsx'
import { emptyFilters, hasActiveFilters, type ExpenseFilterValues } from './expenseUtils.ts'

export function ExpenseFilters({
  filters,
  members,
  onChange,
}: {
  filters: ExpenseFilterValues
  members: HouseholdMember[]
  onChange: (filters: ExpenseFilterValues) => void
}) {
  const update = (patch: Partial<ExpenseFilterValues>) => onChange({ ...filters, ...patch })

  return (
    <div className="mb-4 flex flex-wrap items-end gap-3">
      <TextField
        label="Search expenses"
        wrapperClassName="flex-[1_1_220px]"
        value={filters.search}
        onChange={(event) => update({ search: event.target.value })}
      />
      <SelectField
        label="Paid by"
        wrapperClassName="flex-[1_1_160px]"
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
        wrapperClassName="flex-[1_1_150px]"
        value={filters.dateFrom}
        onChange={(event) => update({ dateFrom: event.target.value })}
      />
      <TextField
        type="date"
        label="To"
        wrapperClassName="flex-[1_1_150px]"
        value={filters.dateTo}
        onChange={(event) => update({ dateTo: event.target.value })}
      />
      <button
        type="button"
        title="Clear filters"
        aria-label="Clear filters"
        disabled={!hasActiveFilters(filters)}
        onClick={() => onChange(emptyFilters)}
        className="inline-flex size-[42px] shrink-0 items-center justify-center rounded-md text-neutral-600 transition-colors hover:bg-black/5 disabled:pointer-events-none disabled:opacity-40 dark:text-neutral-300 dark:hover:bg-white/10"
      >
        <ClearIcon />
      </button>
    </div>
  )
}
