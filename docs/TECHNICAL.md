# TECHNICAL.md — PWA Expense Tracker

Technical reference: database schema, data flow, business logic, dependencies.

---

## Dependencies & Versions

```json
{
  "react": "^18.3.1",
  "react-dom": "^18.3.1",
  "react-router-dom": "^6.27.0",
  "@supabase/supabase-js": "^2.45.4",
  "recharts": "^3.8.1",
  "xlsx": "^0.18.5",
  "lucide-react": "^0.454.0",
  "class-variance-authority": "^0.7.0",
  "clsx": "^2.1.1",
  "tailwind-merge": "^2.5.4",
  "@radix-ui/react-dialog": "^1.1.2",
  "@radix-ui/react-label": "^2.1.0",
  "@radix-ui/react-select": "^2.1.2",
  "@radix-ui/react-separator": "^1.1.0",
  "@radix-ui/react-slot": "^1.1.0",
  "@radix-ui/react-tabs": "^1.1.1"
}
```

```json
devDependencies: {
  "vite": "^5.4.10",
  "@vitejs/plugin-react": "^4.3.3",
  "vite-plugin-pwa": "^0.21.0",
  "tailwindcss": "^3.4.14",
  "autoprefixer": "^10.4.20",
  "postcss": "^8.4.47",
  "tailwindcss-animate": "^1.0.7"
}
```

---

## Database Schema

### Table: `categories`
```sql
id            UUID PRIMARY KEY DEFAULT uuid_generate_v4()
user_id       UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE
name          TEXT NOT NULL               -- e.g. "อาหาร"
icon          TEXT                        -- emoji e.g. "🍚"
color         TEXT                        -- hex e.g. "#fef9c3"
budget_daily  DECIMAL(12,2)               -- per-category daily budget (optional, unused in UI)
is_active     BOOLEAN NOT NULL DEFAULT TRUE
created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
```

### Table: `household_expenses`
```sql
id              UUID PRIMARY KEY DEFAULT uuid_generate_v4()
user_id         UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE
category_id     UUID REFERENCES categories(id) ON DELETE SET NULL
amount          DECIMAL(12,2) NOT NULL CHECK (amount >= 0)
payment_method  TEXT NOT NULL CHECK (payment_method IN ('cash','credit_card','transfer'))
note            TEXT
expense_date    DATE NOT NULL DEFAULT CURRENT_DATE
created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()   -- auto-updated by trigger
```

### Table: `suppliers`
```sql
id            UUID PRIMARY KEY DEFAULT uuid_generate_v4()
user_id       UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE
name          TEXT NOT NULL
channel       TEXT NOT NULL CHECK (channel IN (
                'farmer','shopee','lazada','tiktok','supplier','other','platform'
              ))
bank_account  TEXT       -- free-form e.g. "123-4-56789-0"
phone         TEXT
created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
```

### Table: `business_expenses`
```sql
id              UUID PRIMARY KEY DEFAULT uuid_generate_v4()
user_id         UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE
supplier_id     UUID REFERENCES suppliers(id) ON DELETE SET NULL
item_name       TEXT NOT NULL              -- raw material / product name
quantity        DECIMAL(12,3) NOT NULL CHECK (quantity >= 0)
unit_price      DECIMAL(12,2) NOT NULL CHECK (unit_price >= 0)
total_amount    DECIMAL(12,2) NOT NULL CHECK (total_amount >= 0)  -- qty * unit_price
payment_method  TEXT NOT NULL CHECK (payment_method IN ('cash','credit_card','transfer'))
payment_status  TEXT NOT NULL DEFAULT 'pending' CHECK (payment_status IN ('pending','paid'))
channel         TEXT NOT NULL CHECK (channel IN (
                  'farmer','shopee','lazada','tiktok','supplier','other','platform'
                ))
note            TEXT
receipt_number  TEXT       -- used as "tracking number" in UI (column kept as receipt_number)
expense_date    DATE NOT NULL DEFAULT CURRENT_DATE
created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()   -- auto-updated by trigger
```

