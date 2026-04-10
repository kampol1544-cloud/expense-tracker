import { useState } from 'react'
import { useReportsData } from '@/hooks/useReportsData'
import { HouseholdCharts } from '@/components/charts/HouseholdCharts'
import { BusinessCharts } from '@/components/charts/BusinessCharts'
import { MonthlySummary } from '@/components/charts/MonthlySummary'
import { Loader2 } from 'lucide-react'

const TABS = [
  { id: 'household', label: 'ครัวเรือน' },
  { id: 'business',  label: 'ธุรกิจ' },
  { id: 'summary',   label: 'สรุปเดือน' },
]

export function ReportsPage() {
  const [tab, setTab] = useState('household')
  const { householdExpenses, businessExpenses, dailyBudget, loading } = useReportsData()

  return (
    <div className="pb-28 min-h-dvh bg-gray-50">

      {/* Header */}
      <div className="bg-white border-b px-4 pt-5 pb-0 sticky top-0 z-30">
        <h1 className="text-2xl font-bold mb-3">รายงาน</h1>
        {/* Tab bar */}
        <div className="flex">
          {TABS.map(t => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`flex-1 py-2.5 text-sm font-semibold border-b-2 transition-colors ${
                tab === t.id
                  ? 'border-primary text-primary'
                  : 'border-transparent text-muted-foreground'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {/* Content */}
      <div className="px-4 py-4">
        {loading ? (
          <div className="flex flex-col items-center gap-3 py-20 text-muted-foreground">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
            <p className="text-sm">กำลังโหลดข้อมูล...</p>
          </div>
        ) : (
          <>
            {tab === 'household' && (
              <HouseholdCharts
                householdExpenses={householdExpenses}
                dailyBudget={dailyBudget}
              />
            )}
            {tab === 'business' && (
              <BusinessCharts
                householdExpenses={householdExpenses}
                businessExpenses={businessExpenses}
              />
            )}
            {tab === 'summary' && (
              <MonthlySummary
                householdExpenses={householdExpenses}
                businessExpenses={businessExpenses}
              />
            )}
          </>
        )}
      </div>
    </div>
  )
}
