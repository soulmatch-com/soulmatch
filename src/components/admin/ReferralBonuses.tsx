'use client'

import { useState } from 'react'
import { useBookingResource } from './booking-workspace-data'

type Bonus = { amount: number; status: 'pending' | 'received'; notes: string | null }
type Assignment = { id: string; status: string; event_vendors: { vendor_name: string } | null; celebration_booking_services: { service_name_snapshot: string } | null; vendor_referral_bonuses: Bonus | null }

export function ReferralBonuses({ bookingId }: { bookingId: string }) {
  const { data, refetch, error } = useBookingResource<{ assignments: Assignment[] }>(bookingId, 'referral-bonuses')
  const [editing, setEditing] = useState<string | null>(null)
  const [amount, setAmount] = useState('')
  const [status, setStatus] = useState<'pending' | 'received'>('pending')
  const [notes, setNotes] = useState('')
  const [message, setMessage] = useState('')
  const [saving, setSaving] = useState(false)
  function edit(a: Assignment) {
    setEditing(a.id); setAmount(a.vendor_referral_bonuses ? String(a.vendor_referral_bonuses.amount) : '')
    setStatus(a.vendor_referral_bonuses?.status ?? 'pending'); setNotes(a.vendor_referral_bonuses?.notes ?? ''); setMessage('')
  }
  async function save(e: React.FormEvent) {
    e.preventDefault(); if (saving) return
    setSaving(true); setMessage('')
    try {
      const response = await fetch(`/api/admin/bookings/${bookingId}/referral-bonuses`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ assignmentId: editing, amount: Number(amount), status, notes }) })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error)
      setEditing(null)
      await refetch({ throwOnError: true })
    } catch (e) { setMessage(e instanceof Error ? e.message : 'Unable to save bonus') } finally { setSaving(false) }
  }
  return <section className="rounded-xl border bg-white p-5">
    <h2 className="font-semibold">Vendor Referral Bonuses</h2>
    <p className="mt-1 text-sm text-slate-500">Track each vendor assignment’s bonus. Received bonuses are included in revenue and profit.</p>
    {(error || message) && <p role="alert" className="mt-3 text-sm text-red-700">{message || error?.message}</p>}
    {!data ? <p className="mt-3 text-sm">Loading bonuses…</p> : !data.assignments.length ? <p className="mt-3 text-sm text-slate-500">Assign a vendor to record a referral bonus.</p> : <div className="mt-3 divide-y">{data.assignments.map(a => <div key={a.id} className="py-3 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-2"><div><strong>{a.event_vendors?.vendor_name || 'Vendor'}</strong> · {a.celebration_booking_services?.service_name_snapshot || 'Service'} <span className="text-slate-500">({a.status})</span><p>{a.vendor_referral_bonuses ? `${new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' }).format(Number(a.vendor_referral_bonuses.amount))} · ${a.vendor_referral_bonuses.status}` : 'No bonus recorded'}</p></div><button type="button" className="rounded border px-3 py-2" onClick={() => edit(a)}>{a.vendor_referral_bonuses ? 'Edit bonus' : 'Add bonus'}</button></div>
      {editing === a.id && <form onSubmit={save} className="mt-3 grid gap-3 sm:grid-cols-2"><label>Amount (₹)<input required type="number" min="0.01" max="9999999999.99" step="0.01" className="block w-full rounded border p-2" value={amount} onChange={e => setAmount(e.target.value)} /></label><label>Status<select className="block w-full rounded border p-2" value={status} onChange={e => setStatus(e.target.value as 'pending' | 'received')}><option value="pending">Pending</option><option value="received">Received</option></select></label><label className="sm:col-span-2">Notes<textarea maxLength={2000} className="block w-full rounded border p-2" value={notes} onChange={e => setNotes(e.target.value)} /></label><div className="flex gap-2"><button type="submit" disabled={saving} className="rounded bg-purple-700 px-3 py-2 text-white">{saving ? 'Saving…' : 'Save bonus'}</button><button type="button" disabled={saving} className="rounded border px-3 py-2" onClick={() => setEditing(null)}>Cancel</button></div></form>}
    </div>)}</div>}
  </section>
}
