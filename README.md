# Expense Tracker PWA

แอป Progressive Web App สำหรับบันทึกค่าใช้จ่ายครัวเรือนและธุรกิจ รองรับการใช้งานบนมือถือ (iOS / Android) และเบราว์เซอร์บน desktop

**Version:** 1.1.0 | **Live:** https://expense-tracker-ten-blue-13.vercel.app

---

## Features

### ครัวเรือน
- บันทึกค่าใช้จ่ายพร้อมหมวดหมู่ (อาหาร, เดินทาง, สาธารณูปโภค ฯลฯ)
- เลือกวิธีชำระเงิน: โอนเงิน / เงินสด / บัตรเครดิต
- กรองรายการตามหมวดหมู่และช่วงวัน
- แก้ไข / ลบรายการผ่าน swipe (มือถือ) หรือ hover (desktop)

### ธุรกิจ
- บันทึกการสั่งซื้อวัตถุดิบ: ชื่อสินค้า, จำนวน, ราคาต่อหน่วย, รวม
- เลือก Supplier จาก dropdown (พร้อมค้นหา)
- เลือกช่องทาง: ชาวไร่ / Platform (Shopee/Lazada/TikTok) / Supplier / อื่นๆ
- ติดตามสถานะการชำระ: รอชำระ / ชำระแล้ว

### วัตถุดิบ (Raw Materials)
- จัดเก็บรายการวัตถุดิบพร้อมราคา default และหน่วย
- Autocomplete เมื่อพิมพ์ชื่อในฟอร์มธุรกิจ
- แสดงประวัติราคา 3 ครั้งล่าสุดพร้อม Supplier

### Suppliers
- บันทึกชื่อ, ช่องทาง, เบอร์โทร, เลขบัญชีธนาคาร
- ปุ่ม **คัดลอก** เลขบัญชีด้วยคลิกเดียว พร้อม feedback "คัดลอกแล้ว"
- ปุ่มแก้ไข (ดินสอ) แยกจากการกดที่การ์ด

### Dashboard
- สรุปยอดงบประมาณวันนี้ (เหลือ / เกิน)
- รายการล่าสุดรวม ครัวเรือน + ธุรกิจ
- ปุ่ม Quick-add: บันทึกครัวเรือน / ธุรกิจ

### Reports & Insights
- **Tab ครัวเรือน:** Insight Cards อัตโนมัติ, กราฟรายวัน, Pie chart หมวดหมู่, กราฟสะสม 3 เดือน
- **Tab ธุรกิจ:** Insight Cards, Pie chart ตามช่องทาง, Bar chart, ตาราง Supplier, สัดส่วนการชำระ
- **Tab สรุปเดือน:** ยอดรวม + เปรียบเทียบ เดือนนี้ vs เดือนก่อน

### ตั้งค่า
- ตั้งงบประมาณรายวัน
- จัดการหมวดหมู่ / Suppliers / วัตถุดิบ
- ส่งออก Excel (desktop เท่านั้น)
- ลบข้อมูลตามช่วงวันที่
- แสดง Version + Changelog

---

## Setup Instructions

### ความต้องการ
- Node.js 18+
- npm 9+
- บัญชี Supabase (ฟรี)
- บัญชี GitHub + Vercel (สำหรับ deploy)

### 1. Clone & Install

```bash
git clone <your-repo-url>
cd "PWA expense tracking web app"
npm install
```

### 2. สร้าง Supabase Project

1. ไปที่ [supabase.com](https://supabase.com) → New Project
2. Dashboard → **SQL Editor** → New query
3. รัน migration ตามลำดับ:
   - `supabase/migrations/001_initial_schema.sql`
   - `supabase/migrations/002_raw_materials.sql`
   - `supabase/migrations/003_add_platform_channel.sql`
4. ไปที่ **Authentication → Sign In / Providers → Email** → ปิด **"Confirm email"**
5. ไปที่ **Project Settings → API** → copy Project URL และ anon key

### 3. ตั้งค่า Environment Variables

สร้างไฟล์ `.env.local` ที่ root:

```env
VITE_SUPABASE_URL=https://xxxxxxxxxxxx.supabase.co
VITE_SUPABASE_ANON_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
```

### 4. รัน Development Server

```bash
npm run dev
# เปิด http://localhost:5174
```

### 5. สมัครสมาชิก

เปิด app → กรอก Email + Password → กด "สมัครสมาชิก"
(ต้องปิด "Confirm email" ใน Supabase ก่อน ไม่งั้นจะ login ไม่ได้)

---

## Deploy to Vercel

```bash
# Push to GitHub ก่อน
git add .
git commit -m "initial commit"
git push origin main
```

1. [vercel.com](https://vercel.com) → New Project → Import จาก GitHub
2. Framework: **Vite** (auto-detected)
3. **Settings → Environment Variables** → เพิ่ม:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
4. Deploy → ได้ URL เช่น `https://your-app.vercel.app`
5. ทุกครั้งที่ `git push` → Vercel redeploy อัตโนมัติ

---

## ติดตั้งบนมือถือ (PWA)

**Android Chrome:**
- เปิด URL → จะมี popup "เพิ่มในหน้าจอหลัก" → ติดตั้ง

**iOS Safari:**
- เปิด URL → กดปุ่ม Share (กล่องกับลูกศรขึ้น) → "Add to Home Screen"

---

## Multi-User

- แต่ละ user ที่ login ด้วย email คนละอัน จะเห็นข้อมูลของตัวเองเท่านั้น (RLS)
- ถ้า 2 เครื่องใช้ email เดียวกัน จะเห็นข้อมูลชุดเดียวกัน (sync)

---

## Scripts

```bash
npm run dev      # dev server port 5174
npm run build    # production build → dist/
npm run preview  # preview build locally
```

---

## License

Private project — not for public distribution.
