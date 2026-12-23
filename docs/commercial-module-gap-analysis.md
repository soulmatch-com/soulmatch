# Commercial module gap analysis

Reviewed: 23 December 2026

Scope: vendor, booking, quotation, and lead management.

This is a code review of the current implementation, including the vendor page changes in the working tree. It is not a browser, production data, or end-to-end audit. Priorities reflect the potential effect on staff workflows and data interpretation; they are not a release assessment.

## Priority overview

| Priority | Area | Gap |
| --- | --- | --- |
| High | Quotations | Historical linked leads can disappear from quotation context. |
| High | Quotations | Expiry can differ between browser and server time zones. |
| High | Vendors | Overlapping filter requests can show stale results. |
| Medium | Vendors | Field validation and accessible field names need improvement. |
| Medium | Vendors and quotations | Client-side pagination and full-list fetching limit scalability. |
| Medium | Bookings | The Add Booking action does not explain the quotation prerequisite. |
| Medium | Bookings | Upcoming This Month can include past events. |
| Medium | Leads | Active lead labels include completed and lost statuses. |
| Medium | Leads | Follow-up times are not visible in the list. |
| Medium | Leads | Read requests perform lead expiry updates. |
| Medium | All four | Filters, loading states, pagination, and action placement are inconsistent. |

## Quotations

### Historical linked leads are excluded

**Evidence:** The quotation list API excludes expired leads from both its initial lead query and its lookup of missing linked leads (`src/app/api/admin/quotations/route.ts`, especially the `missingLeadIds` lookup). The list derives customer names and source filters from the returned leads (`src/components/admin/QuotationList.tsx`).

**Impact:** A quotation linked to a lead that later expires can lose the displayed customer name and fail to match a source filter. Historical records should retain their linked customer context.

**Suggested direction:** Return referenced leads regardless of current status for existing quotation display, while separately enforcing any eligibility rules for adding new lead links. Check editor and lifecycle behavior for existing expired links as part of the fix.

**Verification:** Create a quotation linked to a lead, expire the lead, and verify the customer name and source remain visible and searchable without making the lead eligible for new quotations.

### Expiry uses local dates in different environments

**Evidence:** `effectiveStatus` in `src/components/admin/QuotationList.tsx` uses the browser's local date. `src/app/api/admin/quotations/[id]/lifecycle/route.ts` uses the server's local date for equivalent checks.

**Impact:** Around a date boundary, the list can display an expired quotation while the API treats it as sent, or vice versa, if the browser and server use different time zones.

**Suggested direction:** Define one business time zone and use a shared, consistent expiry rule in the list, lifecycle API, and any database transition logic.

**Verification:** Exercise the expiry boundary with browser and server time zones on opposite sides of midnight, including the validity end date itself.

## Vendors

### Filter requests can race

**Evidence:** `src/components/admin/VendorDirectory.tsx` calls `load()` on filter changes without aborting or sequencing requests. Each load also fetches an unfiltered list for summary counts.

**Impact:** A slower request for an earlier filter can overwrite newer results. Rapid typing also triggers repeated filtered and unfiltered requests.

**Suggested direction:** Debounce text input, cancel obsolete requests or ignore stale responses, and load summary counts separately from filtered results.

**Verification:** Delay an earlier search response until after a later response and confirm the table continues to show the later search. Check that typing does not repeatedly fetch the full directory.

### Validation and accessible names are unclear

**Evidence:** The dialog uses a click handler rather than form submission, and the API returns a general validation message. Several inputs override their visible labels with names such as `vendorName` and `contactPerson` (`src/components/admin/VendorDirectory.tsx`; `src/app/api/admin/vendors/route.ts`).

**Impact:** Staff may not know which value needs correction; assistive technology can announce internal field names rather than natural labels. Native required-field validation is not automatically triggered by the current Save button.

**Suggested direction:** Use a form with field-specific, accessible error messages and human-readable accessible names. Preserve server-side validation and ensure errors are announced and associated with the relevant fields.

**Verification:** Submit missing required fields and invalid email, navigate using a keyboard, and check that each error identifies its field and can be understood by a screen reader.

## Bookings

### Booking creation entry point is unclear

**Evidence:** The Add Booking button links to `/admin/quotations`, and the booking API requires a quotation (`src/components/admin/BookingList.tsx`; `src/app/api/admin/bookings/route.ts`).

**Impact:** Users expecting a booking form are redirected to a list without an explanation of the accepted-quotation prerequisite.

