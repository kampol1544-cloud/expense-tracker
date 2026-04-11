import { useState } from 'react'
import { useToast } from '@/context/ToastContext'
import { useRawMaterials } from '@/hooks/useRawMaterials'
import { formatCurrency } from '@/lib/utils'
import { SwipeableItem } from '@/components/household/SwipeableItem'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Plus, Package, Loader2, Check, Trash2, Pencil } from 'lucide-react'

const UNIT_OPTIONS = ['กก.', 'กรัม', 'ลิตร', 'มล.', 'อัน', 'ชิ้น', 'แพ็ค', 'ถุง', 'กล่อง', 'เมตร', 'อื่นๆ']

const TYPE_OPTIONS = [
  { value: 'raw',       label: 'วัตถุดิบ',    icon: '🌿', color: 'bg-emerald-100 text-emerald-700', border: 'border-emerald-300' },
  { value: 'packaging', label: 'บรรจุภัณฑ์', icon: '📦', color: 'bg-blue-100 text-blue-700',     border: 'border-blue-300'    },
]

const TABS = [
  { id: 'all',       label: 'ทั้งหมด' },
  { id: 'raw',       label: '🌿 วัตถุดิบ' },
  { id: 'packaging', label: '📦 บรรจุภัณฑ์' },
]

const EMPTY = { name: '', default_price: '', unit: 'กก.', type: 'raw' }

