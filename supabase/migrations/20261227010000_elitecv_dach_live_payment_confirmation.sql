BEGIN;

CREATE OR REPLACE FUNCTION public.confirm_live_stripe_payment(
    p_order_id uuid,
    p_session_id text,
    p_event_id text,
    p_event_type text,
    p_amount_cents bigint,
    p_currency text,
    p_market text,
    p_catalog_version text,
    p_order_number bigint,
    p_occurred_at timestamptz
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $function$
DECLARE
    v_order public.service_orders%ROWTYPE;
    v_event public.payment_events%ROWTYPE;
BEGIN
    IF p_order_id IS NULL
       OR p_session_id IS NULL
       OR p_session_id !~ '^cs_live_[A-Za-z0-9]+$'
       OR p_event_id IS NULL
       OR p_event_id !~ '^evt_[A-Za-z0-9]+$'
       OR p_event_type IS NULL
       OR p_event_type NOT IN (
           'checkout.session.completed',
           'checkout.session.async_payment_succeeded'
       )
       OR p_amount_cents IS NULL OR p_amount_cents <= 0
       OR p_currency IS NULL OR p_currency NOT IN ('CHF','EUR')
       OR p_market IS NULL OR p_market NOT IN ('CH','DE','AT')
       OR p_catalog_version IS NULL
       OR p_order_number IS NULL OR p_order_number <= 0
       OR p_occurred_at IS NULL
    THEN
        RAISE EXCEPTION 'Invalid live payment event';
    END IF;

    PERFORM pg_catalog.pg_advisory_xact_lock(
        pg_catalog.hashtextextended('stripe:' || p_event_id, 0)
    );

    SELECT *
    INTO v_order
    FROM public.service_orders
    WHERE id = p_order_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Order not found';
    END IF;

    IF v_order.payment_channel <> 'stripe'
       OR v_order.stripe_session_id IS DISTINCT FROM p_session_id
       OR v_order.total_cents IS DISTINCT FROM p_amount_cents
       OR v_order.currency IS DISTINCT FROM p_currency
       OR v_order.market IS DISTINCT FROM p_market
       OR v_order.catalog_version IS DISTINCT FROM p_catalog_version
       OR v_order.order_number IS DISTINCT FROM p_order_number
    THEN
        RAISE EXCEPTION 'Live payment mismatch';
    END IF;

    SELECT *
    INTO v_event
    FROM public.payment_events
    WHERE provider = 'stripe'
      AND provider_event_id = p_event_id;

    IF FOUND THEN
        IF v_event.order_id IS DISTINCT FROM p_order_id
           OR v_event.amount_cents IS DISTINCT FROM p_amount_cents
           OR v_event.currency IS DISTINCT FROM p_currency
           OR v_event.event_type IS DISTINCT FROM p_event_type
        THEN
            RAISE EXCEPTION 'Payment event conflict';
        END IF;

        RETURN pg_catalog.jsonb_build_object(
            'success', true,
            'reused', true,
            'orderId', p_order_id,
            'paymentStatus', v_order.payment_status
        );
    END IF;

    -- A second legitimate Stripe success event must not double-book payment.
    IF v_order.payment_status = 'paid' THEN
        RETURN pg_catalog.jsonb_build_object(
            'success', true,
            'reused', true,
            'orderId', p_order_id,
            'paymentStatus', 'paid'
        );
    END IF;

    IF v_order.payment_status <> 'pending'
       OR v_order.order_status <> 'draft'
    THEN
        RAISE EXCEPTION 'Invalid order state';
    END IF;

    INSERT INTO public.payment_events (
        order_id, provider, provider_event_id,
        event_type, amount_cents, currency, occurred_at
    )
    VALUES (
        p_order_id, 'stripe', p_event_id,
        p_event_type, p_amount_cents, p_currency, p_occurred_at
    );

    UPDATE public.service_orders
    SET payment_status = 'paid',
        order_status = 'confirmed',
        updated_at = pg_catalog.now()
    WHERE id = p_order_id;

    RETURN pg_catalog.jsonb_build_object(
        'success', true,
        'reused', false,
        'orderId', p_order_id,
        'paymentStatus', 'paid'
    );
END;
$function$;

REVOKE ALL ON FUNCTION public.confirm_live_stripe_payment(
    uuid,text,text,text,bigint,text,text,text,bigint,timestamptz
) FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.confirm_live_stripe_payment(
    uuid,text,text,text,bigint,text,text,text,bigint,timestamptz
) TO service_role;

COMMIT;