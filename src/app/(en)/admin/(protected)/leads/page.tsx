'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'
import { ArrowRight, BarChart3, Bell, CalendarDays, CheckCircle2, ChevronLeft, ChevronRight, CircleAlert, ExternalLink, Plus, RotateCcw, Search, Sparkles, Users } from 'lucide-react'
import { Button } from '@/components/ui/button'

type Lead = { id: string; source: string; status: string; contact_name: string; city: string | null; mobile: string | null; email: string | null; event_type: string | null; event_date: string | null; event_session: string | null; total_members: number | null; next_follow_up_at: string | null }
type LeadStats = { newToday: number; pendingFollowUps: number; overdueFollowUps: number; confirmed: number; active: number }
type Insight = 'active' | 'newToday' | 'upcoming' | 'overdue' | 'confirmed'
const statuses = ['all', 'new', 'contacted', 'follow_up', 'qualified', 'confirmed', 'completed', 'lost', 'expired']
const sources = ['all', 'website', 'instagram', 'whatsapp', 'call', 'referral', 'other']
const label = (value: string) => value.replace(/_/g, ' ').replace(/\b\w/g, letter => letter.toUpperCase())
const statusClass: Record<string, string> = { new: 'bg-blue-100 text-blue-800', contacted: 'bg-amber-100 text-amber-800', follow_up: 'bg-violet-100 text-violet-800', qualified: 'bg-cyan-100 text-cyan-800', confirmed: 'bg-emerald-100 text-emerald-800', completed: 'bg-green-100 text-green-800', lost: 'bg-rose-100 text-rose-800', expired: 'bg-slate-200 text-slate-700' }
const eventLabels: Record<string, string> = { '60th-marriage': '60th Marriage', '70th-marriage': '70th Marriage', '80th-marriage': '80th Marriage' }
const sessions: Record<string, string> = { one_session: '1 session', two_sessions: '2 sessions' }
const inputClass = 'h-11 min-w-0 w-full rounded-lg border border-violet-100 bg-white px-3 text-sm text-slate-800 outline-none focus:ring-2 focus:ring-violet-300'
const activeFilterClass = 'border-violet-600 bg-violet-50 ring-1 ring-violet-600'
const dateLabel = (value: string | null, dateOnly = false) => value ? new Date(dateOnly ? `${value}T00:00:00` : value).toLocaleDateString('en-IN', { timeZone: dateOnly ? undefined : 'Asia/Kolkata' }) : '—'

