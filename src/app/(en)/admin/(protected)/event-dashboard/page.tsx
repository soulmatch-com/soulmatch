import Link from 'next/link'
import { ArrowRight, CalendarDays, ChartNoAxesCombined, IndianRupee, FileText, Images, LayoutGrid, Plus, UsersRound, Zap } from 'lucide-react'
import { createAdminClient } from '@/lib/supabase/admin'
import { indiaToday } from '@/lib/leads/status'

const panel = 'rounded-2xl border border-[#e4daf3] bg-white p-5 shadow-[0_4px_14px_rgba(65,35,115,0.07)]'
const sourceColors = ['#8423c9', '#ef6abb', '#ffad35', '#4f8df3', '#b783e8', '#7044ad']
const sources = ['website', 'instagram', 'referral', 'call', 'whatsapp', 'other']
const label = (value: string | null) => value ? value.replace(/[-_]/g, ' ').replace(/\b\w/g, letter => letter.toUpperCase()) : '—'
const formatDate = (value: string) => new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${value}T00:00:00Z`))

export default async function EventDashboardPage() {
  const db = createAdminClient()
  const today = indiaToday()
  const [year, month] = today.split('-').map(Number)
  const months = Array.from({ length: 6 }, (_, index) => {
    const start = new Date(Date.UTC(year, month - 6 + index, 1))
    const end = new Date(Date.UTC(year, month - 5 + index, 1))
    return { start: start.toISOString().slice(0, 10), end: end.toISOString().slice(0, 10), label: start.toLocaleString('en-IN', { month: 'short', timeZone: 'UTC' }) }
  })
  const [leads, quotations, bookings, vendors, upcoming, recent, ...counts] = await Promise.all([
    db.from('leads').select('id', { count: 'exact', head: true }),
    db.from('quotations').select('id', { count: 'exact', head: true }),
    db.from('celebration_bookings').select('id', { count: 'exact', head: true }),
    db.from('event_vendors').select('id', { count: 'exact', head: true }),
    db.from('celebration_bookings').select('id, customer_name, ceremony_type, event_date, status').gte('event_date', today).not('status', 'in', '(completed,cancelled)').order('event_date').order('id').limit(3),
    db.from('leads').select('id, contact_name, event_type, event_date, source, status').order('created_at', { ascending: false }).order('id', { ascending: false }).limit(5),
    ...months.map(item => db.from('celebration_bookings').select('id', { count: 'exact', head: true }).eq('status', 'confirmed').gte('created_at', `${item.start}T00:00:00+05:30`).lt('created_at', `${item.end}T00:00:00+05:30`)),
    ...sources.map(source => db.from('leads').select('id', { count: 'exact', head: true }).eq('source', source)),
  ])
  const failed = [leads, quotations, bookings, vendors, upcoming, recent, ...counts].some(result => result.error)
  if (failed) return <div className="p-6"><h1 className="text-2xl font-bold text-[#17103e]">Event Management Dashboard</h1><p role="alert" className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">Dashboard data could not be loaded. Please refresh to try again.</p></div>
  const trends = months.map((item, index) => ({ ...item, value: counts[index].count ?? 0 }))
  const totalLeads = leads.count ?? 0
  const sourceData = sources.map((name, index) => ({ name, value: counts[6 + index].count ?? 0, color: sourceColors[index] }))
  const otherCount = Math.max(0, totalLeads - sourceData.reduce((sum, source) => sum + source.value, 0))
  if (otherCount) sourceData.push({ name: 'Unspecified', value: otherCount, color: '#cbd5e1' })
  const chartMax = Math.max(1, ...trends.map(item => item.value))
  const points = trends.map((item, index) => `${20 + index * 68},${140 - item.value / chartMax * 110}`).join(' ')
  const gradient = sourceData.reduce<{ offset: number; stops: string[] }>((result, item) => {
    if (!item.value) return result
    const end = result.offset + item.value / Math.max(1, totalLeads) * 100
    return { offset: end, stops: [...result.stops, `${item.color} ${result.offset}% ${end}%`] }
  }, { offset: 0, stops: [] }).stops.join(', ')
  const metrics = [
    { title: 'Total Leads', value: leads.count, icon: UsersRound, href: '/admin/leads' },
    { title: 'Quotations', value: quotations.count, icon: FileText, href: '/admin/quotations' },
    { title: 'Bookings', value: bookings.count, icon: CalendarDays, href: '/admin/bookings' },
    { title: 'Vendors', value: vendors.count, icon: UsersRound, href: '/admin/vendors' },
  ]
  const actions = [
    { title: 'Add Lead', href: '/admin/leads/new', icon: Plus },
    { title: 'Create Booking', href: '/admin/quotations', icon: CalendarDays },
    { title: 'New Quotation', href: '/admin/quotations/new', icon: FileText },
    { title: 'Manage Vendors', href: '/admin/vendors', icon: UsersRound },
    { title: 'Manage Services', href: '/admin/celebration-services', icon: LayoutGrid },
    { title: 'Update Gallery', href: '/admin/gallery', icon: Images },
  ]

  return <div className="min-h-screen bg-[#f8f5fc] px-4 pb-10 text-[#17103e] sm:px-6 lg:px-8">
    <header className="flex flex-wrap items-center justify-between gap-4 py-6"><div><p className="text-sm font-semibold text-purple-700">MyThirumanam Admin</p><h1 className="mt-1 text-3xl font-bold tracking-tight">Event Management Dashboard</h1><p className="mt-1 text-sm text-slate-600">Here’s what’s happening with your events today.</p></div><div className="flex items-center gap-2 rounded-xl border border-purple-100 bg-white px-4 py-3 text-sm font-semibold text-purple-800 shadow-sm"><CalendarDays className="size-4" />{formatDate(today)}</div></header>
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{metrics.map(({ title, value, icon: Icon, href }) => <Link href={href} key={title} className={`${panel} flex items-center gap-4 transition hover:border-purple-300`}><span className="flex size-14 shrink-0 items-center justify-center rounded-full bg-purple-100 text-purple-700"><Icon className="size-7" /></span><div><p className="text-sm font-semibold">{title}</p><p className="mt-1 text-3xl font-bold">{value === null ? '—' : value.toLocaleString('en-IN')}</p><p className="mt-1 text-xs text-slate-500">All records</p></div></Link>)}</div>
    <div className="mt-5 grid gap-4 xl:grid-cols-[1.3fr_1fr_1.25fr]">
      <section className={panel}><div className="flex items-start gap-3"><span className="rounded-lg bg-purple-50 p-2 text-purple-800"><CalendarDays className="size-5" /></span><div><h2 className="text-lg font-bold">Bookings Trend</h2><p className="text-sm text-slate-500">Currently confirmed bookings by creation month</p></div></div><div className="mt-5"><svg viewBox="0 0 380 165" className="h-44 w-full" role="img" aria-label={`Confirmed bookings by creation month: ${trends.map(item => `${item.label} ${item.value}`).join(', ')}`}><defs><linearGradient id="trend-fill" x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stopColor="#a855f7" stopOpacity="0.35" /><stop offset="100%" stopColor="#a855f7" stopOpacity="0.03" /></linearGradient></defs>{[30, 85, 140].map(y => <line key={y} x1="20" x2="360" y1={y} y2={y} stroke="#ede7f4" />)}<polygon points={`20,140 ${points} 360,140`} fill="url(#trend-fill)" /><polyline points={points} fill="none" stroke="#7e22ce" strokeWidth="3" strokeLinejoin="round" />{trends.map((item, index) => <g key={item.start}><circle cx={20 + index * 68} cy={140 - item.value / chartMax * 110} r="4" fill="#7e22ce" /><text x={20 + index * 68} y="160" textAnchor="middle" fontSize="11" fill="#625b78">{item.label}</text></g>)}</svg></div></section>
      <section className={panel}><div className="flex items-center gap-3"><span className="rounded-lg bg-purple-50 p-2 text-purple-800"><ChartNoAxesCombined className="size-5" /></span><h2 className="text-lg font-bold">Leads by Source</h2></div><div className="mt-6 flex flex-wrap items-center justify-center gap-6"><div className="relative grid size-36 shrink-0 place-items-center rounded-full" style={{ background: gradient ? `conic-gradient(${gradient})` : '#ede9f2' }}><div className="grid size-24 place-content-center rounded-full bg-white text-center"><strong className="text-2xl">{totalLeads.toLocaleString('en-IN')}</strong><span className="text-xs">Leads</span></div></div><ul className="min-w-32 flex-1 space-y-2 text-sm">{sourceData.filter(item => item.value > 0).map(item => <li key={item.name} className="flex items-center gap-2"><span className="size-3 rounded-sm" style={{ backgroundColor: item.color }} /><span className="flex-1">{label(item.name)}</span><strong>{Math.round(item.value / totalLeads * 100)}%</strong></li>)}{!totalLeads && <li className="text-slate-500">No leads yet.</li>}</ul></div></section>
      <section className={panel}><div className="flex items-center justify-between gap-3"><h2 className="flex items-center gap-3 text-lg font-bold"><span className="rounded-lg bg-purple-50 p-2 text-purple-800"><CalendarDays className="size-5" /></span>Upcoming Events</h2><Link href="/admin/bookings" className="flex items-center gap-1 text-sm font-semibold text-purple-700">View All <ArrowRight className="size-4" /></Link></div><div className="mt-4 divide-y divide-purple-100">{upcoming.data?.map(item => <Link href={`/admin/bookings/${item.id}`} key={item.id} className="flex items-center gap-3 py-3 first:pt-0"><span className="w-14 shrink-0 rounded-lg bg-purple-100 p-2 text-center text-xs font-bold text-purple-800">{item.event_date ? <>{new Intl.DateTimeFormat('en-IN', { month: 'short', timeZone: 'UTC' }).format(new Date(`${item.event_date}T00:00:00Z`)).toUpperCase()}<span className="block text-xl text-[#17103e]">{item.event_date.slice(-2)}</span></> : '—'}</span><span className="min-w-0 flex-1"><strong className="block truncate text-sm">{label(item.ceremony_type)}</strong><span className="text-xs text-slate-500">{item.customer_name || 'Customer unassigned'}</span></span><span className="rounded-full bg-green-100 px-2 py-1 text-xs font-semibold text-green-700">{label(item.status)}</span></Link>)}{!upcoming.data?.length && <p className="py-6 text-sm text-slate-500">No upcoming events.</p>}</div></section>
    </div>
    <div className="mt-5 grid gap-4 xl:grid-cols-[1.7fr_1fr]">
      <section className={panel}><div className="flex items-center justify-between gap-3"><h2 className="flex items-center gap-3 text-lg font-bold"><span className="rounded-lg bg-purple-50 p-2 text-purple-800"><UsersRound className="size-5" /></span>Recent Enquiries</h2><Link href="/admin/leads" className="flex items-center gap-1 text-sm font-semibold text-purple-700">View All <ArrowRight className="size-4" /></Link></div><div className="mt-4 overflow-x-auto"><table className="w-full min-w-[620px] text-left text-sm"><thead className="bg-[#f7f3fc] text-xs"><tr>{['Name', 'Event', 'Event Date', 'Source', 'Status'].map(value => <th key={value} className="px-3 py-3 font-semibold" scope="col">{value}</th>)}</tr></thead><tbody className="divide-y divide-purple-100">{recent.data?.map(item => <tr key={item.id}><td className="px-3 py-3 font-semibold"><Link className="hover:text-purple-700" href={`/admin/leads/${item.id}`}>{item.contact_name}</Link></td><td className="px-3 py-3">{label(item.event_type)}</td><td className="px-3 py-3">{item.event_date ? formatDate(item.event_date) : '—'}</td><td className="px-3 py-3">{label(item.source)}</td><td className="px-3 py-3"><span className="rounded-full bg-purple-100 px-2 py-1 text-xs font-medium text-purple-800">{label(item.status)}</span></td></tr>)}</tbody></table>{!recent.data?.length && <p className="py-6 text-sm text-slate-500">No enquiries yet.</p>}</div></section>
      <section className={panel}><h2 className="flex items-center gap-3 text-lg font-bold"><span className="rounded-lg bg-purple-50 p-2 text-purple-800"><Zap className="size-5" /></span>Quick Actions</h2><div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">{actions.map(({ title, href, icon: Icon }) => <Link key={title} href={href} className="flex min-h-24 flex-col items-center justify-center gap-2 rounded-xl bg-[#f5eefc] p-3 text-center text-sm font-semibold hover:bg-purple-100"><Icon className="size-6 text-purple-800" />{title}</Link>)}</div><p className="mt-4 flex items-start gap-2 text-xs text-slate-500"><IndianRupee className="size-4 shrink-0" />Create bookings from an accepted quotation.</p></section>
    </div>
  </div>
}
