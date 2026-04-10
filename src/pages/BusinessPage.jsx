import { useCallback, useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/context/AuthContext'
import { useToast } from '@/context/ToastContext'
import { useSuppliers } from '@/hooks/useSuppliers'
import { cn, formatCurrency, formatDate, formatDateRelative, startOfMonthISO, todayISO } from '@/lib/utils'
import { BusinessExpenseSheet } from '@/components/business/BusinessExpenseSheet'
import { SwipeableItem } from '@/components/household/SwipeableItem'
import { ChannelBadge, CHANNEL_META } from '@/components/business/ChannelPicker'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Plus, Clock, CheckCircle2, AlertTriangle } from 'lucide-react'

/* ─── helpers ─────────────────────────────────────────────────────────── */
const PAYMENT_STYLE = {
  cash:        { label: 'เงินสด',     cls: 'bg-green-100 text-green-700' },
  credit_card: { label: 'บัตรเครดิต', cls: 'bg-purple-100 text-purple-700' },
  transfer:    { label: 'โอนเงิน',    cls: 'bg-blue-100 text-blue-700' },
}

function groupByDate(expenses) {
  const map = {}
  expenses.forEach(e => {
    if (!map[e.expense_date]) map[e.expense_date] = []
    map[e.expense_date].push(e)
  })
  return Object.entries(map).sort(([a], [b]) => b.localeCompare(a))
}

/* ─── expense card ────────────────────────────────────────────────────── */
function ExpenseCard({ exp, onEdit, onDelete, onMarkPaid, confirmPayId, setConfirmPayId }) {
  const isPending = exp.payment_status === 'pending'

  return (
    <SwipeableItem onDelete={onDelete} onTap={onEdit}>
      <div className={cn('p-3 bg-white min-h-[68px]', exp._optimistic && 'opacity-50')}>
        <div className="flex items-start gap-3">
          {/* Channel icon */}
          <div className="h-11 w-11 rounded-xl bg-gray-100 flex items-center justify-center text-2xl shrink-0 mt-0.5">
            {CHANNEL_META[exp.channel]?.icon ?? '📦'}
          </div>

          {/* Info */}
          <div className="flex-1 min-w-0">
            <p className="font-semibold text-sm truncate">{exp.item_name}</p>

            <div className="flex items-center gap-1.5 flex-wrap mt-0.5">
              {exp.suppliers?.name && (
                <span className="text-xs text-muted-foreground">{exp.suppliers.name}</span>
              )}
              <ChannelBadge channel={exp.channel} />
            </div>

            <div className="flex items-center gap-1.5 flex-wrap mt-1">
              <span className={cn('text-[11px] font-semibold px-2 py-0.5 rounded-full', PAYMENT_STYLE[exp.payment_method]?.cls)}>
                {PAYMENT_STYLE[exp.payment_method]?.label}
              </span>
              <span className="text-xs text-muted-foreground">
                {exp.quantity} × {formatCurrency(exp.unit_price)}
              </span>
              {exp.receipt_number && (
                <span className="text-xs text-muted-foreground">#{exp.receipt_number}</span>
              )}
            </div>

            {exp.note && <p className="text-xs text-muted-foreground mt-0.5 truncate">{exp.note}</p>}
          </div>

          {/* Amount + status */}
          <div className="flex flex-col items-end gap-1.5 shrink-0">
            <p className="font-bold text-base">{formatCurrency(exp.total_amount)}</p>

            {isPending ? (
              confirmPayId === exp.id ? (
                /* ── inline confirm ── */
                <div className="flex gap-1">
                  <button
                    onClick={e => { e.stopPropagation(); onMarkPaid(exp.id) }}
                    className="text-[10px] font-bold px-2 py-1 rounded-lg bg-green-500 text-white active:scale-95 transition-transform"
                  >
                    ยืนยัน
                  </button>
                  <button
                    onClick={e => { e.stopPropagation(); setConfirmPayId(null) }}
                    className="text-[10px] font-bold px-2 py-1 rounded-lg bg-gray-200 text-gray-700 active:scale-95 transition-transform"
                  >
                    ยกเลิก
                  </button>
                </div>
              ) : (
                <button
                  onClick={e => { e.stopPropagation(); setConfirmPayId(exp.id) }}
                  className="flex items-center gap-1 text-[11px] font-bold px-2.5 py-1 rounded-full bg-amber-100 text-amber-700 active:scale-95 transition-transform"
                >
                  <Clock className="h-3 w-3" /> รอชำระ
                </button>
              )
            ) : (
              <span className="flex items-center gap-1 text-[11px] font-semibold text-green-600">
                <CheckCircle2 className="h-3 w-3" /> จ่ายแล้ว
              </span>
            )}
          </div>
        </div>
      </div>
    </SwipeableItem>
  )
}

