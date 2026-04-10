/**
 * RawMaterialSearch — autocomplete dropdown for selecting raw materials.
 *
 * - Filters the materials list as user types
 * - Shows last 3 purchase prices when a material is selected
 * - If typed name has no match → shows "➕ เพิ่ม 'xxx' ใหม่" option
 * - Auto-saves new material to raw_materials table
 */
import { useEffect, useRef, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/context/AuthContext'
import { formatCurrency } from '@/lib/utils'
import { ChevronDown, Plus, Clock, Loader2 } from 'lucide-react'

/* ─── price history fetcher ──────────────────────────────────────────── */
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

/* ─── price history badge ────────────────────────────────────────────── */
function PriceHistory({ name, userId }) {
  const [history, setHistory] = useState(null)  // null = loading

  useEffect(() => {
    if (!name || !userId) return
    setHistory(null)
    fetchPriceHistory(userId, name).then(setHistory)
  }, [name, userId])

  if (!history) return (
    <div className="flex items-center gap-1.5 text-xs text-muted-foreground py-1">
      <Loader2 className="h-3 w-3 animate-spin" />
      กำลังโหลดประวัติราคา...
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
  materials,        // [{ id, name, default_price, unit }]
  selectedName,     // controlled: current item_name string
  onSelect,         // ({ id, name, default_price }) => void
  onAutoSave,       // async (name) => material | null
  placeholder = 'ค้นหา หรือพิมพ์ชื่อวัตถุดิบ...',
}) {
  const { user }   = useAuth()
  const [query,    setQuery]    = useState(selectedName ?? '')
  const [open,     setOpen]     = useState(false)
  const [saving,   setSaving]   = useState(false)
  const [selected, setSelected] = useState(null)  // selected material object
  const inputRef  = useRef(null)
  const listRef   = useRef(null)

  // Sync when selectedName changes externally (e.g. form reset)
  useEffect(() => {
    setQuery(selectedName ?? '')
    if (!selectedName) setSelected(null)
  }, [selectedName])

  const filtered = query.trim()
    ? materials.filter(m => m.name.toLowerCase().includes(query.trim().toLowerCase()))
    : materials

  const exactMatch = filtered.some(m => m.name.toLowerCase() === query.trim().toLowerCase())
  const showAddNew = query.trim().length > 0 && !exactMatch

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

  async function handleAddNew() {
    if (!query.trim()) return
    setSaving(true)
    const mat = await onAutoSave(query.trim())
    setSaving(false)
    if (mat) {
      handleSelectMaterial(mat)
    }
  }

  // Close on outside click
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
          className="relative z-50 bg-white border rounded-xl shadow-lg overflow-hidden max-h-56 overflow-y-auto"
        >
          {filtered.length === 0 && !showAddNew && (
            <div className="px-4 py-3 text-sm text-muted-foreground">ไม่พบวัตถุดิบ</div>
          )}

          {filtered.map(mat => (
            <button
              key={mat.id}
              type="button"
              onMouseDown={e => e.preventDefault()}
              onClick={() => handleSelectMaterial(mat)}
              className="w-full flex items-center justify-between px-4 py-3 text-left hover:bg-gray-50 active:bg-gray-100 transition-colors border-b last:border-0"
            >
              <div>
                <p className="text-sm font-medium">{mat.name}</p>
                {mat.unit && <p className="text-xs text-muted-foreground">หน่วย: {mat.unit}</p>}
              </div>
              <span className="text-sm font-semibold text-primary shrink-0 ml-2">
                {mat.default_price > 0 ? formatCurrency(mat.default_price) : '—'}
              </span>
            </button>
          ))}

          {showAddNew && (
            <button
              type="button"
              onMouseDown={e => e.preventDefault()}
              onClick={handleAddNew}
              disabled={saving}
              className="w-full flex items-center gap-2 px-4 py-3 text-left text-primary hover:bg-primary/5 transition-colors font-medium text-sm border-t"
            >
              {saving
                ? <Loader2 className="h-4 w-4 animate-spin shrink-0" />
                : <Plus className="h-4 w-4 shrink-0" />
              }
              เพิ่ม &ldquo;{query.trim()}&rdquo; เป็นวัตถุดิบใหม่
            </button>
          )}
        </div>
      )}

      {/* Selected material info + price history */}
      {selected && (
        <div className="rounded-xl border bg-blue-50/50 px-4 py-3 space-y-2">
          <div className="flex items-center justify-between">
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
