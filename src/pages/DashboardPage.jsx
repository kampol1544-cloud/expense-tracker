import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/context/AuthContext'
import { useCategories } from '@/hooks/useCategories'
import { useSuppliers } from '@/hooks/useSuppliers'
import { formatCurrency, todayISO, startOfMonthISO } from '@/lib/utils'
import { ExpenseSheet } from '@/components/household/ExpenseSheet'
import { BusinessExpenseSheet } from '@/components/business/BusinessExpenseSheet'
import { SwipeableItem } from '@/components/household/SwipeableItem'
import { CHANNEL_META } from '@/components/business/ChannelPicker'
import {
  ShoppingCart, Briefcase, Clock, ChevronRight, AlertCircle,
  Wallet, TrendingDown,
} from 'lucide-react'

function greeting() {
  const h = new Date().getHours()
  if (h < 12) return 'อรุณสวัสดิ์'
  if (h < 17) return 'สวัสดีตอนบ่าย'
  return 'สวัสดีตอนเย็น'
}

const PM_LABEL = { cash: 'เงินสด', credit_card: 'บัตรเครดิต', transfer: 'โอน' }

export function DashboardPage() {
  const { user } = useAuth()
  const { categories } = useCategories({ onlyActive: true })
  const { suppliers } = useSuppliers()
  const today = todayISO()

  const [loading,         setLoading]         = useState(true)
  const [todayHousehold,  setTodayHousehold]  = useState(0)
  const [monthHousehold,  setMonthHousehold]  = useState(0)
  const [todayFoodSpent,  setTodayFoodSpent]  = useState(0)
  const [todayBusiness,   setTodayBusiness]   = useState(0)
  const [monthlyBudget,   setMonthlyBudget]   = useState(null)
  const [foodBudget,      setFoodBudget]      = useState(null)
  const [pendingCount,    setPendingCount]    = useState(0)
  const [recentH,         setRecentH]         = useState([])
  const [recentB,         setRecentB]         = useState([])

  /* sheet state */
  const [hSheetOpen,  setHSheetOpen]  = useState(false)
  const [bSheetOpen,  setBSheetOpen]  = useState(false)
  const [editH,       setEditH]       = useState(null)
  const [editB,       setEditB]       = useState(null)

  useEffect(() => { if (user) load() }, [user])

  async function load() {
    setLoading(true)
    const uid = user.id
    const [hTodayRes, hMonthRes, bTodayRes, budgetRes, pendingRes, recentHRes, recentBRes] = await Promise.all([
      supabase.from('household_expenses').select('amount, categories(name)').eq('user_id', uid).eq('expense_date', today),
      supabase.from('household_expenses').select('amount').eq('user_id', uid).gte('expense_date', startOfMonthISO()),
      supabase.from('business_expenses').select('total_amount').eq('user_id', uid).eq('expense_date', today),
      supabase.from('budgets').select('monthly_budget, food_budget').eq('user_id', uid).maybeSingle(),
      supabase.from('business_expenses').select('id', { count: 'exact', head: true }).eq('user_id', uid).eq('payment_status', 'pending'),
      supabase
        .from('household_expenses')
        .select('id, amount, payment_method, expense_date, note, created_at, categories(name, icon, color)')
        .eq('user_id', uid)
        .order('created_at', { ascending: false })
        .limit(8),
      supabase
        .from('business_expenses')
        .select('id, item_name, total_amount, unit_price, quantity, channel, payment_method, payment_status, expense_date, note, receipt_number, supplier_id, created_at, suppliers(name)')
        .eq('user_id', uid)
        .order('created_at', { ascending: false })
        .limit(8),
    ])

    const hToday = hTodayRes.data ?? []
    setTodayHousehold(hToday.reduce((s, r) => s + Number(r.amount), 0))
    setTodayFoodSpent(hToday.filter(r => r.categories?.name === 'อาหาร').reduce((s, r) => s + Number(r.amount), 0))
    setMonthHousehold((hMonthRes.data ?? []).reduce((s, r) => s + Number(r.amount), 0))
    setTodayBusiness((bTodayRes.data ?? []).reduce((s, r) => s + Number(r.total_amount), 0))
    setMonthlyBudget(budgetRes.data?.monthly_budget ?? null)
    setFoodBudget(budgetRes.data?.food_budget ?? null)
    setPendingCount(pendingRes.count ?? 0)
    setRecentH(recentHRes.data ?? [])
    setRecentB(recentBRes.data ?? [])
    setLoading(false)
  }

  /* ── optimistic H ──────────────────────────────────────────── */
  const [optimisticH, setOptimisticH] = useState([])

  function isFood(item) { return item?.categories?.name === 'อาหาร' }

  const monthStart = startOfMonthISO()

  function onHAdd(item) {
    setOptimisticH(p => [item, ...p])
    if (item.expense_date >= monthStart) setMonthHousehold(p => p + Number(item.amount))
    if (item.expense_date === today) {
      setTodayHousehold(p => p + Number(item.amount))
      if (isFood(item)) setTodayFoodSpent(p => p + Number(item.amount))
    }
  }
  function onHReplace(tid, real) {
    setOptimisticH(p => p.map(i => i.id === tid ? real : i))
  }
  function onHRemove(tid) {
    setOptimisticH(p => {
      const rem = p.find(i => i.id === tid)
      if (rem) {
        if (rem.expense_date >= monthStart) setMonthHousehold(v => v - Number(rem.amount))
        if (rem.expense_date === today) {
          setTodayHousehold(v => v - Number(rem.amount))
          if (isFood(rem)) setTodayFoodSpent(v => v - Number(rem.amount))
        }
      }
      return p.filter(i => i.id !== tid)
    })
  }
  function onHSaved(updated) {
    const oldItem = [...optimisticH, ...recentH].find(e => e.id === updated.id)
    setMonthHousehold(v => {
      let next = v
      if (oldItem?.expense_date >= monthStart) next -= Number(oldItem.amount)
      if (updated.expense_date >= monthStart)  next += Number(updated.amount)
      return next
    })
    setTodayHousehold(v => {
      let next = v
      if (oldItem?.expense_date === today) next -= Number(oldItem.amount)
      if (updated.expense_date === today)  next += Number(updated.amount)
      return next
    })
    setTodayFoodSpent(v => {
      let next = v
      if (oldItem?.expense_date === today && isFood(oldItem)) next -= Number(oldItem.amount)
      if (updated.expense_date === today && isFood(updated))  next += Number(updated.amount)
      return next
    })
    setRecentH(p => p.map(e => e.id === updated.id ? updated : e))
    setOptimisticH(p => p.map(e => e.id === updated.id ? updated : e))
  }

  /* ── optimistic B ──────────────────────────────────────────── */
  const [optimisticB, setOptimisticB] = useState([])

  function onBAdd(item) {
    setOptimisticB(p => [item, ...p])
    if (item.expense_date === today) setTodayBusiness(p => p + Number(item.total_amount))
  }
  function onBReplace(tid, real) {
    setOptimisticB(p => p.map(i => i.id === tid ? real : i))
  }
  function onBRemove(tid) {
    setOptimisticB(p => {
      const rem = p.find(i => i.id === tid)
      if (rem && rem.expense_date === today) setTodayBusiness(v => v - Number(rem.total_amount))
      return p.filter(i => i.id !== tid)
    })
  }
  function onBSaved(updated) {
    const oldItem = [...optimisticB, ...recentB].find(e => e.id === updated.id)
    setTodayBusiness(v => {
      let next = v
      if (oldItem?.expense_date === today) next -= Number(oldItem.total_amount)
      if (updated.expense_date === today)  next += Number(updated.total_amount)
      return next
    })
    setRecentB(p => p.map(e => e.id === updated.id ? updated : e))
    setOptimisticB(p => p.map(e => e.id === updated.id ? updated : e))
  }

  /* ── delete ────────────────────────────────────────────────── */
  async function deleteH(id) {
    const item = [...optimisticH, ...recentH].find(e => e.id === id)
    setRecentH(p => p.filter(e => e.id !== id))
    setOptimisticH(p => p.filter(e => e.id !== id))
    if (item) {
      if (item.expense_date >= monthStart) setMonthHousehold(p => p - Number(item.amount))
      if (item.expense_date === today) {
        setTodayHousehold(p => p - Number(item.amount))
        if (isFood(item)) setTodayFoodSpent(p => p - Number(item.amount))
      }
    }
    await supabase.from('household_expenses').delete().eq('id', id)
  }
  async function deleteB(id) {
    const item = [...optimisticB, ...recentB].find(e => e.id === id)
    setRecentB(p => p.filter(e => e.id !== id))
    setOptimisticB(p => p.filter(e => e.id !== id))
    if (item?.expense_date === today) setTodayBusiness(p => p - Number(item.total_amount))
    await supabase.from('business_expenses').delete().eq('id', id)
  }

  /* ── combined recent list (H + B merged by created_at) ──────── */
  const combinedRecent = useMemo(() => {
    const hIds = new Set(optimisticH.map(i => i.id))
    const bIds = new Set(optimisticB.map(i => i.id))
    const allH = [...optimisticH, ...recentH.filter(e => !hIds.has(e.id))].map(e => ({ ...e, _type: 'h' }))
    const allB = [...optimisticB, ...recentB.filter(e => !bIds.has(e.id))].map(e => ({ ...e, _type: 'b' }))
    return [...allH, ...allB]
      .sort((a, b) => new Date(b.created_at ?? 0) - new Date(a.created_at ?? 0))
      .slice(0, 8)
  }, [optimisticH, optimisticB, recentH, recentB])

  const monthRemaining  = monthlyBudget !== null ? monthlyBudget - monthHousehold : null
  const monthPct        = monthlyBudget ? Math.min((monthHousehold / monthlyBudget) * 100, 100) : 0

  const foodRemaining   = foodBudget !== null ? foodBudget - todayFoodSpent : null

  // 3-tier: 'green' (>20% left) | 'amber' (0–20% left) | 'red' (over budget)
  function budgetTier(remaining, budget) {
    if (remaining === null || budget === null || budget === 0) return 'green'
    const leftPct = remaining / budget
    if (leftPct > 0.2) return 'green'
    if (leftPct > 0)   return 'amber'
    return 'red'
  }

  const monthTier = budgetTier(monthRemaining, monthlyBudget)
  const foodTier  = budgetTier(foodRemaining,  foodBudget)

  const TIER = {
    green: {
      card:  'bg-white',
      icon:  'bg-emerald-100',
      text:  'text-emerald-600',
      label: { month: 'งบครัวเรือนเดือนนี้ที่เหลือ', food: 'งบอาหารที่เหลือวันนี้' },
    },
    amber: {
      card:  'bg-amber-50 border border-amber-200',
      icon:  'bg-amber-100',
      text:  'text-amber-600',
      label: { month: 'งบครัวเรือนเหลือน้อย', food: 'งบอาหารเหลือน้อย' },
    },
    red: {
      card:  'bg-red-50 border border-red-200',
      icon:  'bg-red-100',
      text:  'text-red-600',
      label: { month: 'ใช้เกินงบครัวเรือนเดือนนี้', food: 'ใช้เกินงบอาหาร' },
    },
  }

  return (
    <div className="pb-28 min-h-dvh bg-gray-50">

      {/* ── gradient header ──────────────────────────────────── */}
      <div className="bg-gradient-to-br from-indigo-600 to-violet-600 text-white px-4 pt-8 pb-6">
        <p className="text-sm opacity-80 mb-0.5">{greeting()}</p>
        <h1 className="text-2xl font-bold mb-4">Dashboard</h1>

        <div className="grid grid-cols-2 gap-3">
          {/* Household card */}
          <div className="bg-white/20 backdrop-blur rounded-2xl p-3.5">
            <div className="flex items-center gap-1.5 text-xs opacity-80 mb-1.5">
              <ShoppingCart className="h-3.5 w-3.5" /> ครัวเรือนวันนี้
            </div>
            <p className="text-2xl font-bold">{formatCurrency(todayHousehold)}</p>
          </div>

          {/* Business card */}
          <div className="bg-white/20 backdrop-blur rounded-2xl p-3.5">
            <div className="flex items-center gap-1.5 text-xs opacity-80 mb-1.5">
              <Briefcase className="h-3.5 w-3.5" /> ธุรกิจวันนี้
            </div>
            <p className="text-2xl font-bold">{formatCurrency(todayBusiness)}</p>
          </div>
        </div>

        {/* Monthly budget progress */}
        {monthlyBudget !== null && (
          <div className="mt-3">
            <div className="flex justify-between text-xs opacity-75 mb-1">
              <span>งบเดือนนี้ {formatCurrency(monthHousehold)} / {formatCurrency(monthlyBudget)}</span>
              <span>{Math.round(monthPct)}%</span>
            </div>
            <div className="h-2 bg-white/20 rounded-full overflow-hidden">
              <div
                className={`h-full rounded-full transition-all ${
                  monthPct >= 100 ? 'bg-red-400' : monthPct >= 80 ? 'bg-amber-300' : 'bg-white'
                }`}
                style={{ width: `${monthPct}%` }}
              />
            </div>
          </div>
        )}
      </div>

      <div className="px-4 py-4 space-y-4">

        {/* ── Monthly budget remaining widget ──────────────────── */}
        {monthlyBudget === null ? (
          <Link to="/settings">
            <div className="flex items-center gap-4 rounded-2xl p-4 shadow-sm bg-white border border-dashed border-gray-300">
              <div className="h-12 w-12 rounded-xl bg-gray-100 flex items-center justify-center shrink-0">
                <Wallet className="h-6 w-6 text-gray-400" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold text-muted-foreground">ยังไม่ได้ตั้งงบประมาณ</p>
                <p className="text-xs text-primary underline">แตะเพื่อตั้งค่า →</p>
              </div>
            </div>
          </Link>
        ) : (
          <div className={`flex items-center gap-4 rounded-2xl p-4 shadow-sm ${TIER[monthTier].card}`}>
            <div className={`h-12 w-12 rounded-xl flex items-center justify-center shrink-0 ${TIER[monthTier].icon}`}>
              {monthTier === 'red'
                ? <TrendingDown className={`h-6 w-6 ${TIER.red.text}`} />
                : <Wallet className={`h-6 w-6 ${TIER[monthTier].text}`} />
              }
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-xs text-muted-foreground">{TIER[monthTier].label.month}</p>
              <p className={`text-2xl font-bold ${TIER[monthTier].text}`}>
                {monthTier === 'red' ? '−' : ''}{formatCurrency(Math.abs(monthRemaining))}
              </p>
            </div>
            <div className="text-right text-xs text-muted-foreground shrink-0">
              <p>ตั้งไว้ {formatCurrency(monthlyBudget)}</p>
              <p>ใช้ไป {formatCurrency(monthHousehold)}</p>
            </div>
          </div>
        )}

        {/* ── Food budget widget ───────────────────────────────── */}
        {foodBudget !== null && (
          <div className={`flex items-center gap-4 rounded-2xl p-4 shadow-sm ${TIER[foodTier].card}`}>
            <div className={`h-12 w-12 rounded-xl flex items-center justify-center shrink-0 ${TIER[foodTier].icon}`}>
              {foodTier === 'red'
                ? <TrendingDown className={`h-6 w-6 ${TIER.red.text}`} />
                : <span className="text-2xl">🍚</span>
              }
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-xs text-muted-foreground">{TIER[foodTier].label.food}</p>
              <p className={`text-2xl font-bold ${TIER[foodTier].text}`}>
                {foodTier === 'red' ? '−' : ''}{formatCurrency(Math.abs(foodRemaining))}
              </p>
            </div>
            <div className="text-right text-xs text-muted-foreground shrink-0">
              <p>ตั้งไว้ {formatCurrency(foodBudget)}</p>
              <p>ใช้ไป {formatCurrency(todayFoodSpent)}</p>
            </div>
          </div>
        )}

        {/* ── Pending alert ────────────────────────────────────── */}
        {pendingCount > 0 && (
          <Link to="/business">
            <div className="flex items-center gap-3 bg-amber-50 border border-amber-200 rounded-2xl p-4">
              <AlertCircle className="h-5 w-5 text-amber-500 shrink-0" />
              <div className="flex-1">
                <p className="text-sm font-semibold text-amber-800">รอชำระ {pendingCount} รายการ</p>
                <p className="text-xs text-amber-600">แตะเพื่อดูรายการที่ยังไม่ได้ชำระ</p>
              </div>
              <ChevronRight className="h-4 w-4 text-amber-400" />
            </div>
          </Link>
        )}

        {/* ── Quick add ────────────────────────────────────────── */}
        <div>
          <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2 px-1">บันทึกรายจ่าย</p>
          <div className="grid grid-cols-2 gap-3">
            <button
              onClick={() => { setEditH(null); setHSheetOpen(true) }}
              className="flex items-center gap-3 bg-white rounded-2xl shadow-sm p-4 active:scale-[.97] transition-transform"
            >
              <div className="h-10 w-10 rounded-xl bg-blue-100 flex items-center justify-center shrink-0">
                <ShoppingCart className="h-5 w-5 text-blue-600" />
              </div>
              <div className="text-left">
                <p className="text-sm font-semibold">ครัวเรือน</p>
                <p className="text-xs text-muted-foreground">เพิ่มรายจ่าย</p>
              </div>
            </button>

            <button
              onClick={() => { setEditB(null); setBSheetOpen(true) }}
              className="flex items-center gap-3 bg-white rounded-2xl shadow-sm p-4 active:scale-[.97] transition-transform"
            >
              <div className="h-10 w-10 rounded-xl bg-violet-100 flex items-center justify-center shrink-0">
                <Briefcase className="h-5 w-5 text-violet-600" />
              </div>
              <div className="text-left">
                <p className="text-sm font-semibold">ธุรกิจ</p>
                <p className="text-xs text-muted-foreground">เพิ่มรายจ่าย</p>
              </div>
            </button>
          </div>
        </div>

        {/* ── Recent list (H + B combined) ─────────────────────── */}
        <div>
          <div className="flex items-center justify-between mb-3 px-1">
            <div className="flex items-center gap-2">
              <Clock className="h-4 w-4 text-muted-foreground" />
              <p className="text-sm font-semibold">รายการล่าสุด</p>
            </div>
            <Link to="/household" className="flex items-center gap-0.5 text-xs text-primary">
              ดูทั้งหมด <ChevronRight className="h-3 w-3" />
            </Link>
          </div>

          {loading ? (
            <div className="space-y-2">
              {[1,2,3].map(i => <div key={i} className="h-16 rounded-2xl bg-white animate-pulse shadow-sm" />)}
            </div>
          ) : combinedRecent.length === 0 ? (
            <div className="bg-white rounded-2xl shadow-sm p-8 text-center">
              <p className="text-3xl mb-2">🛒</p>
              <p className="text-sm text-muted-foreground">ยังไม่มีรายจ่าย</p>
              <button onClick={() => setHSheetOpen(true)} className="text-primary text-sm font-medium underline mt-2">
                + เพิ่มรายจ่ายแรก
              </button>
            </div>
          ) : (
            <div className="space-y-2">
              {combinedRecent.map(exp => (
                exp._type === 'h'
                  ? <HouseholdItem
                      key={exp.id}
                      exp={exp}
                      onEdit={() => { setEditH(exp); setHSheetOpen(true) }}
                      onDelete={() => deleteH(exp.id)}
                    />
                  : <BusinessItem
                      key={exp.id}
                      exp={exp}
                      onEdit={() => { setEditB(exp); setBSheetOpen(true) }}
                      onDelete={() => deleteB(exp.id)}
                    />
              ))}
            </div>
          )}
        </div>

        {/* ── Shortcuts ────────────────────────────────────────── */}
        <div>
          <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2 px-1">ทางลัด</p>
          <div className="grid grid-cols-2 gap-3">
            <Link to="/reports" className="flex items-center gap-3 bg-white rounded-2xl shadow-sm p-4">
              <span className="text-2xl">📊</span>
              <div>
                <p className="text-sm font-semibold">รายงาน</p>
                <p className="text-xs text-muted-foreground">กราฟ & สถิติ</p>
              </div>
            </Link>
            <Link to="/business" className="flex items-center gap-3 bg-white rounded-2xl shadow-sm p-4">
              <span className="text-2xl">⏳</span>
              <div>
                <p className="text-sm font-semibold">รอชำระ</p>
                <p className="text-xs text-muted-foreground">{pendingCount > 0 ? `${pendingCount} รายการ` : 'ไม่มี'}</p>
              </div>
            </Link>
          </div>
        </div>
      </div>

      {/* ── Sheets ───────────────────────────────────────────── */}
      <ExpenseSheet
        open={hSheetOpen}
        onOpenChange={v => { setHSheetOpen(v); if (!v) setEditH(null) }}
        categories={categories}
        editExpense={editH}
        onSaved={onHSaved}
        onOptimisticAdd={onHAdd}
        onOptimisticReplace={onHReplace}
        onOptimisticRemove={onHRemove}
      />
      <BusinessExpenseSheet
        open={bSheetOpen}
        onOpenChange={v => { setBSheetOpen(v); if (!v) setEditB(null) }}
        suppliers={suppliers}
        editExpense={editB}
        onSaved={onBSaved}
        onOptimisticAdd={onBAdd}
        onOptimisticReplace={onBReplace}
        onOptimisticRemove={onBRemove}
      />
    </div>
  )
}

