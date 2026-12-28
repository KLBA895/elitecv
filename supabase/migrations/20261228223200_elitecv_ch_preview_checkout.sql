BEGIN;

CREATE OR REPLACE FUNCTION public.create_ch_preview_order(
    p_idempotency_key uuid, p_quote jsonb
) RETURNS jsonb
LANGUAGE plpgsql SECURITY INVOKER SET search_path = ''
AS $fn$
DECLARE
    v_order public.ch_test_orders%ROWTYPE;
    v_total bigint;
    v_sum numeric;
BEGIN
    IF p_idempotency_key IS NULL
       OR jsonb_typeof(p_quote) IS DISTINCT FROM 'object'
       OR p_quote->>'market' IS DISTINCT FROM 'CH'
       OR p_quote->>'currency' IS DISTINCT FROM 'CHF'
       OR p_quote->>'paymentChannel' IS DISTINCT FROM 'stripe'
       OR coalesce(p_quote->>'catalogVersion', '') = ''
       OR jsonb_typeof(p_quote->'lines') IS DISTINCT FROM 'array'
       OR coalesce(p_quote->>'totalCents', '') !~ '^[0-9]{1,9}$'
       OR p_quote->>'discountCents' IS DISTINCT FROM '0'
       OR p_quote->>'subtotalCents' IS DISTINCT FROM p_quote->>'totalCents'
    THEN RAISE EXCEPTION 'Invalid CH preview quote'; END IF;
    v_total := (p_quote->>'totalCents')::bigint;
    IF v_total < 1 OR v_total > 100000000
       OR jsonb_array_length(p_quote->'lines') NOT BETWEEN 1 AND 100
    THEN RAISE EXCEPTION 'Invalid CH preview amount'; END IF;
    IF EXISTS (
        SELECT 1 FROM jsonb_array_elements(p_quote->'lines') AS t(line)
        WHERE coalesce(line->>'quantity','') !~ '^[1-9][0-9]{0,8}$'
           OR coalesce(line->>'unitAmountCents','') !~ '^[0-9]{1,9}$'
    ) THEN RAISE EXCEPTION 'Invalid CH preview lines'; END IF;
    SELECT sum((line->>'quantity')::numeric * (line->>'unitAmountCents')::numeric)
      INTO v_sum FROM jsonb_array_elements(p_quote->'lines') AS t(line);
    IF v_sum IS DISTINCT FROM v_total::numeric
    THEN RAISE EXCEPTION 'CH preview amount mismatch'; END IF;

    PERFORM pg_catalog.pg_advisory_xact_lock(
        pg_catalog.hashtextextended('ch-preview-order:' || p_idempotency_key::text, 0));
    SELECT * INTO v_order FROM public.ch_test_orders
      WHERE idempotency_key = p_idempotency_key FOR UPDATE;
    IF FOUND THEN
        IF v_order.quote IS DISTINCT FROM p_quote THEN
            RAISE EXCEPTION 'CH preview idempotency conflict';
        END IF;
    ELSE
        INSERT INTO public.ch_test_orders (
            idempotency_key, customer, quote, catalog_version, total_cents
        ) VALUES (
            p_idempotency_key,
            jsonb_build_object('firstName','EliteCV','lastName','Sandbox Test',
              'email','checkout-' || p_idempotency_key::text || '@elitecv.invalid'),
            p_quote, p_quote->>'catalogVersion', v_total
        ) RETURNING * INTO v_order;
    END IF;
    RETURN jsonb_build_object('orderId',v_order.id,'orderNumber',v_order.order_number,
        'totalCents',v_order.total_cents,'paymentStatus',v_order.payment_status,
        'stripeSessionId',v_order.stripe_session_id);
END;
$fn$;

CREATE OR REPLACE FUNCTION public.bind_ch_preview_session(
    p_order_id uuid, p_session_id text
) RETURNS jsonb
LANGUAGE plpgsql SECURITY INVOKER SET search_path = ''
AS $fn$
DECLARE
    v_order public.ch_test_orders%ROWTYPE;
BEGIN
    IF p_order_id IS NULL OR p_session_id IS NULL
       OR p_session_id !~ '^cs_test_[A-Za-z0-9]+$'
    THEN RAISE EXCEPTION 'Invalid CH preview session'; END IF;
    SELECT * INTO v_order FROM public.ch_test_orders WHERE id=p_order_id FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'CH preview order not found'; END IF;
    IF v_order.stripe_session_id IS NOT NULL THEN
        IF v_order.stripe_session_id IS DISTINCT FROM p_session_id
        THEN RAISE EXCEPTION 'CH preview session conflict'; END IF;
    ELSE
        IF v_order.payment_status <> 'pending' OR v_order.order_status <> 'draft'
        THEN RAISE EXCEPTION 'Invalid CH preview order state'; END IF;
        UPDATE public.ch_test_orders SET stripe_session_id=p_session_id,
            updated_at=pg_catalog.now() WHERE id=p_order_id;
    END IF;
    RETURN jsonb_build_object('success',true);
