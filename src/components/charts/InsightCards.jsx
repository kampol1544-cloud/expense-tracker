import { useMemo } from 'react'
import {
  currentYM, monthAgoYM, buildCategoryData, buildChannelData, buildSupplierData, shortBaht,
} from './chartUtils'
import { CHANNEL_META } from '@/components/business/ChannelPicker'

/* ─── single insight card ────────────────────────────────────────────── */
function InsightCard({ emoji, title, value, sub, color = 'bg-white', textColor = 'text-foreground' }) {
  return (
    <div className={`${color} rounded-2xl shadow-sm px-4 py-3 flex items-center gap-3`}>
      <span className="text-2xl shrink-0">{emoji}</span>
      <div className="min-w-0">
        <p className="text-xs text-muted-foreground">{title}</p>
        <p className={`text-sm font-bold ${textColor} truncate`}>{value}</p>
        {sub && <p className="text-xs text-muted-foreground">{sub}</p>}
      </div>
    </div>
  )
}

/* ─── helpers ────────────────────────────────────────────────────────── */
function pctChange(curr, prev) {
  if (!prev || prev === 0) return null
  return Math.round(((curr - prev) / prev) * 100)
}

/* ════════════════════════════════════════════════════════════════════════
   HOUSEHOLD INSIGHTS
   ════════════════════════════════════════════════════════════════════════ */
export function HouseholdInsights({ householdExpenses, dailyBudget }) {
  const ym   = currentYM()
  const prev = monthAgoYM(1)

  const thisMonth = useMemo(
    () => householdExpenses.filter(e => e.expense_date.startsWith(ym)),
    [householdExpenses, ym]
  )
  const prevMonth = useMemo(
    () => householdExpenses.filter(e => e.expense_date.startsWith(prev)),
    [householdExpenses, prev]
  )

  const thisTotal = thisMonth.reduce((s, e) => s + Number(e.amount), 0)
  const prevTotal = prevMonth.reduce((s, e) => s + Number(e.amount), 0)
  const delta     = pctChange(thisTotal, prevTotal)
  const topCat    = useMemo(() => buildCategoryData(thisMonth)[0], [thisMonth])

  // Budget % used (monthly budget = dailyBudget * days in month)
  const today = new Date()
  const daysInMonth = new Date(today.getFullYear(), today.getMonth() + 1, 0).getDate()
  const monthlyBudget = dailyBudget ? dailyBudget * daysInMonth : null
  const budgetPct = monthlyBudget ? Math.round((thisTotal / monthlyBudget) * 100) : null

  const cards = []

  // 1. Top category
  if (topCat) {
    const pct = thisTotal > 0 ? Math.round((topCat.total / thisTotal) * 100) : 0
    cards.push({
      emoji: topCat.icon ?? '🏆',
      title: 'หมวดที่ใช้มากสุดเดือนนี้',
      value: topCat.name,
      sub: `฿${topCat.total.toLocaleString()} (${pct}% ของทั้งหมด)`,
    })
  }

  // 2. Trend vs last month
  if (delta !== null) {
    const up = delta > 0
    cards.push({
      emoji: up ? '📈' : '📉',
      title: 'เทียบเดือนก่อน',
      value: `${up ? '+' : ''}${delta}% (${up ? 'เพิ่มขึ้น' : 'ลดลง'})`,
      sub: `เดือนนี้ ฿${shortBaht(thisTotal)} | เดือนก่อน ฿${shortBaht(prevTotal)}`,
      color: up ? 'bg-red-50' : 'bg-emerald-50',
      textColor: up ? 'text-red-600' : 'text-emerald-600',
    })
  } else if (thisTotal > 0) {
    cards.push({
      emoji: '📊',
      title: 'ยอดเดือนนี้',
      value: `฿${thisTotal.toLocaleString()}`,
      sub: 'ไม่มีข้อมูลเดือนก่อนเพื่อเปรียบเทียบ',
    })
  }

  // 3. Budget usage
  if (budgetPct !== null) {
    const over = budgetPct > 100
    const warn = budgetPct >= 80 && !over
    cards.push({
      emoji: over ? '🚨' : warn ? '⚠️' : '✅',
      title: 'งบประมาณเดือนนี้',
      value: over
        ? `เกินงบแล้ว ${budgetPct - 100}%`
        : `ใช้ไป ${budgetPct}%`,
      sub: `฿${shortBaht(thisTotal)} จาก ฿${shortBaht(monthlyBudget)}`,
      color: over ? 'bg-red-50' : warn ? 'bg-amber-50' : 'bg-white',
      textColor: over ? 'text-red-600' : warn ? 'text-amber-600' : 'text-emerald-600',
    })
  }

  if (!cards.length) return null

  return (
    <div className="space-y-2">
      <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider px-1">Insights</p>
      {cards.map((c, i) => <InsightCard key={i} {...c} />)}
    </div>
  )
}

/* ════════════════════════════════════════════════════════════════════════
   BUSINESS INSIGHTS
   ════════════════════════════════════════════════════════════════════════ */
