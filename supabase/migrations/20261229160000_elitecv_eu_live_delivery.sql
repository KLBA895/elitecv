BEGIN;

CREATE TABLE IF NOT EXISTS public.eu_live_order_details (
    order_id uuid PRIMARY KEY REFERENCES public.service_orders(id),
    details jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(details) = 'object'),
    expected_file_count integer NOT NULL CHECK (expected_file_count BETWEEN 0 AND 10),
    terms_accepted_at timestamptz NOT NULL
);

CREATE TABLE IF NOT EXISTS public.eu_live_upload_intents (
    order_id uuid NOT NULL REFERENCES public.service_orders(id),
    slot integer NOT NULL CHECK (slot >= 0 AND slot < 10),
    original_name text NOT NULL CHECK (length(original_name) BETWEEN 1 AND 255),
    expected_size integer NOT NULL CHECK (expected_size BETWEEN 1 AND 10485760),
    document_type text NOT NULL CHECK (document_type IN ('customer_upload','job_advertisement')),
    extension text NOT NULL CHECK (extension IN ('pdf','doc','docx','txt')),
    storage_path text NOT NULL UNIQUE,
    confirmed_at timestamptz,
    created_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (order_id,slot)
);

CREATE TABLE IF NOT EXISTS public.eu_live_order_fulfillments (
    order_id uuid PRIMARY KEY REFERENCES public.service_orders(id),
    access_code text,
    expires_at timestamptz,
    customer_claimed_at timestamptz,
    customer_sent_at timestamptz,
    internal_claimed_at timestamptz,
    internal_sent_at timestamptz,
    created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.eu_live_order_details ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.eu_live_upload_intents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.eu_live_order_fulfillments ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.eu_live_order_details, public.eu_live_upload_intents,
    public.eu_live_order_fulfillments FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON TABLE public.eu_live_order_details, public.eu_live_upload_intents,
    public.eu_live_order_fulfillments TO service_role;

-- Lock the payment-confirmed order before creating a generator entitlement.
CREATE OR REPLACE FUNCTION public.prepare_eu_live_fulfillment(
    p_order_id uuid, p_access_code text, p_code_hash text, p_expires_at timestamptz
) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $function$
DECLARE
    v_order public.service_orders%ROWTYPE;
    v_f public.eu_live_order_fulfillments%ROWTYPE;
    v_email text;
BEGIN
    SELECT * INTO v_order FROM public.service_orders WHERE id=p_order_id FOR UPDATE;
    IF NOT FOUND OR v_order.market NOT IN ('DE','AT') OR v_order.currency <> 'EUR' OR v_order.catalog_version <> 'eu-2027-v2' OR v_order.stripe_session_id IS NULL OR v_order.stripe_session_id NOT LIKE 'cs_live_%' OR v_order.payment_status <> 'paid' THEN
        RAISE EXCEPTION 'Paid EU order required';
    END IF;
    SELECT * INTO v_f FROM public.eu_live_order_fulfillments WHERE order_id=p_order_id;
    IF FOUND THEN
        RETURN pg_catalog.jsonb_build_object('accessCode',v_f.access_code,'expiresAt',v_f.expires_at);
    END IF;
    IF v_order.plan_key = 'generatorExecutive' THEN
        RAISE EXCEPTION 'Executive generator is not released';
    END IF;
    IF v_order.plan_key = 'generatorProfessional' THEN
        SELECT lower(trim(email)) INTO v_email FROM public.customers WHERE id=v_order.customer_id;
        IF v_email IS NULL OR p_access_code IS NULL OR p_code_hash IS NULL
           OR p_expires_at IS NULL OR p_expires_at <= now() THEN
            RAISE EXCEPTION 'Generator entitlement data missing';
        END IF;
        INSERT INTO public.cv_access_codes (
            code_hash,customer_email,access_level,english_access,cover_letter_access,
            professional_layout_access,executive_layout_access,expires_at,is_active,max_usage_count,notes
        ) VALUES (
            p_code_hash,v_email,'professional',
            v_order.document_language='en',
            cardinality(v_order.cover_letter_languages)>0,
            true,false,p_expires_at,true,100,
            'Automatisch erstellt nach Stripe-Zahlung. Session: ' || v_order.stripe_session_id
        );
        INSERT INTO public.eu_live_order_fulfillments(order_id,access_code,expires_at)
            VALUES(p_order_id,p_access_code,p_expires_at);
    ELSE
        INSERT INTO public.eu_live_order_fulfillments(order_id) VALUES(p_order_id);
    END IF;
    SELECT * INTO v_f FROM public.eu_live_order_fulfillments WHERE order_id=p_order_id;
    RETURN pg_catalog.jsonb_build_object('accessCode',v_f.access_code,'expiresAt',v_f.expires_at);
END;
$function$;

CREATE OR REPLACE FUNCTION public.claim_eu_live_mail(p_order_id uuid,p_audience text)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path=''
AS $function$
DECLARE v public.eu_live_order_fulfillments%ROWTYPE;
BEGIN
    SELECT * INTO v FROM public.eu_live_order_fulfillments WHERE order_id=p_order_id FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'Fulfillment missing'; END IF;
    IF p_audience='customer' THEN
        IF v.customer_sent_at IS NOT NULL THEN RETURN 'sent'; END IF;
        IF v.customer_claimed_at > now()-interval '10 minutes' THEN RETURN 'busy'; END IF;
        UPDATE public.eu_live_order_fulfillments SET customer_claimed_at=now() WHERE order_id=p_order_id;
    ELSIF p_audience='internal' THEN
        IF v.internal_sent_at IS NOT NULL THEN RETURN 'sent'; END IF;
        IF v.internal_claimed_at > now()-interval '10 minutes' THEN RETURN 'busy'; END IF;
        UPDATE public.eu_live_order_fulfillments SET internal_claimed_at=now() WHERE order_id=p_order_id;
    ELSE RAISE EXCEPTION 'Invalid audience';
    END IF;
    RETURN 'claimed';
END;
$function$;

CREATE OR REPLACE FUNCTION public.finish_eu_live_mail(p_order_id uuid,p_audience text,p_sent boolean)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path=''
AS $function$
BEGIN
    IF p_audience='customer' THEN
        UPDATE public.eu_live_order_fulfillments SET
            customer_sent_at=CASE WHEN p_sent THEN coalesce(customer_sent_at,now()) ELSE customer_sent_at END,
            customer_claimed_at=NULL WHERE order_id=p_order_id;
    ELSIF p_audience='internal' THEN
        UPDATE public.eu_live_order_fulfillments SET
            internal_sent_at=CASE WHEN p_sent THEN coalesce(internal_sent_at,now()) ELSE internal_sent_at END,
            internal_claimed_at=NULL WHERE order_id=p_order_id;
    ELSE RAISE EXCEPTION 'Invalid audience';
    END IF;
    RETURN FOUND;
END;
$function$;

REVOKE ALL ON FUNCTION public.prepare_eu_live_fulfillment(uuid,text,text,timestamptz),
    public.claim_eu_live_mail(uuid,text),public.finish_eu_live_mail(uuid,text,boolean)
FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.prepare_eu_live_fulfillment(uuid,text,text,timestamptz),
    public.claim_eu_live_mail(uuid,text),public.finish_eu_live_mail(uuid,text,boolean)
TO service_role;

COMMIT;
