-- Apply a discount once to the current payable amount and retain its details in history.
CREATE OR REPLACE FUNCTION public.apply_admin_booking_discount(p_booking_id UUID, p_expected_total NUMERIC, p_type TEXT, p_value NUMERIC, p_reason TEXT, p_admin_id UUID)
RETURNS UUID LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE v_booking public.celebration_bookings%ROWTYPE; v_discount NUMERIC; v_net NUMERIC; v_id UUID;
BEGIN
  SELECT * INTO v_booking FROM public.celebration_bookings WHERE id = p_booking_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Booking not found' USING ERRCODE = 'P0002'; END IF;
  IF p_admin_id IS NULL OR NOT EXISTS (SELECT 1 FROM public.admins WHERE id = p_admin_id AND is_active) THEN RAISE EXCEPTION 'An active administrator is required' USING ERRCODE = '42501'; END IF;
  IF v_booking.status IN ('completed', 'cancelled') THEN RAISE EXCEPTION 'Discounts cannot be applied to a completed or cancelled booking' USING ERRCODE = '22023'; END IF;
  IF p_expected_total IS NULL OR p_expected_total <> v_booking.quoted_total THEN RAISE EXCEPTION 'The booking amount has changed. Reload the booking and try again.' USING ERRCODE = '40001'; END IF;
  IF p_type IS NULL OR p_type NOT IN ('fixed', 'percentage') OR p_value IS NULL OR p_value::text IN ('NaN', 'Infinity', '-Infinity') OR p_value <= 0 OR p_value <> round(p_value, 2) OR p_value > 9999999999.99 OR (p_type = 'percentage' AND p_value > 100) OR NULLIF(btrim(p_reason), '') IS NULL OR char_length(btrim(p_reason)) > 2000 THEN RAISE EXCEPTION 'Enter a valid discount and reason' USING ERRCODE = '22023'; END IF;
  v_discount := CASE WHEN p_type = 'percentage' THEN round(v_booking.quoted_total * p_value / 100, 2) ELSE p_value END;
  IF v_discount <= 0 OR v_discount > v_booking.quoted_total THEN RAISE EXCEPTION 'Discount must be greater than zero and no more than the booking total' USING ERRCODE = '22023'; END IF;
  SELECT net_received INTO v_net FROM public.booking_payment_summary(p_booking_id);
  IF v_booking.quoted_total - v_discount < v_net THEN RAISE EXCEPTION 'The discounted total cannot be less than net payments received' USING ERRCODE = '22023'; END IF;
  UPDATE public.celebration_bookings SET quoted_total = quoted_total - v_discount WHERE id = p_booking_id;
  INSERT INTO public.celebration_booking_activities (booking_id, event_type, admin_id, metadata)
  VALUES (p_booking_id, 'amount_changed', p_admin_id, jsonb_build_object('adjustment_type', 'discount', 'discount_source', 'manual', 'discount_type', p_type, 'discount_value', p_value, 'discount_amount', v_discount, 'previous_total', v_booking.quoted_total, 'new_total', v_booking.quoted_total - v_discount, 'currency', v_booking.currency, 'reason', btrim(p_reason))) RETURNING id INTO v_id;
  RETURN v_id;
END $$;
REVOKE ALL ON FUNCTION public.apply_admin_booking_discount(UUID, NUMERIC, TEXT, NUMERIC, TEXT, UUID) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.apply_admin_booking_discount(UUID, NUMERIC, TEXT, NUMERIC, TEXT, UUID) TO service_role;
-- A payment edit replaces a receipt; it does not represent another collection.
-- Keep both ledger entries for audit, but exclude the superseded receipt and
-- its automatic reversal from gross receipts and reversal totals. Genuine
-- refunds and manually recorded reversals continue to count normally.
CREATE OR REPLACE FUNCTION public.booking_payment_summary(p_booking_id UUID)
RETURNS TABLE (
  booking_total NUMERIC, gross_received NUMERIC, total_refunded NUMERIC,
  total_reversed NUMERIC, net_received NUMERIC, outstanding_balance NUMERIC,
  payment_status TEXT
)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $summary$
  WITH edit_corrections AS (
    SELECT a.payment_id AS original_payment_id, a.metadata->>'reversal_payment_id' AS reversal_payment_id
    FROM public.booking_payment_activities a
    JOIN public.booking_payment_records original ON original.id=a.payment_id
    WHERE original.booking_id=p_booking_id AND a.event_type='edited'
  ), totals AS (
    SELECT b.quoted_total AS booking_total,
      COALESCE(sum(p.amount) FILTER (
        WHERE p.transaction_type='receipt' AND NOT EXISTS (
          SELECT 1 FROM edit_corrections e WHERE e.original_payment_id=p.id
        )
      ),0) AS gross_received,
      COALESCE(sum(p.amount) FILTER (WHERE p.transaction_type='refund'),0) AS total_refunded,
      COALESCE(sum(p.amount) FILTER (
        WHERE p.transaction_type='reversal' AND NOT EXISTS (
          SELECT 1 FROM edit_corrections e WHERE e.reversal_payment_id=p.id::TEXT
        )
      ),0) AS total_reversed
    FROM public.celebration_bookings b
    LEFT JOIN public.booking_payment_records p ON p.booking_id=b.id
    WHERE b.id=p_booking_id
    GROUP BY b.id
  ), balances AS (
    SELECT totals.*, gross_received-total_refunded-total_reversed AS net_received FROM totals
  )
  SELECT booking_total, gross_received, total_refunded, total_reversed, net_received,
    booking_total-net_received AS outstanding_balance,
    CASE WHEN net_received>=booking_total THEN 'paid' WHEN net_received=0 THEN 'unpaid' ELSE 'partially_paid' END
  FROM balances;
$summary$;

REVOKE ALL ON FUNCTION public.booking_payment_summary(UUID) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.booking_payment_summary(UUID) TO service_role;
