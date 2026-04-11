import { useMemo } from 'react'
import {
  ResponsiveContainer,
  BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid, Legend, Cell,
} from 'recharts'
import {
  currentYM, monthAgoYM, buildMonthlyTotals, buildCategoryData, shortBaht,
} from './chartUtils'
import { SummaryInsights } from './InsightCards'

function Card({ title, children }) {
  return (
    <div className="bg-white rounded-2xl shadow-sm p-4 space-y-3">
      {title && <p className="text-sm font-semibold text-foreground">{title}</p>}
      {children}
    </div>
  )
}

/* ─── month-over-month bar chart ─────────────────────────────────────── */
function MonthlyComparison({ householdExpenses, businessExpenses }) {
  const yms  = [monthAgoYM(2), monthAgoYM(1), currentYM()]
  const data = useMemo(
    () => buildMonthlyTotals(householdExpenses, businessExpenses, yms),
    [householdExpenses, businessExpenses]
  )

  return (
    <Card title="เปรียบเทียบรายเดือน">
      <ResponsiveContainer width="100%" height={200}>
        <BarChart data={data} margin={{ top: 4, right: 4, bottom: 0, left: -20 }}>
          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f0f0f0" />
          <XAxis
            dataKey="label"
            tick={{ fontSize: 11, fill: '#9ca3af' }}
            tickLine={false}
            axisLine={false}
          />
          <YAxis
            tick={{ fontSize: 10, fill: '#9ca3af' }}
            tickLine={false}
            axisLine={false}
            tickFormatter={shortBaht}
          />
          <Tooltip
            formatter={(v, name) => [`฿${v.toLocaleString()}`, name === 'household' ? 'ครัวเรือน' : 'ธุรกิจ']}
            contentStyle={{ fontSize: 12, borderRadius: 8, border: 'none', boxShadow: '0 4px 16px #0002' }}
          />
          <Legend
            formatter={name => name === 'household' ? 'ครัวเรือน' : 'ธุรกิจ'}
            iconType="circle"
            iconSize={8}
            wrapperStyle={{ fontSize: 11 }}
          />
          <Bar dataKey="household" fill="#6366f1" radius={[3, 3, 0, 0]} />
          <Bar dataKey="business"  fill="#f59e0b" radius={[3, 3, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>

      {/* Stats row */}
      <div className="grid grid-cols-3 gap-2 pt-1">
        {data.map((d, i) => {
          const total = d.household + d.business
          const prev  = i > 0 ? data[i - 1].household + data[i - 1].business : null
          const delta = prev != null && prev > 0 ? Math.round(((total - prev) / prev) * 100) : null
          return (
            <div key={d.ym} className="text-center">
              <p className="text-xs text-muted-foreground">{d.label}</p>
              <p className="text-sm font-bold">{shortBaht(total)}</p>
              {delta != null && (
                <p className={`text-xs font-medium ${delta > 0 ? 'text-red-500' : 'text-emerald-500'}`}>
                  {delta > 0 ? '+' : ''}{delta}%
                </p>
              )}
            </div>
          )
        })}
      </div>
    </Card>
  )
}

/* ─── top categories this month ──────────────────────────────────────── */
function TopCategories({ householdExpenses }) {
  const ym   = currentYM()
  const thisMonth = householdExpenses.filter(e => e.expense_date.startsWith(ym))
  const data = useMemo(() => buildCategoryData(thisMonth).slice(0, 5), [householdExpenses])
  const max  = data[0]?.total ?? 1

  if (!data.length) return null

  return (
    <Card title="หมวดหมู่สูงสุด — เดือนนี้">
      <div className="space-y-3">
        {data.map((d, i) => (
          <div key={i} className="space-y-1">
            <div className="flex justify-between items-center">
              <span className="text-sm">{d.icon} {d.name}</span>
              <span className="text-sm font-semibold">฿{d.total.toLocaleString()}</span>
            </div>
            <div className="h-2 bg-gray-100 rounded-full overflow-hidden">
              <div
                className="h-full rounded-full"
                style={{
                  width: `${(d.total / max) * 100}%`,
                  background: d.color,
                }}
              />
            </div>
          </div>
        ))}
      </div>
    </Card>
  )
}

/* ─── month summary stat cards ───────────────────────────────────────── */
function SummaryStats({ householdExpenses, businessExpenses }) {
  const ym   = currentYM()
  const prev = monthAgoYM(1)

  const thisH = useMemo(
    () => householdExpenses.filter(e => e.expense_date.startsWith(ym)).reduce((s, e) => s + Number(e.amount), 0),
    [householdExpenses]
  )
  const prevH = useMemo(
    () => householdExpenses.filter(e => e.expense_date.startsWith(prev)).reduce((s, e) => s + Number(e.amount), 0),
    [householdExpenses]
  )
  const thisB = useMemo(
    () => businessExpenses.filter(e => e.expense_date.startsWith(ym)).reduce((s, e) => s + Number(e.total_amount), 0),
    [businessExpenses]
  )
  const prevB = useMemo(
    () => businessExpenses.filter(e => e.expense_date.startsWith(prev)).reduce((s, e) => s + Number(e.total_amount), 0),
    [businessExpenses]
  )

  const stats = [
    { label: 'ครัวเรือนเดือนนี้', value: thisH, prev: prevH, color: 'text-indigo-600' },
    { label: 'ธุรกิจเดือนนี้',    value: thisB, prev: prevB, color: 'text-amber-600' },
  ]

  return (
    <div className="grid grid-cols-2 gap-3">
      {stats.map(s => {
        const delta = s.prev > 0 ? Math.round(((s.value - s.prev) / s.prev) * 100) : null
        return (
          <div key={s.label} className="bg-white rounded-2xl shadow-sm p-4">
            <p className="text-xs text-muted-foreground mb-1">{s.label}</p>
            <p className={`text-xl font-bold ${s.color}`}>฿{shortBaht(s.value)}</p>
            {delta != null && (
              <p className={`text-xs mt-1 font-medium ${delta > 0 ? 'text-red-500' : 'text-emerald-600'}`}>
                {delta > 0 ? '▲' : '▼'} {Math.abs(delta)}% จากเดือนก่อน
              </p>
            )}
          </div>
        )
      })}
    </div>
  )
}

/* ─── main export ────────────────────────────────────────────────────── */
export function MonthlySummary({ householdExpenses, businessExpenses }) {
  return (
    <div className="space-y-4">
      <SummaryInsights householdExpenses={householdExpenses} businessExpenses={businessExpenses} />
      <SummaryStats householdExpenses={householdExpenses} businessExpenses={businessExpenses} />
      <MonthlyComparison householdExpenses={householdExpenses} businessExpenses={businessExpenses} />
      <TopCategories householdExpenses={householdExpenses} />
    </div>
  )
}
