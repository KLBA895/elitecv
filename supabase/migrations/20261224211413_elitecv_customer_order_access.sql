BEGIN;

CREATE TABLE IF NOT EXISTS public.order_access_tokens (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    order_id uuid NOT NULL
        REFERENCES public.service_orders(id) ON DELETE CASCADE,
    token_hash text NOT NULL,
    expires_at timestamptz NOT NULL,
    revoked_at timestamptz,
    created_at timestamptz NOT NULL DEFAULT now(),

    CONSTRAINT order_access_tokens_hash_format
        CHECK (token_hash ~ '^[a-f0-9]{64}$')
);

CREATE UNIQUE INDEX IF NOT EXISTS
order_access_tokens_hash_uidx
ON public.order_access_tokens(token_hash);

CREATE INDEX IF NOT EXISTS
order_access_tokens_order_idx
ON public.order_access_tokens(order_id);

ALTER TABLE public.order_access_tokens ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.order_access_tokens
FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION
public.create_service_order_with_access(
    p_idempotency_key uuid,
    p_customer jsonb,
    p_quote jsonb,
    p_access_token_hash text
)
RETURNS jsonb
LANGUAGE plpgsql
SET search_path = ''
AS $function$
DECLARE
    v_result jsonb;
    v_order_id uuid;
BEGIN
    IF p_access_token_hash IS NULL
       OR p_access_token_hash !~ '^[a-f0-9]{64}$'
    THEN
        RAISE EXCEPTION 'Invalid access token hash';
    END IF;

    v_result := public.create_service_order(
        p_idempotency_key,
        p_customer,
        p_quote
    );

    v_order_id := (v_result->>'orderId')::uuid;

    IF v_order_id IS NULL THEN
        RAISE EXCEPTION 'Order ID missing';
    END IF;

    -- Separate token records preserve earlier valid access.
    INSERT INTO public.order_access_tokens (
        order_id,
        token_hash,
        expires_at
    )
    VALUES (
        v_order_id,
        p_access_token_hash,
        now() + interval '30 days'
    );

    RETURN v_result;
END;
$function$;

REVOKE ALL ON FUNCTION
public.create_service_order_with_access(
    uuid, jsonb, jsonb, text
)
FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION
public.create_service_order_with_access(
    uuid, jsonb, jsonb, text
)
TO service_role;

COMMIT;
