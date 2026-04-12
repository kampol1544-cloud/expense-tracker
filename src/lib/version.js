/**
 * App version — bump this every time a meaningful change is released.
 *
 * Versioning convention:
 *   MAJOR.MINOR.PATCH
 *   MAJOR — big redesign / breaking change
 *   MINOR — new feature added
 *   PATCH — bug fix / small tweak
 */
export const APP_VERSION  = '1.4.0'
export const VERSION_DATE = '2026-04-13'

/** Changelog shown in Settings page */
export const CHANGELOG = [
  {
    version: '1.4.0',
    date: '2026-04-13',
    notes: [
      'เปลี่ยนงบครัวเรือนเป็นรายเดือนแทนรายวัน (เหมาะกับค่าใช้จ่ายก้อนใหญ่ เช่น ค่าไฟ)',
      'Dashboard: แถบแสดง % การใช้งบสะสมตั้งแต่ต้นเดือน',
      'Dashboard: widget แสดง "งบครัวเรือนเดือนนี้ที่เหลือ" แทนรายวัน',
      'งบอาหารยังเป็นรายวัน (ติดตามค่าอาหารแต่ละวัน)',
    ],
  },
  {
    version: '1.3.0',
    date: '2026-04-12',
    notes: [
      'แยกงบประมาณ: 🏠 ครัวเรือนรายวัน + 🍚 งบอาหาร (ไม่บังคับ)',
      'แสดง widget งบอาหารบน Dashboard เมื่อตั้งค่าแล้ว',
      'ป้องกันหมวด "อาหาร" ไม่ให้ปิดใช้งาน (🔒 หมวดหลัก)',
    ],
  },
  {
    version: '1.2.0',
    date: '2026-04-11',
    notes: [
      'แยกประเภทวัตถุดิบ: 🌿 วัตถุดิบ / 📦 บรรจุภัณฑ์',
      'เตือนอัตโนมัติเมื่อพบรายการที่คล้ายกัน (ป้องกัน duplicate)',
      'เลือกประเภทได้ทันทีตอนเพิ่มรายการใหม่จาก form',
      'Normalize ชื่อรายการ (ตัด space เกิน) ก่อนบันทึก',
      'แก้ bug ยอดวันนี้ไม่อัปเดตเมื่อเปลี่ยนวันที่ย้อนหลัง',
    ],
  },
  {
    version: '1.1.0',
    date: '2026-04-11',
    notes: [
      'เพิ่ม Insight Cards อัตโนมัติในหน้า Reports ทุก tab',
      'เพิ่ม Pie chart แยกช่องทางในแท็บธุรกิจ',
      'เพิ่ม Trend เดือนนี้ vs เดือนก่อนในแท็บธุรกิจ',
      'เพิ่มปุ่มคัดลอกเลขบัญชีธนาคารใน Suppliers',
      'แก้ไขปุ่มแก้ไข Supplier ให้ชัดเจนขึ้น',
    ],
  },
  {
    version: '1.0.0',
    date: '2026-04-01',
    notes: [
      'เปิดตัว app ครั้งแรก',
      'บันทึกค่าใช้จ่ายครัวเรือนและธุรกิจ',
      'ระบบ Login ด้วย Email/Password',
      'Dashboard, Reports, Suppliers, วัตถุดิบ',
      'ส่งออก Excel (บนคอมพิวเตอร์)',
    ],
  },
]
