import { Box, Button, MenuItem, TextField } from '@mui/material'
import type { HouseholdMember } from '../../services/types.ts'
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
    <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1.5, mb: 2 }}>
      <TextField
        size="small"
        label="Search expenses"
        value={filters.search}
        onChange={(event) => update({ search: event.target.value })}
        sx={{ flex: '1 1 220px' }}
      />
      <TextField
        select
        size="small"
        label="Paid by"
        value={filters.payer}
        onChange={(event) => update({ payer: event.target.value })}
        sx={{ flex: '1 1 160px' }}
      >
        <MenuItem value="">Anyone</MenuItem>
        {members.map((member) => (
          <MenuItem key={member.user_id} value={member.user_id}>{member.profile.display_name}</MenuItem>
        ))}
      </TextField>
      <TextField
        size="small"
        type="date"
        label="From"
        value={filters.dateFrom}
        onChange={(event) => update({ dateFrom: event.target.value })}
        slotProps={{ inputLabel: { shrink: true } }}
        sx={{ flex: '1 1 150px' }}
      />
      <TextField
        size="small"
        type="date"
        label="To"
        value={filters.dateTo}
        onChange={(event) => update({ dateTo: event.target.value })}
        slotProps={{ inputLabel: { shrink: true } }}
        sx={{ flex: '1 1 150px' }}
      />
      {hasActiveFilters(filters) && <Button onClick={() => onChange(emptyFilters)}>Clear</Button>}
    </Box>
  )
}