/* ─── household item row ─────────────────────────────────────────────── */
function HouseholdItem({ exp, onEdit, onDelete }) {
  return (
    <SwipeableItem onDelete={onDelete} onTap={onEdit}>
      <div className={`flex items-center gap-3 p-3 bg-white min-h-[64px] ${exp._optimistic ? 'opacity-50' : ''}`}>
        <div
          className="h-11 w-11 rounded-xl flex items-center justify-center text-xl shrink-0"
          style={{ backgroundColor: exp.categories?.color ?? '#e5e7eb' }}
        >
          {exp.categories?.icon ?? '🛒'}
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-1.5">
            <span className="text-[10px] bg-blue-100 text-blue-600 font-semibold px-1.5 py-0.5 rounded-full">ครัวเรือน</span>
            <p className="text-sm font-medium truncate">{exp.categories?.name ?? 'ไม่ระบุ'}</p>
          </div>
          <p className="text-xs text-muted-foreground mt-0.5">
            {PM_LABEL[exp.payment_method] ?? exp.payment_method}
            {exp.note ? ` · ${exp.note}` : ''}
          </p>
        </div>
        <span className="text-sm font-semibold shrink-0">{formatCurrency(exp.amount)}</span>
      </div>
    </SwipeableItem>
  )
}

/* ─── business item row ──────────────────────────────────────────────── */
function BusinessItem({ exp, onEdit, onDelete }) {
  const isPending = exp.payment_status === 'pending'
  return (
    <SwipeableItem onDelete={onDelete} onTap={onEdit}>
      <div className={`flex items-center gap-3 p-3 bg-white min-h-[64px] ${exp._optimistic ? 'opacity-50' : ''}`}>
        <div className="h-11 w-11 rounded-xl bg-gray-100 flex items-center justify-center text-xl shrink-0">
          {CHANNEL_META[exp.channel]?.icon ?? '📦'}
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-1.5">
            <span className="text-[10px] bg-violet-100 text-violet-600 font-semibold px-1.5 py-0.5 rounded-full">ธุรกิจ</span>
            <p className="text-sm font-medium truncate">{exp.item_name}</p>
          </div>
          <p className="text-xs text-muted-foreground mt-0.5 truncate">
            {exp.suppliers?.name ?? CHANNEL_META[exp.channel]?.short}
            {exp.quantity > 1 ? ` · ${exp.quantity} × ${formatCurrency(exp.unit_price)}` : ''}
          </p>
        </div>
        <div className="text-right shrink-0">
          <p className="text-sm font-semibold">{formatCurrency(exp.total_amount)}</p>
          <span className={`text-[10px] font-semibold ${isPending ? 'text-amber-600' : 'text-green-600'}`}>
            {isPending ? '⏳ รอชำระ' : '✅ จ่ายแล้ว'}
          </span>
        </div>
      </div>
    </SwipeableItem>
  )
}
