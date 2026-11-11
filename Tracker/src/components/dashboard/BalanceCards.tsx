import { Card } from '../ui/Card.tsx'
import type { Expense } from '../../services/types.ts'
import { calculateBalances, formatMinor } from '../expenses/expenseUtils.ts'

function BalanceCard({
  label,
  amounts,
  net = false,
}: {
  label: string
  amounts: { currency: string; amount: number }[]
  net?: boolean
}) {
  return (
    <Card className={net
      ? 'order-first col-span-2 border-emerald-700/30 bg-emerald-50/50 p-4 sm:order-none sm:col-span-1 sm:border-black/15 sm:bg-white sm:p-5 dark:border-emerald-500/30 dark:bg-emerald-950/20 dark:sm:border-white/15 dark:sm:bg-[#222624]'
      : 'min-w-0 p-3 sm:p-5'}>
      <p className="text-sm text-neutral-600 dark:text-neutral-400">{label}</p>
      {amounts.length ? amounts.map(({ currency, amount }) => (
        <p key={currency} className={`mt-1 break-words font-bold tabular-nums sm:mt-2 sm:text-xl ${net ? 'text-2xl' : 'text-lg'}`}>
          {formatMinor(amount, currency)}{' '}
          <span className="text-xs font-normal text-neutral-600 dark:text-neutral-400">{currency}</span>
        </p>
      )) : (
        <p className={`mt-1 font-bold sm:mt-2 sm:text-xl ${net ? 'text-2xl' : 'text-lg'}`}>No balance</p>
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
    <div aria-label="Balance summary" className="mb-5 grid grid-cols-2 gap-2 sm:mb-8 sm:grid-cols-3 sm:gap-4">
      <BalanceCard label="Owed to you" amounts={owed} />
      <BalanceCard label="You owe" amounts={owes} />
      <BalanceCard label="Net balance" amounts={net} net />
    </div>
  )
}