### Table: `budgets`
```sql
id            UUID PRIMARY KEY DEFAULT uuid_generate_v4()
user_id       UUID NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE
daily_budget  DECIMAL(12,2) NOT NULL CHECK (daily_budget >= 0)
updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
```
One row per user. Upsert pattern: `INSERT ... ON CONFLICT (user_id) DO UPDATE`.

### Table: `raw_materials`
```sql
id            UUID PRIMARY KEY DEFAULT gen_random_uuid()
user_id       UUID NOT NULL REFERENCES auth.users
name          TEXT NOT NULL
default_price NUMERIC NOT NULL DEFAULT 0
unit          TEXT       -- e.g. "กก.", "ลิตร", "อัน"
created_at    TIMESTAMPTZ DEFAULT NOW()
updated_at    TIMESTAMPTZ DEFAULT NOW()   -- auto-updated by trigger
```

### Indexes
```sql
idx_household_expenses_user_date   ON household_expenses (user_id, expense_date DESC)
idx_business_expenses_user_date    ON business_expenses  (user_id, expense_date DESC)
idx_business_expenses_payment_status ON business_expenses (user_id, payment_status)
idx_categories_user                ON categories (user_id, is_active)
raw_materials_user_name            ON raw_materials (user_id, name)
```

### Triggers
`update_updated_at_column()` function auto-sets `updated_at = NOW()` on UPDATE for:
- `household_expenses`
- `business_expenses`
- `budgets`
- `raw_materials`

### Row Level Security Policies
All 5 tables have RLS enabled. Policy pattern: `FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id)`.

---

## Authentication Flow

```
User opens app
  → AuthContext.getSession() → loads from localStorage
  → if session: render app
  → if no session: render AuthPage

AuthPage (Login mode):
  supabase.auth.signInWithPassword({ email, password })
  → onAuthStateChange fires → session set → app renders

AuthPage (Register mode):
  supabase.auth.signUp({ email, password })
  → check data.session (null if "Confirm email" is ON → show error)
  → if session: AuthContext updates → app renders

Session persistence:
  persistSession: true → stored in localStorage
  autoRefreshToken: true → Supabase refreshes JWT automatically
  Token lifetime: 60 days (Supabase default)
```

---

## Data Flow

### Add Household Expense
```
ExpenseSheet (form) 
  → supabase.insert({ user_id, category_id, amount, payment_method, note, expense_date })
  → DashboardPage.refetch() → recent list updates
  → HouseholdPage.refetch() → list updates
  → useBudget.refetch() → budget widget updates
```

### Add Business Expense
```
BusinessExpenseSheet (form)
  → RawMaterialSearch: if new name → useRawMaterials.autoSave(name) → insert raw_materials row
  → supabase.insert({ user_id, supplier_id, item_name, quantity, unit_price, total_amount,
                      payment_method, payment_status, channel, note, receipt_number, expense_date })
  → BusinessPage.refetch()
  → DashboardPage.refetch()
```

### Reports Data Flow
```
ReportsPage mounts
  → useReportsData.refetch()
  → parallel fetch: budgets + household_expenses(3mo) + business_expenses(3mo)
  → data stored in state

Tab: ครัวเรือน → HouseholdCharts
  → chartUtils.buildDailyData()     → DailyBarChart
  → chartUtils.buildCategoryData()  → CategoryDonut
  → chartUtils.buildCumulativeData() → CumulativeChart
  → InsightCards.HouseholdInsights() → auto insight text

Tab: ธุรกิจ → BusinessCharts
  → chartUtils.buildChannelData()   → ChannelPieChart + ChannelBarChart
  → chartUtils.buildSupplierData()  → SupplierTable
  → chartUtils.buildPaymentData()   → PaymentBreakdown
  → InsightCards.BusinessInsights() → auto insight text

Tab: สรุปเดือน → MonthlySummary
  → chartUtils.buildMonthlyTotals() → MonthlyComparison
  → chartUtils.buildCategoryData()  → TopCategories
  → InsightCards.SummaryInsights()  → auto insight text
```

---

## Business Logic

