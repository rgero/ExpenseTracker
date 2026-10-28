import { Card } from '../ui/Card.tsx'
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
    <Card className="p-5">
      <p className="text-sm text-neutral-600 dark:text-neutral-400">{label}</p>
      {amounts.length ? amounts.map(({ currency, amount }) => (
        <p key={currency} className="mt-2 text-xl font-bold">
          {formatMinor(amount, currency)}{' '}
          <span className="text-xs font-normal text-neutral-600 dark:text-neutral-400">{currency}</span>
        </p>
      )) : (
        <p className="mt-2 text-xl font-bold">No balance</p>
      )}
    </Card>
  )
}

export function BalanceCards({ expenses, currentUserId }: { expenses: Expense[]; currentUserId: string }) {
  const balanceRows = [...calculateBalances(expenses, currentUserId).entries()].sort(([a], [b]) => a.localeCompare(b))
  const owed = balanceRows.map(([currency, balance]) => ({ currency, amount: balance.owed }))
  const owes = balanceRows.map(([currency, balance]) => ({ currency, amount: balance.owes }))
  const net = balanceRows.map(([currency, balance]) => ({ currency, amount: balance.owed - balance.owes }))

  return (
    <div className="mb-8 grid grid-cols-1 gap-4 sm:grid-cols-3">
      <BalanceCard label="Owed to you" amounts={owed} />
      <BalanceCard label="You owe" amounts={owes} />
      <BalanceCard label="Net balance" amounts={net} />
    </div>
  )
}
