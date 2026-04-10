import { useEffect, useRef, useState } from 'react'
import { cn } from '@/lib/utils'
import { CHANNEL_META } from './ChannelPicker'
import { Search, X, UserCheck, ChevronDown } from 'lucide-react'

/**
 * Supplier picker — dropdown renders INLINE (not absolute) so it never
 * gets clipped by Dialog's overflow-y:auto.
 */
export function SupplierSearch({ suppliers, supplierId, onSelect }) {
  const selected = suppliers.find(s => s.id === supplierId) ?? null
  const [query, setQuery] = useState('')
  const [open,  setOpen]  = useState(false)
  const inputRef = useRef(null)

  // Sync display when supplierId changes externally (edit mode)
  useEffect(() => {
    setQuery(selected?.name ?? '')
  }, [supplierId])

  const filtered = query.trim()
    ? suppliers.filter(s => s.name.toLowerCase().includes(query.toLowerCase()))
    : suppliers

  function handleChange(e) {
    setQuery(e.target.value)
    setOpen(true)
    if (selected && e.target.value !== selected.name) onSelect(null)
  }

  function handleSelect(supplier) {
    setQuery(supplier.name)
    setOpen(false)
    onSelect(supplier)
  }

  function handleClear(e) {
    e.stopPropagation()
    setQuery('')
    onSelect(null)
    setOpen(false)
    inputRef.current?.focus()
  }

  function toggleOpen() {
    setOpen(v => !v)
    if (!open) inputRef.current?.focus()
  }

  // Close when clicking outside
  const wrapRef = useRef(null)
  useEffect(() => {
    function onMouseDown(e) {
      if (!wrapRef.current?.contains(e.target)) setOpen(false)
    }
    document.addEventListener('mousedown', onMouseDown)
    return () => document.removeEventListener('mousedown', onMouseDown)
  }, [])

  return (
    <div ref={wrapRef} className="space-y-1">
      {/* Input row */}
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
        <input
          ref={inputRef}
          type="text"
          value={query}
          onChange={handleChange}
          onFocus={() => setOpen(true)}
          placeholder="ค้นหาหรือเลือก supplier..."
          className={cn(
            'w-full h-12 pl-9 pr-16 rounded-xl border bg-background text-base',
            'focus:outline-none focus:ring-2 focus:ring-ring',
            selected ? 'border-primary' : 'border-input',
          )}
        />
        <div className="absolute right-1 top-1/2 -translate-y-1/2 flex items-center gap-0.5">
          {(query || supplierId) && (
            <button type="button" onClick={handleClear} className="p-1.5 text-muted-foreground">
              <X className="h-4 w-4" />
            </button>
          )}
          <button type="button" onClick={toggleOpen} className="p-1.5 text-muted-foreground">
            <ChevronDown className={`h-4 w-4 transition-transform ${open ? 'rotate-180' : ''}`} />
          </button>
        </div>
      </div>

      {/* Selected indicator */}
      {selected && !open && (
        <p className="text-xs text-primary flex items-center gap-1 px-1">
          <UserCheck className="h-3 w-3" />
          {CHANNEL_META[selected.channel]?.icon} {selected.name}
          {selected.phone && <span className="text-muted-foreground ml-1">{selected.phone}</span>}
        </p>
      )}

      {/* Inline dropdown — renders in doc flow, no clipping inside Dialog */}
      {open && (
        <div className="bg-white rounded-xl border shadow-lg max-h-48 overflow-y-auto">
          {suppliers.length === 0 ? (
            <p className="px-4 py-3 text-sm text-muted-foreground">ยังไม่มี supplier — เพิ่มได้ที่หน้า Suppliers</p>
          ) : filtered.length === 0 ? (
            <p className="px-4 py-3 text-sm text-muted-foreground">ไม่พบ supplier</p>
          ) : (
            filtered.map(s => (
              <button
                key={s.id}
                type="button"
                onMouseDown={e => e.preventDefault()}
                onClick={() => handleSelect(s)}
                className={cn(
                  'w-full flex items-center gap-3 px-4 py-2.5 text-left',
                  'border-b last:border-0 transition-colors',
                  'hover:bg-gray-50 active:bg-gray-100',
                  s.id === supplierId && 'bg-primary/5',
                )}
              >
                <span className="text-xl shrink-0">{CHANNEL_META[s.channel]?.icon ?? '🏭'}</span>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold truncate">{s.name}</p>
                  {s.phone && <p className="text-xs text-muted-foreground">{s.phone}</p>}
                </div>
                <span className="text-xs text-muted-foreground shrink-0">{CHANNEL_META[s.channel]?.short}</span>
              </button>
            ))
          )}
        </div>
      )}
    </div>
  )
}
