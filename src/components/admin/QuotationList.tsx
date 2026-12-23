'use client'

import Link from 'next/link'
import { useEffect, useMemo, useState } from 'react'
import { CalendarDays, ChevronLeft, ChevronRight, CircleCheck, Download, FileText, Home, Pencil, Plus, RotateCw, Search } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { CopyQuotationButton } from '@/components/admin/CopyQuotationButton'

type Quotation = {
  id: string
  quotation_number: string
  status: string
  valid_until: string | null
  total_amount: number
  created_at: string
}

type Lead = { id: string; contact_name: string; source: string | null }
type LinkRow = { quotation_id: string; lead_id: string }

const money = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' })
const title = (value: string) => value.replace(/\b\w/g, letter => letter.toUpperCase())
const effectiveStatus = (quotation: Quotation) => quotation.status === 'sent' && quotation.valid_until && quotation.valid_until < new Date().toLocaleDateString('en-CA') ? 'expired' : quotation.status

export function QuotationList() {
  const [quotations, setQuotations] = useState<Quotation[]>([])
  const [leads, setLeads] = useState<Lead[]>([])
  const [links, setLinks] = useState<LinkRow[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [includeCompleted, setIncludeCompleted] = useState(false)
  const [bookedIds, setBookedIds] = useState<string[]>([])
  const [filter, setFilter] = useState('all')
  const [search, setSearch] = useState('')
  const [validUntil, setValidUntil] = useState('')
  const [source, setSource] = useState('all')
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(6)

  useEffect(() => {
    setLoading(true)
    setError('')
    fetch(`/api/admin/quotations${includeCompleted ? '' : '?excludeCompletedBookings=true'}`)
      .then(async response => {
        const data = await response.json()
        if (!response.ok) throw new Error(data.error)
        setQuotations(data.quotations)
        setLeads(data.leads)
        setLinks(data.links)
        setBookedIds(data.bookedQuotationIds ?? [])
      })
      .catch(() => setError('Unable to load quotations.'))
      .finally(() => setLoading(false))
  }, [includeCompleted])

  const leadNames = useMemo(() => new Map(leads.map(lead => [lead.id, lead.contact_name])), [leads])
  const booked = useMemo(() => new Set(bookedIds), [bookedIds])
  const customerNames = useMemo(() => {
    const names = new Map<string, string[]>()
    for (const link of links) {
      const name = leadNames.get(link.lead_id)
      if (name) names.set(link.quotation_id, [...(names.get(link.quotation_id) ?? []), name])
    }
    return names
  }, [links, leadNames])
  const leadSources = useMemo(() => new Map(leads.map(lead => [lead.id, lead.source])), [leads])
  const filteredQuotations = quotations.filter(quotation => {
    const matchesFilter = filter === 'all' || (filter === 'booked' ? booked.has(quotation.id) : effectiveStatus(quotation) === filter)
    const query = search.trim().toLocaleLowerCase()
    const matchesSearch = !query || [quotation.quotation_number, ...(customerNames.get(quotation.id) ?? [])].some(value => value.toLocaleLowerCase().includes(query))
    const matchesDate = !validUntil || quotation.valid_until === validUntil
    const matchesSource = source === 'all' || links.some(link => link.quotation_id === quotation.id && leadSources.get(link.lead_id) === source)
    return matchesFilter && matchesSearch && matchesDate && matchesSource
  })
  const totalPages = Math.max(1, Math.ceil(filteredQuotations.length / pageSize))
  const currentPage = Math.min(page, totalPages)
  const start = (currentPage - 1) * pageSize
  const visibleQuotations = filteredQuotations.slice(start, start + pageSize)
  const summaries = [
    { key: 'all' as const, label: 'Total quotations', count: quotations.length, icon: FileText },
    { key: 'draft' as const, label: 'Draft', count: quotations.filter(quotation => quotation.status === 'draft').length, icon: Pencil },
    { key: 'accepted' as const, label: 'Accepted', count: quotations.filter(quotation => quotation.status === 'accepted').length, icon: CircleCheck },
    { key: 'booked' as const, label: 'Converted to bookings', count: quotations.filter(quotation => booked.has(quotation.id)).length, icon: CalendarDays },
  ]

  return (
    <div className="space-y-6 text-[#17113f]">
    <div>
      <div className="mb-3 flex items-center gap-2 text-sm text-[#625b86]"><Home className="size-4" aria-hidden="true" /><span>Commercial Workspace</span><span>/</span><span className="text-[#21154d]">Quotations</span></div>
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div><h1 className="text-3xl font-bold tracking-tight text-[#1b0d47]">Quotations</h1><p className="mt-1 text-sm text-[#5c5580]">Create, review, and manage quotations from the complete list.</p></div>
        <Button asChild className="h-12 bg-[#641ba2] px-6 font-semibold text-white hover:bg-[#501481]"><Link href="/admin/quotations/new"><Plus className="mr-2 size-5" />Create Quotation</Link></Button>
      </div>
    </div>
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4" aria-label="Filter quotations by summary">
      {summaries.map(({ key, label, count, icon: Icon }) => (
        <button key={key} type="button" aria-pressed={filter === key} onClick={() => { setFilter(key); setPage(1) }} className={`flex min-h-[102px] items-center gap-5 rounded-xl border bg-white p-5 text-left shadow-[0_8px_18px_rgba(65,35,115,0.06)] transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-600 ${filter === key && key !== 'all' ? 'border-violet-600 ring-1 ring-violet-600' : 'border-[#d8d1ed] hover:border-violet-400'}`}>
          <span className={`rounded-xl p-4 ${key === 'accepted' ? 'bg-green-100 text-green-700' : key === 'booked' ? 'bg-fuchsia-100 text-fuchsia-700' : 'bg-violet-100 text-violet-700'}`}><Icon className="size-7" aria-hidden="true" /></span>
          <span><span className="block text-sm text-[#37305e]">{label}</span><span className="block text-3xl font-bold text-[#17113f]">{loading ? '—' : count}</span></span>
        </button>
      ))}
    </div>
      <div className="space-y-3 rounded-xl border border-[#d8d1ed] bg-white p-4 shadow-[0_8px_18px_rgba(65,35,115,0.06)]">
      <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
        <div className="relative flex-1">
          <Search aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-500" />
          <input type="search" aria-label="Search quotations or customers" placeholder="Search by quotation or customer name" value={search} onChange={event => { setSearch(event.target.value); setPage(1) }} className="h-10 w-full min-w-0 rounded-md border border-[#d8d1ed] bg-white pl-10 pr-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-600" />
        </div>
        <select aria-label="Filter by status" value={filter} onChange={event => { setFilter(event.target.value); setPage(1) }} className="h-10 rounded-md border border-[#d8d1ed] bg-white px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-600 sm:min-w-40">
          <option value="all">All statuses</option>
          <option value="draft">Draft</option>
          <option value="sent">Sent</option>
          <option value="accepted">Accepted</option>
          <option value="rejected">Rejected</option>
          <option value="expired">Expired</option>
          <option value="cancelled">Cancelled</option>
          {filter === 'booked' && <option value="booked">Converted to bookings</option>}
        </select>
        <input type="date" aria-label="Valid until" value={validUntil} onChange={event => { setValidUntil(event.target.value); setPage(1) }} className="h-10 rounded-md border border-[#d8d1ed] bg-white px-3 text-sm text-[#5c5580] sm:min-w-40" />
        <select aria-label="Filter by source" value={source} onChange={event => { setSource(event.target.value); setPage(1) }} className="h-10 rounded-md border border-[#d8d1ed] bg-white px-3 text-sm sm:min-w-40"><option value="all">All sources</option>{['website', 'instagram', 'whatsapp', 'call', 'referral', 'other'].map(value => <option key={value} value={value}>{title(value)}</option>)}</select>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3"><label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={includeCompleted} onChange={event => { setIncludeCompleted(event.target.checked); setPage(1) }} className="size-4 accent-violet-700" />Include quotations for completed bookings</label><Button type="button" className="h-9 bg-violet-100 text-violet-800 hover:bg-violet-200" onClick={() => { setSearch(''); setFilter('all'); setValidUntil(''); setSource('all'); setIncludeCompleted(false); setPage(1) }}><RotateCw className="mr-2 size-4" />Reset</Button></div>
      </div>

    <section className="min-w-0 overflow-hidden rounded-xl border border-[#d8d1ed] bg-white shadow-[0_8px_18px_rgba(65,35,115,0.06)]">

      {error && <p role="alert" className="m-5 text-rose-700">{error}</p>}

      <table className="block w-full text-left text-sm xl:table xl:table-fixed">
        <thead className="hidden border-b border-[#d8d1ed] bg-[#f7f4fc] text-xs uppercase text-[#625783] xl:table-header-group">
          <tr>
            <th scope="col" className="w-[18%] px-4 py-3 font-medium">Quotation</th>
            <th scope="col" className="w-[19%] px-4 py-3 font-medium">Customer</th>
            <th scope="col" className="w-[12%] px-4 py-3 font-medium">Valid until</th>
            <th scope="col" className="w-[16%] px-4 py-3 text-right font-medium">Total</th>
            <th scope="col" className="w-[12%] px-4 py-3 font-medium">Status</th>
            <th scope="col" className="w-[23%] px-4 py-3 text-right font-medium">Actions</th>
          </tr>
        </thead>
        <tbody className="block xl:table-row-group">
          {!loading && visibleQuotations.map(quotation => {
            const names = (customerNames.get(quotation.id) ?? []).join(', ')

            return (
              <tr key={quotation.id} className="grid grid-cols-2 items-start gap-3 border-b p-4 last:border-b-0 hover:bg-slate-50/70 xl:table-row xl:p-0">
                <td className="block min-w-0 font-medium text-slate-900 [overflow-wrap:anywhere] xl:table-cell xl:px-4 xl:py-4"><Link className="text-violet-700 underline underline-offset-2 hover:text-violet-900" href={`/admin/quotations/${quotation.id}/edit`}>{quotation.quotation_number}</Link></td>
                <td className="col-span-2 row-start-2 block min-w-0 text-slate-600 [overflow-wrap:anywhere] xl:table-cell xl:px-4 xl:py-4">
                  <span className="mb-1 block text-xs text-slate-500 xl:hidden">Customer</span>
                  {names || '—'}
                </td>
                <td className="row-start-3 block min-w-0 text-slate-600 xl:table-cell xl:px-4 xl:py-4">
                  <span className="mb-1 block text-xs text-slate-500 xl:hidden">Valid until</span>
                  {quotation.valid_until || '—'}
                </td>
                <td className="row-start-3 block min-w-0 text-right font-medium text-slate-900 [overflow-wrap:anywhere] xl:table-cell xl:px-4 xl:py-4">
                  <span className="mb-1 block text-xs font-normal text-slate-500 xl:hidden">Total</span>
                  {money.format(quotation.total_amount)}
                </td>
                <td className="col-start-2 row-start-1 block min-w-0 text-right xl:table-cell xl:px-4 xl:py-4 xl:text-left">
                  <span className="sr-only">Status: </span>
                  <span className={`inline-block rounded-lg px-3 py-1 [overflow-wrap:anywhere] ${effectiveStatus(quotation) === 'accepted' ? 'bg-green-100 text-green-800' : effectiveStatus(quotation) === 'draft' ? 'bg-violet-100 text-violet-800' : 'bg-slate-100 text-slate-700'}`}>{title(effectiveStatus(quotation))}</span>
                </td>
                <td className="col-span-2 row-start-4 block min-w-0 xl:table-cell xl:px-4 xl:py-3">
                  <div className="grid grid-cols-2 gap-2 xl:flex xl:flex-wrap xl:justify-end">
                    <Button asChild size="icon" variant="outline" className="size-11 xl:size-9">
                      <Link href={`/admin/quotations/${quotation.id}/edit`} aria-label={`Open ${quotation.quotation_number}`} title="Open quotation"><Pencil aria-hidden="true" className="h-4 w-4" /></Link>
                    </Button>
                    <Button asChild variant="outline" className="h-11 px-2 xl:size-9 xl:shrink-0 xl:p-0">
                      <a href={`/api/admin/quotations/${quotation.id}/pdf`} aria-label={`Download ${quotation.quotation_number} PDF`}><Download className="h-4 w-4 shrink-0" /><span className="xl:hidden">PDF</span></a>
                    </Button>
                    <CopyQuotationButton quotationId={quotation.id} />
                  </div>
                </td>
              </tr>
            )
          })}
          {!loading && !filteredQuotations.length && (
            <tr className="block xl:table-row"><td colSpan={6} className="block p-8 text-center text-slate-500 xl:table-cell">{filter === 'all' && !search.trim() && !validUntil && source === 'all' ? 'No quotations yet.' : 'No quotations match these filters.'}</td></tr>
          )}
          {loading && (
            <tr className="block xl:table-row"><td colSpan={6} className="block p-8 text-center text-slate-500 xl:table-cell">Loading quotations…</td></tr>
          )}
        </tbody>
      </table>
      <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[#d8d1ed] px-5 py-4 text-sm text-[#4d4675]"><p>Showing {filteredQuotations.length ? start + 1 : 0} to {Math.min(start + pageSize, filteredQuotations.length)} of {filteredQuotations.length} quotations</p><div className="flex flex-wrap items-center gap-2"><select aria-label="Quotations per page" value={pageSize} onChange={event => { setPageSize(Number(event.target.value)); setPage(1) }} className="mr-2 h-10 rounded-md border border-[#d8d1ed] bg-white px-3">{[6, 12, 24, 48].map(size => <option key={size} value={size}>{size} per page</option>)}</select><Button type="button" variant="outline" size="icon" aria-label="Previous page" disabled={currentPage === 1} onClick={() => setPage(currentPage - 1)}><ChevronLeft className="size-4" /></Button><span className="px-2" aria-live="polite">{currentPage} / {totalPages}</span><Button type="button" variant="outline" size="icon" aria-label="Next page" disabled={currentPage === totalPages} onClick={() => setPage(currentPage + 1)}><ChevronRight className="size-4" /></Button></div></div>
    </section>
    </div>
  )
}
