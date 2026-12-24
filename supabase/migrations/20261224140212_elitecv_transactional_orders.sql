BEGIN;

ALTER TABLE public.service_orders
    ADD COLUMN idempotency_key uuid UNIQUE,
    ADD COLUMN request_fingerprint text;

CREATE FUNCTION public.create_service_order(
    p_idempotency_key uuid,
    p_customer jsonb,
    p_quote jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
    v_customer_id uuid;
    v_order_id uuid;
    v_order_number bigint;
    v_existing_fingerprint text;
    v_fingerprint text;
    v_line jsonb;
    v_subtotal bigint := 0;
    v_discount bigint;
    v_total bigint;
BEGIN
    IF p_idempotency_key IS NULL THEN
        RAISE EXCEPTION 'Idempotency key required';
    END IF;

    IF jsonb_typeof(p_customer) IS DISTINCT FROM 'object'
       OR jsonb_typeof(p_quote) IS DISTINCT FROM 'object'
    THEN
        RAISE EXCEPTION 'Invalid order payload';
    END IF;

    v_fingerprint := jsonb_build_object(
        'customer', p_customer,
        'quote', p_quote
    )::text;

    PERFORM pg_advisory_xact_lock(
        hashtextextended(p_idempotency_key::text, 0)
    );

    SELECT id, order_number, request_fingerprint, total_cents
    INTO v_order_id, v_order_number,
         v_existing_fingerprint, v_total
    FROM public.service_orders
    WHERE idempotency_key = p_idempotency_key;

    IF FOUND THEN
        IF v_existing_fingerprint IS DISTINCT FROM v_fingerprint THEN
            RAISE EXCEPTION 'Idempotency key conflict';
        END IF;

        RETURN jsonb_build_object(
            'orderId', v_order_id,
            'orderNumber', v_order_number,
            'totalCents', v_total,
            'reused', true
        );
    END IF;

    IF jsonb_typeof(p_quote->'lines') IS DISTINCT FROM 'array'
    THEN
        RAISE EXCEPTION 'Invalid order lines';
    END IF;

    IF jsonb_array_length(p_quote->'lines') = 0 THEN
        RAISE EXCEPTION 'Order lines required';
    END IF;

    FOR v_line IN
        SELECT value
        FROM jsonb_array_elements(p_quote->'lines')
    LOOP
        IF v_line->>'key' IS NULL
           OR (v_line->>'quantity')::integer IS NULL
           OR (v_line->>'quantity')::integer <= 0
           OR (v_line->>'unitAmountCents')::bigint IS NULL
           OR (v_line->>'unitAmountCents')::bigint < 0
        THEN
            RAISE EXCEPTION 'Invalid order line';
        END IF;

        v_subtotal := v_subtotal
            + (v_line->>'quantity')::integer
            * (v_line->>'unitAmountCents')::bigint;
    END LOOP;

    v_discount := (p_quote->>'discountCents')::bigint;
    v_total := v_subtotal - v_discount;

    IF v_discount IS NULL
       OR v_discount < 0
       OR v_total < 0
       OR v_subtotal IS DISTINCT FROM
          (p_quote->>'subtotalCents')::bigint
       OR v_total IS DISTINCT FROM
          (p_quote->>'totalCents')::bigint
    THEN
        RAISE EXCEPTION 'Invalid order totals';
    END IF;

    INSERT INTO public.customers (
        first_name,
        last_name,
        email,
        market,
        preferred_language
    )
    VALUES (
        p_customer->>'firstName',
        p_customer->>'lastName',
        lower(trim(p_customer->>'email')),
        p_quote->>'market',
        p_quote->>'interfaceLanguage'
    )
    RETURNING id INTO v_customer_id;

    INSERT INTO public.service_orders (
        customer_id,
        market,
        currency,
        plan_key,
        catalog_version,
        interface_language,
        document_language,
        cover_letter_languages,
        payment_channel,
        subtotal_cents,
        discount_cents,
        total_cents,
        idempotency_key,
        request_fingerprint
    )
    VALUES (
        v_customer_id,
        p_quote->>'market',
        p_quote->>'currency',
        p_quote->>'plan',
        p_quote->>'catalogVersion',
        p_quote->>'interfaceLanguage',
        p_quote->>'documentLanguage',
        ARRAY(
            SELECT jsonb_array_elements_text(
                p_quote->'coverLetterLanguages'
            )
        ),
        p_quote->>'paymentChannel',
        v_subtotal,
        v_discount,
        v_total,
        p_idempotency_key,
        v_fingerprint
    )
    RETURNING id, order_number
    INTO v_order_id, v_order_number;

    INSERT INTO public.order_items (
        order_id,
        product_key,
        quantity,
        unit_amount_cents
    )
    SELECT
        v_order_id,
        value->>'key',
        (value->>'quantity')::integer,
        (value->>'unitAmountCents')::bigint
    FROM jsonb_array_elements(p_quote->'lines');

    RETURN jsonb_build_object(
        'orderId', v_order_id,
        'orderNumber', v_order_number,
        'totalCents', v_total,
        'reused', false
    );
END;
$$;

REVOKE ALL ON FUNCTION public.create_service_order(
    uuid, jsonb, jsonb
) FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.create_service_order(
    uuid, jsonb, jsonb
) TO service_role;

COMMIT;