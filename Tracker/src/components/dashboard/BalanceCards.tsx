import { Box, Paper, Typography } from '@mui/material'
import type { Expense } from '../../services/types.ts'
import { calculateBalances, formatMinor } from '../expenses/expenseUtils.ts'

function BalanceCard({
  label,
  amounts,
}: {
  label: string
  amounts: { currency: string; amount: number }[]
}) {
  return (
    <Paper variant="outlined" sx={{ p: 2.5, borderRadius: 2 }}>
      <Typography color="text.secondary" variant="body2">{label}</Typography>
      {amounts.length ? amounts.map(({ currency, amount }) => (
        <Typography key={currency} variant="h6" sx={{ fontWeight: 700, mt: 1 }}>
          {formatMinor(amount, currency)} <Typography component="span" variant="caption" color="text.secondary">{currency}</Typography>
        </Typography>
      )) : (
        <Typography variant="h6" sx={{ fontWeight: 700, mt: 1 }}>No balance</Typography>
      )}
    </Paper>
  )
}

export function BalanceCards({ expenses, currentUserId }: { expenses: Expense[]; currentUserId: string }) {
  const balanceRows = [...calculateBalances(expenses, currentUserId).entries()].sort(([a], [b]) => a.localeCompare(b))
  const owed = balanceRows.map(([currency, balance]) => ({ currency, amount: balance.owed }))
  const owes = balanceRows.map(([currency, balance]) => ({ currency, amount: balance.owes }))
  const net = balanceRows.map(([currency, balance]) => ({ currency, amount: balance.owed - balance.owes }))

  return (
    <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', sm: 'repeat(3, 1fr)' }, mb: 4 }}>
      <BalanceCard label="Owed to you" amounts={owed} />
      <BalanceCard label="You owe" amounts={owes} />
      <BalanceCard label="Net balance" amounts={net} />
    </Box>
  )
}
