CREATE TABLE public.vendor_referral_bonuses (
  assignment_id uuid PRIMARY KEY REFERENCES public.event_vendor_assignments(id) ON DELETE RESTRICT,
  amount numeric(12,2) NOT NULL CHECK (amount > 0),
  status text NOT NULL CHECK (status IN ('pending', 'received')),
  notes text CHECK (length(notes) <= 2000),
  updated_by uuid REFERENCES public.admins(id) ON DELETE SET NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.vendor_referral_bonuses ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.vendor_referral_bonuses FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.vendor_referral_bonuses TO service_role;
