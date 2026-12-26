BEGIN;

GRANT SELECT, INSERT, UPDATE
ON public.order_access_tokens
TO service_role;

REVOKE ALL
ON public.order_access_tokens
FROM PUBLIC, anon, authenticated;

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
