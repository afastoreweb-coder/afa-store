import { useEffect, useState } from 'react'
import { getSupabase } from '../../lib/supabase'

/** Unread notification count for the admin bell. RLS scopes rows to the signed-in admin. */
export function useNotificationCount() {
  const [count, setCount] = useState(0)
  useEffect(() => {
    const supabase = getSupabase()
    if (!supabase) return
    let alive = true
    const load = async () => {
      const [{ count: unread }, { data: channel }] = await Promise.all([
        supabase.from('notifications').select('id', { count: 'exact', head: true }).eq('is_read', false),
        supabase.from('notification_channels').select('dashboard_enabled').maybeSingle(),
      ])
      if (alive) setCount(channel?.dashboard_enabled === false ? 0 : unread ?? 0)
    }
    void load()
    const subscription = supabase.channel('afa-admin-bell-count')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'notifications' }, () => { void load() })
      .subscribe()
    return () => { alive = false; void supabase.removeChannel(subscription) }
  }, [])
  return count
}
