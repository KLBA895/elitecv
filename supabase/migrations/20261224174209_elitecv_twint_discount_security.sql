ALTER TABLE public.service_orders
ADD CONSTRAINT service_orders_twint_discount_rule
CHECK (
    discount_cents = 0
    OR (
        discount_cents = 900
        AND market = 'CH'
        AND currency = 'CHF'
        AND payment_channel = 'directTwint'
        AND plan_key = 'premium'
        AND cardinality(cover_letter_languages) = 2
        AND cover_letter_languages @> ARRAY['de', 'en']::text[]
    )
);