### Budget Calculation
```
daily_budget (stored in DB)
↓
today_spent   = sum(household_expenses where expense_date = today)
week_spent    = sum(household_expenses where expense_date >= monday)
month_spent   = sum(household_expenses where expense_date >= 1st of month)

today_remaining  = daily_budget - today_spent
week_remaining   = daily_budget * 7 - week_spent
month_remaining  = daily_budget * daysInMonth - month_spent

If remaining < 0 → "over budget" → red UI
```

### Total Amount (Business)
`total_amount = quantity * unit_price` — calculated in the form UI before saving. DB stores the pre-calculated value.

### Channel Normalization
Old DB values `shopee`, `lazada`, `tiktok` are mapped to `platform` for display only via `normaliseChannel()` in `ChannelPicker.jsx`. The original DB value is preserved.

### Raw Material Auto-Save
When user types a new material name in `BusinessExpenseSheet`:
1. `useRawMaterials.autoSave(name, price)` is called
2. Checks `materials` array for case-insensitive match
3. If found: returns existing material (no DB write)
4. If not found: inserts new row in `raw_materials`

### Category Auto-Seed
First time `useCategories` runs for a new user:
- Queries `categories` → empty array
- Auto-inserts 9 default Thai categories
- Returns seeded list

---

## Supabase Queries Reference

### Dashboard Recent List
```js
// Household (last 10)
supabase.from('household_expenses')
  .select('id, amount, expense_date, note, payment_method, created_at, categories(name, icon, color)')
  .eq('user_id', user.id)
  .order('created_at', { ascending: false })
  .limit(10)

// Business (last 10)
supabase.from('business_expenses')
  .select('id, item_name, total_amount, expense_date, channel, payment_status, created_at, suppliers(name)')
  .eq('user_id', user.id)
  .order('created_at', { ascending: false })
  .limit(10)
```

### Reports (3 months)
```js
const since = '2026-02-01'  // 2 months ago start
supabase.from('household_expenses')
  .select('id, expense_date, amount, category_id, payment_method, categories(name, icon, color)')
  .eq('user_id', user.id)
  .gte('expense_date', since)
  .order('expense_date')
```

### Budget Upsert
```js
supabase.from('budgets')
  .upsert({ user_id, daily_budget }, { onConflict: 'user_id' })
```

---

## PWA Configuration

```js
// vite.config.js — VitePWA settings
{
  registerType: 'autoUpdate',     // SW updates silently in background
  manifest: {
    display: 'standalone',        // no browser chrome when installed
    orientation: 'portrait',
    theme_color: '#3b82f6',
  },
  workbox: {
    // Cache Supabase API responses for 5 minutes (NetworkFirst strategy)
    runtimeCaching: [{
      urlPattern: /^https:\/\/.*\.supabase\.co\/.*/i,
      handler: 'NetworkFirst',
      options: { expiration: { maxAgeSeconds: 300 } }
    }]
  }
}
```

---

## File: `src/lib/version.js`

Single source of truth for versioning. Update on every release:

```js
export const APP_VERSION  = '1.1.0'       // bump this
export const VERSION_DATE = '2026-04-11'  // update date
export const CHANGELOG = [
  {
    version: '1.1.0',
    date: '2026-04-11',
    notes: ['...'],
  },
  // add new entries at top
]
```

---

## Excel Export (SheetJS)

`src/lib/exportXlsx.js` exports 3 functions:

| Function | Sheet | Columns |
|----------|-------|---------|
| `exportHousehold(expenses, dateFrom, dateTo)` | ครัวเรือน | วันที่, หมวดหมู่, จำนวนเงิน, วิธีชำระ, หมายเหตุ |
| `exportBusiness(expenses, dateFrom, dateTo)` | ธุรกิจ | วันที่, รายการ, จำนวน, ราคา/หน่วย, รวม, ช่องทาง, Supplier, วิธีชำระ, สถานะ, tracking |
| `exportFullReport(hExpenses, bExpenses, dateFrom, dateTo)` | 2 sheets | รวมทั้งสองประเภท |

Column widths are auto-sized using `worksheet['!cols']`.
Export UI is `hidden md:block` — only available on desktop (≥768px).
