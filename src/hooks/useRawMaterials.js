import { useCallback, useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/context/AuthContext'

export function useRawMaterials() {
  const { user } = useAuth()
  const [materials, setMaterials] = useState([])
  const [loading,   setLoading]   = useState(true)

  const refetch = useCallback(async () => {
    if (!user) return
    setLoading(true)
    const { data } = await supabase
      .from('raw_materials')
      .select('*')
      .eq('user_id', user.id)
      .order('name')
    setMaterials(data ?? [])
    setLoading(false)
  }, [user])

  useEffect(() => { refetch() }, [refetch])

  /** Normalize name: trim + collapse multiple spaces */
  function normalizeName(name) {
    return name.trim().replace(/\s+/g, ' ')
  }

  /** Upsert a material. Pass id=null to insert. */
  async function saveMaterial(id, { name, default_price, unit, type = 'raw' }) {
    const payload = {
      user_id:       user.id,
      name:          normalizeName(name),
      default_price: Number(default_price) || 0,
      unit:          unit?.trim() || null,
      type,
      updated_at:    new Date().toISOString(),
    }
    if (id) {
      const res = await supabase.from('raw_materials').update(payload).eq('id', id).select().single()
      if (!res.error) setMaterials(prev => prev.map(m => m.id === id ? res.data : m))
      return res
    } else {
      const res = await supabase.from('raw_materials').insert(payload).select().single()
      if (!res.error) setMaterials(prev => [...prev, res.data].sort((a, b) => a.name.localeCompare(b.name, 'th')))
      return res
    }
  }

  async function deleteMaterial(id) {
    const res = await supabase.from('raw_materials').delete().eq('id', id)
    if (!res.error) setMaterials(prev => prev.filter(m => m.id !== id))
    return res
  }

  /**
   * Auto-save: find existing by name (case-insensitive) or create new.
   * @param {string} name
   * @param {number} defaultPrice
   * @param {'raw'|'packaging'} type
   */
  async function autoSave(name, defaultPrice = 0, type = 'raw') {
    const normalized = normalizeName(name)
    const existing = materials.find(
      m => m.name.toLowerCase() === normalized.toLowerCase()
    )
    if (existing) return existing

    const res = await supabase
      .from('raw_materials')
      .insert({ user_id: user.id, name: normalized, default_price: Number(defaultPrice) || 0, type })
      .select()
      .single()

    if (!res.error && res.data) {
      setMaterials(prev => [...prev, res.data].sort((a, b) => a.name.localeCompare(b.name, 'th')))
      return res.data
    }
    return null
  }

  return { materials, loading, refetch, saveMaterial, deleteMaterial, autoSave }
}
