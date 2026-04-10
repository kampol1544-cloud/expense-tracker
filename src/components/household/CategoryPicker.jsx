import { cn } from '@/lib/utils'

/**
 * 4-column category icon grid. Each tile ≥ 72px tall (44px+ touch target).
 */
export function CategoryPicker({ categories, value, onChange }) {
  return (
    <div className="grid grid-cols-4 gap-2">
      {categories.map(cat => {
        const selected = cat.id === value
        return (
          <button
            key={cat.id}
            type="button"
            onClick={() => onChange(selected ? '' : cat.id)}
            className={cn(
              'flex flex-col items-center justify-center gap-1 rounded-xl p-2',
              'min-h-[72px] border-2 transition-all active:scale-95',
              selected
                ? 'border-primary ring-2 ring-primary/20 shadow-sm scale-105'
                : 'border-transparent',
            )}
            style={{ backgroundColor: cat.color ?? '#f3f4f6' }}
          >
            <span className="text-2xl leading-none">{cat.icon ?? '📦'}</span>
            <span className="text-[11px] font-medium text-gray-700 text-center leading-tight line-clamp-2 w-full">
              {cat.name}
            </span>
          </button>
        )
      })}
    </div>
  )
}
