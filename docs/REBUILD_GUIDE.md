# REBUILD_GUIDE.md — สร้าง App ใหม่ตั้งแต่ต้น

คู่มือ step-by-step สำหรับสร้าง PWA Expense Tracker ขึ้นมาใหม่ทั้งหมด
เรียงลำดับตามที่ควรทำจริง

---

## ภาพรวม

| ขั้นตอน | สิ่งที่ต้องทำ | เวลาโดยประมาณ |
|---------|-------------|--------------|
| 1 | Setup Supabase | 15 นาที |
| 2 | Scaffold React+Vite+Tailwind | 20 นาที |
| 3 | Auth + Layout | 30 นาที |
| 4 | Core data hooks | 30 นาที |
| 5 | Household expense feature | 45 นาที |
| 6 | Business expense feature | 60 นาที |
| 7 | Dashboard | 30 นาที |
| 8 | Reports & Charts | 60 นาที |
| 9 | Settings & Utilities | 30 นาที |
| 10 | PWA + Deploy | 20 นาที |

---

## ขั้นตอนที่ 1 — Supabase Setup

### 1.1 สร้าง Project
1. ไปที่ [supabase.com](https://supabase.com) → "New Project"
2. ตั้งชื่อ, เลือก region ใกล้ที่สุด (Singapore), ตั้ง database password
3. รอ project เริ่มต้น (~2 นาที)

### 1.2 รัน Migrations
ไปที่ **SQL Editor → New query** แล้วรันทีละไฟล์:

**Migration 1: Initial Schema**
```sql
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

CREATE TABLE categories (
  id            UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id       UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name          TEXT NOT NULL,
  icon          TEXT,
  color         TEXT,
  budget_daily  DECIMAL(12,2),
  is_active     BOOLEAN NOT NULL DEFAULT TRUE,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE household_expenses (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id         UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  category_id     UUID REFERENCES categories(id) ON DELETE SET NULL,
  amount          DECIMAL(12,2) NOT NULL CHECK (amount >= 0),
  payment_method  TEXT NOT NULL CHECK (payment_method IN ('cash','credit_card','transfer')),
  note            TEXT,
  expense_date    DATE NOT NULL DEFAULT CURRENT_DATE,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE suppliers (
  id            UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id       UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name          TEXT NOT NULL,
  channel       TEXT NOT NULL CHECK (channel IN ('farmer','shopee','lazada','tiktok','supplier','other','platform')),
  bank_account  TEXT,
  phone         TEXT,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE business_expenses (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id         UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  supplier_id     UUID REFERENCES suppliers(id) ON DELETE SET NULL,
  item_name       TEXT NOT NULL,
  quantity        DECIMAL(12,3) NOT NULL CHECK (quantity >= 0),
  unit_price      DECIMAL(12,2) NOT NULL CHECK (unit_price >= 0),
  total_amount    DECIMAL(12,2) NOT NULL CHECK (total_amount >= 0),
  payment_method  TEXT NOT NULL CHECK (payment_method IN ('cash','credit_card','transfer')),
  payment_status  TEXT NOT NULL DEFAULT 'pending' CHECK (payment_status IN ('pending','paid')),
  channel         TEXT NOT NULL CHECK (channel IN ('farmer','shopee','lazada','tiktok','supplier','other','platform')),
  note            TEXT,
  receipt_number  TEXT,
  expense_date    DATE NOT NULL DEFAULT CURRENT_DATE,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE budgets (
  id            UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id       UUID NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  daily_budget  DECIMAL(12,2) NOT NULL CHECK (daily_budget >= 0),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE raw_materials (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id       UUID NOT NULL REFERENCES auth.users,
  name          TEXT NOT NULL,
  default_price NUMERIC NOT NULL DEFAULT 0,
  unit          TEXT,
  created_at    TIMESTAMPTZ DEFAULT NOW(),
  updated_at    TIMESTAMPTZ DEFAULT NOW()
);

-- Indexes
CREATE INDEX idx_household_expenses_user_date ON household_expenses (user_id, expense_date DESC);
CREATE INDEX idx_business_expenses_user_date  ON business_expenses  (user_id, expense_date DESC);
CREATE INDEX idx_categories_user              ON categories          (user_id, is_active);
CREATE INDEX raw_materials_user_name          ON raw_materials       (user_id, name);

-- updated_at trigger function
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN NEW.updated_at = NOW(); RETURN NEW; END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_household_updated_at   BEFORE UPDATE ON household_expenses FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER trg_business_updated_at    BEFORE UPDATE ON business_expenses  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER trg_budgets_updated_at     BEFORE UPDATE ON budgets             FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER set_raw_materials_updated_at BEFORE UPDATE ON raw_materials    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- RLS
ALTER TABLE categories         ENABLE ROW LEVEL SECURITY;
ALTER TABLE household_expenses ENABLE ROW LEVEL SECURITY;
ALTER TABLE suppliers          ENABLE ROW LEVEL SECURITY;
ALTER TABLE business_expenses  ENABLE ROW LEVEL SECURITY;
ALTER TABLE budgets             ENABLE ROW LEVEL SECURITY;
ALTER TABLE raw_materials       ENABLE ROW LEVEL SECURITY;

CREATE POLICY "own" ON categories         FOR ALL USING (auth.uid()=user_id) WITH CHECK (auth.uid()=user_id);
CREATE POLICY "own" ON household_expenses FOR ALL USING (auth.uid()=user_id) WITH CHECK (auth.uid()=user_id);
CREATE POLICY "own" ON suppliers          FOR ALL USING (auth.uid()=user_id) WITH CHECK (auth.uid()=user_id);
CREATE POLICY "own" ON business_expenses  FOR ALL USING (auth.uid()=user_id) WITH CHECK (auth.uid()=user_id);
CREATE POLICY "own" ON budgets            FOR ALL USING (auth.uid()=user_id) WITH CHECK (auth.uid()=user_id);
CREATE POLICY "users manage own raw_materials" ON raw_materials FOR ALL USING (auth.uid()=user_id) WITH CHECK (auth.uid()=user_id);
```

### 1.3 ปิด Email Confirmation
**Authentication → Sign In / Providers → Email → ปิด "Confirm email" → Save**

### 1.4 Copy API Keys
**Project Settings → API:**
- Project URL → `VITE_SUPABASE_URL`
- anon/public key → `VITE_SUPABASE_ANON_KEY`

---

## ขั้นตอนที่ 2 — Scaffold Project

```bash
npm create vite@latest expense-tracker -- --template react
cd expense-tracker
npm install

# Core dependencies
npm install @supabase/supabase-js react-router-dom recharts xlsx lucide-react
npm install class-variance-authority clsx tailwind-merge
npm install @radix-ui/react-dialog @radix-ui/react-label @radix-ui/react-select @radix-ui/react-separator @radix-ui/react-slot @radix-ui/react-tabs

# Dev dependencies
npm install -D tailwindcss autoprefixer postcss tailwindcss-animate vite-plugin-pwa
npx tailwindcss init -p
```

### vite.config.js
```js
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
import path from 'path'

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      manifest: {
        name: 'Expense Tracker',
        short_name: 'Expenses',
        theme_color: '#3b82f6',
        background_color: '#ffffff',
        display: 'standalone',
        orientation: 'portrait',
        icons: [
          { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png' },
        ]
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,ico,png,svg}'],
        runtimeCaching: [{
          urlPattern: /^https:\/\/.*\.supabase\.co\/.*/i,
          handler: 'NetworkFirst',
          options: { cacheName: 'supabase-cache', expiration: { maxEntries: 10, maxAgeSeconds: 300 } }
        }]
      }
    })
  ],
  server: { port: 5174 },
  resolve: { alias: { '@': path.resolve(__dirname, './src') } }
})
```

### tailwind.config.js
ใช้ shadcn/ui config พร้อม CSS variables (ดูไฟล์ต้นฉบับ)

### .env.local
```
VITE_SUPABASE_URL=https://xxxx.supabase.co
VITE_SUPABASE_ANON_KEY=eyJ...
```

---

## ขั้นตอนที่ 3 — Auth & Layout

### สร้างไฟล์เหล่านี้ตามลำดับ:

**`src/lib/supabase.js`**
```js
import { createClient } from '@supabase/supabase-js'
export const supabase = createClient(
  import.meta.env.VITE_SUPABASE_URL,
  import.meta.env.VITE_SUPABASE_ANON_KEY,
  { auth: { persistSession: true, autoRefreshToken: true } }
)
```

**`src/context/AuthContext.jsx`**
- `useEffect` → `supabase.auth.getSession()` + `onAuthStateChange`
- exports: `session`, `user`, `loading`, `signOut`

**`src/context/ToastContext.jsx`**
- Global toast/snackbar
- exports: `useToast()` → `toast({ message, type })`

**`src/components/auth/AuthPage.jsx`**
- Login / Register toggle
- `signInWithPassword` / `signUp`
- Check `data.session` after signUp → show error if null
- Password show/hide toggle
- Thai error messages

**`src/components/layout/BottomNav.jsx`**
- 5 tabs: Dashboard (Home), Household (ShoppingCart), Business (Briefcase), Reports (BarChart2), More (Menu)
- `useLocation()` for active state

**`src/components/layout/AppLayout.jsx`**
- `<Outlet />` (page content) + `<BottomNav />`
- `pb-24` padding so content clears bottom nav

**`src/App.jsx`**
- `BrowserRouter → AuthProvider → ToastProvider → AppRoutes`
- if no session → `<AuthPage />`
- if session → routes inside `<AppLayout />`

**Routes:**
```
/           → DashboardPage
/household  → HouseholdPage
/business   → BusinessPage
/reports    → ReportsPage
/more       → MorePage
/categories → CategoriesPage
/suppliers  → SuppliersPage
/settings   → SettingsPage
/raw-materials → RawMaterialsPage
```

---

## ขั้นตอนที่ 4 — Core Data Hooks

### `src/lib/utils.js`
```js
// cn() — merge Tailwind classes
export function cn(...inputs) { return twMerge(clsx(inputs)) }

// Date helpers
export function todayISO() { return new Date().toISOString().split('T')[0] }
export function startOfMonthISO() { /* YYYY-MM-01 */ }
export function startOfWeekISO() { /* this Monday */ }
export function daysInCurrentMonth() { /* days in current month */ }

// Currency
export function formatCurrency(n) { return `฿${Number(n).toLocaleString('th-TH')}` }
```

### `src/hooks/useCategories.js`
- Fetch from `categories` table
- Auto-seed 9 default Thai categories on first login
- `onlyActive` option

### `src/hooks/useSuppliers.js`
- Fetch from `suppliers` table, order by name

### `src/hooks/useRawMaterials.js`
- Fetch, `saveMaterial(id, data)`, `deleteMaterial(id)`, `autoSave(name, price)`

### `src/hooks/useBudget.js`
- Fetch `budgets` + `household_expenses` for current month
- Calculate: today/week/month spent, remaining, budgets

### `src/hooks/useReportsData.js`
- Parallel fetch: budgets + household(3mo) + business(3mo)
- Returns raw arrays — charts aggregate client-side

---

## ขั้นตอนที่ 5 — Household Expense Feature

### `src/components/household/CategoryPicker.jsx`
- Horizontal scroll row of category pills
- Props: `categories[]`, `value`, `onChange`
- Active state: colored background matching category color

### `src/components/household/SwipeableItem.jsx`
- Mobile: `touchstart`/`touchmove`/`touchend` → `translateX` → reveal red strip
- Desktop: `group-hover:opacity-100` Pencil + Trash2 buttons
- Props: `onDelete`, `onTap` (edit), `children`

```jsx
// Desktop hover buttons
<div className="hidden md:flex absolute inset-y-0 right-0 items-center pr-3 gap-1 opacity-0 group-hover:opacity-100 transition-opacity z-10">
  <button onClick={e=>{e.stopPropagation(); onTap()}}><Pencil /></button>
  <button onClick={e=>{e.stopPropagation(); onDelete?.()}}><Trash2 /></button>
</div>
```

### `src/components/household/ExpenseSheet.jsx`
- Bottom sheet (Dialog) for add/edit
- Fields: amount (numeric), category (CategoryPicker), payment_method, note, expense_date
- Default payment: `transfer`
- Optimistic insert → replace with DB row

### `src/pages/HouseholdPage.jsx`
- List with SwipeableItem
- Filter chips: by category
- FAB (+) to open ExpenseSheet
- Edit: open sheet pre-filled

---

## ขั้นตอนที่ 6 — Business Expense Feature

### `src/components/business/ChannelPicker.jsx`
- Channel options: `['farmer', 'platform', 'supplier', 'other']`
- CHANNEL_META: icon + label + color for each channel (including legacy shopee/lazada/tiktok for display)
- `normaliseChannel(ch)`: maps shopee/lazada/tiktok → 'platform'
- exports: `ChannelPicker`, `ChannelBadge`, `CHANNEL_META`

### `src/components/business/SupplierSearch.jsx`
- Searchable dropdown — renders INLINE (not absolute position) to avoid Dialog clipping
- ChevronDown toggle, outside-click close
- Shows name + channel icon + phone

### `src/components/business/RawMaterialSearch.jsx`
- Autocomplete as user types
- Select existing → fill price from `default_price`
- New name → "➕ เพิ่ม 'xxx' ใหม่" → calls `onAutoSave`
- PriceHistory: last 3 purchases of same item_name

### `src/components/business/BusinessExpenseSheet.jsx`
- Fields: item_name (RawMaterialSearch), quantity (step=1), unit_price (step=1),
  total_amount (auto), channel (ChannelPicker), supplier (SupplierSearch),
  payment_method, payment_status, tracking_number, expense_date, note
- Default payment: `transfer`
- `tracking_number` in UI → stored as `receipt_number` in DB

### `src/pages/BusinessPage.jsx`
- List with SwipeableItem
- Channel filter chips (only picker channels, not legacy)
- Payment status toggle (pending/paid)

---

## ขั้นตอนที่ 7 — Dashboard

### `src/pages/DashboardPage.jsx`

**Budget widget:**
```jsx
// if no budget set:
<Link to="/settings"><div>ยังไม่ได้ตั้งงบประมาณ → แตะเพื่อตั้งค่า</div></Link>

// if budget set:
<div className={budgetOver ? 'bg-red-50' : 'bg-white'}>
  <p>{budgetOver ? '−' : ''}{formatCurrency(Math.abs(budgetRemaining))}</p>
  <p>ตั้งไว้ {formatCurrency(budget)}</p>
  <p>ใช้ไป {formatCurrency(todayHousehold)}</p>
</div>
```

**Recent list:**
- Merge household + business arrays by `created_at`
- Sort descending, take top 10
- Each item: SwipeableItem with type badge (🏠 / 💼)
- Edit → open respective sheet pre-filled

---

## ขั้นตอนที่ 8 — Reports & Charts

### `src/components/charts/chartUtils.js`
Pure utility functions (no React):
- `currentYM()`, `monthAgoYM(n)`, `ymToLabel(ym)`, `todayDay()`
- `shortBaht(v)` — format number: 1500→"1.5K"
- `buildDailyData(expenses, ym, dailyBudget)` → array for BarChart
- `buildCategoryData(expenses)` → sorted categories with color/icon
- `buildCumulativeData(expenses, yms)` → overlaid day-by-day cumulative
- `buildMonthlyTotals(h, b, yms)` → grouped bar data
- `buildChannelData(expenses)` → channel totals
- `buildPaymentData(h, b)` → payment method breakdown
- `buildSupplierData(expenses)` → supplier totals ranked

### `src/components/charts/HouseholdCharts.jsx`
- Period tabs: เดือนนี้ / เดือนก่อน / 3 เดือน
- HouseholdInsights (InsightCards)
- DailyBarChart (ComposedChart + Bar + ReferenceLine for budget)
- CategoryDonut (PieChart with percentage labels)
- CumulativeChart (multi-line comparison)

### `src/components/charts/BusinessCharts.jsx`
- BusinessInsights (InsightCards)
- ChannelPieChart (Donut — สัดส่วนช่องทาง)
- ChannelBarChart (Bar chart sorted by total)
- SupplierTable (ranked list top 10)
- PaymentBreakdown (segment bar)

### `src/components/charts/MonthlySummary.jsx`
- SummaryInsights (InsightCards)
- SummaryStats (2 stat cards + % change)
- MonthlyComparison (grouped bar 3 months)
- TopCategories (horizontal progress bars)

### `src/components/charts/InsightCards.jsx`
3 exported components: `HouseholdInsights`, `BusinessInsights`, `SummaryInsights`
Each generates 2-3 insight cards automatically from expense data:
- หมวด/ช่องทาง/supplier ที่ใช้มากสุด
- Trend % vs เดือนก่อน
- งบประมาณที่ใช้ไป %

---

## ขั้นตอนที่ 9 — Settings & Utilities

### `src/pages/SettingsPage.jsx`
Sections:
1. **Account** — email display + logout
2. **งบประมาณ** — daily budget input (upsert to budgets table)
3. **จัดการข้อมูล** — links to categories / suppliers / raw-materials
4. **ส่งออก** — ExportPanel (desktop only `hidden md:block`)
5. **ลบข้อมูล** — DataManagement (collapsible)
6. **เวอร์ชั่น** — APP_VERSION + CHANGELOG from `src/lib/version.js`

### `src/lib/exportXlsx.js`
```js
import * as XLSX from 'xlsx'
// exportHousehold(expenses, from, to)
// exportBusiness(expenses, from, to)
// exportFullReport(hExp, bExp, from, to)
// Auto-size columns via worksheet['!cols']
```

### `src/lib/version.js`
```js
export const APP_VERSION  = '1.1.0'
export const VERSION_DATE = '2026-04-11'
export const CHANGELOG    = [ { version, date, notes: [] }, ... ]
```
**Update this file on every release.**

### `src/pages/SuppliersPage.jsx`
- CRUD with Dialog
- SupplierCard: channel icon + phone + bank account badge + copy button
- Copy button: `navigator.clipboard.writeText()` + fallback `execCommand` + "คัดลอกแล้ว" state
- Edit button (Pencil) separate from card tap

### `src/pages/RawMaterialsPage.jsx`
- CRUD with Dialog
- Fields: name, default_price (step=1), unit (dropdown)
- Unit options: กก., กรัม, ลิตร, มล., อัน, ชิ้น, แพ็ค, ถุง, กล่อง, อื่นๆ
- Search filter

---

## ขั้นตอนที่ 10 — PWA Icons & Deploy

### สร้าง PWA Icons
วาง 2 ไฟล์ใน `public/`:
- `pwa-192x192.png`
- `pwa-512x512.png`

(ใช้ [realfavicongenerator.net](https://realfavicongenerator.net) หรือ Figma export)

### Push to GitHub
```bash
git init
git add .
git commit -m "feat: initial release v1.0.0"
git remote add origin https://github.com/your/repo.git
git push -u origin main
```

### Deploy Vercel
1. [vercel.com](https://vercel.com) → New Project → Import GitHub repo
2. Framework: Vite (auto)
3. Environment Variables:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
4. Deploy
5. ทุก `git push` → auto-redeploy

### ติดตั้ง PWA บนมือถือ
- Android: Chrome popup "Add to Home Screen"
- iOS: Safari → Share → Add to Home Screen

---

## Versioning Convention

เมื่อแก้ไข app:
1. แก้ `APP_VERSION` ใน `src/lib/version.js`
   - `PATCH` (1.0.x) = bug fix
   - `MINOR` (1.x.0) = feature ใหม่
   - `MAJOR` (x.0.0) = redesign ใหญ่
2. เพิ่ม entry ใน `CHANGELOG` array (ล่าสุดไว้บนสุด)
3. `git commit -m "feat: description v1.x.x"`
4. `git push`

---

## Common Gotchas เมื่อ Rebuild

| ปัญหา | วิธีแก้ |
|-------|---------|
| Login ไม่ได้หลัง signup | ปิด "Confirm email" ใน Supabase Auth settings |
| Dropdown ถูกตัดโดย Dialog | ใช้ inline rendering แทน `position: absolute` |
| SwipeableItem ทำงานบน desktop ไม่ได้ | ใช้ `group-hover` buttons แทน touch events |
| channel 'platform' error | รัน migration 003 เพื่อ ALTER CHECK constraint |
| Delete user ใน Supabase ไม่ได้ | ลบ data rows ก่อน แล้วค่อยลบ user |
| Budget widget ไม่แสดง | ต้องเรนเดอร์เสมอ แม้ budget = null → แสดง link ไปตั้งค่า |
| PWA ไม่อัปเดตหลัง deploy | ปิด-เปิด app (SW อัปเดตอัตโนมัติรอบถัดไป) |
| Excel export ไม่แสดงบนมือถือ | ตั้งใจให้เป็น `hidden md:block` — desktop only |
