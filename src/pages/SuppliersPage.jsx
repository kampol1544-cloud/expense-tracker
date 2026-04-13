import { useState } from 'react'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/context/AuthContext'
import { useToast } from '@/context/ToastContext'
import { useSuppliers } from '@/hooks/useSuppliers'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { SwipeableItem } from '@/components/household/SwipeableItem'
import { ChannelPicker, ChannelBadge, CHANNEL_META } from '@/components/business/ChannelPicker'
import { Plus, Phone, CreditCard, Loader2, Check, Trash2, Copy, CheckCheck, Building2 } from 'lucide-react'

/* ─── thai banks ─────────────────────────────────────────────────────── */
const BANKS = [
  { code: 'BBL',   label: 'กรุงเทพ (BBL)' },
  { code: 'KBANK', label: 'กสิกรไทย (KBANK)' },
  { code: 'SCB',   label: 'ไทยพาณิชย์ (SCB)' },
  { code: 'KTB',   label: 'กรุงไทย (KTB)' },
  { code: 'BAY',   label: 'กรุงศรี (BAY)' },
  { code: 'GSB',   label: 'ออมสิน (GSB)' },
  { code: 'BAAC',  label: 'ธ.ก.ส. (BAAC)' },
  { code: 'OTHER', label: 'อื่นๆ' },
]

const PRESET_LABELS = new Set(BANKS.filter(b => b.code !== 'OTHER').map(b => b.label))

function bankCodeFromLabel(label) {
  if (!label) return ''
  const found = BANKS.find(b => b.code !== 'OTHER' && b.label === label)
  return found ? found.code : 'OTHER'
}

/* ─── bank picker ────────────────────────────────────────────────────── */
function BankPicker({ value, onChange }) {
  const selectedCode = bankCodeFromLabel(value)
  const isOther      = selectedCode === 'OTHER' && !!value

  return (
    <div className="space-y-2">
      <div className="grid grid-cols-2 gap-2">
        {BANKS.map(bank => {
          const active = bank.code === 'OTHER'
            ? isOther || (selectedCode === 'OTHER' && !value)
            : selectedCode === bank.code
          return (
            <button
              key={bank.code}
              type="button"
              onClick={() => {
                if (bank.code === 'OTHER') {
                  // clear preset, let user type custom
                  onChange(PRESET_LABELS.has(value) ? '' : value)
                } else {
                  onChange(bank.label)
                }
              }}
              className={cn(
                'flex items-center justify-center gap-1.5 rounded-xl py-2.5 px-3 border-2 text-sm font-medium transition-all active:scale-95',
                active
                  ? 'border-primary bg-primary/5 text-primary'
                  : 'border-border text-muted-foreground hover:bg-muted',
              )}
            >
              <Building2 className="h-3.5 w-3.5 shrink-0" />
              {bank.label}
            </button>
          )
        })}
      </div>
      {/* custom input shown when OTHER is selected */}
      {(selectedCode === 'OTHER' || (value && !PRESET_LABELS.has(value))) && (
        <Input
          placeholder="ระบุชื่อธนาคาร..."
          value={PRESET_LABELS.has(value) ? '' : value}
          onChange={e => onChange(e.target.value)}
          className="h-11 text-base"
          autoFocus
        />
      )}
    </div>
  )
}

const EMPTY_FORM = { name: '', channel: 'supplier', phone: '', bank_account: '', bank_name: '' }