END;
$fn$;

CREATE OR REPLACE FUNCTION public.confirm_ch_preview_payment(
    p_order_id uuid, p_session_id text, p_event_id text, p_event_type text,
    p_amount_cents bigint, p_currency text, p_market text,
    p_catalog_version text, p_order_number bigint, p_occurred_at timestamptz
) RETURNS jsonb
LANGUAGE plpgsql SECURITY INVOKER SET search_path = ''
AS $fn$
DECLARE
    v_order public.ch_test_orders%ROWTYPE;
    v_event public.ch_test_payment_events%ROWTYPE;
BEGIN
    IF p_order_id IS NULL OR p_session_id IS NULL
       OR p_session_id !~ '^cs_test_[A-Za-z0-9]+$'
       OR p_event_id IS NULL OR p_event_id !~ '^evt_[A-Za-z0-9]+$'
       OR p_event_type IS NULL OR p_event_type NOT IN (
           'checkout.session.completed','checkout.session.async_payment_succeeded')
       OR p_currency IS DISTINCT FROM 'CHF' OR p_market IS DISTINCT FROM 'CH'
       OR p_amount_cents IS NULL OR p_amount_cents <= 0
       OR p_catalog_version IS NULL OR p_order_number IS NULL
       OR p_order_number <= 0 OR p_occurred_at IS NULL
    THEN RAISE EXCEPTION 'Invalid CH preview payment event'; END IF;

    PERFORM pg_catalog.pg_advisory_xact_lock(
        pg_catalog.hashtextextended('ch-preview-event:' || p_event_id,0));
    SELECT * INTO v_order FROM public.ch_test_orders WHERE id=p_order_id FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'CH preview order not found'; END IF;
    IF v_order.stripe_session_id IS DISTINCT FROM p_session_id
       OR v_order.total_cents IS DISTINCT FROM p_amount_cents
       OR v_order.currency IS DISTINCT FROM p_currency
       OR v_order.market IS DISTINCT FROM p_market
       OR v_order.catalog_version IS DISTINCT FROM p_catalog_version
       OR v_order.order_number IS DISTINCT FROM p_order_number
    THEN RAISE EXCEPTION 'CH preview payment mismatch'; END IF;
    SELECT * INTO v_event FROM public.ch_test_payment_events WHERE provider_event_id=p_event_id;
    IF FOUND THEN
        IF v_event.order_id IS DISTINCT FROM p_order_id
           OR v_event.amount_cents IS DISTINCT FROM p_amount_cents
           OR v_event.currency IS DISTINCT FROM p_currency
           OR v_event.event_type IS DISTINCT FROM p_event_type
        THEN RAISE EXCEPTION 'CH preview event conflict'; END IF;
        RETURN jsonb_build_object('success',true,'reused',true,'paymentStatus',v_order.payment_status);
    END IF;
    IF v_order.payment_status = 'paid' THEN
        RETURN jsonb_build_object('success',true,'reused',true,'paymentStatus','paid');
    END IF;
    IF v_order.payment_status <> 'pending' OR v_order.order_status <> 'draft'
    THEN RAISE EXCEPTION 'Invalid CH preview payment state'; END IF;

    INSERT INTO public.ch_test_payment_events (
        order_id,provider_event_id,event_type,amount_cents,currency,occurred_at
    ) VALUES (p_order_id,p_event_id,p_event_type,p_amount_cents,p_currency,p_occurred_at);
    UPDATE public.ch_test_orders SET payment_status='paid',order_status='confirmed',
        updated_at=pg_catalog.now() WHERE id=p_order_id;
    RETURN jsonb_build_object('success',true,'reused',false,'paymentStatus','paid');
END;
$fn$;

REVOKE ALL ON FUNCTION public.create_ch_preview_order(uuid,jsonb) FROM PUBLIC,anon,authenticated;
REVOKE ALL ON FUNCTION public.bind_ch_preview_session(uuid,text) FROM PUBLIC,anon,authenticated;
REVOKE ALL ON FUNCTION public.confirm_ch_preview_payment(uuid,text,text,text,bigint,text,text,text,bigint,timestamptz) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.create_ch_preview_order(uuid,jsonb) TO service_role;
GRANT EXECUTE ON FUNCTION public.bind_ch_preview_session(uuid,text) TO service_role;
GRANT EXECUTE ON FUNCTION public.confirm_ch_preview_payment(uuid,text,text,text,bigint,text,text,text,bigint,timestamptz) TO service_role;
COMMIT;
