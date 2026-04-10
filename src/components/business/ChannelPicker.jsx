import { cn } from '@/lib/utils'

/**
 * CHANNEL_META contains all channel values ever used (including legacy shopee/lazada/tiktok
 * for backward-compatible display of existing records).
 * Only PICKER_CHANNELS appear in the ChannelPicker UI.
 */
export const CHANNEL_META = {
  farmer:   { label: 'ชาวสวน / ฟาร์ม', short: 'ชาวสวน',  icon: '🌾' },
  platform: { label: 'Platform (Shopee / Lazada / TikTok)', short: 'Platform', icon: '🛍️' },
  supplier: { label: 'Supplier / ร้านค้า', short: 'ร้านค้า', icon: '🏭' },
  other:    { label: 'อื่นๆ',             short: 'อื่นๆ',   icon: '❓' },
  // legacy — for display of old records only, not shown in picker
  shopee:   { label: 'Shopee',  short: 'Shopee', icon: '🛍️' },
  lazada:   { label: 'Lazada',  short: 'Lazada', icon: '📦' },
  tiktok:   { label: 'TikTok',  short: 'TikTok', icon: '🎵' },
}

const PICKER_CHANNELS = ['farmer', 'platform', 'supplier', 'other']

/** Maps legacy channel values to the new consolidated ones */
export function normaliseChannel(ch) {
  if (ch === 'shopee' || ch === 'lazada' || ch === 'tiktok') return 'platform'
  return ch
}

/** 2×2 grid channel selector */
export function ChannelPicker({ value, onChange }) {
  const normalised = normaliseChannel(value)
  return (
    <div className="grid grid-cols-2 gap-2">
      {PICKER_CHANNELS.map(ch => {
        const { icon, short } = CHANNEL_META[ch]
        const selected = normalised === ch
        return (
          <button
            key={ch}
            type="button"
            onClick={() => onChange(ch)}
            className={cn(
              'flex items-center gap-2 rounded-xl border-2 px-3 py-2.5',
              'min-h-[52px] transition-all active:scale-95 text-left',
              selected
                ? 'border-primary bg-primary/5 text-primary'
                : 'border-border text-muted-foreground hover:border-muted-foreground',
            )}
          >
            <span className="text-xl leading-none shrink-0">{icon}</span>
            <span className="text-xs font-semibold leading-tight">{short}</span>
          </button>
        )
      })}
    </div>
  )
}

/** Compact inline channel badge */
export function ChannelBadge({ channel, className }) {
  const meta = CHANNEL_META[channel]
  if (!meta) return null
  return (
    <span className={cn('inline-flex items-center gap-1 text-xs font-medium px-2 py-0.5 rounded-full bg-gray-100 text-gray-700', className)}>
      {meta.icon} {meta.short}
    </span>
  )
}
