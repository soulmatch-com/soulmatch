-- Run on a local/test database after the completed booking discounts migration.
BEGIN;
DO $test$
DECLARE a UUID; s UUID; q UUID; b UUID; activity UUID;
BEGIN
  INSERT INTO public.admins(email,password_hash,name,role,is_active)
    VALUES ('discount-'||gen_random_uuid()||'@local.test','unused','Discount test admin','admin',true) RETURNING id INTO a;
  INSERT INTO public.celebration_services(code,name,location,is_active,display_order)
    VALUES ('discount-'||substr(gen_random_uuid()::text,1,8),'Discount test service','thirukadaiyur',true,99999) RETURNING id INTO s;
  SELECT public.create_admin_quotation('DISCOUNT-'||gen_random_uuid(),CURRENT_DATE+1,NULL,a,
    jsonb_build_array(jsonb_build_object('service_id',s,'quantity',1,'unit_price',21000)),ARRAY[]::UUID[]) INTO q;
  PERFORM public.transition_admin_quotation(q,'sent',a);
  PERFORM public.transition_admin_quotation(q,'accepted',a);
  SELECT public.create_admin_booking(q,a) INTO b;
  PERFORM public.transition_admin_booking(b,'confirmed',a);
  PERFORM public.record_admin_booking_payment(b,'discount-test-receipt',19000,'INR','cash',NULL,now(),NULL,a);
  PERFORM public.transition_admin_booking(b,'planning',a);
  PERFORM public.transition_admin_booking(b,'ready',a);
  PERFORM public.transition_admin_booking(b,'completed',a);

  SELECT public.apply_admin_booking_discount(b,21000,'fixed',1000,'Customer discount',a) INTO activity;
  IF NOT EXISTS (SELECT 1 FROM public.booking_payment_summary(b) WHERE booking_total=20000 AND net_received=19000 AND outstanding_balance=1000)
    OR NOT EXISTS (SELECT 1 FROM public.celebration_booking_activities WHERE id=activity AND admin_id=a
      AND metadata->>'adjustment_type'='discount' AND (metadata->>'discount_amount')::numeric=1000) THEN
    RAISE EXCEPTION 'Completed booking discount or audit is incorrect';
  END IF;
  BEGIN
    PERFORM public.apply_admin_booking_discount(b,20000,'percentage',10,'Exceeds balance',a);
    RAISE EXCEPTION 'Discount below payments accepted';
  EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
  PERFORM public.apply_admin_booking_discount(b,20000,'percentage',5,'Final discount',a);
  IF NOT EXISTS (SELECT 1 FROM public.booking_payment_summary(b) WHERE booking_total=19000 AND outstanding_balance=0 AND payment_status='paid') THEN
    RAISE EXCEPTION 'Completed booking percentage discount is incorrect';
  END IF;
  UPDATE public.celebration_bookings SET status='cancelled' WHERE id=b;
  BEGIN
    PERFORM public.apply_admin_booking_discount(b,19000,'fixed',1,'Cancelled',a);
    RAISE EXCEPTION 'Cancelled booking discount accepted';
  EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
END;
$test$;
ROLLBACK;
