import { useMemo, useState } from 'react'
import {
  ResponsiveContainer,
  BarChart, Bar,
  XAxis, YAxis, Tooltip, CartesianGrid, Cell,
} from 'recharts'
import {
  currentYM, monthAgoYM,
  buildChannelData, buildPaymentData, buildSupplierData, shortBaht,
} from './chartUtils'
import { CHANNEL_META } from '@/components/business/ChannelPicker'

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
            value === p.id ? 'bg-white text-primary shadow-sm' : 'text-muted-foreground'
          }`}
        >
          {p.label}
        </button>
      ))}
    </div>
  )
}

function Card({ title, children }) {
  return (
    <div className="bg-white rounded-2xl shadow-sm p-4 space-y-3">
      <p className="text-sm font-semibold text-foreground">{title}</p>
      {children}
    </div>
  )
}

/* ─── channel bar chart ──────────────────────────────────────────────── */
const CHANNEL_COLORS = {
  farmer:   '#10b981',
  shopee:   '#f97316',
  lazada:   '#6366f1',
  tiktok:   '#ec4899',
  supplier: '#8b5cf6',
  other:    '#9ca3af',
}

function ChannelBarChart({ expenses }) {
  const data = useMemo(() => {
    const raw = buildChannelData(expenses)
    return raw
      .sort((a, b) => b.total - a.total)
      .map(d => ({
        ...d,
        label: CHANNEL_META[d.channel]?.short ?? d.channel,
        icon:  CHANNEL_META[d.channel]?.icon  ?? '❓',
      }))
  }, [expenses])

  if (!data.length) return (
    <Card title="ยอดตามช่องทาง">
      <p className="text-center text-sm text-muted-foreground py-8">ไม่มีข้อมูล</p>
    </Card>
  )

  return (
    <Card title="ยอดตามช่องทาง">
      <ResponsiveContainer width="100%" height={180}>
        <BarChart data={data} margin={{ top: 4, right: 4, bottom: 0, left: -20 }}>
          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f0f0f0" />
          <XAxis
            dataKey="label"
            tick={{ fontSize: 10, fill: '#9ca3af' }}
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
            formatter={v => [`฿${v.toLocaleString()}`, 'ยอดรวม']}
            contentStyle={{ fontSize: 12, borderRadius: 8, border: 'none', boxShadow: '0 4px 16px #0002' }}
          />
          <Bar dataKey="total" radius={[4, 4, 0, 0]}>
            {data.map((d, i) => (
              <Cell key={i} fill={CHANNEL_COLORS[d.channel] ?? '#818cf8'} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </Card>
  )
}

/* ─── payment breakdown ──────────────────────────────────────────────── */
const PAYMENT_LABELS = { cash: 'เงินสด', credit_card: 'บัตรเครดิต', transfer: 'โอน' }
const PAYMENT_COLORS = { cash: '#10b981', credit_card: '#6366f1', transfer: '#f59e0b' }

function PaymentBreakdown({ householdExpenses, businessExpenses }) {
  const data = useMemo(
    () => buildPaymentData(householdExpenses, businessExpenses),
    [householdExpenses, businessExpenses]
  )
  const total = data.reduce((s, d) => s + d.amount, 0)

  return (
    <Card title="วิธีชำระเงิน">
      {/* Segment bar */}
      <div className="flex h-4 rounded-full overflow-hidden gap-0.5">
        {data.filter(d => d.pct > 0).map(d => (
          <div
            key={d.method}
            style={{ width: `${d.pct}%`, background: PAYMENT_COLORS[d.method] }}
          />
        ))}
      </div>

      {/* Legend rows */}
      <div className="space-y-2 pt-1">
        {data.map(d => (
          <div key={d.method} className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span
                className="inline-block h-3 w-3 rounded-full"
                style={{ background: PAYMENT_COLORS[d.method] }}
              />
              <span className="text-sm text-foreground">{PAYMENT_LABELS[d.method]}</span>
            </div>
            <div className="text-right">
              <span className="text-sm font-semibold">฿{d.amount.toLocaleString()}</span>
              <span className="text-xs text-muted-foreground ml-2">{d.pct}%</span>
            </div>
          </div>
        ))}
      </div>

      <div className="flex justify-between items-center pt-1 border-t text-sm">
        <span className="text-muted-foreground">รวม</span>
        <span className="font-bold">฿{total.toLocaleString()}</span>
      </div>
    </Card>
  )
}

/* ─── supplier table ─────────────────────────────────────────────────── */
function SupplierTable({ expenses }) {
  const data = useMemo(() => buildSupplierData(expenses), [expenses])

  if (!data.length) return (
    <Card title="ยอดต่อ Supplier">
      <p className="text-center text-sm text-muted-foreground py-8">ไม่มีข้อมูล</p>
    </Card>
  )

  return (
    <Card title="ยอดต่อ Supplier">
      <div className="space-y-2">
        {data.slice(0, 10).map((s, i) => (
          <div key={i} className="flex items-center gap-2">
            {/* rank */}
            <span className="text-xs text-muted-foreground w-4 shrink-0 text-right">{i + 1}</span>
            {/* icon */}
            <span className="text-base shrink-0">{CHANNEL_META[s.channel]?.icon ?? '🏭'}</span>
            {/* name */}
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium truncate">{s.name}</p>
              <p className="text-xs text-muted-foreground">{s.count} ครั้ง</p>
            </div>
            {/* amount */}
            <span className="text-sm font-semibold shrink-0">฿{s.total.toLocaleString()}</span>
          </div>
        ))}
      </div>
    </Card>
  )
}

/* ─── main export ────────────────────────────────────────────────────── */
export function BusinessCharts({ householdExpenses, businessExpenses }) {
  const [period, setPeriod] = useState('curr')

  const ym = period === 'curr' ? currentYM()
           : period === 'prev' ? monthAgoYM(1)
           : null

  const filteredBusiness = useMemo(() => {
    if (!ym) return businessExpenses
    return businessExpenses.filter(e => e.expense_date.startsWith(ym))
  }, [businessExpenses, period, ym])

  const filteredHousehold = useMemo(() => {
    if (!ym) return householdExpenses
    return householdExpenses.filter(e => e.expense_date.startsWith(ym))
  }, [householdExpenses, period, ym])

  return (
    <div className="space-y-4">
      <PeriodTabs value={period} onChange={setPeriod} />
      <ChannelBarChart expenses={filteredBusiness} />
      <SupplierTable expenses={filteredBusiness} />
      <PaymentBreakdown householdExpenses={filteredHousehold} businessExpenses={filteredBusiness} />
    </div>
  )
}
