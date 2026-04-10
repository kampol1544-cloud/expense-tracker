/**
 * Excel export helpers using SheetJS.
 * All functions accept pre-fetched expense arrays and return void
 * (they trigger a browser download directly).
 */
import * as XLSX from 'xlsx'

/* ─── formatters ─────────────────────────────────────────────────────── */
const PM_LABEL = { cash: 'เงินสด', credit_card: 'บัตรเครดิต', transfer: 'โอน' }
const ST_LABEL = { pending: 'รอชำระ', paid: 'จ่ายแล้ว' }
const CH_LABEL = {
  farmer:   'เกษตรกร',
  shopee:   'Shopee',
  lazada:   'Lazada',
  tiktok:   'TikTok Shop',
  supplier: 'Supplier',
  other:    'อื่นๆ',
}

/* ─── household sheet ────────────────────────────────────────────────── */
function householdRows(expenses) {
  return expenses.map(e => ({
    'วันที่':       e.expense_date,
    'หมวดหมู่':    e.categories?.name ?? 'ไม่ระบุ',
    'จำนวนเงิน':   Number(e.amount ?? 0),
    'วิธีจ่าย':    PM_LABEL[e.payment_method] ?? e.payment_method,
    'โน้ต':        e.note ?? '',
  }))
}

/* ─── business sheet ─────────────────────────────────────────────────── */
function businessRows(expenses) {
  return expenses.map(e => ({
    'วันที่':         e.expense_date,
    'Supplier':       e.suppliers?.name ?? '',
    'ช่องทาง':       CH_LABEL[e.channel] ?? e.channel,
    'รายการ':         e.item_name ?? '',
    'จำนวน':          Number(e.qty ?? 1),
    'ราคาต่อหน่วย':   Number(e.unit_price ?? 0),
    'รวม':            Number(e.total_amount ?? 0),
    'วิธีจ่าย':      PM_LABEL[e.payment_method] ?? e.payment_method,
    'สถานะ':          ST_LABEL[e.payment_status] ?? e.payment_status,
    'เลขใบเสร็จ':    e.receipt_number ?? '',
    'โน้ต':           e.note ?? '',
  }))
}

/* ─── helpers ────────────────────────────────────────────────────────── */
function applyColumnWidths(ws, rows) {
  if (!rows.length) return
  const keys = Object.keys(rows[0])
  ws['!cols'] = keys.map(k => ({
    wch: Math.max(k.length + 2, ...rows.map(r => String(r[k] ?? '').length + 1)),
  }))
}

function sheetFromRows(rows) {
  const ws = XLSX.utils.json_to_sheet(rows)
  applyColumnWidths(ws, rows)
  return ws
}

function download(wb, filename) {
  XLSX.writeFile(wb, filename)
}

function dateTag(from, to) {
  return `${from}_to_${to}`
}

/* ─── public exports ─────────────────────────────────────────────────── */

/** Export only household expenses */
export function exportHousehold(expenses, from, to) {
  const rows = householdRows(expenses)
  const wb   = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, sheetFromRows(rows), 'ครัวเรือน')
  download(wb, `household_${dateTag(from, to)}.xlsx`)
}

/** Export only business expenses */
export function exportBusiness(expenses, from, to) {
  const rows = businessRows(expenses)
  const wb   = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, sheetFromRows(rows), 'ธุรกิจ')
  download(wb, `business_${dateTag(from, to)}.xlsx`)
}

/** Export both in one workbook */
export function exportFullReport(householdExp, businessExp, from, to) {
  const hRows = householdRows(householdExp)
  const bRows = businessRows(businessExp)
  const wb    = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, sheetFromRows(hRows), 'ครัวเรือน')
  XLSX.utils.book_append_sheet(wb, sheetFromRows(bRows), 'ธุรกิจ')
  download(wb, `expense_report_${dateTag(from, to)}.xlsx`)
}
