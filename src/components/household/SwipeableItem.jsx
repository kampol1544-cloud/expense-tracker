import { useEffect, useRef } from 'react'
import { Trash2, Pencil } from 'lucide-react'

const REVEAL_PX = 80

function getX(el) {
  const m = (el?.style?.transform ?? '').match(/translateX\(([^)]+)px\)/)
  return m ? parseFloat(m[1]) : 0
}

/**
 * SwipeableItem — swipe-left on mobile, hover action buttons on desktop.
 *
 * Mobile  : swipe left → red delete strip
 * Desktop : hover → shows edit (pencil) + delete (trash) buttons on right
 */
export function SwipeableItem({ onDelete, onTap, children }) {
  const wrapRef = useRef(null)
  const startX  = useRef(0)
  const startY  = useRef(0)
  const isH     = useRef(false)
  const dragged = useRef(false)

  useEffect(() => {
    const el = wrapRef.current
    if (!el) return

    function snap(open) {
      el.style.transition = 'transform 0.22s ease-out'
      el.style.transform  = open ? `translateX(-${REVEAL_PX}px)` : 'translateX(0px)'
      if (!open) dragged.current = false
    }

    function onTouchStart(e) {
      startX.current  = e.touches[0].clientX
      startY.current  = e.touches[0].clientY
      isH.current     = false
      dragged.current = false
      el.style.transition = 'none'
    }

    function onTouchMove(e) {
      const dx = e.touches[0].clientX - startX.current
      const dy = e.touches[0].clientY - startY.current
      if (!isH.current && !dragged.current) {
        if (Math.abs(dx) < 6 && Math.abs(dy) < 6) return
        isH.current = Math.abs(dx) > Math.abs(dy) * 1.3
        if (!isH.current) return
      }
      if (!isH.current) return
      e.preventDefault()
      dragged.current = true
      const current = getX(el)
      let next = current + (e.touches[0].clientX - startX.current)
      startX.current = e.touches[0].clientX
      next = Math.min(0, Math.max(-(REVEAL_PX + 20), next))
      el.style.transform = `translateX(${next}px)`
    }

    function onTouchEnd() {
      if (!isH.current && !dragged.current) return
      snap(getX(el) < -(REVEAL_PX / 2))
    }

    el.addEventListener('touchstart', onTouchStart, { passive: true })
    el.addEventListener('touchmove',  onTouchMove,  { passive: false })
    el.addEventListener('touchend',   onTouchEnd,   { passive: true })
    return () => {
      el.removeEventListener('touchstart', onTouchStart)
      el.removeEventListener('touchmove',  onTouchMove)
      el.removeEventListener('touchend',   onTouchEnd)
    }
  }, [])

  function handleClick() {
    const x = getX(wrapRef.current)
    if (Math.abs(x) > 10) {
      wrapRef.current.style.transition = 'transform 0.22s ease-out'
      wrapRef.current.style.transform  = 'translateX(0px)'
      dragged.current = false
    } else if (!dragged.current) {
      onTap?.()
    }
  }

  function handleDeleteSwipe() {
    wrapRef.current.style.transition = 'transform 0.18s ease-out'
    wrapRef.current.style.transform  = 'translateX(0px)'
    onDelete?.()
  }

  return (
    /* group — enables group-hover for desktop action buttons */
    <div className="group relative overflow-hidden rounded-xl shadow-sm">

      {/* ── Mobile: red delete strip (revealed by swipe) ─────── */}
      <div className="md:hidden absolute inset-y-0 right-0 w-20 bg-red-500 rounded-r-xl flex items-center justify-center">
        <button
          onClick={handleDeleteSwipe}
          className="flex flex-col items-center gap-1 text-white w-full h-full justify-center min-h-[44px]"
        >
          <Trash2 className="h-5 w-5" />
          <span className="text-xs font-semibold">ลบ</span>
        </button>
      </div>

      {/* ── Desktop: hover action buttons (right side) ───────── */}
      <div className="hidden md:flex absolute inset-y-0 right-0 items-center pr-3 gap-1 opacity-0 group-hover:opacity-100 transition-opacity z-10">
        {onTap && (
          <button
            onClick={e => { e.stopPropagation(); onTap() }}
            className="h-8 w-8 rounded-lg bg-blue-100 hover:bg-blue-200 text-blue-600 flex items-center justify-center transition-colors"
            title="แก้ไข"
          >
            <Pencil className="h-4 w-4" />
          </button>
        )}
        <button
          onClick={e => { e.stopPropagation(); onDelete?.() }}
          className="h-8 w-8 rounded-lg bg-red-100 hover:bg-red-200 text-red-600 flex items-center justify-center transition-colors"
          title="ลบ"
        >
          <Trash2 className="h-4 w-4" />
        </button>
      </div>

      {/* ── Content layer ────────────────────────────────────── */}
      <div
        ref={wrapRef}
        onClick={handleClick}
        className="relative bg-white rounded-xl cursor-pointer"
      >
        {children}
      </div>
    </div>
  )
}