**Suggested direction:** Explain the prerequisite at the entry point and guide users to an eligible quotation or a focused selection flow. Preserve the existing lifecycle rules.

**Verification:** Follow the entry point with and without an eligible quotation and confirm the next action is clear.

### Upcoming count includes earlier dates in the month

**Evidence:** The upcoming summary query in `src/app/api/admin/bookings/route.ts` starts at the beginning of the current month and excludes completed and cancelled statuses; it does not start at today's date.

**Impact:** A past event still in an active status can be counted as upcoming.

**Suggested direction:** Decide whether the metric means upcoming from today or all active events in the month, then align the query and label with that definition using the business time zone.

**Verification:** Include active bookings before today, today, later this month, and next month; check the count against the agreed definition.

## Leads

### Active lead terminology includes terminal statuses

**Evidence:** The default list and active statistic exclude `expired`, but do not exclude `completed` or `lost` (`src/app/api/admin/leads/route.ts`; `src/app/api/admin/leads/stats/route.ts`). The interface labels the default selection and count as active (`src/app/(en)/admin/(protected)/leads/page.tsx`).

**Impact:** Staff may interpret the displayed active pipeline as containing only actionable leads when completed and lost records are also included.

**Suggested direction:** Agree on the definition of active, use it consistently in list and stats queries, and retain an explicit way to view terminal statuses.

**Verification:** Seed each lead status and compare the active total and corresponding list to the agreed definition, including completed-booking visibility settings.

### Follow-up time is missing from the list

**Evidence:** The list uses `toLocaleDateString` for `next_follow_up_at`, although overdue status is evaluated using the full timestamp (`src/app/(en)/admin/(protected)/leads/page.tsx`).

**Impact:** Staff see only the date, even when the time determines whether a follow-up is overdue.

**Suggested direction:** Show date and time in the business time zone, with the time zone clear where appropriate.

**Verification:** Check upcoming and overdue follow-ups on the same day, including a timestamp near midnight in the business time zone.

### GET requests update lead status

**Evidence:** Lead list and stats requests update past-event leads to expired before reading (`src/app/api/admin/leads/route.ts`; `src/app/api/admin/leads/stats/route.ts`).

**Impact:** Merely loading a page can change records. Expiry failures and lifecycle auditing are harder to reason about; the two endpoints also handle expiry failures differently.

**Suggested direction:** Move expiry to a deliberate, observable lifecycle process, or explicitly define and document the read-time behavior and its failure semantics. Preserve consistency between the displayed status and follow-up filters.

**Verification:** Confirm how expiry is triggered, recorded, retried, and surfaced on failure, and verify list and statistics agree after expiry.

## Cross-module gaps

### List scalability

**Evidence:** The vendor directory fetches vendor records before slicing them in the browser. The quotation list similarly filters and slices returned quotations in the browser, while its API also fetches related items and links for the returned quotation set (`src/components/admin/VendorDirectory.tsx`; `src/components/admin/QuotationList.tsx`; `src/app/api/admin/quotations/route.ts`).

**Impact:** Larger datasets increase payload and browser work. Counts and visible records depend on the complete result being returned by the underlying data service.

**Suggested direction:** Add server-side filtering, pagination, and explicitly scoped summary counts. Keep the editor's data needs separate from the list endpoint where useful.

**Verification:** Test beyond the configured database response limit and confirm all pages, filters, totals, and summary cards remain accurate.

### Inconsistent list interactions

**Evidence:** Leads use debounced filters and server pagination, bookings use an Apply Filters action and server pagination, while vendors and quotations use client-side pagination. The modules also vary in loading states, button placement, and filter reset behavior.

**Impact:** Staff must relearn common interactions across modules. Vendor summary cards currently show zero before the initial data request completes, which can be mistaken for an actual count.

**Suggested direction:** Establish shared conventions for list loading, filter application and reset, pagination, empty/error states, and primary actions, while retaining module-specific workflow needs.

**Verification:** Review desktop and mobile flows, keyboard navigation, loading and error states, and recovery after changing filters across all four modules.

## Suggested implementation order

1. Preserve historical quotation references and standardize quotation expiry dates.
2. Fix vendor request races and field-level validation.
3. Agree on lead status definitions, booking creation guidance, and the upcoming metric.
4. Introduce server-side vendor and quotation list pagination and standardize shared list behavior.

Confirm product decisions before changing business definitions, particularly lead activity, quotation expiry time zone, and the booking upcoming metric.
