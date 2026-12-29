import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { requireActiveAdmin } from '@/lib/admin-auth'
import { expirableLeadStatuses, isPastEventDate, leadStatuses, indiaToday } from '@/lib/leads/status'
import { createAdminClient } from '@/lib/supabase/admin'

const sources = ['website', 'instagram', 'whatsapp', 'call', 'referral', 'other'] as const
const statuses = leadStatuses
const eventTypes = ['60th-marriage', '70th-marriage', '80th-marriage'] as const
const eventSessions = ['one_session', 'two_sessions'] as const
const packageTypes = ['basic', 'premium'] as const

const createLeadSchema = z.object({
  source: z.enum(sources),
  contactName: z.string().trim().min(1).max(150),
  city: z.string().trim().max(150).optional().or(z.literal('')),
  mobile: z.string().trim().min(7).max(30).optional().or(z.literal('')),
  email: z.string().trim().email().max(320).optional().or(z.literal('')),
  requirementSummary: z.string().trim().max(2000).optional().or(z.literal('')),
  eventDate: z.string().date().optional().or(z.literal('')),
  eventEndDate: z.string().date().optional().or(z.literal('')),
  eventType: z.enum(eventTypes).optional().or(z.literal('')),
  eventSession: z.enum(eventSessions).optional().or(z.literal('')),
  packageType: z.enum(packageTypes).optional().or(z.literal('')),
  totalMembers: z.coerce.number().int().min(1).max(10000).optional().or(z.literal('')),
  status: z.enum(statuses).default('new'),
  nextFollowUpAt: z.string().datetime().optional().nullable(),
}).superRefine((input, context) => {
  if (input.eventDate && input.eventEndDate && input.eventEndDate <= input.eventDate) {
    context.addIssue({ code: 'custom', path: ['eventEndDate'], message: 'The to date must be after the event date.' })
  }
})

export async function GET(request: NextRequest) {
  const authorization = await requireActiveAdmin()
  if ('response' in authorization) return authorization.response

  const params = request.nextUrl.searchParams
  const status = params.get('status')
  const source = params.get('source')
  const query = params.get('q')?.trim()
  const page = Math.max(1, Math.min(100000, Number.parseInt(params.get('page') || '1', 10) || 1))
  const pageSize = [5, 10, 25, 50].includes(Number(params.get('pageSize'))) ? Number(params.get('pageSize')) : 5
  const eventDate = params.get('eventDate')
  const eventMonth = params.get('eventMonth')
  const supabase = createAdminClient()

  const { error: expiryError } = await supabase.from('leads').update({ status: 'expired' }).lt('event_date', indiaToday()).in('status', expirableLeadStatuses)
  if (expiryError) {
    console.error('Unable to expire past-event leads', { code: expiryError.code, message: expiryError.message })
  }

  const includeCompletedBookings = params.get('includeCompletedBookings') === 'true'
  let leadsQuery = supabase.from('leads').select(includeCompletedBookings ? '*' : '*, completed_booking_links:celebration_booking_leads(celebration_bookings!inner(status))', { count: 'exact' }).order('created_at', { ascending: false }).order('id', { ascending: false }).range((page - 1) * pageSize, page * pageSize - 1)
  if (!includeCompletedBookings) leadsQuery = leadsQuery.eq('completed_booking_links.celebration_bookings.status', 'completed').is('completed_booking_links', null)
  if (status === 'expired') leadsQuery = leadsQuery.eq('status', 'expired')
  else if (!eventMonth && !eventDate) leadsQuery = leadsQuery.neq('status', 'expired')
  if (statuses.includes(status as (typeof statuses)[number]) && status !== 'expired') leadsQuery = leadsQuery.eq('status', status)
  if (sources.includes(source as (typeof sources)[number])) leadsQuery = leadsQuery.eq('source', source)
  if (eventDate && /^\d{4}-\d{2}-\d{2}$/.test(eventDate)) leadsQuery = leadsQuery.eq('event_date', eventDate)
  if (eventMonth && /^\d{4}-(0[1-9]|1[0-2])$/.test(eventMonth)) {
    const [year, month] = eventMonth.split('-').map(Number)
    const nextMonth = `${month === 12 ? year + 1 : year}-${String(month === 12 ? 1 : month + 1).padStart(2, '0')}-01`
    leadsQuery = leadsQuery.gte('event_date', `${eventMonth}-01`).lt('event_date', nextMonth)
  }
  if (params.get('followUp') === 'overdue') leadsQuery = leadsQuery.in('status', expirableLeadStatuses).lt('next_follow_up_at', new Date().toISOString())
  if (params.get('followUp') === 'upcoming') leadsQuery = leadsQuery.in('status', expirableLeadStatuses).gte('next_follow_up_at', new Date().toISOString())
  if (params.get('created') === 'today') {
    const start = new Date(`${indiaToday()}T00:00:00+05:30`)
    leadsQuery = leadsQuery.gte('created_at', start.toISOString()).lt('created_at', new Date(start.getTime() + 86400000).toISOString())
  }
  if (query) {
    const safeQuery = query.replace(/[,().]/g, ' ')
    leadsQuery = leadsQuery.or(`contact_name.ilike.%${safeQuery}%,mobile.ilike.%${safeQuery}%,email.ilike.%${safeQuery}%,city.ilike.%${safeQuery}%`)
  }

  const { data, error, count } = await leadsQuery
  if (error) return NextResponse.json({ error: 'Unable to load leads' }, { status: 500 })
  return NextResponse.json({ leads: data ?? [], total: count ?? 0 })
}

export async function POST(request: NextRequest) {
  const authorization = await requireActiveAdmin()
  if ('response' in authorization) return authorization.response

  let body: unknown
  try { body = await request.json() } catch { return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 }) }
  const parsed = createLeadSchema.safeParse(body)
  if (!parsed.success) return NextResponse.json({ error: 'Please check the lead details', details: parsed.error.flatten().fieldErrors }, { status: 400 })

  const input = parsed.data
  const supabase = createAdminClient()
  const duplicateChecks = [
    input.mobile ? supabase.from('leads').select('id, contact_name').eq('mobile', input.mobile).limit(1) : Promise.resolve({ data: [] }),
    input.email ? supabase.from('leads').select('id, contact_name').ilike('email', input.email).limit(1) : Promise.resolve({ data: [] }),
  ]
  const [mobileMatch, emailMatch] = await Promise.all(duplicateChecks)
  const existing = mobileMatch.data?.[0] ?? emailMatch.data?.[0]
  if (existing) return NextResponse.json({ error: `A lead already exists for ${existing.contact_name}`, leadId: existing.id }, { status: 409 })

  const { data, error } = await supabase.from('leads').insert({
    source: input.source,
    status: isPastEventDate(input.eventDate) ? 'expired' : input.status,
    contact_name: input.contactName,
    city: input.city || null,
    mobile: input.mobile || null,
    email: input.email || null,
    requirement_summary: input.requirementSummary || null,
    event_date: input.eventDate || null,
    event_end_date: input.eventSession === 'two_sessions' ? input.eventEndDate || null : null,
    event_type: input.eventType || null,
    event_session: input.eventSession || null,
    package_type: input.packageType || null,
    total_members: input.totalMembers === '' || input.totalMembers === undefined ? null : input.totalMembers,
    next_follow_up_at: input.nextFollowUpAt ?? null,
  }).select('*').single()
  if (error) return NextResponse.json({ error: 'Unable to create lead' }, { status: 500 })
  return NextResponse.json({ lead: data }, { status: 201 })
}
