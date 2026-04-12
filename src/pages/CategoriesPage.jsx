import { useState } from 'react'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/context/AuthContext'
import { useToast } from '@/context/ToastContext'
import { useCategories } from '@/hooks/useCategories'
import { formatCurrency, cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Plus, Pencil, Loader2, Check } from 'lucide-react'

/* ─── icon picker emoji pool ───────────────────────────────────────────── */
const EMOJI_POOL = [
  '🍚','🍜','🍛','🥘','🍕','🍔','🥗','🍱','☕','🧃','🍰',
  '🚗','🚌','🛺','✈️','🚢','⛽','🛵',
  '💡','🔌','💧','🔥','📱','🌐',
  '🏠','🛒','🧹','🛋️','🪴','🔧',
  '💊','🏥','🧴','🏃','🧘',
  '🎬','🎵','🎮','🎭','📺','🎤',
  '👕','👗','👟','👔','🎒','💍',
  '📚','📝','🎓','💻','🖊️',
  '💼','🎁','📦','🐾','✈️','🌍',
]

const PRESET_COLORS = [
  '#fef9c3','#fef3c7','#dcfce7','#dbeafe',
  '#f3e8ff','#ffe4e6','#fee2e2','#e0f2fe',
  '#d1fae5','#fce7f3','#f1f5f9','#fff7ed',
]

const EMPTY_FORM = { name: '', icon: '🛒', color: '#dbeafe', budget_daily: '' }

/* ─── emoji picker grid ─────────────────────────────────────────────────── */
function EmojiPicker({ value, onChange }) {
  return (
    <div className="grid grid-cols-8 gap-1 max-h-36 overflow-y-auto py-1">
      {EMOJI_POOL.map(em => (
        <button
          key={em}
          type="button"
          onClick={() => onChange(em)}
          className={cn(
            'h-9 w-9 flex items-center justify-center rounded-lg text-xl transition-all active:scale-90',
            value === em ? 'bg-primary/15 ring-2 ring-primary' : 'hover:bg-muted',
          )}
        >
          {em}
        </button>
      ))}
    </div>
  )
}

/* ─── single category row ────────────────────────────────────────────────── */
function CategoryRow({ cat, onEdit, onToggle }) {
  const isProtected = cat.name === 'อาหาร'

  return (
    <div
      className={cn(
        'flex items-center gap-3 bg-white rounded-2xl px-4 shadow-sm transition-opacity',
        !cat.is_active && 'opacity-40',
      )}
      style={{ minHeight: 64 }}
    >
      {/* Icon badge */}
      <div
        className="h-11 w-11 rounded-xl flex items-center justify-center text-2xl shrink-0"
        style={{ backgroundColor: cat.color ?? '#f3f4f6' }}
      >
        {cat.icon ?? '📦'}
      </div>

      {/* Info */}
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-1.5 flex-wrap">
          <p className="font-semibold text-sm truncate">{cat.name}</p>
          {isProtected && (
            <span className="text-[10px] font-semibold bg-amber-100 text-amber-700 px-1.5 py-0.5 rounded-full shrink-0">
              🔒 หมวดหลัก
            </span>
          )}
        </div>
        {cat.budget_daily && (
          <p className="text-xs text-muted-foreground">
            งบ/วัน {formatCurrency(cat.budget_daily)}
          </p>
        )}
      </div>

      {/* Actions */}
      <div className="flex items-center gap-1">
        {/* Toggle active — hidden for protected categories */}
        {isProtected ? (
          <div className="h-11 w-11 flex items-center justify-center text-amber-400" title="หมวดนี้ไม่สามารถปิดใช้งานได้">
            🔒
          </div>
        ) : (
          <button
            onClick={() => onToggle(cat)}
            className={cn(
              'h-11 w-11 flex items-center justify-center rounded-xl transition-colors',
              cat.is_active ? 'text-primary' : 'text-muted-foreground',
            )}
            aria-label={cat.is_active ? 'ปิดใช้งาน' : 'เปิดใช้งาน'}
          >
            <div
              className={cn(
                'h-6 w-11 rounded-full transition-colors flex items-center px-0.5',
                cat.is_active ? 'bg-primary' : 'bg-gray-200',
              )}
            >
              <div
                className={cn(
                  'h-5 w-5 rounded-full bg-white shadow transition-transform',
                  cat.is_active ? 'translate-x-5' : 'translate-x-0',
                )}
              />
            </div>
          </button>
        )}

        {/* Edit */}
        <button
          onClick={() => onEdit(cat)}
          className="h-11 w-11 flex items-center justify-center rounded-xl text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
          aria-label="แก้ไข"
        >
          <Pencil className="h-4 w-4" />
        </button>
      </div>
    </div>
  )
}

