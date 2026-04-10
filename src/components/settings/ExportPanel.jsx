/**
 * ExportPanel — shown only on screens ≥ 768px (md breakpoint).
 * Lets the user pick a date range and export household, business, or a
 * full monthly report as .xlsx.
 */
import { useState } from 'react'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/context/AuthContext'
import { useToast } from '@/context/ToastContext'
import { exportHousehold, exportBusiness, exportFullReport } from '@/lib/exportXlsx'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Loader2, Download, FileSpreadsheet, FileText } from 'lucide-react'

/* ─── helpers ─────────────────────────────────────────────────────────── */

/** First day of current month as YYYY-MM-DD */
function monthStart() {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-01`
}
/** Today as YYYY-MM-DD */
function today() {
  return new Date().toISOString().slice(0, 10)
}

/* ─── export option card ─────────────────────────────────────────────── */
function ExportOption({ icon: Icon, color, title, description, loading, onExport }) {
  return (
    <div className="flex items-center justify-between gap-4 rounded-xl border bg-white p-4">
      <div className="flex items-center gap-3 min-w-0">
        <div className={`h-10 w-10 rounded-xl flex items-center justify-center shrink-0 ${color}`}>
          <Icon className="h-5 w-5" />
        </div>
        <div className="min-w-0">
          <p className="text-sm font-semibold">{title}</p>
          <p className="text-xs text-muted-foreground">{description}</p>
        </div>
      </div>
      <Button
        size="sm"
        variant="outline"
        onClick={onExport}
        disabled={loading}
        className="shrink-0"
      >
        {loading
          ? <Loader2 className="h-4 w-4 animate-spin" />
          : <><Download className="h-3.5 w-3.5 mr-1" />Export</>
        }
      </Button>
    </div>
  )
}

/* ─── main component ─────────────────────────────────────────────────── */
export function ExportPanel() {
  const { user }   = useAuth()
  const { toast }  = useToast()
  const [from, setFrom]   = useState(monthStart)
  const [to,   setTo]     = useState(today)
  const [busy, setBusy]   = useState(null) // 'household' | 'business' | 'full'

  async function fetchHousehold() {
    const { data, error } = await supabase
      .from('household_expenses')
      .select('expense_date, amount, payment_method, note, categories(name)')
      .eq('user_id', user.id)
      .gte('expense_date', from)
      .lte('expense_date', to)
      .order('expense_date')
    if (error) throw error
    return data ?? []
  }

  async function fetchBusiness() {
    const { data, error } = await supabase
      .from('business_expenses')
      .select('expense_date, total_amount, channel, payment_method, payment_status, receipt_number, note, item_name, qty, unit_price, suppliers(name)')
      .eq('user_id', user.id)
      .gte('expense_date', from)
      .lte('expense_date', to)
      .order('expense_date')
    if (error) throw error
    return data ?? []
  }

  async function run(type) {
    if (from > to) {
      toast({ message: 'วันที่เริ่มต้นต้องไม่มากกว่าวันที่สิ้นสุด', type: 'error' })
      return
    }
    setBusy(type)
    try {
      if (type === 'household') {
        const data = await fetchHousehold()
        if (!data.length) { toast({ message: 'ไม่พบข้อมูลในช่วงวันที่นี้', type: 'info' }); return }
        exportHousehold(data, from, to)
        toast({ message: `ส่งออก ${data.length} รายการแล้ว`, type: 'success' })
      } else if (type === 'business') {
        const data = await fetchBusiness()
        if (!data.length) { toast({ message: 'ไม่พบข้อมูลในช่วงวันที่นี้', type: 'info' }); return }
        exportBusiness(data, from, to)
        toast({ message: `ส่งออก ${data.length} รายการแล้ว`, type: 'success' })
      } else {
        const [hData, bData] = await Promise.all([fetchHousehold(), fetchBusiness()])
        if (!hData.length && !bData.length) { toast({ message: 'ไม่พบข้อมูลในช่วงวันที่นี้', type: 'info' }); return }
        exportFullReport(hData, bData, from, to)
        toast({ message: `ส่งออก ${hData.length + bData.length} รายการแล้ว`, type: 'success' })
      }
    } catch (err) {
      toast({ message: err.message, type: 'error' })
    } finally {
      setBusy(null)
    }
  }

  return (
    /* hidden on mobile, visible from md breakpoint */
    <div className="hidden md:block space-y-4">
      {/* Date range */}
      <div className="flex items-end gap-3">
        <div className="space-y-1 flex-1">
          <label className="text-xs font-medium text-muted-foreground">วันที่เริ่มต้น</label>
          <Input type="date" value={from} onChange={e => setFrom(e.target.value)} className="h-10" />
        </div>
        <span className="text-muted-foreground pb-2">—</span>
        <div className="space-y-1 flex-1">
          <label className="text-xs font-medium text-muted-foreground">วันที่สิ้นสุด</label>
          <Input type="date" value={to} onChange={e => setTo(e.target.value)} className="h-10" />
        </div>
      </div>

      {/* Export options */}
      <div className="space-y-2">
        <ExportOption
          icon={FileSpreadsheet}
          color="bg-blue-100 text-blue-600"
          title="ครัวเรือน"
          description="วันที่ · หมวดหมู่ · จำนวนเงิน · วิธีจ่าย · โน้ต"
          loading={busy === 'household'}
          onExport={() => run('household')}
        />
        <ExportOption
          icon={FileSpreadsheet}
          color="bg-violet-100 text-violet-600"
          title="ธุรกิจ"
          description="วันที่ · supplier · channel · รายการ · ราคา · สถานะ · ใบเสร็จ"
          loading={busy === 'business'}
          onExport={() => run('business')}
        />
        <ExportOption
          icon={FileText}
          color="bg-emerald-100 text-emerald-600"
          title="รายงานเต็ม (2 sheets)"
          description="ครัวเรือน + ธุรกิจ ในไฟล์ Excel เดียวกัน"
          loading={busy === 'full'}
          onExport={() => run('full')}
        />
      </div>
    </div>
  )
}
