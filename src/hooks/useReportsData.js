import { useCallback, useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/context/AuthContext'

/** ISO date for the first day of the month N months ago */
function monthsAgoStart(n) {
  const d = new Date()
  d.setDate(1)
  d.setMonth(d.getMonth() - n)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-01`
}

/**
 * Fetches household + business expenses for the last 3 calendar months.
 * Charts filter / aggregate this data client-side by period.
 */
export function useReportsData() {
  const { user } = useAuth()
  const [householdExpenses, setHousehold] = useState([])
  const [businessExpenses,  setBusiness]  = useState([])
  const [dailyBudget,       setBudget]    = useState(null)
  const [loading,           setLoading]   = useState(true)

  const refetch = useCallback(async () => {
    if (!user) return
    setLoading(true)
    const since = monthsAgoStart(2) // start of 2 months ago → gives 3 months of data

    const [budgetRes, hRes, bRes] = await Promise.all([
      supabase
        .from('budgets')
        .select('daily_budget')
        .eq('user_id', user.id)
        .maybeSingle(),

      supabase
        .from('household_expenses')
        .select('id, expense_date, amount, category_id, payment_method, categories(name, icon, color)')
        .eq('user_id', user.id)
        .gte('expense_date', since)
        .order('expense_date'),

      supabase
        .from('business_expenses')
        .select('id, expense_date, total_amount, channel, payment_method, payment_status, supplier_id, suppliers(name, channel)')
        .eq('user_id', user.id)
        .gte('expense_date', since)
        .order('expense_date'),
    ])

    setBudget(budgetRes.data?.daily_budget ?? null)
    setHousehold(hRes.data ?? [])
    setBusiness(bRes.data ?? [])
    setLoading(false)
  }, [user])

  useEffect(() => { refetch() }, [refetch])

  return { householdExpenses, businessExpenses, dailyBudget, loading, refetch }
}