/* ─── page ─────────────────────────────────────────────────────────────── */
export function CategoriesPage() {
  const { user }  = useAuth()
  const { toast } = useToast()
  const { categories, loading, refetch } = useCategories()

  const [dialogOpen, setDialogOpen] = useState(false)
  const [editingId,  setEditingId]  = useState(null)
  const [form,       setForm]       = useState(EMPTY_FORM)
  const [saving,     setSaving]     = useState(false)
  const [showEmoji,  setShowEmoji]  = useState(false)

  function setField(k, v) { setForm(f => ({ ...f, [k]: v })) }

  function openAdd() {
    setEditingId(null)
    setForm(EMPTY_FORM)
    setShowEmoji(false)
    setDialogOpen(true)
  }

  function openEdit(cat) {
    setEditingId(cat.id)
    setForm({
      name:        cat.name,
      icon:        cat.icon ?? '📦',
      color:       cat.color ?? '#dbeafe',
      budget_daily: cat.budget_daily ?? '',
    })
    setShowEmoji(false)
    setDialogOpen(true)
  }

  async function handleSave(e) {
    e.preventDefault()
    if (!form.name.trim()) {
      toast({ message: 'กรุณาระบุชื่อหมวดหมู่', type: 'error' })
      return
    }
    setSaving(true)

    const payload = {
      user_id:      user.id,
      name:         form.name.trim(),
      icon:         form.icon,
      color:        form.color,
      budget_daily: form.budget_daily ? Number(form.budget_daily) : null,
    }

    const { error } = editingId
      ? await supabase.from('categories').update(payload).eq('id', editingId)
      : await supabase.from('categories').insert({ ...payload, is_active: true })

    setSaving(false)
    if (error) {
      toast({ message: error.message, type: 'error' })
    } else {
      toast({ message: editingId ? 'อัปเดตแล้ว ✓' : 'เพิ่มแล้ว ✓', type: 'success' })
      setDialogOpen(false)
      refetch()
    }
  }

  async function handleToggle(cat) {
    const { error } = await supabase
      .from('categories')
      .update({ is_active: !cat.is_active })
      .eq('id', cat.id)
    if (error) {
      toast({ message: error.message, type: 'error' })
    } else {
      refetch()
    }
  }

  const active   = categories.filter(c => c.is_active)
  const inactive = categories.filter(c => !c.is_active)

  return (
    <div className="px-4 pt-6 pb-6 space-y-4 max-w-lg mx-auto bg-gray-50 min-h-dvh">

      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">หมวดหมู่</h1>
          <p className="text-sm text-muted-foreground">{active.length} หมวดที่ใช้งาน</p>
        </div>
        <Button size="icon" onClick={openAdd} className="h-11 w-11 rounded-full shadow">
          <Plus className="h-5 w-5" />
        </Button>
      </div>

      {/* Active categories */}
      {loading ? (
        <div className="space-y-2">
          {[1,2,3,4,5].map(i => <div key={i} className="h-16 rounded-2xl bg-white animate-pulse shadow-sm" />)}
        </div>
      ) : (
        <>
          <div className="space-y-2">
            {active.map(cat => (
              <CategoryRow key={cat.id} cat={cat} onEdit={openEdit} onToggle={handleToggle} />
            ))}
          </div>

          {inactive.length > 0 && (
            <div className="space-y-2">
              <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider px-1">
                ปิดใช้งาน
              </p>
              {inactive.map(cat => (
                <CategoryRow key={cat.id} cat={cat} onEdit={openEdit} onToggle={handleToggle} />
              ))}
            </div>
          )}

          {categories.length === 0 && (
            <div className="text-center py-12 text-muted-foreground">
              <p className="text-sm">ยังไม่มีหมวดหมู่</p>
              <button className="text-primary underline text-sm mt-1" onClick={openAdd}>
                สร้างหมวดหมู่แรก
              </button>
            </div>
          )}
        </>
      )}

      {/* ── Add / Edit dialog ─────────────────────────── */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editingId ? 'แก้ไขหมวดหมู่' : 'หมวดหมู่ใหม่'}</DialogTitle>
          </DialogHeader>

          <form onSubmit={handleSave} className="px-6 pb-6 space-y-4">

            {/* Icon preview + tap to change */}
            <div className="flex items-center gap-4">
              <button
                type="button"
                onClick={() => setShowEmoji(v => !v)}
                className="h-16 w-16 rounded-2xl flex items-center justify-center text-4xl shrink-0 active:scale-95 transition-transform border-2 border-dashed border-border"
                style={{ backgroundColor: form.color ?? '#f3f4f6' }}
                aria-label="เลือกไอคอน"
              >
                {form.icon || '📦'}
              </button>
              <div className="flex-1 space-y-1">
                <label className="text-sm font-medium">ชื่อหมวดหมู่ *</label>
                <Input
                  placeholder="เช่น อาหาร"
                  value={form.name}
                  onChange={e => setField('name', e.target.value)}
                  className="h-12 text-base"
                  autoFocus={!editingId}
                  required
                />
              </div>
            </div>

            {/* Emoji picker (toggle) */}
            {showEmoji && (
              <div className="space-y-1.5">
                <label className="text-sm font-medium">เลือกไอคอน</label>
                <EmojiPicker value={form.icon} onChange={em => { setField('icon', em); setShowEmoji(false) }} />
              </div>
            )}

            {/* Color swatches */}
            <div className="space-y-2">
              <label className="text-sm font-medium">สี</label>
              <div className="flex flex-wrap gap-2 items-center">
                {PRESET_COLORS.map(c => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setField('color', c)}
                    className={cn(
                      'h-9 w-9 rounded-xl border-2 transition-all active:scale-90',
                      form.color === c ? 'border-primary scale-110' : 'border-transparent',
                    )}
                    style={{ backgroundColor: c }}
                  />
                ))}
                {/* Custom color input */}
                <label className="relative h-9 w-9 rounded-xl overflow-hidden cursor-pointer border border-border">
                  <span className="absolute inset-0 flex items-center justify-center text-base">🎨</span>
                  <input
                    type="color"
                    value={form.color}
                    onChange={e => setField('color', e.target.value)}
                    className="absolute inset-0 opacity-0 cursor-pointer"
                  />
                </label>
              </div>
            </div>

            {/* Daily budget */}
            <div className="space-y-1.5">
              <label className="text-sm font-medium">งบประมาณต่อวัน (฿)</label>
              <Input
                type="number"
                inputMode="decimal"
                min="0"
                step="0.01"
                placeholder="ไม่ระบุ"
                value={form.budget_daily}
                onChange={e => setField('budget_daily', e.target.value)}
                className="h-12 text-base"
              />
            </div>

            <Button type="submit" className="w-full h-14 text-base font-semibold rounded-xl" disabled={saving}>
              {saving
                ? <Loader2 className="h-5 w-5 animate-spin" />
                : <><Check className="h-5 w-5 mr-1" /> {editingId ? 'บันทึก' : 'เพิ่มหมวดหมู่'}</>
              }
            </Button>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}
