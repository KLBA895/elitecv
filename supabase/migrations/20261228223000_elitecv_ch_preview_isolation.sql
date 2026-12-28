BEGIN;

CREATE TABLE public.ch_test_orders (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    order_number bigint GENERATED ALWAYS AS IDENTITY UNIQUE,
    idempotency_key uuid NOT NULL UNIQUE,
    customer jsonb NOT NULL,
    quote jsonb NOT NULL,
    market text NOT NULL DEFAULT 'CH'
        CHECK (market = 'CH'),
    currency text NOT NULL DEFAULT 'CHF'
        CHECK (currency = 'CHF'),
    catalog_version text NOT NULL,
    total_cents bigint NOT NULL CHECK (total_cents > 0),
    stripe_session_id text UNIQUE
        CHECK (stripe_session_id ~ '^cs_test_[A-Za-z0-9]+$'),
    payment_status text NOT NULL DEFAULT 'pending'
        CHECK (payment_status IN ('pending', 'paid', 'failed')),
    order_status text NOT NULL DEFAULT 'draft'
        CHECK (order_status IN ('draft', 'confirmed', 'cancelled')),
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.ch_test_payment_events (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    order_id uuid NOT NULL
        REFERENCES public.ch_test_orders(id),
    provider_event_id text NOT NULL UNIQUE,
    event_type text NOT NULL CHECK (
        event_type IN (
            'checkout.session.completed',
            'checkout.session.async_payment_succeeded'
        )
    ),
    amount_cents bigint NOT NULL CHECK (amount_cents > 0),
    currency text NOT NULL DEFAULT 'CHF'
        CHECK (currency = 'CHF'),
    occurred_at timestamptz NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX ch_test_payment_events_order_idx
    ON public.ch_test_payment_events(order_id);

ALTER TABLE public.ch_test_orders
    ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.ch_test_payment_events
    ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE
    public.ch_test_orders,
    public.ch_test_payment_events
FROM PUBLIC, anon, authenticated;

GRANT SELECT, INSERT, UPDATE ON TABLE
    public.ch_test_orders,
    public.ch_test_payment_events
TO service_role;

GRANT USAGE, SELECT ON SEQUENCE
    public.ch_test_orders_order_number_seq
TO service_role;

COMMIT;