import { useCallback, useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/context/AuthContext'
import { useToast } from '@/context/ToastContext'
import { useBudget } from '@/hooks/useBudget'
import { useCategories } from '@/hooks/useCategories'
import { cn, formatCurrency, formatDate, formatDateRelative, todayISO } from '@/lib/utils'
import { BudgetCards } from '@/components/household/BudgetCards'
import { ExpenseSheet } from '@/components/household/ExpenseSheet'
import { SwipeableItem } from '@/components/household/SwipeableItem'
import { Plus, ChevronLeft, ChevronRight, Calendar } from 'lucide-react'

const PAYMENT_STYLE = {
  cash:        { label: 'เงินสด',     bg: 'bg-green-100',  text: 'text-green-700' },
  credit_card: { label: 'บัตรเครดิต', bg: 'bg-purple-100', text: 'text-purple-700' },
  transfer:    { label: 'โอนเงิน',    bg: 'bg-blue-100',   text: 'text-blue-700' },
}

export function HouseholdPage() {
  const { user }  = useAuth()
  const { toast } = useToast()

  const budget     = useBudget()
  const { categories } = useCategories({ onlyActive: true })

  const today = todayISO()
  const [viewDate,   setViewDate]   = useState(today)
  const [expenses,   setExpenses]   = useState([])
  const [loading,    setLoading]    = useState(true)
  const [sheetOpen,  setSheetOpen]  = useState(false)
  const [editItem,   setEditItem]   = useState(null)

  /* ── fetch ──────────────────────────────────────────────────── */
  const fetchExpenses = useCallback(async () => {
    if (!user) return
    setLoading(true)
    const { data, error } = await supabase
      .from('household_expenses')
      .select('*, categories(name, icon, color)')
      .eq('user_id', user.id)
      .eq('expense_date', viewDate)
      .order('created_at', { ascending: false })
    if (error) toast({ message: error.message, type: 'error' })
    setExpenses(data ?? [])
    setLoading(false)
  }, [user, viewDate])

  useEffect(() => { fetchExpenses() }, [fetchExpenses])

  /* ── date navigation ────────────────────────────────────────── */
  function shiftDate(days) {
    const d = new Date(viewDate + 'T00:00:00')
    d.setDate(d.getDate() + days)
    const iso = d.toISOString().split('T')[0]
    if (days > 0 && iso > today) return
    setViewDate(iso)
  }

  /* ── open sheet ─────────────────────────────────────────────── */
  function openAdd() {
    setEditItem(null)
    setSheetOpen(true)
  }
  function openEdit(exp) {
    setEditItem(exp)
    setSheetOpen(true)
  }

  /* ── optimistic callbacks ───────────────────────────────────── */
  function onOptimisticAdd(item) {
    if (item.expense_date === viewDate) setExpenses(prev => [item, ...prev])
    budget.refetch()
  }
  function onOptimisticReplace(tempId, real) {
    setExpenses(prev => prev.map(e => e.id === tempId ? real : e))
    budget.refetch()
  }
  function onOptimisticRemove(tempId) {
    setExpenses(prev => prev.filter(e => e.id !== tempId))
  }
  function onSaved(updated) {
    setExpenses(prev => prev.map(e => e.id === updated.id ? updated : e))
    budget.refetch()
  }

  /* ── delete ─────────────────────────────────────────────────── */
  async function handleDelete(id) {
    // Optimistic remove
    setExpenses(prev => prev.filter(e => e.id !== id))
    const { error } = await supabase.from('household_expenses').delete().eq('id', id)
    if (error) {
      toast({ message: error.message, type: 'error' })
      fetchExpenses()
    } else {
      budget.refetch()
    }
  }

  const dayTotal   = expenses.filter(e => !e._optimistic).reduce((s, e) => s + Number(e.amount), 0)
  const isToday    = viewDate === today

  return (
    <div className="pb-28 min-h-dvh bg-gray-50">

      {/* ── Budget cards ─────────────────────────────── */}
      <div className="px-4 pt-4 pb-2">
        {budget.loading ? (
          <div className="flex gap-2">
            {[1,2,3].map(i => <div key={i} className="flex-1 h-24 rounded-2xl bg-gray-200 animate-pulse" />)}
          </div>
        ) : (
          <BudgetCards {...budget} />
        )}
      </div>

      {/* ── Date navigator ───────────────────────────── */}
      <div className="flex items-center justify-between px-4 py-3 bg-white border-b">
        <button
          onClick={() => shiftDate(-1)}
          className="h-11 w-11 flex items-center justify-center rounded-full hover:bg-gray-100 active:bg-gray-200 transition-colors"
        >
          <ChevronLeft className="h-5 w-5" />
        </button>

        <div className="text-center">
          <p className="font-semibold text-base">{formatDateRelative(viewDate)}</p>
          {!isToday && <p className="text-xs text-muted-foreground">{formatDate(viewDate)}</p>}
          {dayTotal > 0 && (
            <p className="text-xs text-muted-foreground">
              ใช้ไป <strong>{formatCurrency(dayTotal)}</strong>
            </p>
          )}
        </div>

        <button
          onClick={() => shiftDate(1)}
          disabled={viewDate >= today}
          className={cn(
            'h-11 w-11 flex items-center justify-center rounded-full transition-colors',
            viewDate >= today
              ? 'opacity-25 pointer-events-none'
              : 'hover:bg-gray-100 active:bg-gray-200',
          )}
        >
          <ChevronRight className="h-5 w-5" />
        </button>
      </div>

      {/* ── Expense list ─────────────────────────────── */}
      <div className="px-4 py-3 space-y-2">
        {loading ? (
          [1,2,3].map(i => (
            <div key={i} className="h-[68px] rounded-xl bg-white animate-pulse shadow-sm" />
          ))
        ) : expenses.length === 0 ? (
          <div className="flex flex-col items-center gap-3 py-16 text-muted-foreground">
            <Calendar className="h-12 w-12 opacity-20" />
            <p className="text-sm">ยังไม่มีรายการ{isToday ? 'วันนี้' : ''}</p>
            <button
              onClick={openAdd}
              className="text-primary text-sm font-medium underline underline-offset-2"
            >
              + เพิ่มรายการแรก
            </button>
          </div>
        ) : (
          expenses.map(exp => (
            <SwipeableItem
              key={exp.id}
              onDelete={() => handleDelete(exp.id)}
              onTap={() => openEdit(exp)}
            >
              <div
                className={cn(
                  'flex items-center gap-3 p-3 min-h-[64px]',
                  exp._optimistic && 'opacity-50',
                )}
              >
                {/* Category icon */}
                <div
                  className="h-12 w-12 rounded-xl flex items-center justify-center text-2xl shrink-0"
                  style={{ backgroundColor: exp.categories?.color ?? '#f3f4f6' }}
                >
                  {exp.categories?.icon ?? '📦'}
                </div>

                {/* Info */}
                <div className="flex-1 min-w-0">
                  <p className="font-semibold text-sm truncate">
                    {exp.categories?.name ?? 'ไม่ระบุหมวดหมู่'}
                  </p>
                  {exp.note && (
                    <p className="text-xs text-muted-foreground truncate mt-0.5">{exp.note}</p>
                  )}
                  <div className="mt-1">
                    <span
                      className={cn(
                        'inline-block text-[11px] font-semibold px-2 py-0.5 rounded-full',
                        PAYMENT_STYLE[exp.payment_method]?.bg,
                        PAYMENT_STYLE[exp.payment_method]?.text,
                      )}
                    >
                      {PAYMENT_STYLE[exp.payment_method]?.label ?? exp.payment_method}
                    </span>
                  </div>
                </div>

                {/* Amount */}
                <p className="font-bold text-base shrink-0 pr-1">
                  {formatCurrency(exp.amount)}
                </p>
              </div>
            </SwipeableItem>
          ))
        )}
      </div>

      {/* ── FAB ──────────────────────────────────────── */}
      <button
        onClick={openAdd}
        className="fixed bottom-24 right-5 h-14 w-14 rounded-full bg-primary text-white shadow-xl flex items-center justify-center z-30 active:scale-95 transition-transform"
        style={{ boxShadow: '0 6px 24px rgba(59,130,246,0.45)' }}
        aria-label="เพิ่มรายการ"
      >
        <Plus className="h-7 w-7" />
      </button>

      {/* ── Expense sheet ────────────────────────────── */}
      <ExpenseSheet
        open={sheetOpen}
        onOpenChange={setSheetOpen}
        categories={categories}
        editExpense={editItem}
        onSaved={onSaved}
        onOptimisticAdd={onOptimisticAdd}
        onOptimisticReplace={onOptimisticReplace}
        onOptimisticRemove={onOptimisticRemove}
      />
    </div>
  )
}
