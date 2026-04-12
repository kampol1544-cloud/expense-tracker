import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/context/AuthContext'
import { useToast } from '@/context/ToastContext'
import { formatCurrency } from '@/lib/utils'
import { ExportPanel } from '@/components/settings/ExportPanel'
import { DataManagement } from '@/components/settings/DataManagement'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { APP_VERSION, VERSION_DATE, CHANGELOG } from '@/lib/version'
import {
  Loader2, Save, Tag, Users, Package, Download, Trash2,
  ChevronRight, LogOut, CircleUser, Info,
} from 'lucide-react'

/* ─── section wrapper ────────────────────────────────────────────────── */
function Section({ title, children }) {
  return (
    <div className="space-y-3">
      <h2 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider px-1">{title}</h2>
      <div className="bg-white rounded-2xl shadow-sm overflow-hidden">
        {children}
      </div>
    </div>
  )
}

/* ─── row link ───────────────────────────────────────────────────────── */
function RowLink({ to, icon: Icon, iconBg, label, sub }) {
  return (
    <Link to={to} className="flex items-center gap-3 p-4 hover:bg-gray-50 active:bg-gray-100 transition-colors">
      <div className={`h-9 w-9 rounded-xl flex items-center justify-center shrink-0 ${iconBg}`}>
        <Icon className="h-4 w-4" />
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium">{label}</p>
        {sub && <p className="text-xs text-muted-foreground">{sub}</p>}
      </div>
      <ChevronRight className="h-4 w-4 text-muted-foreground shrink-0" />
    </Link>
  )
}

/* ─── budget section ─────────────────────────────────────────────────── */
function BudgetSection({ user, toast }) {
  const [monthlyBudget, setMonthlyBudget] = useState('')
  const [foodBudget,    setFoodBudget]    = useState('')
  const [currentMonthly, setCurrentMonthly] = useState(null)
  const [currentFood,    setCurrentFood]    = useState(null)
  const [loading,        setLoading]        = useState(true)
  const [saving,         setSaving]         = useState(false)

  useEffect(() => {
    if (!user) return
    supabase
      .from('budgets')
      .select('monthly_budget, food_budget')
      .eq('user_id', user.id)
      .maybeSingle()
      .then(({ data }) => {
        if (data) {
          if (data.monthly_budget !== null) {
            setCurrentMonthly(data.monthly_budget)
            setMonthlyBudget(String(data.monthly_budget))
          }
          if (data.food_budget !== null) {
            setCurrentFood(data.food_budget)
            setFoodBudget(String(data.food_budget))
          }
        }
        setLoading(false)
      })
  }, [user])

  async function handleSave(e) {
    e.preventDefault()
    const monthly = Number(monthlyBudget)
    const food    = foodBudget !== '' ? Number(foodBudget) : null
    if (!monthlyBudget || monthly <= 0) {
      toast({ message: 'กรุณาระบุงบประมาณครัวเรือนที่ถูกต้อง', type: 'error' })
      return
    }
    if (food !== null && food <= 0) {
      toast({ message: 'งบอาหารต้องมากกว่า 0', type: 'error' })
      return
    }
    setSaving(true)
    const { error } = await supabase
      .from('budgets')
      .upsert(
        { user_id: user.id, monthly_budget: monthly, food_budget: food, updated_at: new Date().toISOString() },
        { onConflict: 'user_id' }
      )
    setSaving(false)
    if (error) {
      toast({ message: error.message, type: 'error' })
    } else {
      setCurrentMonthly(monthly)
      setCurrentFood(food)
      toast({ message: 'บันทึกงบประมาณแล้ว ✓', type: 'success' })
    }
  }

  return (
    <div className="p-4 space-y-4">
      {loading ? (
        <div className="h-10 rounded-lg bg-gray-100 animate-pulse" />
      ) : (
        <form onSubmit={handleSave} className="space-y-4">
          {/* Monthly household budget */}
          <div className="space-y-1.5">
            <label className="text-sm font-medium">🏠 งบประมาณครัวเรือน / เดือน</label>
            {currentMonthly !== null && (
              <p className="text-xs text-muted-foreground">
                ปัจจุบัน: <strong className="text-foreground">{formatCurrency(currentMonthly)}</strong>
              </p>
            )}
            <div className="flex gap-2">
              <Input
                type="number"
                inputMode="decimal"
                min="0"
                step="1"
                placeholder="เช่น 15000"
                value={monthlyBudget}
                onChange={e => setMonthlyBudget(e.target.value)}
                className="h-11 flex-1"
              />
              <span className="flex items-center text-sm text-muted-foreground shrink-0">฿/เดือน</span>
            </div>
          </div>

          {/* Food sub-budget (daily) */}
          <div className="space-y-1.5">
            <label className="text-sm font-medium">🍚 งบอาหาร / วัน <span className="text-muted-foreground font-normal">(ไม่บังคับ)</span></label>
            {currentFood !== null && (
              <p className="text-xs text-muted-foreground">
                ปัจจุบัน: <strong className="text-foreground">{formatCurrency(currentFood)}</strong>
              </p>
            )}
            <div className="flex gap-2">
              <Input
                type="number"
                inputMode="decimal"
                min="0"
                step="1"
                placeholder="เช่น 200"
                value={foodBudget}
                onChange={e => setFoodBudget(e.target.value)}
                className="h-11 flex-1"
              />
              <span className="flex items-center text-sm text-muted-foreground shrink-0">฿/วัน</span>
            </div>
            <p className="text-xs text-muted-foreground">ล้างค่าเพื่อไม่แสดง widget บน Dashboard</p>
          </div>

          <Button type="submit" className="w-full h-11" disabled={saving}>
            {saving
              ? <Loader2 className="h-4 w-4 animate-spin" />
              : <><Save className="h-4 w-4 mr-1" />บันทึก</>
            }
          </Button>
        </form>
      )}
    </div>
  )
}

