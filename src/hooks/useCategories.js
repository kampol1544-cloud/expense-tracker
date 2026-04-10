import { useCallback, useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/context/AuthContext'

export const DEFAULT_CATEGORIES = [
  { name: 'อาหาร',           icon: '🍚', color: '#fef9c3' },
  { name: 'ค่าเดินทาง',      icon: '🚗', color: '#dbeafe' },
  { name: 'ค่าสาธารณูปโภค', icon: '💡', color: '#fef3c7' },
  { name: 'ของใช้ในบ้าน',   icon: '🏠', color: '#dcfce7' },
  { name: 'สุขภาพ/ยา',       icon: '💊', color: '#fee2e2' },
  { name: 'บันเทิง',         icon: '🎬', color: '#f3e8ff' },
  { name: 'เสื้อผ้า',        icon: '👕', color: '#ffe4e6' },
  { name: 'การศึกษา',        icon: '📚', color: '#e0f2fe' },
  { name: 'อื่นๆ',           icon: '📦', color: '#f1f5f9' },
]

/**
 * Fetches the user's categories. On first use, seeds DEFAULT_CATEGORIES automatically.
 * @param {object} opts
 * @param {boolean} [opts.onlyActive=false]
 */
export function useCategories({ onlyActive = false } = {}) {
  const { user } = useAuth()
  const [categories, setCategories] = useState([])
  const [loading, setLoading] = useState(true)

  const fetch = useCallback(async () => {
    if (!user) return
    setLoading(true)

    let query = supabase
      .from('categories')
      .select('*')
      .eq('user_id', user.id)
      .order('name')

    if (onlyActive) query = query.eq('is_active', true)

    const { data, error } = await query

    if (error) {
      console.error('useCategories:', error.message)
      setLoading(false)
      return
    }

    if ((data ?? []).length === 0) {
      // First login: seed default categories
      const { data: seeded, error: seedErr } = await supabase
        .from('categories')
        .insert(DEFAULT_CATEGORIES.map(c => ({ ...c, user_id: user.id, is_active: true })))
        .select()

      if (!seedErr) {
        setCategories((seeded ?? []).filter(c => !onlyActive || c.is_active))
      }
    } else {
      setCategories(data)
    }

    setLoading(false)
  }, [user, onlyActive])

  useEffect(() => { fetch() }, [fetch])

  return { categories, loading, refetch: fetch }
}
