import { clsx } from 'clsx'
import { twMerge } from 'tailwind-merge'

export function cn(...inputs) {
  return twMerge(clsx(inputs))
}

/** Format a number as Thai Baht */
export function formatCurrency(amount) {
  return new Intl.NumberFormat('th-TH', {
    style: 'currency',
    currency: 'THB',
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(amount ?? 0)
}

/** Format a date string (YYYY-MM-DD) or Date object for display */
export function formatDate(date) {
  if (!date) return ''
  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(new Date(date + 'T00:00:00'))
}

/** Format a date relative to today (วันนี้ / เมื่อวาน / formatted) */
export function formatDateRelative(isoDate) {
  const today = todayISO()
  const d = new Date()
  d.setDate(d.getDate() - 1)
  const yesterday = toISO(d)
  if (isoDate === today) return 'วันนี้'
  if (isoDate === yesterday) return 'เมื่อวาน'
  return formatDate(isoDate)
}

/** Return today's date as YYYY-MM-DD (local time) */
export function todayISO() {
  return toISO(new Date())
}

/** ISO string for start of current week (Monday) */
export function startOfWeekISO() {
  const d = new Date()
  const day = d.getDay() // 0=Sun
  const diff = day === 0 ? -6 : 1 - day
  const mon = new Date(d)
  mon.setDate(d.getDate() + diff)
  return toISO(mon)
}

/** ISO string for first day of current month */
export function startOfMonthISO() {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-01`
}

/** Number of days in the current month */
export function daysInCurrentMonth() {
  const d = new Date()
  return new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate()
}

function toISO(d) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

/** Capitalise first letter */
export function capitalise(str = '') {
  return str.charAt(0).toUpperCase() + str.slice(1)
}

export const PAYMENT_METHODS = ['cash', 'credit_card', 'transfer']
export const CHANNELS = ['farmer', 'shopee', 'lazada', 'tiktok', 'supplier', 'other']
export const PAYMENT_STATUSES = ['pending', 'paid']
