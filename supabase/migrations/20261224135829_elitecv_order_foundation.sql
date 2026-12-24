BEGIN;

-- 01: Administration
CREATE TABLE public.admin_members (
    user_id uuid PRIMARY KEY REFERENCES auth.users(id),
    role text NOT NULL CHECK (
        role IN ('owner', 'admin', 'operator', 'viewer')
    ),
    active boolean NOT NULL DEFAULT false,
    created_at timestamptz NOT NULL DEFAULT now()
);

-- 02: Customers
CREATE TABLE public.customers (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    first_name text,
    last_name text,
    email text NOT NULL CHECK (length(trim(email)) > 0),
    market text NOT NULL CHECK (market IN ('CH', 'DE', 'AT')),
    preferred_language text NOT NULL DEFAULT 'de'
        CHECK (preferred_language IN ('de', 'en')),
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
);

-- 03: Orders
CREATE TABLE public.service_orders (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    order_number bigint GENERATED ALWAYS AS IDENTITY UNIQUE,
    customer_id uuid NOT NULL REFERENCES public.customers(id),
    market text NOT NULL CHECK (market IN ('CH', 'DE', 'AT')),
    currency text NOT NULL CHECK (currency IN ('CHF', 'EUR')),
    plan_key text NOT NULL,
    catalog_version text NOT NULL,
    interface_language text NOT NULL
        CHECK (interface_language IN ('de', 'en')),
    document_language text NOT NULL
        CHECK (document_language IN ('de', 'en')),
    cover_letter_languages text[] NOT NULL DEFAULT '{}'
        CHECK (
            cover_letter_languages <@ ARRAY['de', 'en']::text[]
            AND cardinality(cover_letter_languages) <= 2
        ),
    payment_channel text NOT NULL CHECK (
        payment_channel IN ('stripe', 'directTwint')
    ),
    subtotal_cents bigint NOT NULL CHECK (subtotal_cents >= 0),
    discount_cents bigint NOT NULL DEFAULT 0
        CHECK (discount_cents >= 0),
    total_cents bigint NOT NULL CHECK (total_cents >= 0),
    payment_status text NOT NULL DEFAULT 'pending'
        CHECK (payment_status IN (
            'pending', 'paid', 'failed',
            'partially_refunded', 'refunded'
        )),
    order_status text NOT NULL DEFAULT 'draft'
        CHECK (order_status IN (
            'draft', 'confirmed', 'in_progress',
            'quality_check', 'completed', 'cancelled'
        )),
    stripe_session_id text UNIQUE,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    CHECK (discount_cents <= subtotal_cents),
    CHECK (total_cents = subtotal_cents - discount_cents),
    CHECK (
        (market = 'CH' AND currency = 'CHF')
        OR (market IN ('DE', 'AT') AND currency = 'EUR')
    ),
    CHECK (payment_channel <> 'directTwint' OR market = 'CH'),
    CHECK (payment_channel <> 'stripe' OR discount_cents = 0),
    UNIQUE (id, currency)
);

-- 04: Order items and price snapshots
CREATE TABLE public.order_items (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    order_id uuid NOT NULL REFERENCES public.service_orders(id),
    product_key text NOT NULL,
    quantity integer NOT NULL CHECK (quantity > 0),
    unit_amount_cents bigint NOT NULL
        CHECK (unit_amount_cents >= 0),
    total_cents bigint GENERATED ALWAYS AS
        (quantity * unit_amount_cents) STORED,
    created_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE (order_id, product_key)
);

-- 05: Payment events
CREATE TABLE public.payment_events (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    order_id uuid NOT NULL,
    provider text NOT NULL CHECK (
        provider IN ('stripe', 'directTwint')
    ),
    provider_event_id text NOT NULL,
    event_type text NOT NULL,
    amount_cents bigint NOT NULL CHECK (amount_cents >= 0),
    currency text NOT NULL CHECK (currency IN ('CHF', 'EUR')),
    occurred_at timestamptz NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE (provider, provider_event_id),
    FOREIGN KEY (order_id, currency)
        REFERENCES public.service_orders(id, currency)
);

-- 06: Private document metadata
CREATE TABLE public.order_documents (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    order_id uuid NOT NULL REFERENCES public.service_orders(id),
    document_type text NOT NULL,
    document_language text
        CHECK (document_language IN ('de', 'en')),
    storage_path text NOT NULL UNIQUE,
    version integer NOT NULL DEFAULT 1 CHECK (version > 0),
    status text NOT NULL DEFAULT 'draft'
        CHECK (status IN (
            'draft', 'review', 'approved', 'delivered', 'archived'
        )),
    retention_until timestamptz,
    deleted_at timestamptz,
    created_at timestamptz NOT NULL DEFAULT now()
);

-- 07: Indexes
CREATE INDEX customers_email_idx
    ON public.customers(lower(email));

CREATE INDEX service_orders_customer_idx
    ON public.service_orders(customer_id);

CREATE INDEX service_orders_status_idx
    ON public.service_orders(order_status, payment_status);

CREATE INDEX payment_events_order_idx
    ON public.payment_events(order_id);

CREATE INDEX order_documents_order_idx
    ON public.order_documents(order_id);

-- 08: Deny access by default
ALTER TABLE public.admin_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.service_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payment_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_documents ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE
    public.admin_members,
    public.customers,
    public.service_orders,
    public.order_items,
    public.payment_events,
    public.order_documents
FROM PUBLIC, anon, authenticated;

-- 09: Private document bucket
INSERT INTO storage.buckets (id, name, public)
VALUES ('elitecv-order-documents', 'elitecv-order-documents', false);

COMMIT;