# CLAUDE.md — PWA Expense Tracker

> Working memory for AI assistants and developers.
> Read this first before making any changes.

---

## Tech Stack & Why

| Layer | Choice | Reason |
|-------|--------|--------|
| Framework | React 18 + Vite 5 | Fast HMR, ESM-native, excellent PWA plugin |
| Styling | Tailwind CSS 3 | Utility-first, easy mobile-first responsive |
| UI Components | shadcn/ui (Radix UI) | Accessible, unstyled base — we own the styles |
| Backend | Supabase | Auth + PostgreSQL + RLS in one service, free tier |
| Charts | Recharts 3.8 | Declarative React charts, good mobile rendering |
| PWA | vite-plugin-pwa | Zero-config service worker + manifest |
| Export | SheetJS (xlsx) | Client-side Excel export, no server needed |
| Routing | React Router v6 | Industry standard, nested layouts |

**Why NOT Next.js?** — This is a PWA for 2 users on mobile. No SSR needed. Vite gives faster build + better PWA support.

**Why Supabase?** — Built-in auth, RLS policies isolate data per user automatically, no backend code needed.

---

## Folder Structure

```
src/
├── App.jsx                   # Root: BrowserRouter + providers + routes
├── main.jsx                  # React DOM entry
├── index.css                 # Tailwind base + CSS variables (shadcn theme)
│
├── context/
│   ├── AuthContext.jsx       # session, user, loading, signOut
│   └── ToastContext.jsx      # Global toast/snackbar system
│
├── lib/
│   ├── supabase.js           # Supabase client (singleton)
│   ├── utils.js              # cn(), formatCurrency(), date helpers
│   ├── exportXlsx.js         # SheetJS export functions
│   └── version.js            # APP_VERSION + CHANGELOG — update here on every release
│
├── hooks/
│   ├── useBudget.js          # Daily budget + month expenses aggregation
│   ├── useCategories.js      # Category CRUD + auto-seed defaults
│   ├── useSuppliers.js       # Supplier list fetch
│   ├── useRawMaterials.js    # Raw material CRUD + autoSave
│   └── useReportsData.js     # 3-month expense fetch for charts
│
├── pages/
│   ├── DashboardPage.jsx     # Home: budget widget + recent list (H+B merged)
│   ├── HouseholdPage.jsx     # Household expense list + filter
│   ├── BusinessPage.jsx      # Business expense list + channel filter
│   ├── CategoriesPage.jsx    # Category CRUD
│   ├── SuppliersPage.jsx     # Supplier CRUD + bank account copy
│   ├── RawMaterialsPage.jsx  # Raw material CRUD
│   ├── ReportsPage.jsx       # 3-tab reports: ครัวเรือน / ธุรกิจ / สรุปเดือน
│   ├── MorePage.jsx          # Navigation hub for secondary pages
│   └── SettingsPage.jsx      # Budget, account, export, delete, version
│
├── components/
│   ├── auth/
│   │   └── AuthPage.jsx      # Login + Register (email/password)
│   ├── layout/
│   │   ├── AppLayout.jsx     # Outlet + BottomNav wrapper
│   │   └── BottomNav.jsx     # 5-tab bottom navigation
│   ├── household/
│   │   ├── ExpenseSheet.jsx      # Bottom sheet: add/edit household expense
│   │   ├── CategoryPicker.jsx    # Horizontal scroll category selector
│   │   ├── BudgetCards.jsx       # Today/week/month budget stat cards
│   │   └── SwipeableItem.jsx     # Swipe-left delete (mobile) + hover edit (desktop)
│   ├── business/
│   │   ├── BusinessExpenseSheet.jsx  # Bottom sheet: add/edit business expense
│   │   ├── ChannelPicker.jsx         # Channel selector (farmer/platform/supplier/other)
│   │   ├── SupplierSearch.jsx        # Inline autocomplete supplier picker
│   │   └── RawMaterialSearch.jsx     # Autocomplete + price history + auto-save
│   ├── charts/
│   │   ├── chartUtils.js         # Pure functions: buildDailyData, buildCategoryData, etc.
│   │   ├── HouseholdCharts.jsx   # DailyBar + CategoryDonut + CumulativeLine
│   │   ├── BusinessCharts.jsx    # ChannelBar + ChannelPie + SupplierTable + PaymentBreakdown
│   │   ├── MonthlySummary.jsx    # SummaryStats + MonthlyComparison + TopCategories
│   │   └── InsightCards.jsx      # Auto-generated text insight cards (all 3 tabs)
│   ├── settings/
│   │   ├── ExportPanel.jsx       # Desktop-only Excel export UI
│   │   └── DataManagement.jsx    # Bulk delete by date range
│   └── ui/                       # shadcn/ui primitives (button, input, dialog, etc.)
│
supabase/
└── migrations/
    ├── 001_initial_schema.sql    # All tables + RLS + indexes + triggers
    ├── 002_raw_materials.sql     # raw_materials table
    └── 003_add_platform_channel.sql  # ALTER CHECK constraint to add 'platform'
```

