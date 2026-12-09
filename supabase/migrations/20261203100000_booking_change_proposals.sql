-- A proposal is a historical record, separate from the live booking. Its
-- snapshots include the complete before and after service and price details.
-- No proposal changes a booking until a later, transactional acceptance flow.
CREATE TABLE public.booking_change_proposals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id UUID NOT NULL REFERENCES public.celebration_bookings(id) ON DELETE RESTRICT,
  reference TEXT NOT NULL UNIQUE,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'sent', 'accepted', 'declined', 'expired')),
  base_booking_updated_at TIMESTAMPTZ NOT NULL,
  before_snapshot JSONB NOT NULL CHECK (jsonb_typeof(before_snapshot) = 'object'),
  proposed_snapshot JSONB NOT NULL CHECK (jsonb_typeof(proposed_snapshot) = 'object'),
  current_total NUMERIC(12,2) NOT NULL CHECK (current_total >= 0 AND current_total <> 'NaN'::numeric),
  proposed_total NUMERIC(12,2) NOT NULL CHECK (proposed_total >= 0 AND proposed_total <> 'NaN'::numeric),
  currency TEXT NOT NULL DEFAULT 'INR' CHECK (currency = 'INR'),
  valid_until DATE,
  created_by UUID REFERENCES public.admins(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  sent_at TIMESTAMPTZ,
  decided_at TIMESTAMPTZ,
  decision_recorded_by UUID REFERENCES public.admins(id) ON DELETE SET NULL,
  decision_reference TEXT CHECK (decision_reference IS NULL OR char_length(btrim(decision_reference)) BETWEEN 1 AND 2000)
);

CREATE INDEX booking_change_proposals_booking_created_idx
  ON public.booking_change_proposals (booking_id, created_at DESC);

ALTER TABLE public.booking_change_proposals ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.booking_change_proposals FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.booking_change_proposals TO service_role;
