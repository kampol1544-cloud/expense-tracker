import { useState } from 'react'
import { formatCurrency, todayISO, startOfWeekISO } from '@/lib/utils'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { cn } from '@/lib/utils'

/* ─── colour helpers ─────────────────────────────────────────────────── */
function budgetStatus(remaining, budget) {
  if (budget === null || budget === undefined || budget === 0) return 'none'
  const pct = remaining / budget
  if (pct > 0.2) return 'green'
  if (pct > 0)   return 'amber'
  return 'red'
}

const CARD_STYLES = {
  green: 'from-emerald-500 to-green-600',
  amber: 'from-amber-500 to-orange-500',
  red:   'from-red-500 to-rose-600',
  none:  'from-blue-500 to-indigo-600',
}
const TRACK_STYLES = {
  green: 'bg-white/30',
  amber: 'bg-white/30',
  red:   'bg-white/30',
  none:  'bg-white/30',
}

/* ─── single budget card ──────────────────────────────────────────────── */
function BudgetCard({ label, spent, budget, remaining, onClick }) {
  const status = budgetStatus(remaining, budget)
  const pct = budget ? Math.min(Math.max((spent / budget) * 100, 0), 100) : 0

  return (
    <button
      onClick={onClick}
      className={cn(
        'flex-1 min-w-0 rounded-2xl bg-gradient-to-br text-white p-3 text-left active:scale-[0.97] transition-transform',
        CARD_STYLES[status],
      )}
      style={{ minHeight: 96 }}
    >
      <p className="text-[11px] font-medium opacity-80 truncate leading-none">{label}</p>

      {remaining !== null ? (
        <p className={cn('text-xl font-bold leading-tight mt-1.5', remaining < 0 && 'text-red-200')}>
          {remaining < 0 ? '−' : ''}{formatCurrency(Math.abs(remaining))}
        </p>
      ) : (
        <p className="text-xl font-bold leading-tight mt-1.5">{formatCurrency(spent)}</p>
      )}

      {budget !== null && (
        <>
          <p className="text-[10px] opacity-60 mt-0.5 truncate">
            ใช้ {formatCurrency(spent)} / {formatCurrency(budget)}
          </p>
          {/* progress bar */}
          <div className={cn('h-1 rounded-full mt-2', TRACK_STYLES[status])}>
            <div
              className="h-full rounded-full bg-white/80 transition-all"
              style={{ width: `${pct}%` }}
            />
          </div>
        </>
      )}
    </button>
  )
}

/* ─── breakdown row ───────────────────────────────────────────────────── */
function BreakdownRow({ icon, color, name, total }) {
  return (
    <div className="flex items-center gap-3">
      <div
        className="h-9 w-9 rounded-xl flex items-center justify-center text-lg shrink-0"
        style={{ backgroundColor: color ?? '#f3f4f6' }}
      >
        {icon}
      </div>
      <p className="flex-1 text-sm font-medium truncate">{name}</p>
      <p className="font-semibold text-sm shrink-0">{formatCurrency(total)}</p>
    </div>
  )
}

/* ─── main export ─────────────────────────────────────────────────────── */
export function BudgetCards({
  todaySpent, weekSpent, monthSpent,
  todayBudget, weekBudget, monthBudget,
  todayRemaining, weekRemaining, monthRemaining,
  monthExpenses = [],
}) {
  const [breakdown, setBreakdown] = useState(null) // { label, items, total }

  function openBreakdown(label, filterFn) {
    const filtered = monthExpenses.filter(filterFn)

    // group by category
    const byKey = {}
    filtered.forEach(e => {
      const key = e.categories?.name ?? 'ไม่ระบุ'
      if (!byKey[key]) byKey[key] = {
        name: key,
        icon: e.categories?.icon ?? '📦',
        color: e.categories?.color,
        total: 0,
      }
      byKey[key].total += Number(e.amount)
    })

    setBreakdown({
      label,
      items: Object.values(byKey).sort((a, b) => b.total - a.total),
      total: filtered.reduce((s, e) => s + Number(e.amount), 0),
    })
  }

  const today     = todayISO()
  const weekStart = startOfWeekISO()

  return (
    <>
      <div className="flex gap-2">
        <BudgetCard
          label="วันนี้เหลือ"
          spent={todaySpent}
          budget={todayBudget}
          remaining={todayRemaining}
          onClick={() => openBreakdown('วันนี้', e => e.expense_date === today)}
        />
        <BudgetCard
          label="สัปดาห์เหลือ"
          spent={weekSpent}
          budget={weekBudget}
          remaining={weekRemaining}
          onClick={() => openBreakdown('สัปดาห์นี้', e => e.expense_date >= weekStart)}
        />
        <BudgetCard
          label="เดือนเหลือ"
          spent={monthSpent}
          budget={monthBudget}
          remaining={monthRemaining}
          onClick={() => openBreakdown('เดือนนี้', () => true)}
        />
      </div>

      {/* Breakdown sheet */}
      <Dialog open={!!breakdown} onOpenChange={() => setBreakdown(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>ค่าใช้จ่าย{breakdown?.label}</DialogTitle>
          </DialogHeader>
          <div className="px-6 pb-6 space-y-3">
            {breakdown?.items.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-6">ยังไม่มีรายการ</p>
            ) : (
              <>
                {breakdown?.items.map(item => (
                  <BreakdownRow key={item.name} {...item} />
                ))}
                <div className="pt-3 border-t flex justify-between items-center">
                  <p className="font-semibold text-sm">รวมทั้งหมด</p>
                  <p className="font-bold text-base">{formatCurrency(breakdown?.total)}</p>
                </div>
              </>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </>
  )
}
