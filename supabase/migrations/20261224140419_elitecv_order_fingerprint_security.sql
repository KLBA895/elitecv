BEGIN;

DO $$
DECLARE
    v_definition text;
    v_updated text;
BEGIN
    SELECT pg_get_functiondef(
        'public.create_service_order(uuid,jsonb,jsonb)'::regprocedure
    )
    INTO v_definition;

    v_updated := replace(
        v_definition,
        $old$v_fingerprint := jsonb_build_object(
        'customer', p_customer,
        'quote', p_quote
    )::text;$old$,
        $new$v_fingerprint := encode(
        sha256(convert_to(jsonb_build_object(
            'customer', p_customer,
            'quote', p_quote
        )::text, 'UTF8')),
        'hex'
    );$new$
    );

    IF v_updated = v_definition THEN
        RAISE EXCEPTION 'Fingerprint replacement failed';
    END IF;

    EXECUTE v_updated;
END $$;

UPDATE public.service_orders
SET request_fingerprint = encode(
    sha256(convert_to(request_fingerprint, 'UTF8')),
    'hex'
)
WHERE request_fingerprint IS NOT NULL;

ALTER TABLE public.service_orders
ADD CONSTRAINT service_orders_fingerprint_format
CHECK (
    request_fingerprint IS NULL
    OR request_fingerprint ~ '^[0-9a-f]{64}$'
);

REVOKE ALL ON FUNCTION public.create_service_order(
    uuid, jsonb, jsonb
) FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.create_service_order(
    uuid, jsonb, jsonb
) TO service_role;

COMMIT;