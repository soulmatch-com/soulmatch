'use client'

import Link from 'next/link'
import { FormEvent, useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import { formatBookingDate } from '@/lib/utils'
import { CalendarDays, CalendarClock, CheckCircle2, Layers, Plus, ExternalLink } from 'lucide-react'

type Booking = {
  id: string; booking_reference: string; quotation_id: string | null; customer_name: string | null; ceremony_type: string | null
  event_date: string | null; status: string; quoted_total: number; currency: string; quotations: { quotation_number: string } | null
}
const money = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' })
const title = (value: string) => value.replaceAll('_', ' ').replace(/\b\w/g, letter => letter.toUpperCase())
const statuses = ['pending_confirmation', 'confirmed', 'planning', 'ready', 'completed', 'cancelled']

export function BookingList() {
  const [bookings, setBookings] = useState<Booking[]>([]), [loading, setLoading] = useState(true), [error, setError] = useState('')
  const [search, setSearch] = useState(''), [status, setStatus] = useState('')
  const [ceremony, setCeremony] = useState(''), [from, setFrom] = useState(''), [to, setTo] = useState('')
  const [page, setPage] = useState(1), [pageSize, setPageSize] = useState(10), [total, setTotal] = useState(0)
  const [sort, setSort] = useState('created_at'), [direction, setDirection] = useState('desc')
  const [stats, setStats] = useState({ total: 0, upcoming: 0, confirmed: 0, completed: 0 })
  const [applied, setApplied] = useState('')
  const load = (query = '', signal?: AbortSignal) => {
    setLoading(true); setError('')
    fetch(`/api/admin/bookings?${query}`, { signal })
      .then(async response => { const data = await response.json(); if (!response.ok) throw new Error(data.error); setBookings(data.bookings); setTotal(data.pagination.total); setStats(data.stats) })
      .catch(error => { if (!signal?.aborted) setError(error instanceof Error ? error.message : 'Unable to load bookings.') })
      .finally(() => { if (!signal?.aborted) setLoading(false) })
  }
  useEffect(() => { const controller = new AbortController(); const params = new URLSearchParams(applied); params.set('excludeCompleted', 'true'); params.set('page', String(page)); params.set('pageSize', String(pageSize)); params.set('sort', sort); params.set('direction', direction); load(params.toString(), controller.signal); return () => controller.abort() }, [applied, page, pageSize, sort, direction])
  function submit(event: FormEvent) {
    event.preventDefault()
    const params = new URLSearchParams()
    if (search) params.set('search', search)
    if (status) params.set('status', status)
    if (ceremony) params.set('ceremony', ceremony)
    if (from) params.set('from', from)
    if (to) params.set('to', to)
    if (from && to && from > to) { setError('The start date must be on or before the end date.'); return }
    setPage(1); setApplied(params.toString())
  }
  function reset() { setSearch(''); setStatus(''); setCeremony(''); setFrom(''); setTo(''); setPage(1); setApplied(''); setError('') }
  function changeSort(column: string) { setPage(1); setDirection(sort === column && direction === 'asc' ? 'desc' : 'asc'); setSort(column) }
  const cards = [{ label: 'Total Bookings', value: stats.total, detail: 'All time bookings', icon: CalendarDays }, { label: 'Upcoming This Month', value: stats.upcoming, detail: 'Active events this month', icon: CalendarClock }, { label: 'Confirmed', value: stats.confirmed, detail: 'Bookings confirmed', icon: CheckCircle2 }, { label: 'Completed', value: stats.completed, detail: 'Events completed', icon: Layers }]
  return <div className="space-y-5 text-[#21123f]">
    <div className="flex flex-wrap items-end justify-between gap-4"><div><nav aria-label="Breadcrumb" className="mb-3 text-sm text-slate-500"><Link href="/admin">Admin</Link> / <span className="font-semibold text-purple-800">Bookings</span></nav><h1 className="text-3xl font-bold">Bookings</h1>
      <p className="mt-1 text-sm text-slate-600">Accepted quotations converted into operational booking records.</p>
    </div><Link href="/admin/quotations" className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-purple-800 px-5 font-semibold text-white hover:bg-purple-900"><Plus className="size-5" /> Add Booking</Link></div>
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{cards.map(({ label, value, detail, icon: Icon }) => <section key={label} className="flex items-center gap-4 rounded-2xl border border-purple-100 bg-white p-5 shadow-sm"><span className="flex size-14 shrink-0 items-center justify-center rounded-xl bg-purple-50 text-purple-700"><Icon className="size-7" /></span><div><h2 className="text-sm font-semibold">{label}</h2><p className="mt-1 text-3xl font-bold">{loading ? '–' : value}</p><p className="text-sm text-slate-500">{detail}</p></div></section>)}</div>
    <div className="rounded-2xl border border-purple-100 bg-white p-4 shadow-sm">
      <form onSubmit={submit} className="grid gap-3 sm:grid-cols-2 xl:grid-cols-[minmax(180px,2fr)_1fr_1fr_1fr_1fr_auto_auto]">
        <input aria-label="Search bookings" value={search} onChange={event => setSearch(event.target.value)} placeholder="Booking Reference or Customer" className="h-11 w-full min-w-0 rounded-md border border-slate-300 px-3 text-base sm:col-span-2 xl:col-span-1 xl:text-sm" />
        <select aria-label="Booking status" value={status} onChange={event => setStatus(event.target.value)} className="h-11 w-full min-w-0 rounded-md border border-slate-300 bg-white px-3 text-base xl:text-sm">
          <option value="">All except completed</option>{statuses.map(item => <option key={item} value={item}>{title(item)}</option>)}
        </select>
        <select aria-label="Ceremony" value={ceremony} onChange={event => setCeremony(event.target.value)} className="h-11 min-w-0 rounded-md border border-slate-300 bg-white px-3 text-sm"><option value="">All Ceremonies</option>{['60th-marriage', '70th-marriage', '80th-marriage', 'not-sure'].map(item => <option key={item}>{item}</option>)}</select>
        <input aria-label="From date" type="date" value={from} onChange={event => setFrom(event.target.value)} className="h-11 min-w-0 rounded-md border border-slate-300 px-3 text-sm" />
        <input aria-label="To date" type="date" value={to} onChange={event => setTo(event.target.value)} className="h-11 min-w-0 rounded-md border border-slate-300 px-3 text-sm" />
        <Button type="button" variant="outline" onClick={reset} className="h-11">Reset</Button><Button type="submit" size="sm" className="h-11 bg-purple-800">Apply Filters</Button>
      </form>
    </div>
    <section className="min-w-0 overflow-hidden rounded-2xl border border-purple-100 bg-white p-4 shadow-sm">
    {error && <p role="alert" className="p-5 text-sm text-rose-700">{error}</p>}
    {loading ? <p className="p-5 text-sm text-slate-500">Loading Bookings…</p> : !bookings.length ? <p className="p-8 text-sm text-slate-500">No bookings match these filters.</p> : <table className="block w-full text-left text-sm xl:table xl:table-fixed">
      <thead className="hidden bg-slate-50 text-xs uppercase text-slate-500 xl:table-header-group"><tr>
        {[['Reference', 'booking_reference'], ['Customer', 'customer_name'], ['Ceremony', 'ceremony_type'], ['Event Date', 'event_date'], ['Quotation', ''], ['Status', 'status'], ['Quoted Amount', 'quoted_total'], ['Actions', '']].map(([label, column]) => <th key={label} scope="col" className="p-3" aria-sort={sort === column ? (direction === 'asc' ? 'ascending' : 'descending') : undefined}>{column ? <button type="button" onClick={() => changeSort(column)}>{label} ↕</button> : label}</th>)}
      </tr></thead>
      <tbody className="block xl:table-row-group">{bookings.map(booking => <tr key={booking.id} className="grid grid-cols-2 gap-3 border-t p-4 [overflow-wrap:anywhere] xl:table-row xl:p-0">
        <td className="col-span-2 block min-w-0 font-medium xl:table-cell xl:p-3"><Link className="inline-flex min-h-11 items-center text-slate-900 underline underline-offset-2 xl:min-h-9" href={`/admin/bookings/${booking.id}`}>{booking.booking_reference}</Link></td>
        <td className="col-span-2 block min-w-0 xl:table-cell xl:p-3"><span className="mb-1 block text-xs text-slate-500 xl:hidden">Customer</span>{booking.customer_name || 'Multiple / Unassigned'}</td>
        <td className="block min-w-0 xl:table-cell xl:p-3"><span className="mb-1 block text-xs text-slate-500 xl:hidden">Ceremony</span>{booking.ceremony_type || '—'}</td>
        <td className="block min-w-0 xl:table-cell xl:p-3"><span className="mb-1 block text-xs text-slate-500 xl:hidden">Event Date</span>{booking.event_date ? formatBookingDate(booking.event_date) : '—'}</td>
        <td className="block min-w-0 xl:table-cell xl:p-3"><span className="mb-1 block text-xs text-slate-500 xl:hidden">Quotation</span>{booking.quotation_id && booking.quotations?.quotation_number ? <Link className="font-medium text-purple-800 underline underline-offset-2" href={`/admin/quotations/${booking.quotation_id}/edit`}>{booking.quotations.quotation_number}</Link> : '—'}</td>
        <td className="block min-w-0 xl:table-cell xl:p-3"><span className="mb-1 block text-xs text-slate-500 xl:hidden">Status</span><span className={`inline-block rounded-full px-2 py-1 ${booking.status === 'confirmed' ? 'bg-green-100 text-green-800' : booking.status === 'completed' ? 'bg-blue-100 text-blue-800' : 'bg-purple-100 text-purple-800'}`}>{title(booking.status)}</span></td>
        <td className="col-span-2 block min-w-0 font-medium xl:table-cell xl:p-3"><span className="mb-1 block text-xs font-normal text-slate-500 xl:hidden">Quoted Amount</span>{booking.currency && booking.currency !== 'INR' ? new Intl.NumberFormat('en-IN', { style: 'currency', currency: booking.currency }).format(booking.quoted_total) : money.format(booking.quoted_total)}</td>
        <td className="col-span-2 block xl:table-cell xl:p-3"><Link href={`/admin/bookings/${booking.id}`} className="inline-flex items-center gap-2 rounded-lg border border-purple-200 px-3 py-2 font-semibold text-purple-800">Open <ExternalLink className="size-4" /></Link></td>
      </tr>)}</tbody>
    </table>}
    <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t pt-4 text-sm text-slate-600"><p>Showing {total ? (page - 1) * pageSize + 1 : 0}–{Math.min(page * pageSize, total)} of {total} bookings</p><div className="flex items-center gap-3"><label>Rows per page <select value={pageSize} onChange={event => { setPageSize(Number(event.target.value)); setPage(1) }} className="ml-2 rounded-md border p-2">{[10, 25, 50, 100].map(n => <option key={n}>{n}</option>)}</select></label><button type="button" disabled={page === 1} onClick={() => setPage(page - 1)} className="rounded border p-2 disabled:opacity-40">Previous</button><span>Page {page} of {Math.max(1, Math.ceil(total / pageSize))}</span><button type="button" disabled={page >= Math.ceil(total / pageSize)} onClick={() => setPage(page + 1)} className="rounded border p-2 disabled:opacity-40">Next</button></div></div>
  </section></div>
}
