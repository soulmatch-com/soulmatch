import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { requireActiveAdmin } from '@/lib/admin-auth'
import { createAdminClient } from '@/lib/supabase/admin'

const itemSchema = z.object({ serviceId: z.string().uuid(), quantity: z.number().int().min(1).max(10000), unitPrice: z.number().finite().min(0).max(99_999_999), descriptionOverride: z.string().trim().max(1000).nullable().optional() })
const createQuotationSchema = z.object({
  validUntil: z.string().date().nullable().optional(),
  notes: z.string().trim().max(2000).nullable().optional(),
  leadIds: z.array(z.string().uuid()).max(1, 'A quotation can be linked to only one lead.').default([]),
  items: z.array(itemSchema).min(1).max(100),
}).superRefine(({ items, leadIds }, context) => {
  for (const [values, path] of [[items.map((item) => item.serviceId), 'items'] as const, [leadIds, 'leadIds'] as const]) {
    if (new Set(values).size !== values.length) context.addIssue({ code: 'custom', path: [path], message: 'Duplicate selections are not allowed.' })
  }
})

function quotationNumber() {
  return `QT-${new Date().toISOString().slice(0, 10).replaceAll('-', '')}-${crypto.randomUUID().slice(0, 8).toUpperCase()}`
}

export async function GET(request: NextRequest) {
  const authorization = await requireActiveAdmin()
  if ('response' in authorization) return authorization.response
  const supabase = createAdminClient()
  const hideCompleted = request.nextUrl.searchParams.get('excludeCompletedBookings') === 'true'
  const quotationQuery = hideCompleted
    ? supabase.from('quotations').select('*, completed_booking:celebration_bookings(status), completed_additions:celebration_booking_additional_quotations(celebration_bookings!inner(status))').eq('completed_booking.status', 'completed').is('completed_booking', null).eq('completed_additions.celebration_bookings.status', 'completed').is('completed_additions', null).order('created_at', { ascending: false })
    : supabase.from('quotations').select('*').order('created_at', { ascending: false })
  const [{ data: quotations, error: quotationsError }, { data: services, error: servicesError }, { data: leads, error: leadsError }] = await Promise.all([
    quotationQuery,
    supabase.from('celebration_services').select('id, code, name, description, show_description_in_quotation, display_order, is_active').eq('is_active', true).order('display_order', { ascending: true }),
    supabase.from('leads').select('id, contact_name, mobile, email, source').neq('status', 'expired').order('created_at', { ascending: false }).limit(200),
  ])
  if (quotationsError || servicesError || leadsError) return NextResponse.json({ error: 'Unable to load quotations' }, { status: 500 })
  const quotationIds = (quotations ?? []).map((quotation) => quotation.id)
  const [itemsResult, linksResult, bookingsResult, additionsResult] = quotationIds.length ? await Promise.all([
    supabase.from('quotation_items').select('*').in('quotation_id', quotationIds).order('item_order', { ascending: true }),
    supabase.from('quotation_leads').select('quotation_id, lead_id').in('quotation_id', quotationIds),
    supabase.from('celebration_bookings').select('quotation_id').in('quotation_id', quotationIds),
    supabase.from('celebration_booking_additional_quotations').select('quotation_id').in('quotation_id', quotationIds),
  ]) : [{ data: [], error: null }, { data: [], error: null }, { data: [], error: null }, { data: [], error: null }]
  if (itemsResult.error || linksResult.error || bookingsResult.error || additionsResult.error) return NextResponse.json({ error: 'Unable to load quotation details' }, { status: 500 })
  // Existing quotations can reference inactive services or leads older than the
  // selector's recent-lead window. Keep those references visible when editing.
  const serviceIds = new Set((services ?? []).map(service => service.id))
  const leadIds = new Set((leads ?? []).map(lead => lead.id))
  const missingServiceIds = [...new Set((itemsResult.data ?? []).map(item => item.celebration_service_id))].filter(id => !serviceIds.has(id))
  const missingLeadIds = [...new Set((linksResult.data ?? []).map(link => link.lead_id))].filter(id => !leadIds.has(id))
  const [referencedServices, referencedLeads] = await Promise.all([
    missingServiceIds.length ? supabase.from('celebration_services').select('id, code, name, description, show_description_in_quotation, display_order, is_active').in('id', missingServiceIds) : { data: [], error: null },
    missingLeadIds.length ? supabase.from('leads').select('id, contact_name, mobile, email, source').neq('status', 'expired').in('id', missingLeadIds) : { data: [], error: null },
  ])
  if (referencedServices.error || referencedLeads.error) return NextResponse.json({ error: 'Unable to load quotation references' }, { status: 500 })
  const bookedQuotationIds = [...new Set([...(bookingsResult.data ?? []), ...(additionsResult.data ?? [])].map(row => row.quotation_id).filter(Boolean))]
  return NextResponse.json({ quotations: quotations ?? [], items: itemsResult.data ?? [], links: linksResult.data ?? [], bookedQuotationIds, services: [...(services ?? []), ...(referencedServices.data ?? [])], leads: [...(leads ?? []), ...(referencedLeads.data ?? [])] })
}

