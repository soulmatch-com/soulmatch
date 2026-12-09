import { NextResponse } from 'next/server'
import { requireActiveAdmin } from '@/lib/admin-auth'
import { createAdminClient } from '@/lib/supabase/admin'
import { expirableLeadStatuses, indiaToday } from '@/lib/leads/status'

export async function GET() {
  const authorization = await requireActiveAdmin()
  if ('response' in authorization) return authorization.response
  const supabase = createAdminClient()
  const startOfToday = new Date(`${indiaToday()}T00:00:00+05:30`)
  const endOfToday = new Date(startOfToday.getTime() + 86400000)
  const { error: expiryError } = await supabase.from('leads').update({ status: 'expired' }).lt('event_date', indiaToday()).in('status', expirableLeadStatuses)
  if (expiryError) return NextResponse.json({ error: 'Unable to update lead status' }, { status: 500 })
  const now = new Date().toISOString()
  const [newToday, pendingFollowUps, overdueFollowUps, confirmed, active] = await Promise.all([
    supabase.from('leads').select('*', { count: 'exact', head: true }).neq('status', 'expired').gte('created_at', startOfToday.toISOString()).lt('created_at', endOfToday.toISOString()),
    supabase.from('leads').select('*', { count: 'exact', head: true }).not('next_follow_up_at', 'is', null).gte('next_follow_up_at', now).in('status', ['new', 'contacted', 'follow_up', 'qualified']),
    supabase.from('leads').select('*', { count: 'exact', head: true }).not('next_follow_up_at', 'is', null).lt('next_follow_up_at', now).in('status', ['new', 'contacted', 'follow_up', 'qualified']),
    supabase.from('leads').select('*', { count: 'exact', head: true }).eq('status', 'confirmed'),
    supabase.from('leads').select('*', { count: 'exact', head: true }).neq('status', 'expired'),
  ])
  if ([newToday, pendingFollowUps, overdueFollowUps, confirmed, active].some(result => result.error)) return NextResponse.json({ error: 'Unable to load lead insights' }, { status: 500 })
  return NextResponse.json({ newToday: newToday.count ?? 0, pendingFollowUps: pendingFollowUps.count ?? 0, overdueFollowUps: overdueFollowUps.count ?? 0, confirmed: confirmed.count ?? 0, active: active.count ?? 0 })
}