/* ─── collapsible section body ───────────────────────────────────────── */
function CollapseRow({ icon: Icon, iconBg, label, sub, children }) {
  const [open, setOpen] = useState(false)
  return (
    <div>
      <button
        onClick={() => setOpen(v => !v)}
        className="w-full flex items-center gap-3 p-4 hover:bg-gray-50 active:bg-gray-100 transition-colors text-left"
      >
        <div className={`h-9 w-9 rounded-xl flex items-center justify-center shrink-0 ${iconBg}`}>
          <Icon className="h-4 w-4" />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-medium">{label}</p>
          {sub && <p className="text-xs text-muted-foreground">{sub}</p>}
        </div>
        <ChevronRight className={`h-4 w-4 text-muted-foreground shrink-0 transition-transform ${open ? 'rotate-90' : ''}`} />
      </button>
      {open && (
        <div className="px-4 pb-4 border-t bg-gray-50">
          <div className="pt-4">{children}</div>
        </div>
      )}
    </div>
  )
}

/* ─── page ───────────────────────────────────────────────────────────── */
export function SettingsPage() {
  const { user, signOut } = useAuth()
  const { toast }         = useToast()

  return (
    <div className="pb-28 min-h-dvh bg-gray-50">

      {/* Header */}
      <div className="bg-white border-b px-4 pt-5 pb-4">
        <h1 className="text-2xl font-bold">ตั้งค่า</h1>
      </div>

      <div className="px-4 py-4 space-y-6 max-w-2xl mx-auto">

        {/* ── Account ─────────────────────────────────────────── */}
        <Section title="บัญชีผู้ใช้">
          <div className="flex items-center gap-3 p-4">
            <div className="h-12 w-12 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
              <CircleUser className="h-6 w-6 text-primary" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold truncate">{user?.email}</p>
              <p className="text-xs text-muted-foreground">Magic link login</p>
            </div>
          </div>
          <div className="border-t">
            <button
              onClick={signOut}
              className="w-full flex items-center gap-3 p-4 text-red-600 hover:bg-red-50 transition-colors"
            >
              <div className="h-9 w-9 rounded-xl bg-red-100 flex items-center justify-center shrink-0">
                <LogOut className="h-4 w-4" />
              </div>
              <span className="text-sm font-medium">ออกจากระบบ</span>
            </button>
          </div>
        </Section>

        {/* ── Budget ──────────────────────────────────────────── */}
        <Section title="งบประมาณ">
          <BudgetSection user={user} toast={toast} />
        </Section>

        {/* ── Manage ──────────────────────────────────────────── */}
        <Section title="จัดการข้อมูล">
          <RowLink
            to="/categories"
            icon={Tag}
            iconBg="bg-blue-100 text-blue-600"
            label="หมวดหมู่ครัวเรือน"
            sub="เพิ่ม แก้ไข ลบหมวดหมู่"
          />
          <div className="border-t" />
          <RowLink
            to="/suppliers"
            icon={Users}
            iconBg="bg-violet-100 text-violet-600"
            label="Suppliers"
            sub="รายชื่อ supplier สำหรับธุรกิจ"
          />
          <div className="border-t" />
          <RowLink
            to="/raw-materials"
            icon={Package}
            iconBg="bg-emerald-100 text-emerald-600"
            label="วัตถุดิบ"
            sub="ราคา default, ประวัติราคา 3 ครั้งล่าสุด"
          />
        </Section>

        {/* ── Export (desktop only) ────────────────────────────── */}
        <div className="hidden md:block">
          <Section title="ส่งออกข้อมูล (Excel)">
            <div className="p-4">
              <ExportPanel />
            </div>
          </Section>
        </div>

        {/* Mobile notice for export */}
        <div className="md:hidden">
          <Section title="ส่งออกข้อมูล (Excel)">
            <div className="p-4 flex items-center gap-3">
              <div className="h-9 w-9 rounded-xl bg-emerald-100 text-emerald-600 flex items-center justify-center shrink-0">
                <Download className="h-4 w-4" />
              </div>
              <p className="text-sm text-muted-foreground">
                ฟีเจอร์ส่งออก Excel ใช้งานได้บนหน้าจอขนาด ≥ 768px (แท็บเล็ต/คอมพิวเตอร์)
              </p>
            </div>
          </Section>
        </div>

        {/* ── Data deletion ────────────────────────────────────── */}
        <Section title="ลบข้อมูล">
          <CollapseRow
            icon={Trash2}
            iconBg="bg-red-100 text-red-600"
            label="ลบข้อมูลตามช่วงวันที่"
            sub="ลบรายจ่ายก่อนวันที่ที่กำหนด — ไม่สามารถยกเลิกได้"
          >
            <DataManagement />
          </CollapseRow>
        </Section>

        {/* ── Version & Changelog ──────────────────────────────── */}
        <Section title="เวอร์ชั่น">
          <div className="bg-white rounded-2xl shadow-sm divide-y">
            {/* Current version */}
            <div className="flex items-center gap-3 p-4">
              <div className="h-9 w-9 rounded-xl bg-indigo-100 text-indigo-600 flex items-center justify-center shrink-0">
                <Info className="h-4 w-4" />
              </div>
              <div>
                <p className="text-sm font-semibold">Expense Tracker v{APP_VERSION}</p>
                <p className="text-xs text-muted-foreground">อัปเดตล่าสุด {VERSION_DATE}</p>
              </div>
            </div>

            {/* Changelog */}
            {CHANGELOG.map((log, i) => (
              <div key={i} className="px-4 py-3 space-y-1.5">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold text-indigo-600 bg-indigo-50 px-2 py-0.5 rounded-full">
                    v{log.version}
                  </span>
                  <span className="text-xs text-muted-foreground">{log.date}</span>
                </div>
                <ul className="space-y-1">
                  {log.notes.map((note, j) => (
                    <li key={j} className="flex items-start gap-1.5 text-xs text-muted-foreground">
                      <span className="mt-0.5 text-indigo-400">•</span>
                      {note}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </Section>

      </div>
    </div>
  )
}
