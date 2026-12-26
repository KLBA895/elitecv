BEGIN;

ALTER TABLE public.service_orders
ADD COLUMN IF NOT EXISTS processing_status text
    NOT NULL DEFAULT 'new',
ADD COLUMN IF NOT EXISTS internal_notes text,
ADD COLUMN IF NOT EXISTS assigned_to uuid,
ADD COLUMN IF NOT EXISTS processing_updated_at timestamptz
    NOT NULL DEFAULT now();

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_constraint
        WHERE conrelid = 'public.service_orders'::regclass
        AND conname = 'service_orders_processing_status_check'
    ) THEN
        ALTER TABLE public.service_orders
        ADD CONSTRAINT service_orders_processing_status_check
        CHECK (
            processing_status IN (
                'new',
                'in_progress',
                'waiting',
                'completed'
            )
        );
    END IF;
END $$;

CREATE TABLE IF NOT EXISTS public.order_management_audit (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    order_id uuid NOT NULL
        REFERENCES public.service_orders(id) ON DELETE CASCADE,
    actor_id uuid,
    action text NOT NULL,
    old_value jsonb,
    new_value jsonb,
    created_at timestamptz NOT NULL DEFAULT now(),

    CONSTRAINT order_management_audit_action_check
    CHECK (
        action IN (
            'status_changed',
            'note_changed',
            'assignment_changed'
        )
    )
);

CREATE INDEX IF NOT EXISTS
order_management_audit_order_idx
ON public.order_management_audit(order_id, created_at DESC);

ALTER TABLE public.order_management_audit
ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.order_management_audit
FROM PUBLIC, anon, authenticated;

REVOKE ALL ON public.service_orders
FROM anon, authenticated;

COMMIT;