---

## Design Decisions

### 1. Data isolation via RLS (not application code)
Every table has `user_id UUID REFERENCES auth.users`. RLS policies enforce `auth.uid() = user_id` at the DB level. Application code never needs to filter by user — Supabase does it automatically. This means two users with the same email/password still see completely separate data.

### 2. Client-side chart aggregation
`useReportsData` fetches 3 months of raw expenses in one query. All filtering, grouping, and aggregation happens in `chartUtils.js` pure functions on the client. This avoids complex SQL and keeps the hook simple.

### 3. SwipeableItem: mobile swipe + desktop hover
- Mobile: CSS `transform: translateX()` reveal red strip on swipe-left → delete
- Desktop: `group` + `group-hover:opacity-100` shows Pencil + Trash2 buttons
- Both share the same component — responsive via `md:hidden` / `hidden md:flex`

### 4. SupplierSearch inline rendering
The supplier dropdown renders **in document flow** (not `position: absolute`) inside a `Dialog`. This avoids the classic `overflow-y: auto` clipping problem where absolute dropdowns get cut off by the modal's scroll container.

### 5. Optimistic UI pattern
Add/edit operations: insert a temp row with a `tempId` immediately, then replace with the real DB row on success, or rollback on error. Used in DashboardPage recent list.

### 6. Channel normalization
Legacy channels `shopee`, `lazada`, `tiktok` exist in DB (from migration 001). New UI only shows/creates `platform` instead. `normaliseChannel()` in `ChannelPicker.jsx` maps old values → `platform` for display purposes. The DB still stores the original value.

### 7. Email/Password auth (no magic link)
`signInWithPassword` / `signUp` — session is created immediately (no email confirmation step) because Supabase → Authentication → Providers → Email → "Confirm email" is **OFF**. Session persists 60 days via `persistSession: true`.

### 8. Version tracking
`src/lib/version.js` is the single source of truth. Update `APP_VERSION`, `VERSION_DATE`, and add an entry to `CHANGELOG` on every meaningful release. The Settings page reads from this file automatically.

---

## Environment Variables

```env
# Required — get from Supabase Dashboard → Project Settings → API
VITE_SUPABASE_URL=https://xxxxxxxxxxxx.supabase.co
VITE_SUPABASE_ANON_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
```

Both must be set in:
- `.env.local` for local dev
- Vercel Dashboard → Settings → Environment Variables for production

---

## Gotchas & Edge Cases

### Auth
- **"Confirm email" must be OFF** in Supabase. If ON, `signUp` returns `{ session: null }` with no error — user appears registered but can't log in. The `AuthPage.jsx` explicitly checks `!data.session` and shows a helpful error.
- To manually confirm an existing stuck account: `UPDATE auth.users SET email_confirmed_at = NOW() WHERE email = '...'`
- To reset a forgotten password via SQL: `UPDATE auth.users SET encrypted_password = crypt('NewPass', gen_salt('bf')) WHERE id = '...'`

### Database
- `confirmed_at` column in `auth.users` is a **generated column** — cannot be updated directly. Only update `email_confirmed_at`.
- Deleting a Supabase Auth user fails if they have rows in any table with FK references. Delete their data first, then the user.
- The `channel` CHECK constraint must be ALTERed when adding new channel values — see migration 003.

### PWA / Mobile
- iOS Safari: `navigator.clipboard.writeText()` may fail in some contexts. The copy button in SuppliersPage has a `document.execCommand('copy')` fallback.
- PWA install on iOS: Share → Add to Home Screen (no install banner like Android).
- After Vercel deploy, users must close and reopen the PWA (or pull-to-refresh) to get the new service worker.

### Charts
- Recharts `<Cell>` component must be a direct child of `<Bar>` or `<Pie>` — do not wrap in fragments.
- `buildCumulativeData` stops drawing lines at `todayDay()` for the current month to avoid showing future zeros.

### Desktop vs Mobile
- `ExportPanel` is `hidden md:block` — Excel export only on ≥768px screens.
- `SwipeableItem` delete strip is `md:hidden` — swipe only on mobile.
- Desktop shows hover edit/delete buttons instead.

### Vite Port
- Dev server runs on port **5174** (set in `vite.config.js → server.port`).

---

## Common Commands

```bash
# Install dependencies
npm install

# Dev server (localhost:5174)
npm run dev

# Production build
npm run build

# Preview production build locally
npm run preview
```

---

## Deployment (Vercel)

1. Push to GitHub
2. Vercel → New Project → Import repo
3. Framework: Vite (auto-detected)
4. Build command: `npm run build`
5. Output directory: `dist`
6. Environment Variables: add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`
7. Deploy — every `git push` to main triggers auto-redeploy
