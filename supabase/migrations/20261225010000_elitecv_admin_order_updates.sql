BEGIN;

CREATE OR REPLACE FUNCTION
public.admin_update_service_order(
    p_order_id uuid,
    p_actor_id uuid,
    p_update_processing_status boolean,
    p_processing_status text,
    p_update_internal_notes boolean,
    p_internal_notes text,
    p_update_assigned_to boolean,
    p_assigned_to uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
    v_actor_role text;
    v_order public.service_orders%ROWTYPE;
    v_old_status text;
    v_old_notes text;
    v_old_assignment uuid;
    v_changes integer := 0;
BEGIN

    SELECT role
    INTO v_actor_role
    FROM public.admin_members
    WHERE user_id = p_actor_id
      AND active = true;

    IF NOT FOUND OR v_actor_role NOT IN (
        'owner', 'admin', 'operator'
    ) THEN
        RAISE EXCEPTION 'Unauthorized admin operation';
    END IF;

    IF p_update_processing_status AND (
        p_processing_status IS NULL
        OR p_processing_status NOT IN (
            'new',
            'in_progress',
            'waiting',
            'completed'
        )
    ) THEN
        RAISE EXCEPTION 'Invalid processing status';
    END IF;

    IF p_update_internal_notes AND (
        p_internal_notes IS NULL
        OR pg_catalog.length(p_internal_notes) > 10000
    ) THEN
        RAISE EXCEPTION 'Invalid internal notes';
    END IF;

    IF p_update_assigned_to AND p_assigned_to IS NOT NULL THEN
        PERFORM 1
        FROM public.admin_members
        WHERE user_id = p_assigned_to
          AND active = true;

        IF NOT FOUND THEN
            RAISE EXCEPTION 'Invalid admin assignment';
        END IF;
    END IF;

    SELECT *
    INTO v_order
    FROM public.service_orders
    WHERE id = p_order_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Order not found';
    END IF;

    v_old_status := v_order.processing_status;
    v_old_notes := v_order.internal_notes;
    v_old_assignment := v_order.assigned_to;

    UPDATE public.service_orders
    SET
        processing_status = CASE
            WHEN p_update_processing_status
            THEN p_processing_status
            ELSE processing_status
        END,

        internal_notes = CASE
            WHEN p_update_internal_notes
            THEN p_internal_notes
            ELSE internal_notes
        END,

        assigned_to = CASE
            WHEN p_update_assigned_to
            THEN p_assigned_to
            ELSE assigned_to
        END,

        processing_updated_at = CASE
            WHEN (
                p_update_processing_status
                AND processing_status IS DISTINCT FROM p_processing_status
            ) OR (
                p_update_assigned_to
                AND assigned_to IS DISTINCT FROM p_assigned_to
            )
            THEN pg_catalog.now()
            ELSE processing_updated_at
        END,

        updated_at = pg_catalog.now()

    WHERE id = p_order_id
    RETURNING * INTO v_order;

    -- Status audit
    IF v_old_status IS DISTINCT FROM v_order.processing_status THEN

        INSERT INTO public.order_management_audit (
            order_id,
            actor_id,
            action,
            old_value,
            new_value
        )
        VALUES (
            p_order_id,
            p_actor_id,
            'status_changed',
            pg_catalog.jsonb_build_object(
                'processing_status', v_old_status
            ),
            pg_catalog.jsonb_build_object(
                'processing_status', v_order.processing_status
            )
        );

        v_changes := v_changes + 1;
    END IF;

    -- Notes audit
    IF v_old_notes IS DISTINCT FROM v_order.internal_notes THEN

        INSERT INTO public.order_management_audit (
            order_id,
            actor_id,
            action,
            old_value,
            new_value
        )
        VALUES (
            p_order_id,
            p_actor_id,
            'note_changed',
            pg_catalog.jsonb_build_object(
                'internal_notes', v_old_notes
            ),
            pg_catalog.jsonb_build_object(
                'internal_notes', v_order.internal_notes
            )
        );

        v_changes := v_changes + 1;
    END IF;

    -- Assignment audit
    IF v_old_assignment IS DISTINCT FROM v_order.assigned_to THEN

        INSERT INTO public.order_management_audit (
            order_id,
            actor_id,
            action,
            old_value,
            new_value
        )
        VALUES (
            p_order_id,
            p_actor_id,
            'assignment_changed',
            pg_catalog.jsonb_build_object(
                'assigned_to', v_old_assignment
            ),
            pg_catalog.jsonb_build_object(
                'assigned_to', v_order.assigned_to
            )
        );

        v_changes := v_changes + 1;
    END IF;

    RETURN pg_catalog.jsonb_build_object(
        'success', true,
        'orderId', p_order_id,
        'changes', v_changes
    );

END;
$function$;

REVOKE ALL ON FUNCTION
public.admin_update_service_order(
    uuid, uuid, boolean, text,
    boolean, text, boolean, uuid
)
FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION
public.admin_update_service_order(
    uuid, uuid, boolean, text,
    boolean, text, boolean, uuid
)
TO service_role;

COMMIT;