/** Shared utilities for report charts */

/* ─── period helpers ─────────────────────────────────────────────────── */

/** 'YYYY-MM' for the current month */
export function currentYM() {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
}

/** 'YYYY-MM' for N months ago (0 = current) */
export function monthAgoYM(n) {
  const d = new Date()
  d.setDate(1)
  d.setMonth(d.getMonth() - n)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
}

/** Short Thai month label from 'YYYY-MM' */
export function ymToLabel(ym) {
  const [y, m] = ym.split('-').map(Number)
  return new Date(y, m - 1, 1).toLocaleString('th-TH', { month: 'short' })
}

/** Today's day-of-month (1–31) */
export function todayDay() { return new Date().getDate() }

/* ─── data builders ──────────────────────────────────────────────────── */

/** Currency abbreviation: 1500 → '1.5K', 1200000 → '1.2M' */
export function shortBaht(v) {
  if (v >= 1_000_000) return `${(v / 1_000_000).toFixed(1)}M`
  if (v >= 1_000)     return `${(v / 1_000).toFixed(0)}K`
  return `${Math.round(v)}`
}

/**
 * Daily spending array for a single month.
 * Returns: [{ day: 1, amount: 0, budget: N }, ...]
 */
export function buildDailyData(expenses, ym, dailyBudget) {
  const [y, m] = ym.split('-').map(Number)
  const daysInMonth = new Date(y, m, 0).getDate()
  const byDay = {}
  expenses
    .filter(e => e.expense_date.startsWith(ym))
    .forEach(e => {
      const d = +e.expense_date.split('-')[2]
      byDay[d] = (byDay[d] ?? 0) + Number(e.amount ?? e.total_amount ?? 0)
    })
  return Array.from({ length: daysInMonth }, (_, i) => ({
    day: i + 1,
    amount: byDay[i + 1] ?? 0,
    budget: dailyBudget ?? null,
  }))
}

/**
 * Monthly totals for an array of YMs.
 * Returns: [{ ym, label, household, business }]
 */
export function buildMonthlyTotals(householdExp, businessExp, yms) {
  return yms.map(ym => {
    const h = householdExp.filter(e => e.expense_date.startsWith(ym)).reduce((s, e) => s + Number(e.amount), 0)
    const b = businessExp.filter(e => e.expense_date.startsWith(ym)).reduce((s, e) => s + Number(e.total_amount), 0)
    return { ym, label: ymToLabel(ym), household: h, business: b }
  })
}

/**
 * Category breakdown for a set of household expenses.
 * Top 7 categories; rest grouped as "อื่นๆ".
 */
export function buildCategoryData(expenses) {
  const map = {}
  expenses.forEach(e => {
    const name  = e.categories?.name  ?? 'ไม่ระบุ'
    const color = e.categories?.color ?? '#e5e7eb'
    const icon  = e.categories?.icon  ?? '📦'
    if (!map[name]) map[name] = { name, color, icon, total: 0 }
    map[name].total += Number(e.amount ?? 0)
  })
  const sorted = Object.values(map).sort((a, b) => b.total - a.total)
  if (sorted.length <= 7) return sorted
  const top = sorted.slice(0, 7)
  const rest = sorted.slice(7).reduce((s, c) => s + c.total, 0)
  if (rest > 0) top.push({ name: 'อื่นๆ', color: '#e5e7eb', icon: '📦', total: rest })
  return top
}

/**
 * Cumulative daily spending for multiple months overlaid on the same day axis.
 * Returns: [{ day: 1..31, [ym]: cumulativeAmount | null }, ...]
 */
export function buildCumulativeData(expenses, yms) {
  const today = todayDay()
  const todayYM = currentYM()
  const maxDays = 31
  const rows = Array.from({ length: maxDays }, (_, i) => ({ day: i + 1 }))

  yms.forEach(ym => {
    const byDay = {}
    expenses
      .filter(e => e.expense_date.startsWith(ym))
      .forEach(e => {
        const d = +e.expense_date.split('-')[2]
        byDay[d] = (byDay[d] ?? 0) + Number(e.amount ?? 0)
      })
    let running = 0
    for (let d = 1; d <= maxDays; d++) {
      running += byDay[d] ?? 0
      // For current month, don't project past today
      rows[d - 1][ym] = (ym === todayYM && d > today) ? null : running || null
    }
  })
  return rows
}

/** Channel spending totals for business expenses */
export function buildChannelData(expenses) {
  const map = {}
  expenses.forEach(e => {
    map[e.channel] = (map[e.channel] ?? 0) + Number(e.total_amount ?? 0)
  })
  return Object.entries(map).map(([channel, total]) => ({ channel, total }))
}

/** Payment method totals for a combined household + business set */
export function buildPaymentData(householdExp, businessExp) {
  const init = { cash: 0, credit_card: 0, transfer: 0 }
  householdExp.forEach(e => { if (init[e.payment_method] !== undefined) init[e.payment_method] += Number(e.amount ?? 0) })
  businessExp.forEach(e => { if (init[e.payment_method] !== undefined) init[e.payment_method] += Number(e.total_amount ?? 0) })
  const total = Object.values(init).reduce((s, v) => s + v, 0)
  return Object.entries(init).map(([method, amount]) => ({
    method,
    amount,
    pct: total > 0 ? Math.round((amount / total) * 100) : 0,
  }))
}

/** Supplier spending table sorted by total */
export function buildSupplierData(businessExp) {
  const map = {}
  businessExp.forEach(e => {
    const name = e.suppliers?.name ?? '(ไม่ระบุ)'
    const ch   = e.suppliers?.channel ?? e.channel
    if (!map[name]) map[name] = { name, channel: ch, count: 0, total: 0 }
    map[name].count += 1
    map[name].total += Number(e.total_amount ?? 0)
  })
  return Object.values(map).sort((a, b) => b.total - a.total)
}
