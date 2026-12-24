import Link from 'next/link'
import { CalendarCheck, Coins, Wallet, CircleDollarSign, ReceiptText, TrendingUp } from 'lucide-react'
import { createAdminClient } from '@/lib/supabase/admin'

const panel = 'rounded-2xl border border-purple-100 bg-white p-5 shadow-sm'
const money = (n: number) => `₹${n.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`
const label = (s: string | null) => s ? s.replace(/[_-]/g, ' ').replace(/\b\w/g, c => c.toUpperCase()) : 'Unspecified'
type Booking = { id: string; booking_reference: string; customer_name: string | null; ceremony_type: string | null; quoted_total: number; created_at: string }
type Payment = { id: string; booking_id: string; amount: number; transaction_type: string; payment_date: string }
type Expense = { booking_id: string; amount: number }

export default async function ReportsPage() {
  const db = createAdminClient()
  async function bookingsPage() {
    const rows: Booking[] = []
    for (let i = 0; ; i += 1000) {
      const { data, error } = await db.from('celebration_bookings').select('id,booking_reference,customer_name,ceremony_type,quoted_total,created_at').not('status', 'in', '(pending_confirmation,cancelled)').order('id').range(i, i + 999)
      if (error) throw error
      rows.push(...data as Booking[])
      if (data.length < 1000) return rows
    }
  }
  async function paymentsPage() {
    const rows: Payment[] = []
    for (let i = 0; ; i += 1000) {
      const { data, error } = await db.from('booking_payment_records').select('id,booking_id,amount,transaction_type,payment_date').order('id').range(i, i + 999)
      if (error) throw error
      rows.push(...data as Payment[])
      if (data.length < 1000) return rows
    }
  }
  async function expensesPage() {
    const rows: Expense[] = []
    for (let i = 0; ; i += 1000) {
      const { data, error } = await db.from('booking_expense_records').select('booking_id,amount').order('id').range(i, i + 999)
      if (error) throw error
      rows.push(...data as Expense[])
      if (data.length < 1000) return rows
    }
  }
  async function bonusesPage() {
    const rows: { amount: number; event_vendor_assignments: { booking_id: string } | null }[] = []
    for (let i = 0; ; i += 1000) {
      const { data, error } = await db.from('vendor_referral_bonuses').select('amount,event_vendor_assignments!inner(booking_id)').eq('status', 'received').order('assignment_id').range(i, i + 999)
      if (error) throw error
      rows.push(...data as unknown as typeof rows)
      if (data.length < 1000) return rows
    }
  }
  let bookings: Booking[], payments: Payment[], expenses: Expense[], bonuses: Awaited<ReturnType<typeof bonusesPage>>
  try { [bookings, payments, expenses, bonuses] = await Promise.all([bookingsPage(), paymentsPage(), expensesPage(), bonusesPage()]) } catch {
    return <div className="p-6"><h1 className="text-2xl font-bold">Revenue Dashboard</h1><p role="alert" className="mt-4 rounded-xl bg-red-50 p-4 text-red-800">Report data could not be loaded. Please refresh to try again.</p></div>
  }
  const byId = new Map(bookings.map(b => [b.id, b]))
  payments = payments.filter(p => byId.has(p.booking_id))
  const net = (p: Payment) => Number(p.amount) * (p.transaction_type === 'receipt' ? 1 : -1)
  const value = bookings.reduce((sum, b) => sum + Number(b.quoted_total), 0)
  const received = payments.reduce((sum, p) => sum + net(p), 0)
  const expenseTotal = expenses.filter(expense => byId.has(expense.booking_id)).reduce((sum, expense) => sum + Number(expense.amount), 0)
  const bonusTotal = bonuses.filter(b => b.event_vendor_assignments && byId.has(b.event_vendor_assignments.booking_id)).reduce((sum, b) => sum + Number(b.amount), 0)
  const profit = value + bonusTotal - expenseTotal
  const paid = new Map<string, number>()
  for (const p of payments) paid.set(p.booking_id, (paid.get(p.booking_id) ?? 0) + net(p))
  const outstanding = bookings.map(b => ({ ...b, balance: Number(b.quoted_total) - (paid.get(b.id) ?? 0) })).filter(b => b.balance > 0).sort((a, b) => b.balance - a.balance)
  const ceremonies = new Map<string, number>()
  for (const b of bookings) ceremonies.set(label(b.ceremony_type), (ceremonies.get(label(b.ceremony_type)) ?? 0) + Number(b.quoted_total))
  const categories = [...ceremonies].sort((a, b) => b[1] - a[1])
  const colors = ['#8615ce', '#ed55be', '#ffae32', '#599bf5', '#b792df']
  const gradient = categories.reduce<{ offset: number; stops: string[] }>((result, [, amount], i) => { const end = result.offset + (value ? amount / value * 100 : 0); return { offset: end, stops: [...result.stops, `${colors[i % colors.length]} ${result.offset}% ${end}%`] } }, { offset: 0, stops: [] }).stops.join(', ')
  const now = new Date()
  const months = Array.from({ length: 6 }, (_, i) => { const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 5 + i, 1)); const key = d.toISOString().slice(0, 7); return { key, label: d.toLocaleString('en-IN', { month: 'short', year: '2-digit', timeZone: 'UTC' }), value: bookings.filter(b => b.created_at.slice(0, 7) === key).reduce((s, b) => s + Number(b.quoted_total), 0), paid: payments.filter(p => p.payment_date.slice(0, 7) === key).reduce((s, p) => s + net(p), 0) } })
  const max = Math.max(1, ...months.flatMap(m => [m.value, m.paid]))
  const min = Math.min(0, ...months.map(m => m.paid))
  const points = (field: 'value' | 'paid') => months.map((m, i) => `${20 + i * 68},${140 - (m[field] - min) / (max - min) * 110}`).join(' ')
  const metrics = [{ title: 'Confirmed Booking Value', amount: money(value), icon: Coins, color: 'bg-purple-100 text-purple-700' }, { title: 'Payments Received (Net)', amount: money(received), icon: Wallet, color: 'bg-green-100 text-green-700' }, { title: 'Outstanding Balance', amount: money(value - received), icon: CircleDollarSign, color: 'bg-orange-100 text-orange-600' }, { title: 'Recorded Expenses', amount: money(expenseTotal), icon: ReceiptText, color: 'bg-rose-100 text-rose-700' }, { title: 'Referral Bonuses Received', amount: money(bonusTotal), icon: Coins, color: 'bg-purple-100 text-purple-700' }, { title: 'Total Revenue', amount: money(value + bonusTotal), icon: Coins, color: 'bg-indigo-100 text-indigo-700' }, { title: 'Estimated Profit', amount: money(profit), icon: TrendingUp, color: profit < 0 ? 'bg-red-100 text-red-700' : 'bg-teal-100 text-teal-700' }, { title: 'Confirmed Bookings', amount: bookings.length.toLocaleString('en-IN'), icon: CalendarCheck, color: 'bg-blue-100 text-blue-700' }]
  const recentBookings = [...bookings].sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, 5)
  const recentPayments = [...payments].sort((a, b) => b.payment_date.localeCompare(a.payment_date)).slice(0, 5)
  return <div className="min-h-screen bg-[#f8f5fc] px-4 pb-10 text-[#1c103b] sm:px-6 lg:px-8">
    <header className="py-6"><p className="text-sm font-semibold text-purple-700">Reports / Revenue</p><h1 className="mt-1 text-3xl font-bold tracking-tight">Revenue Dashboard</h1><p className="mt-1 text-sm text-slate-600">Booking value, collections, expenses and profit at a glance.</p><p className="mt-2 text-xs text-slate-500">All-time totals for confirmed, planning, ready and completed bookings. Net payments include refunds and reversals. Total revenue includes received vendor referral bonuses. Estimated profit is booking value plus received bonuses minus recorded expenses; it includes outstanding amounts and excludes unrecorded costs.</p></header>
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{metrics.map(({ title, amount, icon: Icon, color }) => <section key={title} className={`${panel} flex items-center gap-4`}><span className={`rounded-2xl p-4 ${color}`}><Icon className="size-7" /></span><div><h2 className="text-sm font-semibold">{title}</h2><p className="mt-1 text-2xl font-bold">{amount}</p><p className="mt-1 text-xs text-slate-500">All time</p></div></section>)}</div>
    <div className="mt-5 grid gap-4 xl:grid-cols-[1.65fr_1fr]"><section className={panel}><h2 className="text-xl font-bold">Revenue Trend</h2><p className="text-sm text-slate-500">Booking value by creation month and net payments by payment month</p><svg viewBox="0 0 380 170" className="mt-4 h-52 w-full" role="img" aria-label={`Last six months: ${months.map(m => `${m.label}, bookings ${money(m.value)}, net payments ${money(m.paid)}`).join('; ')}`}>{[30, 85, 140].map(y => <line key={y} x1="20" x2="360" y1={y} y2={y} stroke="#ede7f4" />)}<polyline points={points('value')} fill="none" stroke="#8615ce" strokeWidth="3" /><polyline points={points('paid')} fill="none" stroke="#16a34a" strokeWidth="3" />{months.map((m, i) => <text key={m.key} x={20 + i * 68} y="160" textAnchor="middle" fontSize="10" fill="#625b78">{m.label}</text>)}</svg><p className="text-center text-xs"><span className="text-purple-700">●</span> Booking value <span className="ml-4 text-green-600">●</span> Net payments</p></section>
    <section className={panel}><h2 className="text-xl font-bold">Revenue by Ceremony Type</h2><div className="mt-6 flex flex-wrap items-center justify-center gap-5"><div className="grid size-40 shrink-0 place-items-center rounded-full" style={{ background: gradient ? `conic-gradient(${gradient})` : '#ede9f2' }}><div className="grid size-28 place-content-center rounded-full bg-white text-center"><strong>{money(value)}</strong><span className="text-xs">Booking value</span></div></div><ul className="min-w-40 flex-1 space-y-3 text-sm">{categories.map(([name, amount], i) => <li key={name} className="flex items-center gap-2"><span className="size-3 shrink-0 rounded-sm" style={{ background: colors[i % colors.length] }} /><span className="flex-1">{name}</span><strong>{value ? Math.round(amount / value * 100) : 0}%</strong></li>)}{!categories.length && <li className="text-slate-500">No bookings yet.</li>}</ul></div></section></div>
    <div className="mt-5 grid gap-4 xl:grid-cols-3"><section className={panel}><h2 className="flex justify-between gap-2 text-lg font-bold">Recent Confirmed Bookings <Link href="/admin/bookings" className="text-sm text-purple-700">View All →</Link></h2><div className="mt-4 divide-y divide-purple-100 text-sm">{recentBookings.map(b => <Link href={`/admin/bookings/${b.id}`} key={b.id} className="flex justify-between gap-3 py-3"><span><span className="block font-semibold text-purple-700">{b.booking_reference}</span><span className="text-slate-500">{b.customer_name || 'Customer unassigned'} · {label(b.ceremony_type)}</span></span><strong>{money(Number(b.quoted_total))}</strong></Link>)}{!recentBookings.length && <p className="py-4 text-slate-500">No confirmed bookings yet.</p>}</div></section>
    <section className={panel}><h2 className="text-lg font-bold">Recent Payments</h2><div className="mt-4 divide-y divide-purple-100 text-sm">{recentPayments.map(p => <Link href={`/admin/bookings/${p.booking_id}`} key={p.id} className="flex justify-between gap-3 py-3"><span><span className="block font-semibold">{byId.get(p.booking_id)?.customer_name || 'Customer unassigned'}</span><span className="text-slate-500">{new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeZone: 'Asia/Kolkata' }).format(new Date(p.payment_date))} · {label(p.transaction_type)}</span></span><strong className={net(p) < 0 ? 'text-red-600' : 'text-green-700'}>{money(net(p))}</strong></Link>)}{!recentPayments.length && <p className="py-4 text-slate-500">No payments yet.</p>}</div></section>
    <section className={panel}><h2 className="text-lg font-bold">Outstanding Collections</h2><p className="mt-1 text-xs text-slate-500">Largest balances across confirmed bookings</p><div className="mt-3 divide-y divide-purple-100 text-sm">{outstanding.slice(0, 5).map(b => <Link href={`/admin/bookings/${b.id}`} key={b.id} className="flex justify-between gap-3 py-3"><span><span className="block font-semibold">{b.customer_name || 'Customer unassigned'}</span><span className="text-slate-500">{b.booking_reference}</span></span><strong>{money(b.balance)}</strong></Link>)}{!outstanding.length && <p className="py-4 text-slate-500">No outstanding balances.</p>}</div></section></div>
  </div>
}