export default function LeadsPage() {
  const [leads, setLeads] = useState<Lead[]>([])
  const [stats, setStats] = useState<LeadStats | null>(null)
  const [statsError, setStatsError] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [status, setStatus] = useState('all')
  const [source, setSource] = useState('all')
  const [search, setSearch] = useState('')
  const [eventDate, setEventDate] = useState('')
  const [eventMonth, setEventMonth] = useState('')
  const [overdue, setOverdue] = useState(false)
  const [insight, setInsight] = useState<Insight | null>(null)
  const [includeCompleted, setIncludeCompleted] = useState(false)
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(5)
  const [total, setTotal] = useState(0)
  const [asOf, setAsOf] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    fetch('/api/admin/leads/stats', { signal: controller.signal }).then(async response => {
      if (!response.ok) throw new Error('Unable to load insights')
      setStats(await response.json())
    }).catch(() => { if (!controller.signal.aborted) setStatsError(true) })
    return () => controller.abort()
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    const timer = setTimeout(async () => {
      setLoading(true)
      const params = new URLSearchParams({ page: String(page), pageSize: String(pageSize) })
      if (status !== 'all') params.set('status', status)
      if (source !== 'all') params.set('source', source)
      if (search.trim()) params.set('q', search.trim())
      if (eventDate) params.set('eventDate', eventDate)
      if (eventMonth) params.set('eventMonth', eventMonth)
      if (overdue) params.set('followUp', 'overdue')
      if (insight === 'upcoming') params.set('followUp', 'upcoming')
      if (insight === 'newToday') params.set('created', 'today')
      if (includeCompleted) params.set('includeCompletedBookings', 'true')
      try {
        const response = await fetch(`/api/admin/leads?${params}`, { signal: controller.signal })
        const data = await response.json()
        if (!response.ok) throw new Error(data.error || 'Unable to load leads.')
        setLeads(data.leads); setTotal(data.total); setAsOf(Date.now()); setError('')
        if (page > 1 && (page - 1) * pageSize >= data.total) setPage(Math.max(1, Math.ceil(data.total / pageSize)))
      } catch (reason) {
        if (!controller.signal.aborted) setError(reason instanceof Error ? reason.message : 'Unable to load leads.')
      } finally { if (!controller.signal.aborted) setLoading(false) }
    }, 250)
    return () => { controller.abort(); clearTimeout(timer) }
  }, [status, source, search, eventDate, eventMonth, overdue, page, pageSize, includeCompleted, insight])

  const reset = () => { setSearch(''); setSource('all'); setStatus('all'); setEventDate(''); setEventMonth(''); setOverdue(false); setInsight(null); setIncludeCompleted(false); setPage(1) }
  const selectInsight = (selected: Insight) => {
    setSearch(''); setSource('all'); setEventDate(''); setEventMonth(''); setStatus(selected === 'confirmed' ? 'confirmed' : 'all')
    setOverdue(selected === 'overdue'); setIncludeCompleted(true); setInsight(selected); setPage(1)
  }
  const cards = [
    { title: 'New today', value: stats?.newToday, icon: Users, iconClass: 'bg-violet-50 text-violet-600', valueClass: 'text-blue-700', filter: 'newToday' },
    { title: 'Upcoming follow-ups', value: stats?.pendingFollowUps, icon: CalendarDays, iconClass: 'bg-orange-50 text-amber-700', valueClass: 'text-amber-700', filter: 'upcoming' },
    { title: 'Overdue', value: stats?.overdueFollowUps, icon: CircleAlert, iconClass: 'bg-rose-50 text-rose-600', valueClass: 'text-rose-700', filter: 'overdue' },
    { title: 'Confirmed', value: stats?.confirmed, icon: CheckCircle2, iconClass: 'bg-emerald-50 text-emerald-700', valueClass: 'text-emerald-700', filter: 'confirmed' },
  ] as const
  const totalPages = Math.max(1, Math.ceil(total / pageSize))

  return <div className="mx-auto max-w-[1600px] px-4 py-6 sm:px-6 lg:px-8">
    <div className="mb-5 flex flex-wrap justify-end gap-2"><Button asChild variant="outline" className="h-11"><Link href="/admin/reports/leads">Leads report</Link></Button><Button asChild className="h-11 bg-violet-800 hover:bg-violet-900"><Link href="/admin/leads/new"><Plus className="mr-2 size-4" />Add Lead</Link></Button></div>
    {error && <p role="alert" className="mb-5 rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-800">{error}</p>}
    {statsError && <p role="alert" className="mb-5 rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-800">Unable to load lead insights.</p>}
    <div className="grid min-w-0 gap-5 2xl:grid-cols-[minmax(0,1fr)_280px]">
      <div className="min-w-0 space-y-5">
        <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">{cards.map(({ title, value, icon: Icon, iconClass, valueClass, filter }) => <button type="button" key={title} onClick={() => selectInsight(filter)} aria-pressed={insight === filter} className="flex min-w-0 items-center gap-3 rounded-xl border border-violet-100 bg-white p-4 text-left shadow-sm hover:bg-violet-50 aria-pressed:border-violet-600 aria-pressed:bg-violet-50 aria-pressed:ring-1 aria-pressed:ring-violet-600 focus-visible:outline-2 focus-visible:outline-violet-600"><span className={`rounded-xl p-3 ${iconClass}`}><Icon className="size-6" /></span><span className="min-w-0"><span className="block text-sm text-slate-600">{title}</span><span className={`mt-1 block text-2xl font-bold ${valueClass}`}>{value ?? '—'}</span></span></button>)}</div>
        <div className="grid min-w-0 grid-cols-1 items-center gap-3 rounded-2xl border border-violet-100 bg-white p-4 shadow-sm sm:grid-cols-2 lg:grid-cols-3">
          <label className="relative"><span className="sr-only">Search leads</span><Search className="pointer-events-none absolute left-3 top-3.5 size-4 text-violet-500" /><input className={`${inputClass} pl-9 ${search.trim() ? activeFilterClass : ''}`} value={search} onChange={event => { setSearch(event.target.value); setPage(1) }} placeholder="Search name, mobile, email or city" /></label>
          <select aria-label="Lead status" className={`${inputClass} ${status !== 'all' ? activeFilterClass : ''}`} value={status} onChange={event => { const selected = event.target.value; setStatus(selected); if (selected === 'confirmed' || selected === 'completed') setIncludeCompleted(true); setOverdue(false); setInsight(null); setPage(1) }}>{statuses.map(item => <option key={item} value={item}>{item === 'all' ? 'All active leads' : label(item)}</option>)}</select>
          <select aria-label="Lead source" className={`${inputClass} ${source !== 'all' ? activeFilterClass : ''}`} value={source} onChange={event => { setSource(event.target.value); setPage(1) }}>{sources.map(item => <option key={item} value={item}>{item === 'all' ? 'All sources' : label(item)}</option>)}</select>
          <label><span className="sr-only">Event month</span><input aria-label="Event month" type="month" className={`${inputClass} ${eventMonth ? activeFilterClass : ''}`} value={eventMonth} onChange={event => { setEventMonth(event.target.value); setEventDate(''); setPage(1) }} /></label>
          <label><span className="sr-only">Event date</span><input aria-label="Event date" type="date" className={`${inputClass} ${eventDate ? activeFilterClass : ''}`} value={eventDate} onChange={event => { setEventDate(event.target.value); setEventMonth(''); setPage(1) }} /></label>
          <Button variant="outline" className="h-11 border-violet-200 text-violet-800" onClick={reset}><RotateCcw className="mr-2 size-4" />Reset</Button>
        </div>
        <label className="flex items-center gap-2 text-sm text-slate-700"><input type="checkbox" checked={includeCompleted} onChange={event => { setIncludeCompleted(event.target.checked); setPage(1) }} />Include leads for completed bookings</label>
        {insight && <div className="flex items-center gap-3 text-sm text-violet-800">Showing {({ active: 'total active leads', newToday: 'leads added today', upcoming: 'upcoming follow-ups', overdue: 'overdue follow-ups', confirmed: 'confirmed leads' } as const)[insight]} <button className="underline" onClick={reset}>Clear filter</button></div>}
        <section aria-label="Leads list" className="overflow-hidden rounded-xl border border-violet-100 bg-white shadow-sm">
          <div className="overflow-x-auto"><table className="w-full min-w-[1050px] text-left text-sm"><thead className="border-b border-violet-100 bg-violet-50/70 text-xs uppercase text-violet-800"><tr>{['Lead', 'From place / city', 'Event', 'Event date', 'Session / Members', 'Source', 'Status', 'Follow-up', 'Actions'].map(column => <th key={column} scope="col" className="px-4 py-3 font-semibold">{column}</th>)}</tr></thead>
            <tbody className="divide-y divide-violet-100">{!loading && !error && leads.map(lead => {
              const isOverdue = !!lead.next_follow_up_at && new Date(lead.next_follow_up_at).getTime() < asOf && ['new', 'contacted', 'follow_up', 'qualified'].includes(lead.status)
              return <tr key={lead.id} className="hover:bg-violet-50/40"><td className="px-4 py-4"><div className="flex items-center gap-3"><span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-violet-100 font-semibold text-violet-800">{lead.contact_name.charAt(0).toUpperCase()}</span><div><p className="font-semibold text-slate-900">{lead.contact_name}</p><p className="mt-1 text-xs text-slate-500">{lead.mobile || lead.email || 'No contact detail'}</p></div></div></td><td className="px-4 py-4">{lead.city || '—'}</td><td className="px-4 py-4">{lead.event_type ? eventLabels[lead.event_type] || label(lead.event_type) : '—'}</td><td className="whitespace-nowrap px-4 py-4">{dateLabel(lead.event_date, true)}</td><td className="px-4 py-4">{[lead.event_session ? sessions[lead.event_session] || label(lead.event_session) : null, lead.total_members ? `${lead.total_members} members` : null].filter(Boolean).join(' · ') || '—'}</td><td className="px-4 py-4">{label(lead.source)}</td><td className="px-4 py-4"><span className={`inline-flex whitespace-nowrap rounded-full px-3 py-1 text-xs font-medium ${statusClass[lead.status] || 'bg-slate-100'}`}>{label(lead.status)}</span></td><td className={`whitespace-nowrap px-4 py-4 ${isOverdue ? 'font-semibold text-rose-700' : ''}`}>{dateLabel(lead.next_follow_up_at)}</td><td className="px-4 py-4"><Button asChild variant="outline" size="sm" className="border-violet-200 text-violet-800"><Link href={`/admin/leads/${lead.id}`}>Open <ExternalLink className="ml-1 size-3.5" /></Link></Button></td></tr>
            })}{loading && <tr><td colSpan={9} className="px-5 py-12 text-center text-slate-500">Loading leads…</td></tr>}{!loading && !error && leads.length === 0 && <tr><td colSpan={9} className="px-5 py-12 text-center text-slate-500">No leads match these filters.</td></tr>}</tbody></table></div>
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-violet-100 px-4 py-4 text-sm text-slate-600"><p>Showing {total ? (page - 1) * pageSize + 1 : 0}–{Math.min(page * pageSize, total)} of {total} leads</p><div className="flex items-center gap-2"><label htmlFor="lead-page-size">Rows per page:</label><select id="lead-page-size" className="h-9 rounded-md border border-violet-100 bg-white px-2" value={pageSize} onChange={event => { setPageSize(Number(event.target.value)); setPage(1) }}>{[5, 10, 25, 50].map(size => <option key={size}>{size}</option>)}</select><button aria-label="Previous page" disabled={page <= 1 || loading} onClick={() => setPage(page - 1)} className="ml-2 rounded-md border border-violet-100 p-2 disabled:opacity-40"><ChevronLeft className="size-4" /></button><span className="px-2">{page} / {totalPages}</span><button aria-label="Next page" disabled={page >= totalPages || loading} onClick={() => setPage(page + 1)} className="rounded-md border border-violet-100 p-2 disabled:opacity-40"><ChevronRight className="size-4" /></button></div></div>
        </section>
      </div>
      <aside className="grid content-start gap-5 sm:grid-cols-2 2xl:grid-cols-1"><section className="rounded-xl border border-violet-100 bg-white p-4 shadow-sm"><div className="flex items-start gap-3 border-b border-violet-100 pb-4"><BarChart3 className="mt-1 size-6 text-violet-700" /><div><h2 className="font-bold text-slate-900">Quick Insights</h2><p className="text-sm text-slate-500">Lead pipeline at a glance.</p></div></div><div className="divide-y divide-violet-100">{([{ title: 'Total active leads', value: stats?.active, icon: Users, filter: 'active' }, { title: 'New today', value: stats?.newToday, icon: Sparkles, filter: 'newToday' }, { title: 'Upcoming follow-ups', value: stats?.pendingFollowUps, icon: CalendarDays, filter: 'upcoming' }, { title: 'Overdue', value: stats?.overdueFollowUps, icon: CircleAlert, filter: 'overdue' }, { title: 'Confirmed', value: stats?.confirmed, icon: CheckCircle2, filter: 'confirmed' }] as const).map(({ title, value, icon: Icon, filter }) => <button type="button" key={title} onClick={() => selectInsight(filter)} aria-pressed={insight === filter} className="flex w-full cursor-pointer items-center gap-3 py-3 text-left text-sm hover:bg-violet-50 focus-visible:outline-2 focus-visible:outline-violet-600"><span className="rounded-lg bg-violet-50 p-2 text-violet-700"><Icon className="size-4" /></span><span className="flex-1">{title}</span><strong className="text-violet-800">{value ?? '?'}</strong></button>)}</div></section>
        <section className="rounded-xl border border-violet-100 bg-white p-4 shadow-sm"><div className="flex gap-3"><span className="h-fit rounded-xl bg-violet-50 p-3 text-violet-700"><Bell className="size-5" /></span><div><h2 className="font-bold text-slate-900">Follow-up Reminder</h2><p className="mt-1 text-sm text-slate-600">{stats ? `${stats.overdueFollowUps} leads are overdue for follow-up.` : 'Overdue follow-ups appear here.'}</p></div></div><button onClick={() => selectInsight('overdue')} className="mt-4 flex w-full items-center justify-between rounded-lg border border-violet-200 bg-violet-50 px-3 py-2 text-sm font-semibold text-violet-800 hover:bg-violet-100">View Overdue Leads <ArrowRight className="size-4" /></button></section></aside>
    </div>
  </div>
}
