/**
 * DataManagement — delete expense records by date range.
 * Shows a confirmation dialog with the exact count before deleting.
 */
import { useState } from 'react'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/context/AuthContext'
import { useToast } from '@/context/ToastContext'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { AlertTriangle, Trash2, Loader2 } from 'lucide-react'

const TYPE_OPTIONS = [
  { value: 'household', label: 'ครัวเรือน' },
  { value: 'business',  label: 'ธุรกิจ' },
  { value: 'both',      label: 'ทั้งหมด' },
]

export function DataManagement() {
  const { user }  = useAuth()
  const { toast } = useToast()

  const [before,   setBefore]   = useState('')
  const [type,     setType]     = useState('household')
  const [counting, setCounting] = useState(false)
  const [counts,   setCounts]   = useState(null)   // { household: N, business: N }
  const [confirm,  setConfirm]  = useState(false)
  const [deleting, setDeleting] = useState(false)

  async function handlePreview() {
    if (!before) {
      toast({ message: 'กรุณาระบุวันที่', type: 'error' })
      return
    }
    setCounting(true)
    try {
      const uid = user.id
      const results = { household: 0, business: 0 }

      if (type !== 'business') {
        const { count } = await supabase
          .from('household_expenses')
          .select('id', { count: 'exact', head: true })
          .eq('user_id', uid)
          .lt('expense_date', before)
        results.household = count ?? 0
      }
      if (type !== 'household') {
        const { count } = await supabase
          .from('business_expenses')
          .select('id', { count: 'exact', head: true })
          .eq('user_id', uid)
          .lt('expense_date', before)
        results.business = count ?? 0
      }

      const total = results.household + results.business
      if (total === 0) {
        toast({ message: 'ไม่พบข้อมูลก่อนวันที่ที่ระบุ', type: 'info' })
        return
      }

      setCounts(results)
      setConfirm(true)
    } catch (err) {
      toast({ message: err.message, type: 'error' })
    } finally {
      setCounting(false)
    }
  }

  async function handleDelete() {
    setDeleting(true)
    try {
      const uid = user.id
      const errors = []

      if (type !== 'business') {
        const { error } = await supabase
          .from('household_expenses')
          .delete()
          .eq('user_id', uid)
          .lt('expense_date', before)
        if (error) errors.push(error.message)
      }
      if (type !== 'household') {
        const { error } = await supabase
          .from('business_expenses')
          .delete()
          .eq('user_id', uid)
          .lt('expense_date', before)
        if (error) errors.push(error.message)
      }

      if (errors.length) {
        toast({ message: errors.join('; '), type: 'error' })
      } else {
        const total = (counts?.household ?? 0) + (counts?.business ?? 0)
        toast({ message: `ลบ ${total} รายการแล้ว`, type: 'success' })
        setConfirm(false)
        setBefore('')
        setCounts(null)
      }
    } catch (err) {
      toast({ message: err.message, type: 'error' })
    } finally {
      setDeleting(false)
    }
  }

  const totalToDelete = (counts?.household ?? 0) + (counts?.business ?? 0)

  return (
    <div className="space-y-4">
      {/* Warning banner */}
      <div className="flex gap-2.5 rounded-xl bg-red-50 border border-red-200 p-3">
        <AlertTriangle className="h-4 w-4 text-red-500 mt-0.5 shrink-0" />
        <p className="text-xs text-red-700 leading-relaxed">
          การลบข้อมูลไม่สามารถยกเลิกได้ ข้อมูลจะหายไปถาวร กรุณาส่งออก Excel สำรองก่อนลบ
        </p>
      </div>

      {/* Controls */}
      <div className="space-y-3">
        {/* Type selector */}
        <div>
          <label className="text-xs font-medium text-muted-foreground block mb-1.5">ประเภทข้อมูล</label>
          <div className="flex gap-2">
            {TYPE_OPTIONS.map(o => (
              <button
                key={o.value}
                onClick={() => setType(o.value)}
                className={`flex-1 py-2 text-sm font-medium rounded-lg border transition-colors ${
                  type === o.value
                    ? 'border-red-400 bg-red-50 text-red-700'
                    : 'border-gray-200 bg-white text-muted-foreground'
                }`}
              >
                {o.label}
              </button>
            ))}
          </div>
        </div>

        {/* Date picker */}
        <div>
          <label className="text-xs font-medium text-muted-foreground block mb-1.5">
            ลบข้อมูลก่อนวันที่ (ไม่รวมวันนี้)
          </label>
          <Input
            type="date"
            value={before}
            onChange={e => setBefore(e.target.value)}
            max={new Date().toISOString().slice(0, 10)}
            className="h-10"
          />
        </div>
      </div>

      <Button
        variant="outline"
        className="w-full h-11 border-red-300 text-red-600 hover:bg-red-50"
        onClick={handlePreview}
        disabled={counting || !before}
      >
        {counting
          ? <Loader2 className="h-4 w-4 animate-spin mr-2" />
          : <Trash2 className="h-4 w-4 mr-2" />
        }
        ตรวจสอบรายการที่จะลบ
      </Button>

      {/* Confirmation dialog */}
      <Dialog open={confirm} onOpenChange={v => { if (!deleting) setConfirm(v) }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="text-red-600 flex items-center gap-2">
              <AlertTriangle className="h-5 w-5" /> ยืนยันการลบข้อมูล
            </DialogTitle>
          </DialogHeader>
          <div className="px-6 pb-6 space-y-4">
            {/* Summary */}
            <div className="rounded-xl bg-red-50 border border-red-200 p-4 space-y-2">
              <p className="text-sm font-semibold text-red-800">
                กำลังจะลบข้อมูลทั้งหมด <span className="text-xl">{totalToDelete}</span> รายการ
              </p>
              <p className="text-xs text-red-700">ก่อนวันที่ {before}</p>
              {counts && (
                <div className="flex gap-4 text-xs text-red-700">
                  {type !== 'business' && <span>ครัวเรือน: {counts.household} รายการ</span>}
                  {type !== 'household' && <span>ธุรกิจ: {counts.business} รายการ</span>}
                </div>
              )}
            </div>

            <p className="text-sm text-muted-foreground">
              ข้อมูลที่ลบแล้ว <strong className="text-foreground">ไม่สามารถกู้คืนได้</strong> คุณแน่ใจหรือไม่?
            </p>

            <div className="grid grid-cols-2 gap-3">
              <Button
                variant="outline"
                className="h-12"
                onClick={() => setConfirm(false)}
                disabled={deleting}
              >
                ยกเลิก
              </Button>
              <Button
                className="h-12 bg-red-600 hover:bg-red-700 text-white"
                onClick={handleDelete}
                disabled={deleting}
              >
                {deleting
                  ? <Loader2 className="h-4 w-4 animate-spin" />
                  : <><Trash2 className="h-4 w-4 mr-1" /> ลบถาวร</>
                }
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}