/* ─── confirm delete dialog ──────────────────────────────────────────── */
function ConfirmDeleteDialog({ material, open, onConfirm, onCancel }) {
  return (
    <Dialog open={open} onOpenChange={onCancel}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>ลบรายการ</DialogTitle>
        </DialogHeader>
        <div className="px-6 pb-6 space-y-4">
          <p className="text-sm text-muted-foreground">
            คุณต้องการลบ <strong className="text-foreground">{material?.name}</strong>?
            <br />รายจ่ายที่บันทึกไว้แล้วจะไม่ถูกลบ
          </p>
          <div className="grid grid-cols-2 gap-3">
            <Button variant="outline" className="h-12" onClick={onCancel}>ยกเลิก</Button>
            <Button className="h-12 bg-red-500 hover:bg-red-600 text-white" onClick={onConfirm}>
              <Trash2 className="h-4 w-4 mr-1" /> ลบ
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}

/* ─── material card ──────────────────────────────────────────────────── */
function MaterialCard({ material, onEdit, onDelete }) {
  const typeMeta = TYPE_OPTIONS.find(t => t.value === (material.type || 'raw')) ?? TYPE_OPTIONS[0]

  return (
    <SwipeableItem onDelete={onDelete}>
      <div className="flex items-center gap-3 p-3 bg-white min-h-[64px]">
        <div className={`h-12 w-12 rounded-xl flex items-center justify-center text-2xl shrink-0 ${typeMeta.color}`}>
          {typeMeta.icon}
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <p className="font-semibold text-sm">{material.name}</p>
            <span className={`text-[10px] font-semibold px-1.5 py-0.5 rounded-full ${typeMeta.color}`}>
              {typeMeta.label}
            </span>
          </div>
          <p className="text-xs text-muted-foreground mt-0.5">
            {material.unit ? `${material.unit} · ` : ''}
            {material.default_price > 0 ? formatCurrency(material.default_price) : 'ยังไม่กำหนดราคา'}
          </p>
        </div>
        {material.default_price > 0 && (
          <span className="text-sm font-bold text-primary shrink-0 mr-1">
            {formatCurrency(material.default_price)}
          </span>
        )}
        <button
          onClick={e => { e.stopPropagation(); onEdit() }}
          className="h-9 w-9 rounded-xl bg-gray-100 flex items-center justify-center text-gray-500 active:bg-gray-200 shrink-0"
        >
          <Pencil className="h-4 w-4" />
        </button>
      </div>
    </SwipeableItem>
  )
}

/* ─── page ───────────────────────────────────────────────────────────── */
export function RawMaterialsPage() {
  const { toast }  = useToast()
  const { materials, loading, saveMaterial, deleteMaterial } = useRawMaterials()

  const [activeTab,    setActiveTab]    = useState('all')
  const [sheetOpen,    setSheetOpen]    = useState(false)
  const [editingId,    setEditingId]    = useState(null)
  const [form,         setForm]         = useState(EMPTY)
  const [saving,       setSaving]       = useState(false)
  const [deleteTarget, setDeleteTarget] = useState(null)
  const [search,       setSearch]       = useState('')

  function setField(k, v) { setForm(f => ({ ...f, [k]: v })) }

  function openAdd() {
    setEditingId(null)
    // Default type matches current tab
    setForm({ ...EMPTY, type: activeTab !== 'all' ? activeTab : 'raw' })
    setSheetOpen(true)
  }

  function openEdit(m) {
    setEditingId(m.id)
    setForm({
      name:          m.name,
      default_price: String(m.default_price ?? ''),
      unit:          m.unit || 'กก.',
      type:          m.type || 'raw',
    })
    setSheetOpen(true)
  }

  async function handleSave(e) {
    e.preventDefault()
    if (!form.name.trim()) {
      toast({ message: 'กรุณาระบุชื่อ', type: 'error' })
      return
    }
    setSaving(true)
    const { error } = await saveMaterial(editingId, {
      name:          form.name,
      default_price: form.default_price,
      unit:          form.unit,
      type:          form.type,
    })
    setSaving(false)
    if (error) {
      toast({ message: error.message, type: 'error' })
    } else {
      toast({ message: editingId ? 'อัปเดตแล้ว ✓' : 'เพิ่มแล้ว ✓', type: 'success' })
      setSheetOpen(false)
    }
  }

  async function handleDelete() {
    if (!deleteTarget) return
    const { error } = await deleteMaterial(deleteTarget.id)
    setDeleteTarget(null)
    if (error) {
      toast({ message: error.message, type: 'error' })
    } else {
      toast({ message: 'ลบแล้ว', type: 'info' })
    }
  }

  const tabFiltered = activeTab === 'all'
    ? materials
    : materials.filter(m => (m.type || 'raw') === activeTab)

  const displayed = search.trim()
    ? tabFiltered.filter(m => m.name.toLowerCase().includes(search.toLowerCase()))
    : tabFiltered

  const rawCount       = materials.filter(m => (m.type || 'raw') === 'raw').length
  const packagingCount = materials.filter(m => m.type === 'packaging').length

  return (
    <div className="pb-28 min-h-dvh bg-gray-50">

      {/* Header */}
      <div className="bg-white border-b px-4 pt-5 pb-0 sticky top-0 z-30 space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold">วัตถุดิบ & บรรจุภัณฑ์</h1>
            <p className="text-sm text-muted-foreground">
              🌿 {rawCount} · 📦 {packagingCount} รายการ
            </p>
          </div>
          <Button
            size="icon"
            onClick={openAdd}
            className="h-11 w-11 rounded-full shadow bg-emerald-600 hover:bg-emerald-700"
          >
            <Plus className="h-5 w-5" />
          </Button>
        </div>

        {materials.length > 5 && (
          <Input
            placeholder="ค้นหา..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="h-10"
          />
        )}

        {/* Tabs */}
        <div className="flex">
          {TABS.map(t => (
            <button
              key={t.id}
              onClick={() => setActiveTab(t.id)}
              className={`flex-1 py-2.5 text-sm font-semibold border-b-2 transition-colors ${
                activeTab === t.id
                  ? 'border-primary text-primary'
                  : 'border-transparent text-muted-foreground'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {/* List */}
      <div className="px-4 py-3 space-y-2">
        {loading ? (
          [1,2,3,4].map(i => <div key={i} className="h-16 rounded-xl bg-white animate-pulse shadow-sm" />)
        ) : displayed.length === 0 ? (
          <div className="flex flex-col items-center gap-3 py-16 text-muted-foreground">
            <Package className="h-12 w-12 opacity-20" />
            <p className="text-sm">
              {search
                ? 'ไม่พบรายการ'
                : `ยังไม่มี${activeTab === 'packaging' ? 'บรรจุภัณฑ์' : activeTab === 'raw' ? 'วัตถุดิบ' : 'รายการ'}`
              }
            </p>
            {!search && (
              <button onClick={openAdd} className="text-primary text-sm font-medium underline">
                + เพิ่มรายการ
              </button>
            )}
          </div>
        ) : (
          displayed.map(m => (
            <MaterialCard
              key={m.id}
              material={m}
              onEdit={() => openEdit(m)}
              onDelete={() => setDeleteTarget(m)}
            />
          ))
        )}
      </div>

      {/* Add / Edit dialog */}
      <Dialog open={sheetOpen} onOpenChange={setSheetOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editingId ? 'แก้ไขรายการ' : 'เพิ่มรายการใหม่'}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSave} className="px-6 pb-6 space-y-4">

            {/* Type selector */}
            <div className="space-y-2">
              <label className="text-sm font-medium">ประเภท *</label>
              <div className="grid grid-cols-2 gap-2">
                {TYPE_OPTIONS.map(opt => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setField('type', opt.value)}
                    className={`flex items-center justify-center gap-2 py-3 rounded-xl border-2 text-sm font-semibold transition-all ${
                      form.type === opt.value
                        ? `${opt.color} ${opt.border}`
                        : 'bg-white border-gray-200 text-muted-foreground hover:bg-gray-50'
                    }`}
                  >
                    <span className="text-lg">{opt.icon}</span>
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Name */}
            <div className="space-y-1.5">
              <label className="text-sm font-medium">ชื่อ *</label>
              <Input
                placeholder={form.type === 'packaging' ? 'เช่น กล่องพัสดุ A4' : 'เช่น มะเขือเทศ'}
                value={form.name}
                onChange={e => setField('name', e.target.value)}
                className="h-12 text-base"
                autoFocus={!editingId}
                required
              />
            </div>

            {/* Price + Unit */}
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="text-sm font-medium">ราคา default (฿)</label>
                <Input
                  type="number"
                  inputMode="numeric"
                  min="0"
                  step="1"
                  placeholder="0"
                  value={form.default_price}
                  onChange={e => setField('default_price', e.target.value)}
                  className="h-12 text-base"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-sm font-medium">หน่วย</label>
                <select
                  value={form.unit}
                  onChange={e => setField('unit', e.target.value)}
                  className="w-full h-12 px-3 text-base border rounded-xl bg-background focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary"
                >
                  {UNIT_OPTIONS.map(u => (
                    <option key={u} value={u}>{u}</option>
                  ))}
                </select>
              </div>
            </div>

            <Button type="submit" className="w-full h-14 text-base font-semibold rounded-xl" disabled={saving}>
              {saving
                ? <Loader2 className="h-5 w-5 animate-spin" />
                : <><Check className="h-5 w-5 mr-1" /> {editingId ? 'บันทึก' : 'เพิ่มรายการ'}</>
              }
            </Button>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDeleteDialog
        material={deleteTarget}
        open={!!deleteTarget}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  )
}
