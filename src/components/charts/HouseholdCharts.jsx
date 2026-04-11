import { useMemo, useState } from 'react'
import {
  ResponsiveContainer,
  ComposedChart, Bar, Line, ReferenceLine,
  XAxis, YAxis, Tooltip, CartesianGrid,
  PieChart, Pie, Cell, Legend,
} from 'recharts'
import {
  currentYM, monthAgoYM, ymToLabel, todayDay,
  buildDailyData, buildCategoryData, buildCumulativeData, shortBaht,
} from './chartUtils'
import { HouseholdInsights } from './InsightCards'

/* ─── period selector ────────────────────────────────────────────────── */
const PERIODS = [
  { id: 'curr', label: 'เดือนนี้' },
  { id: 'prev', label: 'เดือนก่อน' },
  { id: '3m',   label: '3 เดือน' },
]

function PeriodTabs({ value, onChange }) {
  return (
    <div className="flex gap-1 p-1 bg-gray-100 rounded-xl">
      {PERIODS.map(p => (
        <button
          key={p.id}
          onClick={() => onChange(p.id)}
          className={`flex-1 py-1.5 text-xs font-semibold rounded-lg transition-colors ${
            value === p.id
              ? 'bg-white text-primary shadow-sm'
              : 'text-muted-foreground'
          }`}
        >
          {p.label}
        </button>
      ))}
    </div>
  )
}

/* ─── card wrapper ───────────────────────────────────────────────────── */
function Card({ title, children }) {
  return (
    <div className="bg-white rounded-2xl shadow-sm p-4 space-y-3">
      <p className="text-sm font-semibold text-foreground">{title}</p>
      {children}
    </div>
  )
}

/* ─── daily bar chart ────────────────────────────────────────────────── */
function DailyBarChart({ expenses, ym, dailyBudget }) {
  const data = useMemo(
    () => buildDailyData(expenses, ym, dailyBudget),
    [expenses, ym, dailyBudget]
  )
  const today = ym === currentYM() ? todayDay() : null
  const max   = Math.max(...data.map(d => d.amount), dailyBudget ?? 0, 1)

  return (
    <Card title={`รายจ่ายรายวัน — ${ymToLabel(ym)}`}>
      <ResponsiveContainer width="100%" height={180}>
        <ComposedChart data={data} margin={{ top: 4, right: 4, bottom: 0, left: -20 }}>
          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f0f0f0" />
          <XAxis
            dataKey="day"
            tick={{ fontSize: 10, fill: '#9ca3af' }}
            tickLine={false}
            axisLine={false}
            interval={4}
          />
          <YAxis
            tick={{ fontSize: 10, fill: '#9ca3af' }}
            tickLine={false}
            axisLine={false}
            tickFormatter={shortBaht}
            domain={[0, max * 1.15]}
          />
          <Tooltip
            formatter={(v) => [`฿${v.toLocaleString()}`, 'ใช้จ่าย']}
            labelFormatter={(d) => `วันที่ ${d}`}
            contentStyle={{ fontSize: 12, borderRadius: 8, border: 'none', boxShadow: '0 4px 16px #0002' }}
          />
          {dailyBudget && (
            <ReferenceLine y={dailyBudget} stroke="#f59e0b" strokeDasharray="4 3" strokeWidth={1.5} />
          )}
          {today && (
            <ReferenceLine x={today} stroke="#6366f1" strokeDasharray="3 2" strokeWidth={1.5} />
          )}
          <Bar dataKey="amount" radius={[3, 3, 0, 0]}>
            {data.map((d) => (
              <Cell
                key={d.day}
                fill={
                  dailyBudget && d.amount > dailyBudget
                    ? '#ef4444'
                    : d.day === today
                    ? '#6366f1'
                    : '#818cf8'
                }
              />
            ))}
          </Bar>
        </ComposedChart>
      </ResponsiveContainer>
      {dailyBudget && (
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <span className="inline-block w-8 border-t-2 border-dashed border-amber-400" />
          งบรายวัน ฿{dailyBudget.toLocaleString()}
        </div>
      )}
    </Card>
  )
}

/* ─── category donut ─────────────────────────────────────────────────── */
const RADIAN = Math.PI / 180
function CustomLabel({ cx, cy, midAngle, innerRadius, outerRadius, pct }) {
  if (pct < 5) return null
  const r  = innerRadius + (outerRadius - innerRadius) * 0.55
  const x  = cx + r * Math.cos(-midAngle * RADIAN)
  const y  = cy + r * Math.sin(-midAngle * RADIAN)
  return (
    <text x={x} y={y} fill="white" textAnchor="middle" dominantBaseline="central" fontSize={10} fontWeight={600}>
      {`${pct}%`}
    </text>
  )
}