/* ─── confirm delete dialog ──────────────────────────────────────────── */
function ConfirmDeleteDialog({ supplier, open, onConfirm, onCancel }) {
  return (
    <Dialog open={open} onOpenChange={onCancel}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>ลบ Supplier</DialogTitle>
        </DialogHeader>
        <div className="px-6 pb-6 space-y-4">
          <p className="text-sm text-muted-foreground">
            คุณต้องการลบ <strong className="text-foreground">{supplier?.name}</strong> ออกจากรายการ?
            <br />รายจ่ายที่เชื่อมกับ supplier นี้จะยังคงอยู่
          </p>
          <div className="grid grid-cols-2 gap-3">
            <Button variant="outline" className="h-12" onClick={onCancel}>ยกเลิก</Button>
            <Button
              className="h-12 bg-red-500 hover:bg-red-600 text-white"
              onClick={onConfirm}
            >
              <Trash2 className="h-4 w-4 mr-1" /> ลบ
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}

/* ─── supplier card ──────────────────────────────────────────────────── */
function SupplierCard({ supplier, onEdit, onDelete }) {
  const { icon } = CHANNEL_META[supplier.channel] ?? { icon: '🏭' }
  const [copied, setCopied] = useState(false)

  async function handleCopy(e) {
    e.stopPropagation()
    try {
      await navigator.clipboard.writeText(supplier.bank_account)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      const el = document.createElement('textarea')
      el.value = supplier.bank_account
      document.body.appendChild(el)
      el.select()
      document.execCommand('copy')
      document.body.removeChild(el)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    }
  }

  return (
    // onTap → edit (fixes bug: SwipeableItem overlay was blocking inline pencil button)
    <SwipeableItem onDelete={onDelete} onTap={onEdit}>
      <div className="flex items-start gap-3 p-3 bg-white min-h-[64px]">
        {/* Icon */}
        <div className="h-12 w-12 rounded-xl bg-gray-100 flex items-center justify-center text-2xl shrink-0 mt-0.5">
          {icon}
        </div>

        {/* Info */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <p className="font-semibold text-sm">{supplier.name}</p>
            <ChannelBadge channel={supplier.channel} />
          </div>
          {supplier.phone && (
            <span className="flex items-center gap-1 text-xs text-muted-foreground mt-0.5">
              <Phone className="h-3 w-3" />{supplier.phone}
            </span>
          )}

          {/* Bank name */}
          {supplier.bank_name && (
            <span className="flex items-center gap-1 text-xs text-muted-foreground mt-0.5">
              <Building2 className="h-3 w-3" />{supplier.bank_name}
            </span>
          )}

          {/* Bank account + copy button */}
          {supplier.bank_account && (
            <div className="flex items-center gap-2 mt-2">
              <span className="flex items-center gap-1 text-sm font-mono text-gray-700 bg-gray-100 px-2 py-1 rounded-lg">
                <CreditCard className="h-3.5 w-3.5 text-gray-500" />
                {supplier.bank_account}
              </span>
              <button
                onClick={handleCopy}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium transition-all ${
                  copied
                    ? 'bg-green-100 text-green-700'
                    : 'bg-violet-100 text-violet-700 active:bg-violet-200'
                }`}
              >
                {copied
                  ? <><CheckCheck className="h-4 w-4" /> คัดลอกแล้ว</>
                  : <><Copy className="h-4 w-4" /> คัดลอก</>
                }
              </button>
            </div>
          )}
        </div>
      </div>
    </SwipeableItem>
  )
}

/* ─── page ───────────────────────────────────────────────────────────── */
export function SuppliersPage() {
  const { user }  = useAuth()
  const { toast } = useToast()
  const { suppliers, loading, refetch } = useSuppliers()

  const [sheetOpen,    setSheetOpen]    = useState(false)
  const [editingId,    setEditingId]    = useState(null)
  const [form,         setForm]         = useState(EMPTY_FORM)
  const [saving,       setSaving]       = useState(false)
  const [deleteTarget, setDeleteTarget] = useState(null)

  function setField(k, v) { setForm(f => ({ ...f, [k]: v })) }

  function openAdd() {
    setEditingId(null)
    setForm(EMPTY_FORM)
    setSheetOpen(true)
  }

  function openEdit(s) {
    setEditingId(s.id)
    setForm({
      name:         s.name,
      channel:      s.channel,
      phone:        s.phone        ?? '',
      bank_account: s.bank_account ?? '',
      bank_name:    s.bank_name    ?? '',
    })
    setSheetOpen(true)
  }

  async function handleSave(e) {
    e.preventDefault()
    if (!form.name.trim()) {
      toast({ message: 'กรุณาระบุชื่อ supplier', type: 'error' })
      return
    }
    setSaving(true)

    const payload = {
      user_id:      user.id,
      name:         form.name.trim(),
      channel:      form.channel,
      phone:        form.phone.trim()        || null,
      bank_account: form.bank_account.trim() || null,
      bank_name:    form.bank_name.trim()    || null,
    }

    const { error } = editingId
      ? await supabase.from('suppliers').update(payload).eq('id', editingId)
      : await supabase.from('suppliers').insert(payload)

    setSaving(false)
    if (error) {
      toast({ message: error.message, type: 'error' })
    } else {
      toast({ message: editingId ? 'อัปเดตแล้ว ✓' : 'เพิ่ม supplier แล้ว ✓', type: 'success' })
      setSheetOpen(false)
      refetch()
    }
  }

  async function handleDelete() {
    if (!deleteTarget) return
    const { error } = await supabase.from('suppliers').delete().eq('id', deleteTarget.id)
    setDeleteTarget(null)
    if (error) {
      toast({ message: error.message, type: 'error' })
    } else {
      toast({ message: 'ลบ supplier แล้ว', type: 'info' })
      refetch()
    }
  }

  /* group by channel */
  const byChannel = {}
  suppliers.forEach(s => {
    if (!byChannel[s.channel]) byChannel[s.channel] = []
    byChannel[s.channel].push(s)
  })
  const channelOrder = ['farmer', 'platform', 'shopee', 'lazada', 'tiktok', 'supplier', 'other']
  const groupedEntries = channelOrder
    .filter(ch => byChannel[ch]?.length > 0)
    .map(ch => [ch, byChannel[ch]])

  return (
    <div className="pb-28 min-h-dvh bg-gray-50">

      {/* Header */}
      <div className="bg-white border-b px-4 pt-5 pb-4">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold">Suppliers</h1>
            <p className="text-sm text-muted-foreground">{suppliers.length} รายการ</p>
          </div>
          <Button size="icon" onClick={openAdd} className="h-11 w-11 rounded-full shadow bg-violet-600 hover:bg-violet-700">
            <Plus className="h-5 w-5" />
          </Button>
        </div>
      </div>

      {/* List */}
      <div className="px-4 py-3 space-y-4">
        {loading ? (
          [1,2,3,4].map(i => <div key={i} className="h-16 rounded-xl bg-white animate-pulse shadow-sm" />)
        ) : suppliers.length === 0 ? (
          <div className="flex flex-col items-center gap-3 py-16 text-muted-foreground">
            <span className="text-5xl">🏭</span>
            <p className="text-sm">ยังไม่มี supplier</p>
            <button onClick={openAdd} className="text-primary text-sm font-medium underline">+ เพิ่ม supplier</button>
          </div>
        ) : (
          groupedEntries.map(([channel, items]) => (
            <div key={channel}>
              <div className="flex items-center gap-2 mb-2 px-1">
                <span className="text-base">{CHANNEL_META[channel]?.icon}</span>
                <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                  {CHANNEL_META[channel]?.label}
                </p>
                <span className="text-xs text-muted-foreground">({items.length})</span>
              </div>
              <div className="space-y-2">
                {items.map(s => (
                  <SupplierCard
                    key={s.id}
                    supplier={s}
                    onEdit={() => openEdit(s)}
                    onDelete={() => setDeleteTarget(s)}
                  />
                ))}
              </div>
            </div>
          ))
        )}
      </div>

      {/* ── Add / Edit dialog ─────────────────────────────── */}
      <Dialog open={sheetOpen} onOpenChange={setSheetOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editingId ? 'แก้ไข Supplier' : 'เพิ่ม Supplier ใหม่'}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSave} className="px-6 pb-6 space-y-4">

            {/* Name */}
            <div className="space-y-1.5">
              <label className="text-sm font-medium">ชื่อ *</label>
              <Input
                placeholder="เช่น สวนมะเขือเทศ"
                value={form.name}
                onChange={e => setField('name', e.target.value)}
                className="h-12 text-base"
                autoFocus={!editingId}
                required
              />
            </div>

            {/* Channel */}
            <div className="space-y-2">
              <label className="text-sm font-medium">ช่องทาง *</label>
              <ChannelPicker value={form.channel} onChange={v => setField('channel', v)} />
            </div>

            {/* Phone */}
            <div className="space-y-1.5">
              <label className="text-sm font-medium">เบอร์โทร</label>
              <Input
                type="tel"
                inputMode="tel"
                placeholder="เช่น 081-234-5678"
                value={form.phone}
                onChange={e => setField('phone', e.target.value)}
                className="h-12 text-base"
              />
            </div>

            {/* Bank name picker */}
            <div className="space-y-1.5">
              <label className="text-sm font-medium">ธนาคาร</label>
              <BankPicker value={form.bank_name} onChange={v => setField('bank_name', v)} />
            </div>

            {/* Bank account */}
            <div className="space-y-1.5">
              <label className="text-sm font-medium">เลขบัญชีธนาคาร</label>
              <Input
                placeholder="เช่น 012-3-45678-9"
                value={form.bank_account}
                onChange={e => setField('bank_account', e.target.value)}
                className="h-12 text-base"
              />
            </div>

            <Button type="submit" className="w-full h-14 text-base font-semibold rounded-xl" disabled={saving}>
              {saving
                ? <Loader2 className="h-5 w-5 animate-spin" />
                : <><Check className="h-5 w-5 mr-1" /> {editingId ? 'บันทึก' : 'เพิ่ม Supplier'}</>
              }
            </Button>
          </form>
        </DialogContent>
      </Dialog>

      {/* ── Delete confirmation ───────────────────────────── */}
      <ConfirmDeleteDialog
        supplier={deleteTarget}
        open={!!deleteTarget}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  )
}
