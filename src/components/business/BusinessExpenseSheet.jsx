import { useEffect, useRef, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/context/AuthContext'
import { useToast } from '@/context/ToastContext'
import { useRawMaterials } from '@/hooks/useRawMaterials'
import { cn, formatCurrency, todayISO } from '@/lib/utils'
import { Dialog, DialogContent } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { ChannelPicker, normaliseChannel } from './ChannelPicker'
import { SupplierSearch } from './SupplierSearch'
import { RawMaterialSearch } from './RawMaterialSearch'
import { Loader2, Check } from 'lucide-react'

const PAYMENT_OPTIONS = [
  { value: 'transfer',    label: 'โอนเงิน',    emoji: '📱' },
  { value: 'cash',        label: 'เงินสด',     emoji: '💵' },
  { value: 'credit_card', label: 'บัตรเครดิต', emoji: '💳' },
]
const STATUS_OPTIONS = [
  { value: 'pending', label: 'รอชำระ',  emoji: '⏳' },
  { value: 'paid',    label: 'จ่ายแล้ว', emoji: '✅' },
]

const EMPTY = {
  supplier_id:      null,
  channel:          'supplier',
  item_name:        '',
  raw_material_id:  null,
  quantity:         '1',
  unit_price:       '',
  payment_method:   'transfer',
  payment_status:   'pending',
  tracking_number:  '',
  note:             '',
  expense_date:     todayISO(),
}

export function BusinessExpenseSheet({
  open, onOpenChange,
  suppliers = [],
  editExpense = null,
  onSaved,
  onOptimisticAdd,
  onOptimisticReplace,
  onOptimisticRemove,
}) {
  const { user }  = useAuth()
  const { toast } = useToast()
  const { materials, autoSave } = useRawMaterials()
  const [form,   setForm]   = useState(EMPTY)
  const [saving, setSaving] = useState(false)
  const isEdit   = !!editExpense

  // Populate form on open
  useEffect(() => {
    if (!open) return
    if (editExpense) {
      setForm({
        supplier_id:      editExpense.supplier_id ?? null,
        channel:          normaliseChannel(editExpense.channel ?? 'supplier'),
        item_name:        editExpense.item_name ?? '',
        raw_material_id:  editExpense.raw_material_id ?? null,
        quantity:         String(editExpense.quantity ?? 1),
        unit_price:       String(editExpense.unit_price ?? ''),
        payment_method:   editExpense.payment_method ?? 'transfer',
        payment_status:   editExpense.payment_status ?? 'pending',
        tracking_number:  editExpense.tracking_number ?? editExpense.receipt_number ?? '',
        note:             editExpense.note ?? '',
        expense_date:     editExpense.expense_date,
      })
    } else {
      setForm({ ...EMPTY, expense_date: todayISO() })
    }
  }, [open, editExpense])

  function setField(k, v) { setForm(f => ({ ...f, [k]: v })) }

  function handleSupplierSelect(supplier) {
    if (supplier) {
      setField('supplier_id', supplier.id)
      // Auto-set channel from supplier, normalise legacy values
      setField('channel', normaliseChannel(supplier.channel))
    } else {
      setField('supplier_id', null)
    }
  }

  function handleMaterialSelect({ id, name, default_price }) {
    setField('item_name', name ?? '')
    setField('raw_material_id', id ?? null)
    // Auto-fill price only if field is empty
    if (default_price != null && default_price > 0 && !form.unit_price) {
      setField('unit_price', String(default_price))
    }
  }

  async function handleMaterialAutoSave(name) {
    return await autoSave(name)
  }

  const qty   = Number(form.quantity)   || 0
  const price = Number(form.unit_price) || 0
  const total = qty * price

  function isValid() {
    return form.item_name.trim() && qty > 0 && price > 0
  }

  async function handleSave() {
    if (!isValid()) {
      toast({ message: 'กรุณาระบุชื่อวัตถุดิบ, จำนวน และราคา', type: 'error' })
      return
    }
    setSaving(true)

    const payload = {
      user_id:         user.id,
      supplier_id:     form.supplier_id,
      channel:         form.channel,
      item_name:       form.item_name.trim(),
      quantity:        qty,
      unit_price:      price,
      total_amount:    total,
      payment_method:  form.payment_method,
      payment_status:  form.payment_status,
      receipt_number:  form.tracking_number.trim() || null,
      note:            form.note.trim() || null,
      expense_date:    form.expense_date,
    }

    if (isEdit) {
      const { data, error } = await supabase
        .from('business_expenses')
        .update(payload)
        .eq('id', editExpense.id)
        .select('*, suppliers(id, name, channel, phone)')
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
      const tempId    = `temp_${Date.now()}`
      const supplier  = suppliers.find(s => s.id === form.supplier_id) ?? null
      const optimistic = {
        id: tempId,
        ...payload,
        suppliers: supplier ? { id: supplier.id, name: supplier.name, channel: supplier.channel } : null,
        _optimistic: true,
      }
      onOptimisticAdd?.(optimistic)
      onOpenChange(false)
      setSaving(false)

      const { data, error } = await supabase
        .from('business_expenses')
        .insert(payload)
        .select('*, suppliers(id, name, channel, phone)')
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

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <div className="px-5 pt-1 pb-6 space-y-4">

          {/* ── Raw material / item name ─────────────────────── */}
          <div className="space-y-1.5">
            <label className="text-sm font-medium">วัตถุดิบ / รายการ *</label>
            <RawMaterialSearch
              materials={materials}
              selectedName={form.item_name}
              onSelect={handleMaterialSelect}
              onAutoSave={handleMaterialAutoSave}
            />
          </div>

          {/* ── Qty × Price ───────────────────────────────────── */}
          <div className="space-y-1.5">
            <label className="text-sm font-medium">จำนวน × ราคา/หน่วย *</label>
            <div className="grid grid-cols-2 gap-2">
              <Input
                type="number"
                inputMode="numeric"
                min="0"
                step="1"
                placeholder="จำนวน"
                value={form.quantity}
                onChange={e => setField('quantity', e.target.value)}
                className="h-12 text-base"
              />
              <Input
                type="number"
                inputMode="numeric"
                min="0"
                step="1"
                placeholder="ราคา (฿)"
                value={form.unit_price}
                onChange={e => setField('unit_price', e.target.value)}
                className="h-12 text-base"
              />
            </div>
            {total > 0 && (
              <div className="flex items-center justify-between bg-primary/5 rounded-xl px-4 py-2.5">
                <span className="text-sm text-muted-foreground">รวม</span>
                <span className="text-lg font-bold text-primary">{formatCurrency(total)}</span>
              </div>
            )}
          </div>

          {/* ── Supplier ──────────────────────────────────────── */}
          <div className="space-y-1.5">
            <label className="text-sm font-medium">Supplier</label>
            <SupplierSearch
              suppliers={suppliers}
              supplierId={form.supplier_id}
              onSelect={handleSupplierSelect}
            />
          </div>

          {/* ── Channel ───────────────────────────────────────── */}
          <div className="space-y-1.5">
            <label className="text-sm font-medium">ช่องทาง *</label>
            <ChannelPicker value={form.channel} onChange={v => setField('channel', v)} />
          </div>

          {/* ── Payment method ────────────────────────────────── */}
          <div className="space-y-1.5">
            <label className="text-sm font-medium">ช่องทางชำระ</label>
            <div className="grid grid-cols-3 gap-2">
              {PAYMENT_OPTIONS.map(opt => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setField('payment_method', opt.value)}
                  className={cn(
                    'flex flex-col items-center justify-center gap-1 rounded-xl border-2 py-2.5',
                    'min-h-[60px] transition-all active:scale-95',
                    form.payment_method === opt.value
                      ? 'border-primary bg-primary/5 text-primary'
                      : 'border-border text-muted-foreground',
                  )}
                >
                  <span className="text-xl leading-none">{opt.emoji}</span>
                  <span className="text-xs font-semibold">{opt.label}</span>
                </button>
              ))}
            </div>
          </div>

          {/* ── Payment status ────────────────────────────────── */}
          <div className="space-y-1.5">
            <label className="text-sm font-medium">สถานะการชำระ</label>
            <div className="grid grid-cols-2 gap-2">
              {STATUS_OPTIONS.map(opt => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setField('payment_status', opt.value)}
                  className={cn(
                    'flex items-center justify-center gap-2 rounded-xl border-2 py-3',
                    'min-h-[52px] text-sm font-semibold transition-all active:scale-95',
                    form.payment_status === opt.value
                      ? opt.value === 'paid'
                        ? 'border-green-500 bg-green-50 text-green-700'
                        : 'border-amber-500 bg-amber-50 text-amber-700'
                      : 'border-border text-muted-foreground',
                  )}
                >
                  <span className="text-lg">{opt.emoji}</span>
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* ── Date + Tracking ───────────────────────────────── */}
          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-1">
              <label className="text-sm font-medium">วันที่</label>
              <Input
                type="date"
                value={form.expense_date}
                onChange={e => setField('expense_date', e.target.value)}
                className="h-12 text-base"
              />
            </div>
            <div className="space-y-1">
              <label className="text-sm font-medium">Tracking number <span className="text-muted-foreground font-normal">(optional)</span></label>
              <Input
                placeholder="เช่น TH1234567890"
                value={form.tracking_number}
                onChange={e => setField('tracking_number', e.target.value)}
                className="h-12 text-base"
              />
            </div>
          </div>

          {/* ── Note ──────────────────────────────────────────── */}
          <div className="space-y-1">
            <label className="text-sm font-medium">โน้ต</label>
            <Input
              placeholder="ระบุเพิ่มเติม..."
              value={form.note}
              onChange={e => setField('note', e.target.value)}
              className="h-12 text-base"
            />
          </div>

          {/* ── Save ──────────────────────────────────────────── */}
          <Button
            className="w-full h-14 text-base font-semibold rounded-xl"
            onClick={handleSave}
            disabled={saving || !isValid()}
          >
            {saving
              ? <Loader2 className="h-5 w-5 animate-spin" />
              : <><Check className="h-5 w-5 mr-1" /> {isEdit ? 'บันทึกการแก้ไข' : 'เพิ่มรายการ'}</>
            }
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
