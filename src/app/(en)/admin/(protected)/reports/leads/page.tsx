import Link from 'next/link'
import { createAdminClient } from '@/lib/supabase/admin'
import { indiaToday } from '@/lib/leads/status'

type Lead = { id: string; contact_name: string; event_date: string; source: string; status: string }
const label = (value: string) => value.replace(/[_-]/g, ' ').replace(/\b\w/g, c => c.toUpperCase())

export default async function LeadsReport({ searchParams }: { searchParams: Promise<{ month?: string; date?: string }> }) {
  const params = await searchParams
  const month = typeof params.month === 'string' && /^\d{4}-(0[1-9]|1[0-2])$/.test(params.month) ? params.month : indiaToday().slice(0, 7)
  const date = typeof params.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(params.date) && params.date.slice(0, 7) === month ? params.date : ''
  const [year, monthNumber] = month.split('-').map(Number)
  const nextMonth = `${monthNumber === 12 ? year + 1 : year}-${String(monthNumber === 12 ? 1 : monthNumber + 1).padStart(2, '0')}-01`
  const db = createAdminClient()
  const leads: Lead[] = []
  let failed = false
  for (let offset = 0; ; offset += 1000) {
    let query = db.from('leads').select('id,contact_name,event_date,source,status').gte('event_date', `${month}-01`).lt('event_date', nextMonth).order('event_date').order('id').range(offset, offset + 999)
    if (date) query = query.eq('event_date', date)
    const { data, error } = await query
    if (error) { failed = true; break }
    leads.push(...(data as Lead[]))
    if (data.length < 1000) break
  }
  const groups = new Map<string, Lead[]>()
  for (const lead of leads) groups.set(lead.event_date, [...(groups.get(lead.event_date) ?? []), lead])
  const input = 'h-11 min-w-0 w-full rounded-lg border border-violet-200 bg-white px-3 text-sm'
  return <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6">
    <Link href="/admin/leads" className="text-sm font-semibold text-violet-700">← Back to leads</Link>
    <h1 className="mt-3 text-3xl font-bold">Leads report</h1>
    <p className="mt-2 text-sm text-slate-600">Leads grouped by event date, including all statuses and completed bookings. Leads without an event date are excluded.</p>
    <form className="mt-5 grid grid-cols-1 items-end gap-3 sm:grid-cols-2 lg:grid-cols-[minmax(0,220px)_minmax(0,220px)_auto] lg:justify-start">
      <label className="grid gap-1 text-sm font-medium">Event month<input className={input} type="month" name="month" defaultValue={month} required /></label>
      <label className="grid gap-1 text-sm font-medium">Event date (optional)<input className={input} type="date" name="date" defaultValue={date} /></label>
      <button className="h-11 rounded-lg bg-violet-800 px-5 font-semibold text-white">Show report</button>
    </form>
    {params.date && !date && <p className="mt-3 text-sm text-amber-800">The selected date must be within the selected month. Showing the full month.</p>}
    {failed ? <p role="alert" className="mt-5 text-red-700">Unable to load the report. Please try again.</p> : <>
      <p className="mt-6 font-semibold">{leads.length} {leads.length === 1 ? 'lead' : 'leads'} {date ? `on ${date}` : `in ${month}`}</p>
      {groups.size === 0 && <p className="mt-4 text-slate-600">No leads found for this period.</p>}
      {[...groups].map(([day, rows]) => <section key={day} className="mt-5 overflow-hidden rounded-xl border border-violet-100 bg-white">
        <h2 className="bg-violet-50 px-4 py-3 font-bold">{day} · {rows.length} {rows.length === 1 ? 'lead' : 'leads'}</h2>
        <div className="overflow-x-auto"><table className="w-full text-left text-sm"><thead><tr><th className="p-4">Lead</th><th className="p-4">Source</th><th className="p-4">Status</th></tr></thead><tbody className="divide-y divide-violet-100">{rows.map(lead => <tr key={lead.id}><td className="p-4"><Link className="font-semibold text-violet-700 underline" href={`/admin/leads/${lead.id}`}>{lead.contact_name}</Link></td><td className="p-4">{label(lead.source)}</td><td className="p-4">{label(lead.status)}</td></tr>)}</tbody></table></div>
      </section>)}
    </>}
  </main>
}