/* ─── page ────────────────────────────────────────────────────────────── */
export function BusinessPage() {
  const { user }  = useAuth()
  const { toast } = useToast()
  const { suppliers } = useSuppliers()

  const [activeTab,   setActiveTab]   = useState('all')
  const [expenses,    setExpenses]    = useState([])
  const [pending,     setPending]     = useState([])
  const [loading,     setLoading]     = useState(true)
  const [sheetOpen,   setSheetOpen]   = useState(false)
  const [editItem,    setEditItem]    = useState(null)
  const [filterCh,    setFilterCh]    = useState('all')
  const [filterSt,    setFilterSt]    = useState('all')
  const [confirmPayId, setConfirmPayId] = useState(null)

  /* ── fetch ──────────────────────────────────────────────────── */
  const fetchExpenses = useCallback(async () => {
    if (!user) return
    setLoading(true)

    const [expRes, pendRes] = await Promise.all([
      // Last 60 days for main view
      supabase
        .from('business_expenses')
        .select('*, suppliers(id, name, channel, phone)')
        .eq('user_id', user.id)
        .gte('expense_date', (() => {
          const d = new Date(); d.setDate(d.getDate() - 60)
          return d.toISOString().split('T')[0]
        })())
        .order('expense_date', { ascending: false })
        .order('created_at',   { ascending: false }),

      // ALL pending (regardless of date) for pending tab
      supabase
        .from('business_expenses')
        .select('*, suppliers(id, name, channel, phone)')
        .eq('user_id', user.id)
        .eq('payment_status', 'pending')
        .order('expense_date', { ascending: true })  // oldest first = most urgent
        .order('created_at',   { ascending: true }),
    ])

    setExpenses(expRes.data ?? [])
    setPending(pendRes.data ?? [])
    setLoading(false)
  }, [user])

  useEffect(() => { fetchExpenses() }, [fetchExpenses])

  /* ── optimistic callbacks ───────────────────────────────────── */
  function onOptimisticAdd(item) {
    setExpenses(prev => [item, ...prev])
    if (item.payment_status === 'pending') setPending(prev => [...prev, item])
  }
  function onOptimisticReplace(tempId, real) {
    setExpenses(prev => prev.map(e => e.id === tempId ? real : e))
    setPending(prev => prev.map(e => e.id === tempId ? real : e).filter(e => e.payment_status === 'pending'))
  }
  function onOptimisticRemove(tempId) {
    setExpenses(prev => prev.filter(e => e.id !== tempId))
    setPending(prev => prev.filter(e => e.id !== tempId))
  }
  function onSaved(updated) {
    setExpenses(prev => prev.map(e => e.id === updated.id ? updated : e))
    setPending(prev => prev.map(e => e.id === updated.id ? updated : e).filter(e => e.payment_status === 'pending'))
  }

  /* ── delete ─────────────────────────────────────────────────── */
  async function handleDelete(id) {
    setExpenses(prev => prev.filter(e => e.id !== id))
    setPending(prev  => prev.filter(e => e.id !== id))
    const { error } = await supabase.from('business_expenses').delete().eq('id', id)
    if (error) { toast({ message: error.message, type: 'error' }); fetchExpenses() }
  }

  /* ── mark paid ──────────────────────────────────────────────── */
  async function handleMarkPaid(id) {
    setConfirmPayId(null)
    // Optimistic
    setExpenses(prev => prev.map(e => e.id === id ? { ...e, payment_status: 'paid' } : e))
    setPending(prev => prev.filter(e => e.id !== id))

    const { error } = await supabase
      .from('business_expenses')
      .update({ payment_status: 'paid' })
      .eq('id', id)

    if (error) {
      toast({ message: error.message, type: 'error' })
      fetchExpenses()
    } else {
      toast({ message: 'บันทึกการชำระแล้ว ✓', type: 'success' })
    }
  }

  function openAdd()    { setEditItem(null); setSheetOpen(true) }
  function openEdit(e)  { setEditItem(e);    setSheetOpen(true) }

  /* ── filtered view ──────────────────────────────────────────── */
  const filtered = expenses.filter(e => {
    if (filterCh !== 'all' && e.channel !== filterCh) return false
    if (filterSt !== 'all' && e.payment_status !== filterSt) return false
    return true
  })
  const grouped  = groupByDate(filtered)

  /* ── summary ────────────────────────────────────────────────── */
  const monthTotal   = expenses.filter(e => e.expense_date >= startOfMonthISO()).reduce((s, e) => s + Number(e.total_amount), 0)
  const pendingTotal = pending.reduce((s, e) => s + Number(e.total_amount), 0)

  /* ─────────────────────────────────────────────────────────── */
  return (
    <div className="pb-28 min-h-dvh bg-gray-50">

      {/* ── Header ───────────────────────────────── */}
      <div className="bg-white border-b px-4 pt-5 pb-3">
        <h1 className="text-2xl font-bold">ธุรกิจ</h1>
        <div className="flex gap-4 mt-1 text-sm text-muted-foreground">
          <span>เดือนนี้ <strong className="text-foreground">{formatCurrency(monthTotal)}</strong></span>
          {pendingTotal > 0 && (
            <span className="text-amber-600">รอชำระ <strong>{formatCurrency(pendingTotal)}</strong></span>
          )}
        </div>

        {/* Tabs */}
        <div className="flex gap-1 mt-3">
          {[
            { id: 'all',     label: 'ทั้งหมด' },
            { id: 'pending', label: `รอชำระ${pending.length > 0 ? ` (${pending.length})` : ''}` },
          ].map(tab => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={cn(
                'flex-1 py-2 rounded-xl text-sm font-semibold transition-colors',
                activeTab === tab.id
                  ? tab.id === 'pending'
                    ? 'bg-amber-500 text-white'
                    : 'bg-primary text-white'
                  : 'bg-gray-100 text-muted-foreground',
              )}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* ── ALL TAB ──────────────────────────────── */}
      {activeTab === 'all' && (
        <>
          {/* Filter chips */}
          <div className="bg-white border-b">
            {/* Channel filter — only picker channels, no legacy shopee/lazada/tiktok */}
            <div className="flex gap-2 px-4 py-2 overflow-x-auto no-scrollbar">
              {[
                { id: 'all',      icon: '🔍', label: 'ทุกช่อง' },
                { id: 'farmer',   icon: '🌾', label: 'ชาวสวน' },
                { id: 'platform', icon: '🛍️', label: 'Platform' },
                { id: 'supplier', icon: '🏭', label: 'ร้านค้า' },
                { id: 'other',    icon: '❓', label: 'อื่นๆ' },
              ].map(ch => (
                <button
                  key={ch.id}
                  onClick={() => setFilterCh(ch.id)}
                  className={cn(
                    'flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap shrink-0 transition-colors',
                    'min-h-[36px]',
                    filterCh === ch.id ? 'bg-primary text-white' : 'bg-gray-100 text-gray-600',
                  )}
                >
                  <span>{ch.icon}</span> {ch.label}
                </button>
              ))}
            </div>
            {/* Status filter */}
            <div className="flex gap-2 px-4 pb-2 overflow-x-auto no-scrollbar">
              {[
                { id: 'all',     label: 'ทั้งหมด' },
                { id: 'pending', label: '⏳ รอชำระ' },
                { id: 'paid',    label: '✅ จ่ายแล้ว' },
              ].map(s => (
                <button
                  key={s.id}
                  onClick={() => setFilterSt(s.id)}
                  className={cn(
                    'px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap shrink-0 transition-colors min-h-[36px]',
                    filterSt === s.id ? 'bg-gray-800 text-white' : 'bg-gray-100 text-gray-600',
                  )}
                >
                  {s.label}
                </button>
              ))}
            </div>
          </div>

          {/* Expense list */}
          <div className="px-4 py-3 space-y-4">
            {loading ? (
              [1,2,3].map(i => <div key={i} className="h-20 rounded-xl bg-white animate-pulse shadow-sm" />)
            ) : grouped.length === 0 ? (
              <div className="flex flex-col items-center gap-3 py-16 text-muted-foreground">
                <span className="text-5xl">📋</span>
                <p className="text-sm">ยังไม่มีรายการ</p>
                <button onClick={openAdd} className="text-primary text-sm font-medium underline">+ เพิ่มรายการ</button>
              </div>
            ) : (
              grouped.map(([date, items]) => {
                const dayTotal = items.filter(e => !e._optimistic).reduce((s, e) => s + Number(e.total_amount), 0)
                return (
                  <div key={date}>
                    {/* Date header */}
                    <div className="flex items-center justify-between mb-2">
                      <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                        {formatDateRelative(date)}
                        {date !== todayISO() && <span className="ml-1 font-normal normal-case">{formatDate(date)}</span>}
                      </p>
                      <p className="text-xs font-bold text-muted-foreground">{formatCurrency(dayTotal)}</p>
                    </div>

                    <div className="space-y-2">
                      {items.map(exp => (
                        <ExpenseCard
                          key={exp.id}
                          exp={exp}
                          onEdit={() => openEdit(exp)}
                          onDelete={() => handleDelete(exp.id)}
                          onMarkPaid={handleMarkPaid}
                          confirmPayId={confirmPayId}
                          setConfirmPayId={setConfirmPayId}
                        />
                      ))}
                    </div>
                  </div>
                )
              })
            )}
          </div>
        </>
      )}

      {/* ── PENDING TAB ──────────────────────────── */}
      {activeTab === 'pending' && (
        <div className="px-4 py-3 space-y-3">
          {loading ? (
            [1,2,3].map(i => <div key={i} className="h-20 rounded-xl bg-white animate-pulse shadow-sm" />)
          ) : pending.length === 0 ? (
            <div className="flex flex-col items-center gap-3 py-16 text-muted-foreground">
              <CheckCircle2 className="h-14 w-14 text-green-400 opacity-70" />
              <p className="text-base font-semibold text-green-600">จ่ายครบแล้ว!</p>
              <p className="text-sm">ไม่มีรายการที่รอชำระ</p>
            </div>
          ) : (
            <>
              {/* Pending summary */}
              <div className="bg-amber-50 border border-amber-200 rounded-2xl px-4 py-3 flex items-center gap-3">
                <AlertTriangle className="h-5 w-5 text-amber-500 shrink-0" />
                <div>
                  <p className="text-sm font-semibold text-amber-800">รอชำระ {pending.length} รายการ</p>
                  <p className="text-xs text-amber-700">รวม {formatCurrency(pendingTotal)}</p>
                </div>
              </div>

              {/* Pending list — oldest first, grouped by date */}
              {(() => {
                const pendingGrouped = [...pending].sort((a, b) => a.expense_date.localeCompare(b.expense_date))
                return groupByDate(pendingGrouped).sort(([a], [b]) => a.localeCompare(b)).map(([date, items]) => (
                  <div key={date}>
                    <div className="flex items-center justify-between mb-1.5">
                      <p className="text-xs font-semibold text-muted-foreground">
                        {formatDateRelative(date)}{date !== todayISO() && ` · ${formatDate(date)}`}
                      </p>
                      <p className="text-xs text-amber-600 font-semibold">
                        {formatCurrency(items.reduce((s, e) => s + Number(e.total_amount), 0))}
                      </p>
                    </div>

                    <div className="space-y-2">
                      {items.map(exp => (
                        <div key={exp.id} className="bg-white rounded-xl shadow-sm overflow-hidden">
                          <div className="p-3 flex items-center gap-3">
                            <div className="h-11 w-11 rounded-xl bg-amber-50 flex items-center justify-center text-2xl shrink-0">
                              {CHANNEL_META[exp.channel]?.icon ?? '📦'}
                            </div>
                            <div className="flex-1 min-w-0">
                              <p className="font-semibold text-sm truncate">{exp.item_name}</p>
                              {exp.suppliers?.name && (
                                <p className="text-xs text-muted-foreground truncate">{exp.suppliers.name}</p>
                              )}
                              <div className="flex items-center gap-1 mt-0.5">
                                <ChannelBadge channel={exp.channel} />
                                <span className="text-xs text-muted-foreground">
                                  {exp.quantity} × {formatCurrency(exp.unit_price)}
                                </span>
                              </div>
                            </div>
                            <div className="flex flex-col items-end gap-2 shrink-0">
                              <p className="font-bold text-base">{formatCurrency(exp.total_amount)}</p>
                              {/* Mark paid button with inline confirm */}
                              {confirmPayId === exp.id ? (
                                <div className="flex gap-1">
                                  <button
                                    onClick={() => handleMarkPaid(exp.id)}
                                    className="text-[11px] font-bold px-3 py-1.5 rounded-lg bg-green-500 text-white min-h-[36px] active:scale-95 transition-transform"
                                  >
                                    ยืนยัน
                                  </button>
                                  <button
                                    onClick={() => setConfirmPayId(null)}
                                    className="text-[11px] font-bold px-2 py-1.5 rounded-lg bg-gray-200 text-gray-700 min-h-[36px] active:scale-95 transition-transform"
                                  >
                                    ยกเลิก
                                  </button>
                                </div>
                              ) : (
                                <button
                                  onClick={() => setConfirmPayId(exp.id)}
                                  className="flex items-center gap-1.5 text-xs font-bold px-3 py-2 rounded-xl bg-green-500 text-white min-h-[44px] active:scale-95 transition-transform shadow-sm"
                                >
                                  <CheckCircle2 className="h-4 w-4" /> จ่ายแล้ว
                                </button>
                              )}
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ))
              })()}
            </>
          )}
        </div>
      )}

      {/* ── FAB ──────────────────────────────────── */}
      <button
        onClick={openAdd}
        className="fixed bottom-24 right-5 h-14 w-14 rounded-full bg-violet-600 text-white shadow-xl flex items-center justify-center z-30 active:scale-95 transition-transform"
        style={{ boxShadow: '0 6px 24px rgba(124,58,237,0.45)' }}
        aria-label="เพิ่มรายการ"
      >
        <Plus className="h-7 w-7" />
      </button>

      {/* ── Sheet ────────────────────────────────── */}
      <BusinessExpenseSheet
        open={sheetOpen}
        onOpenChange={setSheetOpen}
        suppliers={suppliers}
        editExpense={editItem}
        onSaved={onSaved}
        onOptimisticAdd={onOptimisticAdd}
        onOptimisticReplace={onOptimisticReplace}
        onOptimisticRemove={onOptimisticRemove}
      />
    </div>
  )
}
