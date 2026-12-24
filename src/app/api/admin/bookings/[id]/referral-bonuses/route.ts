import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { requireActiveAdmin } from '@/lib/admin-auth'
import { createAdminClient } from '@/lib/supabase/admin'

const schema = z.object({ assignmentId: z.string().uuid(), amount: z.number().positive().max(9999999999.99).refine(n => Math.abs(n * 100 - Math.round(n * 100)) < 0.00001), status: z.enum(['pending', 'received']), notes: z.string().trim().max(2000).optional() })

export async function GET(_: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireActiveAdmin(); if ('response' in auth) return auth.response
  const { id } = await params
  const { data, error } = await createAdminClient().from('event_vendor_assignments').select('id,status,event_vendors(vendor_name),celebration_booking_services(service_name_snapshot),vendor_referral_bonuses(amount,status,notes)').eq('booking_id', id).order('created_at', { ascending: false })
  return error ? NextResponse.json({ error: 'Unable to load referral bonuses' }, { status: 500 }) : NextResponse.json({ assignments: data ?? [] })
}

export async function PUT(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireActiveAdmin(); if ('response' in auth) return auth.response
  let body: unknown; try { body = await request.json() } catch { return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 }) }
  const parsed = schema.safeParse(body); if (!parsed.success) return NextResponse.json({ error: 'Enter a valid amount and status' }, { status: 400 })
  const { id } = await params; const db = createAdminClient()
  const { data: assignment, error: lookupError } = await db.from('event_vendor_assignments').select('id').eq('id', parsed.data.assignmentId).eq('booking_id', id).maybeSingle()
  if (lookupError) return NextResponse.json({ error: 'Unable to check assignment' }, { status: 500 })
  if (!assignment) return NextResponse.json({ error: 'Vendor assignment not found' }, { status: 404 })
  const { error } = await db.from('vendor_referral_bonuses').upsert({ assignment_id: assignment.id, amount: parsed.data.amount, status: parsed.data.status, notes: parsed.data.notes || null, updated_by: auth.admin.id, updated_at: new Date().toISOString() })
  return error ? NextResponse.json({ error: 'Unable to save referral bonus' }, { status: 500 }) : NextResponse.json({ ok: true })
}
