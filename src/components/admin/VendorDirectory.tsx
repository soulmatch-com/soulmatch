"use client";
import { useEffect, useMemo, useState } from "react";
import { Plus, UsersRound, Store, CircleCheck, CirclePause, Tag, Search, Phone, ChevronDown } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
type Vendor = {
  id: string;
  vendor_name: string;
  category: string;
  contact_person: string | null;
  mobile: string | null;
  email: string | null;
  location: string | null;
  address: string | null;
  description: string | null;
  internal_notes: string | null;
  is_active: boolean;
};
const blank = {
  vendorName: "",
  category: "",
  contactPerson: "",
  mobile: "",
  email: "",
  location: "",
  description: "",
  internalNotes: "",
  isActive: true,
};
export function VendorDirectory() {
  const [vendors, setVendors] = useState<Vendor[]>([]),
    [all, setAll] = useState<Vendor[]>([]),
    [search, setSearch] = useState(""),
    [active, setActive] = useState(""),
    [category, setCategory] = useState(""),
    [contactPerson, setContactPerson] = useState(""),
    [mobile, setMobile] = useState(""),
    [page, setPage] = useState(1),
    [vendorsPerPage, setVendorsPerPage] = useState(5),
    [edit, setEdit] = useState<(typeof blank & { id?: string }) | null>(null),
    [error, setError] = useState(""),
    [saving, setSaving] = useState(false);
  const load = async () => {
    const response = await fetch(
        `/api/admin/vendors?${new URLSearchParams({ search, category, contactPerson, mobile, active })}`,
      ),
      data = await response.json();
    if (!response.ok) throw Error(data.error);
    setVendors(data.vendors);
    const allResponse = await fetch("/api/admin/vendors?active=");
    const allData = await allResponse.json();
    if (!allResponse.ok) throw Error(allData.error);
    setAll(allData.vendors || []);
  };
  useEffect(() => {
    void load().catch((e) => setError(e.message));
  }, [search, active, category, contactPerson, mobile]);
  const categories = useMemo(
    () => [...new Set(all.map((x) => x.category))].sort(),
    [all],
  );
  const totalPages = Math.max(1, Math.ceil(vendors.length / vendorsPerPage));
  const currentPage = Math.min(page, totalPages);
  const visibleVendors = vendors.slice(
    (currentPage - 1) * vendorsPerPage,
    currentPage * vendorsPerPage,
  );
  const updateFilters = (update: () => void) => {
    setPage(1);
    update();
  };
  const vendorPayload = (vendor: Vendor, isActive = vendor.is_active) => ({
    vendorName: vendor.vendor_name,
    category: vendor.category,
    contactPerson: vendor.contact_person,
    mobile: vendor.mobile,
    email: vendor.email,
    location: vendor.location,
    address: vendor.address,
    description: vendor.description,
    internalNotes: vendor.internal_notes,
    isActive,
  });
  const changeStatus = async (vendor: Vendor) => {
    if (saving) return;
    setError("");
    setSaving(true);
    try {
      const response = await fetch(`/api/admin/vendors/${vendor.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(vendorPayload(vendor, !vendor.is_active)),
      });
      const data = await response.json();
      if (!response.ok) throw Error(data.error || "Unable to update vendor status");
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to update vendor status");
    } finally {
      setSaving(false);
    }
  };
  const removeVendor = async (vendor: Vendor) => {
    if (saving || !window.confirm(`Delete ${vendor.vendor_name}? This cannot be undone.`)) return;
    setError("");
    setSaving(true);
    try {
      const response = await fetch(`/api/admin/vendors/${vendor.id}`, { method: "DELETE" });
      const data = await response.json();
      if (!response.ok) throw Error(data.error || "Unable to delete vendor");
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to delete vendor");
    } finally {
      setSaving(false);
    }
  };
  const save = async () => {
    if (!edit || saving) return;
    setError("");
    setSaving(true);
    try {
      const response = await fetch(
          edit.id ? `/api/admin/vendors/${edit.id}` : "/api/admin/vendors",
          {
            method: edit.id ? "PATCH" : "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ ...edit, contactPerson: edit.contactPerson || null, mobile: edit.mobile || null, email: edit.email || null, location: edit.location || null, description: edit.description || null, internalNotes: edit.internalNotes || null }),
          },
        ),
        data = await response.json();
      if (!response.ok) {
        setError(data.error);
        return;
      }
      setEdit(null);
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to save vendor");
    } finally {
      setSaving(false);
    }
  };
  return (
    <section className="space-y-6 text-[#17103e]">
      <nav aria-label="Breadcrumb" className="text-sm text-slate-500"><Link href="/admin" className="hover:text-purple-800">Admin</Link> <span className="mx-2 text-purple-300">›</span> Commercial <span className="mx-2 text-purple-300">›</span> <span className="font-semibold text-[#17103e]">Vendors</span></nav>
      <div className="flex items-center gap-4">
        <span className="flex size-14 shrink-0 items-center justify-center rounded-2xl bg-purple-100 text-purple-700"><UsersRound className="size-7" /></span>
        <div><h1 className="text-3xl font-bold tracking-tight">Vendors</h1><p className="mt-1 text-sm text-slate-600">Manage vendors, their contact details, and services.</p></div>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[
          { label: "Total Vendors", value: all.length, icon: UsersRound, color: "bg-purple-100 text-purple-700" },
          { label: "Active", value: all.filter((vendor) => vendor.is_active).length, icon: CircleCheck, color: "bg-green-100 text-green-700" },
          { label: "Inactive", value: all.filter((vendor) => !vendor.is_active).length, icon: CirclePause, color: "bg-orange-100 text-orange-600" },
          { label: "Categories", value: categories.length, icon: Tag, color: "bg-purple-100 text-purple-700" },
        ].map(({ label, value, icon: Icon, color }) => <div key={label} className="flex items-center gap-4 rounded-2xl border border-purple-100 bg-white p-4 shadow-sm"><span className={`flex size-14 shrink-0 items-center justify-center rounded-xl ${color}`}><Icon className="size-7" /></span><div><p className="text-sm font-medium">{label}</p><p className="mt-1 text-3xl font-bold">{value}</p></div></div>)}
      </div>
      <div className="overflow-hidden rounded-2xl border border-purple-100 bg-white shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-4 px-5 pt-6 sm:px-6">
        <h2 className="flex items-center gap-3 text-xl font-bold"><span className="flex size-10 items-center justify-center rounded-xl bg-purple-50 text-purple-700"><UsersRound className="size-6" /></span>Vendor List</h2>
        <Button
          className="min-h-11 rounded-lg bg-purple-800 px-5 font-semibold text-white hover:bg-purple-900"
          onClick={() => {
            setError("");
            setEdit({ ...blank });
          }}
        >
          <Plus className="size-5" aria-hidden="true" /> Add Vendor
        </Button>
      </div>
      {error && !edit && <p role="alert" className="mx-6 mt-4 text-sm text-red-700">{error}</p>}
      <div className="grid gap-3 p-5 sm:grid-cols-2 lg:grid-cols-5 sm:px-6">
        <div className="space-y-1.5">
          <Label htmlFor="vendor-filter-name" className="flex items-center gap-2"><Search className="size-4 text-purple-500" /> Vendor Name</Label>
          <Input id="vendor-filter-name" aria-label="Search vendors" value={search} onChange={(e) => updateFilters(() => setSearch(e.target.value))} placeholder="Filter by name" />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="vendor-filter-category">Category</Label>
          <select id="vendor-filter-category" className="h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm" aria-label="Vendor category" value={category} onChange={(e) => updateFilters(() => setCategory(e.target.value))}>
            <option value="">All Categories</option>
            {categories.map((x) => <option key={x}>{x}</option>)}
          </select>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="vendor-filter-contact">Contact Person</Label>
          <Input id="vendor-filter-contact" aria-label="Contact Person" value={contactPerson} onChange={(e) => updateFilters(() => setContactPerson(e.target.value))} placeholder="Filter by contact" />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="vendor-filter-mobile">Mobile Number</Label>
          <Input id="vendor-filter-mobile" aria-label="Mobile Number" value={mobile} onChange={(e) => updateFilters(() => setMobile(e.target.value))} placeholder="Filter by mobile" />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="vendor-filter-status">Status</Label>
          <select id="vendor-filter-status" className="h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm" aria-label="Vendor status" value={active} onChange={(e) => updateFilters(() => setActive(e.target.value))}>
            <option value="true">Active</option>
            <option value="false">Inactive</option>
            <option value="">All Statuses</option>
          </select>
        </div>
      </div>
      <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead className="border-y border-purple-100 bg-[#f8f5fc] text-[#17103e]">
              <tr>
                <th scope="col" className="px-4 py-3 font-semibold">Vendor Name</th>
                <th scope="col" className="px-4 py-3 font-semibold">Category</th>
                <th scope="col" className="px-4 py-3 font-semibold">Contact Person</th>
                <th scope="col" className="px-4 py-3 font-semibold">Mobile Number</th>
                <th scope="col" className="px-4 py-3 font-semibold">Status</th>
                <th scope="col" className="px-4 py-3 font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-purple-100">
              {visibleVendors.length ? visibleVendors.map((x) => (
                <tr key={x.id} className="hover:bg-purple-50/40">
                  <td className="px-4 py-3 font-semibold text-[#17103e]"><span className="flex items-center gap-3"><span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-purple-100 text-purple-700"><UsersRound className="size-5" /></span>{x.vendor_name}</span></td>
                  <td className="px-4 py-3"><span className="inline-block rounded-full bg-purple-100 px-3 py-1 text-xs font-semibold text-purple-800">{x.category}</span></td>
                  <td className="px-4 py-3">{x.contact_person || "—"}</td>
                  <td className="px-4 py-3">{x.mobile ? <span className="flex items-center gap-2 whitespace-nowrap"><Phone className="size-4 text-purple-400" />{x.mobile}</span> : "—"}</td>
                  <td className="px-4 py-3">
                    <span className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold ${x.is_active ? "bg-green-100 text-green-700" : "bg-orange-100 text-orange-700"}`}>{x.is_active ? <CircleCheck className="size-3.5" /> : <CirclePause className="size-3.5" />}{x.is_active ? "Active" : "Inactive"}</span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="flex justify-end gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() =>
                          setEdit({
                            id: x.id,
                            vendorName: x.vendor_name,
                            category: x.category,
                            contactPerson: x.contact_person || "",
                            mobile: x.mobile || "",
                            email: x.email || "",
                            location: x.location || "",
                            description: x.description || "",
                            internalNotes: x.internal_notes || "",
                            isActive: x.is_active,
                          })
                        }
                      >
                        Edit
                      </Button>
                      <Button size="sm" variant="outline" disabled={saving} onClick={() => void changeStatus(x)}>
                        {x.is_active ? "Deactivate" : "Activate"}
                      </Button>
                      <Button size="sm" variant="destructive" disabled={saving} onClick={() => void removeVendor(x)}>
                        Delete
                      </Button>
                    </div>
                  </td>
                </tr>
              )) : (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-slate-600">
                    No vendors match the selected filters.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-purple-100 px-4 py-4 text-sm text-slate-600">
            <span>
              {vendors.length ? <>
              Showing {(currentPage - 1) * vendorsPerPage + 1}–{Math.min(currentPage * vendorsPerPage, vendors.length)} of {vendors.length} vendors
              </> : "No vendors found"}
            </span>
            {vendors.length > 0 && <div className="flex items-center gap-2">
              <label htmlFor="vendor-page-size">Rows per page:</label><select id="vendor-page-size" className="h-9 rounded-md border border-purple-200 bg-white px-2" value={vendorsPerPage} onChange={(e) => { setVendorsPerPage(Number(e.target.value)); setPage(1); }}><option value={5}>5</option><option value={10}>10</option><option value={25}>25</option></select>
              <Button size="sm" variant="outline" disabled={currentPage === 1} onClick={() => setPage((value) => Math.max(1, value - 1))}>Previous</Button>
              <span aria-live="polite">Page {currentPage} of {totalPages}</span>
              <Button size="sm" variant="outline" disabled={currentPage === totalPages} onClick={() => setPage((value) => Math.min(totalPages, value + 1))}>Next</Button>
            </div>}
          </div>
        </div>
      </div>
      <Dialog open={!!edit} onOpenChange={(open) => !open && setEdit(null)}>
        <DialogContent className="max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] gap-0 overflow-y-auto rounded-2xl border-purple-100 bg-white p-0 text-[#17103e] shadow-xl sm:max-w-[584px]" overlayClassName="bg-[#21123f]/30">
          <DialogHeader className="px-6 pb-5 pt-6 pr-12 text-left">
            <div className="flex items-start gap-3">
              <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-purple-100 text-purple-700"><Store className="size-6" /></span>
              <div className="space-y-2 pt-1">
                <DialogTitle className="text-xl font-bold text-[#17103e]">{edit?.id ? "Edit Vendor" : "Add Vendor"}</DialogTitle>
                <DialogDescription className="text-sm leading-5 text-slate-600">{edit?.id ? "Update the vendor’s contact details and services." : "Add the vendor’s core contact details. Fields marked required are needed to save the vendor."}</DialogDescription>
              </div>
            </div>
          </DialogHeader>
          {edit && (
            <div className="space-y-4 px-6">
              {error && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="vendor-name" className="font-semibold text-[#17103e]">Vendor Name <span className="text-purple-800">*</span></Label>
                  <Input id="vendor-name" className="h-11 rounded-lg border-purple-200 focus-visible:ring-purple-600" aria-label="vendorName" placeholder="Enter vendor name" autoComplete="organization" required value={edit.vendorName} onChange={(e) => setEdit({ ...edit, vendorName: e.target.value })} />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="vendor-category" className="font-semibold text-[#17103e]">Category <span className="text-purple-800">*</span></Label>
                  <div className="relative"><Input id="vendor-category" className="h-10 rounded-lg border-purple-200 pr-9 focus-visible:ring-purple-600" aria-label="category" placeholder="Select or enter category" list="vendor-categories" required value={edit.category} onChange={(e) => setEdit({ ...edit, category: e.target.value })} /><ChevronDown className="pointer-events-none absolute right-3 top-3 size-4 text-[#17103e]" aria-hidden="true" /></div>
                  <datalist id="vendor-categories">{categories.map((item) => <option key={item} value={item} />)}</datalist>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="vendor-contact" className="font-semibold text-[#17103e]">Contact Person</Label>
                  <Input id="vendor-contact" className="h-11 rounded-lg border-purple-200 focus-visible:ring-purple-600" aria-label="contactPerson" placeholder="Enter contact person" autoComplete="name" value={edit.contactPerson} onChange={(e) => setEdit({ ...edit, contactPerson: e.target.value })} />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="vendor-mobile" className="font-semibold text-[#17103e]">Mobile Number</Label>
                  <Input id="vendor-mobile" className="h-11 rounded-lg border-purple-200 focus-visible:ring-purple-600" aria-label="mobile" placeholder="Enter mobile number" autoComplete="tel" inputMode="tel" value={edit.mobile} onChange={(e) => setEdit({ ...edit, mobile: e.target.value })} />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="vendor-email" className="font-semibold text-[#17103e]">Email Address</Label>
                  <Input id="vendor-email" className="h-11 rounded-lg border-purple-200 focus-visible:ring-purple-600" aria-label="email" placeholder="Enter email address" autoComplete="email" type="email" value={edit.email} onChange={(e) => setEdit({ ...edit, email: e.target.value })} />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="vendor-location" className="font-semibold text-[#17103e]">Location</Label>
                  <Input id="vendor-location" className="h-11 rounded-lg border-purple-200 focus-visible:ring-purple-600" aria-label="location" placeholder="Enter location" autoComplete="address-level2" value={edit.location} onChange={(e) => setEdit({ ...edit, location: e.target.value })} />
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="vendor-description" className="font-semibold text-[#17103e]">Service Description</Label>
                <Textarea id="vendor-description" className="min-h-24 rounded-lg border-purple-200 focus-visible:ring-purple-600" aria-label="description" placeholder="Services offered, availability, or other customer-facing details" value={edit.description} onChange={(e) => setEdit({ ...edit, description: e.target.value })} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="vendor-notes" className="font-semibold text-[#17103e]">Internal Notes</Label>
                <Textarea id="vendor-notes" className="min-h-24 rounded-lg border-purple-200 focus-visible:ring-purple-600" aria-label="internal notes" placeholder="Private operational notes (not shown to customers)" value={edit.internalNotes} onChange={(e) => setEdit({ ...edit, internalNotes: e.target.value })} />
              </div>
              <label className="flex items-center gap-2 text-sm font-medium">
                <Input
                  className="h-4 w-4 accent-purple-700"
                  type="checkbox"
                  checked={edit.isActive}
                  onChange={(e) =>
                    setEdit({ ...edit, isActive: e.target.checked })
                  }
                />
                Active
              </label>
              <div className="-mx-6 flex items-center justify-between gap-3 border-t border-purple-100 px-6 py-4"><Button className="h-10 rounded-lg border-purple-200 px-6" variant="outline" disabled={saving} onClick={() => setEdit(null)}>Cancel</Button><Button className="h-10 rounded-lg bg-purple-800 px-7 font-semibold text-white hover:bg-purple-900" disabled={saving} onClick={() => void save()}>
                {saving ? "Saving…" : "Save Vendor"}
              </Button></div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </section>
  );
}
