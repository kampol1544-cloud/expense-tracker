import { useEffect, useRef, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/context/AuthContext'
import { useToast } from '@/context/ToastContext'
import { todayISO, startOfMonthISO, formatCurrency, cn } from '@/lib/utils'
import { Dialog, DialogContent } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { CategoryPicker } from './CategoryPicker'
import { Loader2, AlertTriangle } from 'lucide-react'

const PAYMENT_OPTIONS = [
  { value: 'transfer',    label: 'โอนเงิน',    emoji: '📱' },
  { value: 'cash',        label: 'เงินสด',     emoji: '💵' },
  { value: 'credit_card', label: 'บัตรเครดิต', emoji: '💳' },
]

const EMPTY = {
  category_id:    '',
  amount:         '',
  payment_method: 'transfer',
  note:           '',
  expense_date:   todayISO(),
}

/* ─── note autocomplete ───────────────────────────────────────────────── */
function NoteAutocomplete({ value, onChange, suggestions }) {
  const [open, setOpen] = useState(false)

  const filtered = suggestions.filter(s =>
    s.toLowerCase().includes(value.toLowerCase()) && s !== value
  )
  const showDropdown = open && filtered.length > 0

  return (
    <div className="relative">
      <Input
        placeholder="ระบุรายละเอียด เช่น ค่าไฟ, ค่าน้ำ..."
        value={value}
        onChange={e => { onChange(e.target.value); setOpen(true) }}
        onFocus={() => setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
        className="h-12 text-base"
      />
      {showDropdown && (
        <div className="absolute top-full left-0 right-0 z-50 bg-white border border-border rounded-xl shadow-lg mt-1 overflow-hidden max-h-40 overflow-y-auto">
          {filtered.map(s => (
            <button
              key={s}
              type="button"
              onMouseDown={() => { onChange(s); setOpen(false) }}
              className="w-full text-left px-4 py-2.5 text-sm hover:bg-gray-50 active:bg-gray-100 transition-colors"
            >
              {s}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

/* ─── duplicate warning banner ────────────────────────────────────────── */
function DuplicateWarning({ note, amount, date }) {
  const d = new Date(date + 'T00:00:00')
  const dateStr = d.toLocaleDateString('th-TH', { day: 'numeric', month: 'short' })
  return (
    <div className="flex items-start gap-2 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2.5 mt-2">
      <AlertTriangle className="h-4 w-4 text-amber-500 shrink-0 mt-0.5" />
      <p className="text-xs text-amber-800 leading-relaxed">
        มีรายการ <strong>"{note}"</strong> ในเดือนนี้แล้ว{' '}
        <strong>{formatCurrency(amount)}</strong> ({dateStr}) — กด บันทึก ถ้าต้องการเพิ่มซ้ำ
      </p>
    </div>
  )
}

/**
 * Bottom-sheet form for adding or editing a household expense.
 *
 * Optimistic UI flow (add):
 *   1. Sheet closes immediately
 *   2. onOptimisticAdd(tempItem) → parent adds placeholder row
 *   3. Supabase insert fires in background
 *   4. onOptimisticReplace(tempId, realRow) OR onOptimisticRemove(tempId) on error
 */
export function ExpenseSheet({
  open, onOpenChange,
  categories = [],
  editExpense = null,
  onSaved,             // (updatedRow) → called after successful edit
  onOptimisticAdd,     // (tempItem)
  onOptimisticReplace, // (tempId, realRow)
  onOptimisticRemove,  // (tempId)
}) {
  const { user }  = useAuth()
  const { toast } = useToast()
  const [form, setForm]               = useState(EMPTY)
  const [saving, setSaving]           = useState(false)
  const [noteSuggestions, setNoteSuggestions] = useState([])
  const [duplicate, setDuplicate]     = useState(null) // { amount, expense_date }
  const amountRef = useRef(null)

  const isEdit = !!editExpense

  /* ── populate form when sheet opens ────────────────────────────── */
  useEffect(() => {
    if (!open) return
    if (editExpense) {
      setForm({
        category_id:    editExpense.category_id ?? '',
        amount:         String(editExpense.amount),
        payment_method: editExpense.payment_method ?? 'cash',
        note:           editExpense.note ?? '',
        expense_date:   editExpense.expense_date,
      })
    } else {
      setForm({ ...EMPTY, expense_date: todayISO() })
    }
    setTimeout(() => amountRef.current?.focus(), 150)
  }, [open, editExpense])

  /* ── fetch note history when sheet opens ────────────────────────── */
  useEffect(() => {
    if (!open || !user) return
    supabase
      .from('household_expenses')
      .select('note')
      .eq('user_id', user.id)
      .not('note', 'is', null)
      .then(({ data }) => {
        const unique = [...new Set((data ?? []).map(r => r.note).filter(Boolean))].sort()
        setNoteSuggestions(unique)
      })
  }, [open, user])

  /* ── check for duplicate note in current month ───────────────────── */
  useEffect(() => {
    const trimmed = form.note.trim()
    if (!trimmed || !user) { setDuplicate(null); return }

    let cancelled = false
    supabase
      .from('household_expenses')
      .select('id, amount, expense_date')
      .eq('user_id', user.id)
      .eq('note', trimmed)
      .gte('expense_date', startOfMonthISO())
      .then(({ data }) => {
        if (cancelled) return
        // exclude the item being edited from the duplicate check
        const matches = (data ?? []).filter(r => r.id !== editExpense?.id)
        setDuplicate(matches.length > 0 ? matches[0] : null)
      })
    return () => { cancelled = true }
  }, [form.note, user, editExpense])

  function setField(key, val) {
    setForm(f => ({ ...f, [key]: val }))
  }

  function handleAmountChange(e) {
    const raw = e.target.value.replace(/[^0-9.]/g, '').replace(/(\..*)\./g, '$1')
    setField('amount', raw)
  }

  async function handleSave() {
    const amount = Number(form.amount)
    if (!amount || amount <= 0) {
      toast({ message: 'กรุณาระบุจำนวนเงิน', type: 'error' })
      return
    }

    setSaving(true)

    const payload = {
      user_id:        user.id,
      category_id:    form.category_id || null,
      amount,
      payment_method: form.payment_method,
      note:           form.note.trim() || null,
      expense_date:   form.expense_date,
    }

    if (isEdit) {
      /* ── EDIT ─────────────────────────────────────────── */
      const { data, error } = await supabase
        .from('household_expenses')
        .update(payload)
        .eq('id', editExpense.id)
        .select('*, categories(name, icon, color)')
        .single()

      setSaving(false)
      if (error) {
        toast({ message: error.message, type: 'error' })
      } else {
        onSaved?.(data)
        onOpenChange(false)
        toast({ message: 'อัปเดตแล้ว ✓', type: 'success' })
      }
    } else {
      /* ── ADD (optimistic) ─────────────────────────────── */
      const tempId     = `temp_${Date.now()}`
      const selectedCat = categories.find(c => c.id === form.category_id)
      const optimistic = {
        id: tempId,
        ...payload,
        categories: selectedCat
          ? { name: selectedCat.name, icon: selectedCat.icon, color: selectedCat.color }
          : null,
        _optimistic: true,
      }

      onOptimisticAdd?.(optimistic)
      onOpenChange(false)
      setSaving(false)

      const { data, error } = await supabase
        .from('household_expenses')
        .insert(payload)
        .select('*, categories(name, icon, color)')
        .single()

      if (error) {
        onOptimisticRemove?.(tempId)
        toast({ message: error.message, type: 'error' })
      } else {
        onOptimisticReplace?.(tempId, data)
        toast({ message: 'บันทึกแล้ว ✓', type: 'success' })
      }
    }
  }

  const amountNum = Number(form.amount)
  const canSave   = amountNum > 0

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <div className="px-5 pt-1 pb-6 space-y-5">

          {/* ── Amount display ─────────────────────────────── */}
          <div className="text-center pt-1">
            <p className="text-xs text-muted-foreground uppercase tracking-widest mb-1">
              {isEdit ? 'แก้ไขจำนวนเงิน' : 'จำนวนเงิน (฿)'}
            </p>
            <input
              ref={amountRef}
              type="text"
              inputMode="decimal"
              pattern="[0-9]*\.?[0-9]*"
              placeholder="0"
              value={form.amount}
              onChange={handleAmountChange}
              className="w-full text-center text-5xl font-bold text-foreground bg-transparent border-none outline-none focus:ring-0 py-1 placeholder:text-muted-foreground/25 caret-primary"
            />
            {amountNum > 0 && (
              <p className="text-sm text-muted-foreground">
                {formatCurrency(amountNum)}
              </p>
            )}
          </div>

          {/* ── Category grid ───────────────────────────────── */}
          {categories.length > 0 && (
            <div className="space-y-2">
              <p className="text-sm font-medium">หมวดหมู่</p>
              <CategoryPicker
                categories={categories}
                value={form.category_id}
                onChange={id => setField('category_id', id)}
              />
            </div>
          )}

          {/* ── Payment method ──────────────────────────────── */}
          <div className="space-y-2">
            <p className="text-sm font-medium">ช่องทางชำระ</p>
            <div className="grid grid-cols-3 gap-2">
              {PAYMENT_OPTIONS.map(opt => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setField('payment_method', opt.value)}
                  className={cn(
                    'flex flex-col items-center justify-center gap-1 rounded-xl py-3 border-2 transition-all active:scale-95',
                    'min-h-[64px]',
                    form.payment_method === opt.value
                      ? 'border-primary bg-primary/5 text-primary'
                      : 'border-border text-muted-foreground',
                  )}
                >
                  <span className="text-xl leading-none">{opt.emoji}</span>
                  <span className="text-xs font-semibold leading-none">{opt.label}</span>
                </button>
              ))}
            </div>
          </div>

          {/* ── Date ────────────────────────────────────────── */}
          <div className="space-y-1">
            <p className="text-sm font-medium">วันที่</p>
            <Input
              type="date"
              value={form.expense_date}
              onChange={e => setField('expense_date', e.target.value)}
              className="h-12 text-base"
            />
          </div>

          {/* ── Note with autocomplete + duplicate warning ──── */}
          <div className="space-y-1">
            <p className="text-sm font-medium">โน้ต / รายละเอียด</p>
            <NoteAutocomplete
              value={form.note}
              onChange={v => setField('note', v)}
              suggestions={noteSuggestions}
            />
            {duplicate && (
              <DuplicateWarning
                note={form.note.trim()}
                amount={duplicate.amount}
                date={duplicate.expense_date}
              />
            )}
          </div>

          {/* ── Save button ─────────────────────────────────── */}
          <Button
            className="w-full h-14 text-base font-semibold rounded-xl"
            onClick={handleSave}
            disabled={saving || !canSave}
          >
            {saving
              ? <Loader2 className="h-5 w-5 animate-spin" />
              : isEdit ? '💾  บันทึกการแก้ไข' : '✓  เพิ่มรายการ'
            }
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