function CategoryDonut({ expenses }) {
  const data  = useMemo(() => buildCategoryData(expenses), [expenses])
  const total = data.reduce((s, d) => s + d.total, 0)

  if (!data.length) return (
    <Card title="หมวดหมู่">
      <p className="text-center text-sm text-muted-foreground py-8">ไม่มีข้อมูล</p>
    </Card>
  )

  const dataWithPct = data.map(d => ({ ...d, pct: total > 0 ? Math.round((d.total / total) * 100) : 0 }))

  return (
    <Card title="หมวดหมู่">
      <div className="flex gap-3">
        {/* Pie */}
        <div className="shrink-0">
          <ResponsiveContainer width={140} height={140}>
            <PieChart>
              <Pie
                data={dataWithPct}
                cx="50%"
                cy="50%"
                innerRadius={42}
                outerRadius={65}
                dataKey="total"
                labelLine={false}
                label={CustomLabel}
              >
                {dataWithPct.map((d, i) => (
                  <Cell key={i} fill={d.color} />
                ))}
              </Pie>
            </PieChart>
          </ResponsiveContainer>
        </div>

        {/* Legend */}
        <div className="flex-1 space-y-1.5 overflow-hidden py-1">
          {dataWithPct.map((d, i) => (
            <div key={i} className="flex items-center justify-between gap-2 min-w-0">
              <div className="flex items-center gap-1.5 min-w-0">
                <span
                  className="inline-block h-2.5 w-2.5 rounded-full shrink-0"
                  style={{ background: d.color }}
                />
                <span className="text-xs truncate text-foreground">{d.icon} {d.name}</span>
              </div>
              <span className="text-xs font-semibold text-foreground shrink-0">
                {shortBaht(d.total)}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Total */}
      <div className="flex justify-between items-center pt-1 border-t text-sm">
        <span className="text-muted-foreground">รวม</span>
        <span className="font-bold">฿{total.toLocaleString()}</span>
      </div>
    </Card>
  )
}

/* ─── cumulative line chart ──────────────────────────────────────────── */
const LINE_COLORS = ['#6366f1', '#f59e0b', '#10b981']

function CumulativeChart({ expenses }) {
  const yms  = [currentYM(), monthAgoYM(1), monthAgoYM(2)]
  const data = useMemo(() => buildCumulativeData(expenses, yms), [expenses])

  return (
    <Card title="ค่าใช้จ่ายสะสม (เปรียบเทียบ 3 เดือน)">
      <ResponsiveContainer width="100%" height={200}>
        <ComposedChart data={data} margin={{ top: 4, right: 4, bottom: 0, left: -20 }}>
          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f0f0f0" />
          <XAxis
            dataKey="day"
            tick={{ fontSize: 10, fill: '#9ca3af' }}
            tickLine={false}
            axisLine={false}
            interval={4}
          />
          <YAxis
            tick={{ fontSize: 10, fill: '#9ca3af' }}
            tickLine={false}
            axisLine={false}
            tickFormatter={shortBaht}
          />
          <Tooltip
            formatter={(v, name) => [`฿${(v ?? 0).toLocaleString()}`, ymToLabel(name)]}
            labelFormatter={d => `วันที่ ${d}`}
            contentStyle={{ fontSize: 12, borderRadius: 8, border: 'none', boxShadow: '0 4px 16px #0002' }}
          />
          {yms.map((ym, i) => (
            <Line
              key={ym}
              type="monotone"
              dataKey={ym}
              stroke={LINE_COLORS[i]}
              strokeWidth={i === 0 ? 2.5 : 1.5}
              dot={false}
              connectNulls={false}
            />
          ))}
        </ComposedChart>
      </ResponsiveContainer>
      {/* legend */}
      <div className="flex flex-wrap gap-x-4 gap-y-1">
        {yms.map((ym, i) => (
          <div key={ym} className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <span className="inline-block w-4 h-0.5 rounded" style={{ background: LINE_COLORS[i] }} />
            {ymToLabel(ym)}
          </div>
        ))}
      </div>
    </Card>
  )
}

/* ─── main export ────────────────────────────────────────────────────── */
export function HouseholdCharts({ householdExpenses, dailyBudget }) {
  const [period, setPeriod] = useState('curr')

  const ym = period === 'curr' ? currentYM()
           : period === 'prev' ? monthAgoYM(1)
           : null  // '3m' uses cumulative view

  const filteredExpenses = useMemo(() => {
    if (period === '3m') return householdExpenses
    return householdExpenses.filter(e => e.expense_date.startsWith(ym))
  }, [householdExpenses, period, ym])

  return (
    <div className="space-y-4">
      <PeriodTabs value={period} onChange={setPeriod} />

      {/* Insights always show based on current month data */}
      <HouseholdInsights householdExpenses={householdExpenses} dailyBudget={dailyBudget} />

      {period !== '3m' ? (
        <>
          <DailyBarChart expenses={householdExpenses} ym={ym} dailyBudget={dailyBudget} />
          <CategoryDonut expenses={filteredExpenses} />
        </>
      ) : (
        <CumulativeChart expenses={householdExpenses} />
      )}
    </div>
  )
}
