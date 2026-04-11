/**
 * RawMaterialSearch — autocomplete dropdown for selecting raw materials.
 *
 * Features:
 * - Filters the materials list as user types
 * - Shows type badge 🌿 วัตถุดิบ / 📦 บรรจุภัณฑ์
 * - Fuzzy warning: if typed name is similar to existing items → show suggestions first (Method 1)
 * - Type selector: when adding new item → choose วัตถุดิบ or บรรจุภัณฑ์
 * - Normalize name: trim + collapse spaces before save (Method 4)
 * - Shows last 3 purchase prices when a material is selected
 */
import { useEffect, useRef, useState, useMemo } from 'react'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/context/AuthContext'
import { formatCurrency } from '@/lib/utils'
import { ChevronDown, Clock, Loader2, AlertTriangle } from 'lucide-react'

/* ─── type meta ──────────────────────────────────────────────────────── */
export const TYPE_META = {
  raw:       { label: 'วัตถุดิบ',    icon: '🌿', color: 'bg-emerald-100 text-emerald-700' },
  packaging: { label: 'บรรจุภัณฑ์', icon: '📦', color: 'bg-blue-100 text-blue-700' },
}

function TypeBadge({ type }) {
  const meta = TYPE_META[type] ?? TYPE_META.raw
  return (
    <span className={`inline-flex items-center gap-0.5 text-[10px] font-semibold px-1.5 py-0.5 rounded-full ${meta.color}`}>
      {meta.icon} {meta.label}
    </span>
  )
}

/* ─── normalize helper ───────────────────────────────────────────────── */
function normalizeName(name) {
  return name.trim().replace(/\s+/g, ' ')
}

/* ─── fuzzy similarity check ─────────────────────────────────────────── */
function findSimilar(query, materials) {
  const q = normalizeName(query).toLowerCase()
  if (!q) return []
  return materials.filter(m => {
    const name = m.name.toLowerCase()
    return name.includes(q) || q.includes(name)
  })
}

/* ─── price history ──────────────────────────────────────────────────── */
async function fetchPriceHistory(userId, materialName) {
  const { data } = await supabase
    .from('business_expenses')
    .select('expense_date, unit_price, quantity, supplier_id, suppliers(name)')
    .eq('user_id', userId)
    .eq('item_name', materialName)
    .order('expense_date', { ascending: false })
    .limit(3)
  return data ?? []
}

function PriceHistory({ name, userId }) {
  const [history, setHistory] = useState(null)

  useEffect(() => {
    if (!name || !userId) return
    setHistory(null)
    fetchPriceHistory(userId, name).then(setHistory)
  }, [name, userId])

  if (!history) return (
    <div className="flex items-center gap-1.5 text-xs text-muted-foreground py-1">
      <Loader2 className="h-3 w-3 animate-spin" /> กำลังโหลดประวัติราคา...
    </div>
  )
  if (!history.length) return (
    <p className="text-xs text-muted-foreground py-1">ยังไม่มีประวัติการซื้อ</p>
  )

  return (
    <div className="space-y-1.5">
      <p className="text-xs font-medium text-muted-foreground flex items-center gap-1">
        <Clock className="h-3 w-3" /> ประวัติราคา 3 ครั้งล่าสุด
      </p>
      {history.map((h, i) => (
        <div key={i} className="flex items-start justify-between text-xs bg-gray-50 rounded-lg px-3 py-2 gap-2">
          <div className="min-w-0 flex-1">
            <p className="font-semibold text-foreground text-sm">
              {formatCurrency(h.unit_price)}<span className="text-muted-foreground font-normal">/หน่วย</span>
            </p>
            {h.quantity > 1 && (
              <p className="text-muted-foreground">จำนวน {h.quantity} หน่วย · รวม {formatCurrency(h.unit_price * h.quantity)}</p>
            )}
          </div>
          <div className="text-right text-muted-foreground shrink-0">
            <p className="font-medium text-foreground">{h.suppliers?.name ?? '—'}</p>
            <p>{h.expense_date}</p>
          </div>
        </div>
      ))}
    </div>
  )
}