export async function POST(request: NextRequest) {
  const authorization = await requireActiveAdmin()
  if ('response' in authorization) return authorization.response
  let body: unknown
  try { body = await request.json() } catch { return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 }) }
  const parsed = createQuotationSchema.safeParse(body)
  if (!parsed.success) return NextResponse.json({ error: 'Please check the quotation details', details: parsed.error.flatten().fieldErrors }, { status: 400 })
  const supabase = createAdminClient()
  const [servicesResult, leadsResult] = await Promise.all([
    supabase.from('celebration_services').select('id').eq('is_active', true).in('id', parsed.data.items.map((item) => item.serviceId)),
    parsed.data.leadIds.length ? supabase.from('leads').select('id').neq('status', 'expired').in('id', parsed.data.leadIds) : Promise.resolve({ data: [], error: null }),
  ])
  if (servicesResult.error || (servicesResult.data?.length ?? 0) !== parsed.data.items.length) return NextResponse.json({ error: 'One or more selected services are no longer available' }, { status: 400 })
  if (leadsResult.error || (leadsResult.data?.length ?? 0) !== parsed.data.leadIds.length) return NextResponse.json({ error: 'One or more selected leads could not be found' }, { status: 400 })
  const { data: quotationId, error: transactionError } = await supabase.rpc('create_admin_quotation', {
    p_quotation_number: quotationNumber(), p_valid_until: parsed.data.validUntil ?? null,
    p_notes: parsed.data.notes ?? null, p_created_by: authorization.admin.id,
    p_items: parsed.data.items.map((item) => ({ service_id: item.serviceId, quantity: item.quantity, unit_price: item.unitPrice, description_override: item.descriptionOverride ?? null })),
    p_lead_ids: parsed.data.leadIds,
  })
  if (transactionError || !quotationId) return NextResponse.json({ error: 'Unable to save quotation details' }, { status: 500 })
  const [quotationResult, itemsResult, linksResult] = await Promise.all([
    supabase.from('quotations').select('*').eq('id', quotationId).maybeSingle(),
    supabase.from('quotation_items').select('*').eq('quotation_id', quotationId).order('item_order', { ascending: true }),
    supabase.from('quotation_leads').select('*').eq('quotation_id', quotationId),
  ])
  if (quotationResult.error || !quotationResult.data || itemsResult.error || linksResult.error) return NextResponse.json({ error: 'Unable to load saved quotation' }, { status: 500 })
  return NextResponse.json({ quotation: quotationResult.data, items: itemsResult.data ?? [], links: linksResult.data ?? [] }, { status: 201 })
}