export function BusinessInsights({ businessExpenses }) {
  const ym   = currentYM()
  const prev = monthAgoYM(1)

  const thisMonth = useMemo(
    () => businessExpenses.filter(e => e.expense_date.startsWith(ym)),
    [businessExpenses, ym]
  )
  const prevMonth = useMemo(
    () => businessExpenses.filter(e => e.expense_date.startsWith(prev)),
    [businessExpenses, prev]
  )

  const thisTotal = thisMonth.reduce((s, e) => s + Number(e.total_amount), 0)
  const prevTotal = prevMonth.reduce((s, e) => s + Number(e.total_amount), 0)
  const delta     = pctChange(thisTotal, prevTotal)

  const topChannel  = useMemo(() => buildChannelData(thisMonth).sort((a, b) => b.total - a.total)[0], [thisMonth])
  const topSupplier = useMemo(() => buildSupplierData(thisMonth)[0], [thisMonth])

  const cards = []

  // 1. Trend vs last month
  if (delta !== null) {
    const up = delta > 0
    cards.push({
      emoji: up ? '📈' : '📉',
      title: 'ค่าใช้จ่ายธุรกิจ เทียบเดือนก่อน',
      value: `${up ? '+' : ''}${delta}% (${up ? 'เพิ่มขึ้น' : 'ลดลง'})`,
      sub: `เดือนนี้ ฿${shortBaht(thisTotal)} | เดือนก่อน ฿${shortBaht(prevTotal)}`,
      color: up ? 'bg-amber-50' : 'bg-emerald-50',
      textColor: up ? 'text-amber-700' : 'text-emerald-600',
    })
  } else if (thisTotal > 0) {
    cards.push({
      emoji: '📊',
      title: 'ยอดธุรกิจเดือนนี้',
      value: `฿${thisTotal.toLocaleString()}`,
      sub: 'ไม่มีข้อมูลเดือนก่อนเพื่อเปรียบเทียบ',
    })
  }

  // 2. Top channel
  if (topChannel) {
    const meta = CHANNEL_META[topChannel.channel] ?? { label: topChannel.channel, icon: '🏭' }
    const pct  = thisTotal > 0 ? Math.round((topChannel.total / thisTotal) * 100) : 0
    cards.push({
      emoji: meta.icon,
      title: 'ช่องทางที่ซื้อมากสุด',
      value: meta.label,
      sub: `฿${topChannel.total.toLocaleString()} (${pct}% ของทั้งหมด)`,
    })
  }

  // 3. Top supplier
  if (topSupplier) {
    cards.push({
      emoji: '🤝',
      title: 'Supplier ที่จ่ายมากสุด',
      value: topSupplier.name,
      sub: `฿${topSupplier.total.toLocaleString()} (${topSupplier.count} ครั้ง)`,
    })
  }

  if (!cards.length) return null

  return (
    <div className="space-y-2">
      <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider px-1">Insights</p>
      {cards.map((c, i) => <InsightCard key={i} {...c} />)}
    </div>
  )
}

/* ════════════════════════════════════════════════════════════════════════
   SUMMARY INSIGHTS
   ════════════════════════════════════════════════════════════════════════ */
export function SummaryInsights({ householdExpenses, businessExpenses }) {
  const ym   = currentYM()
  const prev = monthAgoYM(1)

  const thisH = useMemo(
    () => householdExpenses.filter(e => e.expense_date.startsWith(ym)).reduce((s, e) => s + Number(e.amount), 0),
    [householdExpenses, ym]
  )
  const thisB = useMemo(
    () => businessExpenses.filter(e => e.expense_date.startsWith(ym)).reduce((s, e) => s + Number(e.total_amount), 0),
    [businessExpenses, ym]
  )
  const prevH = useMemo(
    () => householdExpenses.filter(e => e.expense_date.startsWith(prev)).reduce((s, e) => s + Number(e.amount), 0),
    [householdExpenses, prev]
  )
  const prevB = useMemo(
    () => businessExpenses.filter(e => e.expense_date.startsWith(prev)).reduce((s, e) => s + Number(e.total_amount), 0),
    [businessExpenses, prev]
  )

  const thisTotal = thisH + thisB
  const prevTotal = prevH + prevB
  const delta     = pctChange(thisTotal, prevTotal)

  const cards = []

  // 1. Total this month
  if (thisTotal > 0) {
    const hPct = thisTotal > 0 ? Math.round((thisH / thisTotal) * 100) : 0
    const bPct = 100 - hPct
    cards.push({
      emoji: '💰',
      title: 'รวมรายจ่ายทั้งหมดเดือนนี้',
      value: `฿${thisTotal.toLocaleString()}`,
      sub: `ครัวเรือน ${hPct}% · ธุรกิจ ${bPct}%`,
    })
  }

  // 2. Overall trend
  if (delta !== null) {
    const up = delta > 0
    cards.push({
      emoji: up ? '📈' : '📉',
      title: 'ภาพรวม เทียบเดือนก่อน',
      value: `${up ? '+' : ''}${delta}%`,
      sub: `เดือนก่อน ฿${shortBaht(prevTotal)} → เดือนนี้ ฿${shortBaht(thisTotal)}`,
      color: up ? 'bg-red-50' : 'bg-emerald-50',
      textColor: up ? 'text-red-600' : 'text-emerald-600',
    })
  }

  // 3. Which type is higher?
  if (thisH > 0 || thisB > 0) {
    const dominant = thisH >= thisB ? 'ครัวเรือน' : 'ธุรกิจ'
    const domAmt   = thisH >= thisB ? thisH : thisB
    cards.push({
      emoji: thisH >= thisB ? '🏠' : '💼',
      title: 'ประเภทที่ใช้จ่ายมากกว่า',
      value: dominant,
      sub: `฿${domAmt.toLocaleString()} คิดเป็น ${thisTotal > 0 ? Math.round((domAmt / thisTotal) * 100) : 0}%`,
    })
  }

  if (!cards.length) return null

  return (
    <div className="space-y-2">
      <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider px-1">Insights</p>
      {cards.map((c, i) => <InsightCard key={i} {...c} />)}
    </div>
  )
}