/* ─── main component ─────────────────────────────────────────────────── */
export function RawMaterialSearch({
  materials,
  selectedName,
  onSelect,
  onAutoSave,
  placeholder = 'ค้นหา หรือพิมพ์ชื่อรายการ...',
}) {
  const { user }   = useAuth()
  const [query,    setQuery]    = useState(selectedName ?? '')
  const [open,     setOpen]     = useState(false)
  const [saving,   setSaving]   = useState(false)
  const [selected, setSelected] = useState(null)
  const inputRef = useRef(null)
  const listRef  = useRef(null)

  useEffect(() => {
    setQuery(selectedName ?? '')
    if (!selectedName) setSelected(null)
  }, [selectedName])

  const trimmed = normalizeName(query)

  const filtered = trimmed
    ? materials.filter(m => m.name.toLowerCase().includes(trimmed.toLowerCase()))
    : materials

  const exactMatch = filtered.some(m => m.name.toLowerCase() === trimmed.toLowerCase())
  const showAddNew = trimmed.length > 0 && !exactMatch

  // Similar items that are NOT already in the filtered list
  const similarItems = useMemo(() => {
    if (!showAddNew) return []
    const filteredIds = new Set(filtered.map(m => m.id))
    return findSimilar(trimmed, materials).filter(m => !filteredIds.has(m.id))
  }, [trimmed, materials, filtered, showAddNew])

  function handleInputChange(e) {
    setQuery(e.target.value)
    setSelected(null)
    onSelect({ id: null, name: e.target.value, default_price: null })
    setOpen(true)
  }

  function handleSelectMaterial(mat) {
    setQuery(mat.name)
    setSelected(mat)
    setOpen(false)
    onSelect(mat)
  }

  async function handleAddNew(type = 'raw') {
    if (!trimmed) return
    setSaving(true)
    const mat = await onAutoSave(trimmed, 0, type)
    setSaving(false)
    if (mat) handleSelectMaterial(mat)
  }

  useEffect(() => {
    function onMouseDown(e) {
      if (!listRef.current?.contains(e.target) && !inputRef.current?.contains(e.target)) {
        setOpen(false)
      }
    }
    document.addEventListener('mousedown', onMouseDown)
    return () => document.removeEventListener('mousedown', onMouseDown)
  }, [])

  return (
    <div className="space-y-2">
      {/* Input */}
      <div className="relative">
        <input
          ref={inputRef}
          type="text"
          value={query}
          onChange={handleInputChange}
          onFocus={() => setOpen(true)}
          placeholder={placeholder}
          className="w-full h-12 px-4 pr-10 text-base border rounded-xl bg-background focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary"
        />
        <button
          type="button"
          onClick={() => { setOpen(v => !v); inputRef.current?.focus() }}
          className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground"
        >
          <ChevronDown className={`h-4 w-4 transition-transform ${open ? 'rotate-180' : ''}`} />
        </button>
      </div>

      {/* Dropdown */}
      {open && (
        <div
          ref={listRef}
          className="relative z-50 bg-white border rounded-xl shadow-lg overflow-hidden max-h-72 overflow-y-auto"
        >
          {/* Matched list */}
          {filtered.length === 0 && !showAddNew && (
            <div className="px-4 py-3 text-sm text-muted-foreground">ไม่พบรายการ</div>
          )}

          {filtered.map(mat => (
            <button
              key={mat.id}
              type="button"
              onMouseDown={e => e.preventDefault()}
              onClick={() => handleSelectMaterial(mat)}
              className="w-full flex items-center justify-between px-4 py-3 text-left hover:bg-gray-50 active:bg-gray-100 transition-colors border-b last:border-0"
            >
              <div className="flex items-center gap-2 min-w-0">
                <span className="text-lg shrink-0">{TYPE_META[mat.type]?.icon ?? '🌿'}</span>
                <div className="min-w-0">
                  <p className="text-sm font-medium truncate">{mat.name}</p>
                  {mat.unit && <p className="text-xs text-muted-foreground">หน่วย: {mat.unit}</p>}
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0 ml-2">
                <TypeBadge type={mat.type} />
                <span className="text-sm font-semibold text-primary">
                  {mat.default_price > 0 ? formatCurrency(mat.default_price) : '—'}
                </span>
              </div>
            </button>
          ))}

          {/* ── Fuzzy warning ───────────────────────────────────── */}
          {showAddNew && similarItems.length > 0 && (
            <div className="border-t bg-amber-50 px-3 py-2.5 space-y-2">
              <p className="text-xs font-semibold text-amber-700 flex items-center gap-1.5">
                <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                พบรายการที่คล้ายกัน — ใช้รายการนี้แทนได้เลย
              </p>
              {similarItems.map(m => (
                <button
                  key={m.id}
                  type="button"
                  onMouseDown={e => e.preventDefault()}
                  onClick={() => handleSelectMaterial(m)}
                  className="w-full flex items-center justify-between px-3 py-2 rounded-lg bg-white border border-amber-200 hover:bg-amber-50 active:bg-amber-100 transition-colors"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="text-base shrink-0">{TYPE_META[m.type]?.icon ?? '🌿'}</span>
                    <div className="min-w-0 text-left">
                      <p className="text-sm font-semibold truncate">{m.name}</p>
                      {m.unit && <p className="text-xs text-muted-foreground">{m.unit}</p>}
                    </div>
                  </div>
                  <span className="text-xs font-semibold bg-amber-200 text-amber-800 px-2 py-0.5 rounded-full shrink-0 ml-2">
                    ใช้รายการนี้
                  </span>
                </button>
              ))}
            </div>
          )}

          {/* ── Add new with type selector ──────────────────────── */}
          {showAddNew && (
            <div className={`px-3 py-3 space-y-2 ${similarItems.length > 0 ? 'border-t bg-gray-50' : 'border-t'}`}>
              <p className="text-xs text-muted-foreground">
                {similarItems.length > 0 ? 'หรือ' : 'ไม่พบ'} — เพิ่ม &ldquo;<strong className="text-foreground">{trimmed}</strong>&rdquo; เป็น:
              </p>
              <div className="flex gap-2">
                <button
                  type="button"
                  onMouseDown={e => e.preventDefault()}
                  onClick={() => handleAddNew('raw')}
                  disabled={saving}
                  className="flex-1 flex items-center justify-center gap-1.5 py-2.5 text-sm font-semibold rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100 active:bg-emerald-200 transition-colors disabled:opacity-50"
                >
                  {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : '🌿'} วัตถุดิบ
                </button>
                <button
                  type="button"
                  onMouseDown={e => e.preventDefault()}
                  onClick={() => handleAddNew('packaging')}
                  disabled={saving}
                  className="flex-1 flex items-center justify-center gap-1.5 py-2.5 text-sm font-semibold rounded-xl bg-blue-50 text-blue-700 border border-blue-200 hover:bg-blue-100 active:bg-blue-200 transition-colors disabled:opacity-50"
                >
                  {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : '📦'} บรรจุภัณฑ์
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Selected info + price history */}
      {selected && (
        <div className="rounded-xl border bg-blue-50/50 px-4 py-3 space-y-2">
          <div className="flex items-center justify-between">
            <TypeBadge type={selected.type} />
            <span className="text-xs font-semibold text-blue-700">
              ราคา default: {selected.default_price > 0 ? formatCurrency(selected.default_price) : 'ยังไม่ได้กำหนด'}
              {selected.unit ? ` / ${selected.unit}` : ''}
            </span>
          </div>
          <PriceHistory name={selected.name} userId={user?.id} />
        </div>
      )}
    </div>
  )
}
