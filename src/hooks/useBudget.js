import { useCallback, useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/context/AuthContext'
import { todayISO, startOfWeekISO, startOfMonthISO, daysInCurrentMonth } from '@/lib/utils'

export function useBudget() {
  const { user } = useAuth()
  const [dailyBudget, setDailyBudget] = useState(null)
  const [foodBudget,  setFoodBudget]  = useState(null)
  const [monthExpenses, setMonthExpenses] = useState([])
  const [loading, setLoading] = useState(true)

  const refetch = useCallback(async () => {
    if (!user) return
    setLoading(true)

    const [budgetRes, expensesRes] = await Promise.all([
      supabase
        .from('budgets')
        .select('daily_budget, food_budget')
        .eq('user_id', user.id)
        .maybeSingle(),
      supabase
        .from('household_expenses')
        .select('amount, expense_date, category_id, categories(name, icon, color)')
        .eq('user_id', user.id)
        .gte('expense_date', startOfMonthISO())
        .order('expense_date'),
    ])

    setDailyBudget(budgetRes.data?.daily_budget ?? null)
    setFoodBudget(budgetRes.data?.food_budget ?? null)
    setMonthExpenses(expensesRes.data ?? [])
    setLoading(false)
  }, [user])

  useEffect(() => { refetch() }, [refetch])

  const today = todayISO()
  const weekStart = startOfWeekISO()

  const todaySpent   = monthExpenses.filter(e => e.expense_date === today).reduce((s, e) => s + Number(e.amount), 0)
  const weekSpent    = monthExpenses.filter(e => e.expense_date >= weekStart).reduce((s, e) => s + Number(e.amount), 0)
  const monthSpent   = monthExpenses.reduce((s, e) => s + Number(e.amount), 0)

  const todayFoodSpent = monthExpenses
    .filter(e => e.expense_date === today && e.categories?.name === 'อาหาร')
    .reduce((s, e) => s + Number(e.amount), 0)

  const todayBudget  = dailyBudget
  const weekBudget   = dailyBudget !== null ? dailyBudget * 7 : null
  const monthBudget  = dailyBudget !== null ? dailyBudget * daysInCurrentMonth() : null

  return {
    loading,
    dailyBudget,
    foodBudget,
    todaySpent,
    weekSpent,
    monthSpent,
    todayFoodSpent,
    todayBudget,
    weekBudget,
    monthBudget,
    todayRemaining:  todayBudget  !== null ? todayBudget  - todaySpent  : null,
    weekRemaining:   weekBudget   !== null ? weekBudget   - weekSpent   : null,
    monthRemaining:  monthBudget  !== null ? monthBudget  - monthSpent  : null,
    foodRemaining:   foodBudget   !== null ? foodBudget   - todayFoodSpent : null,
    monthExpenses,
    refetch,
  }
}
