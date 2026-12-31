# EliteCV EU Sandbox Checkout Protocol (DE / AT)

**Purpose:** Exercise the EU checkout path without creating a production order or charging a real payment method.  
**Branch:** `release/eu-legal-readiness`  
**Markets:** DE and AT only  
**Status:** Sandbox flow has been exercised by the project owner for both markets; this document records the safe test boundary.

## Current sandbox implementation

Endpoint: `POST /api/orders/eu-preview-checkout`

Required safeguards verified in source:
- Accepts only a Vercel Preview deployment host registered in `VERCEL_URL` or `VERCEL_BRANCH_URL`.
- Requires same-origin request.
- Resolves and permits only DE or AT.
- Uses only `STRIPE_SECRET_KEY_TEST` and rejects keys not beginning `sk_test_`.
- Creates Stripe Checkout in payment mode with fixed EUR currency and server-calculated line items.
- Uses a fictional `test@example.com` address; does not send customer form fields, CV files, job-advertisement text, or real customer details to Stripe.
- Verifies the resulting session is not live, has a `cs_test_` ID, EUR currency, expected server amount, and Stripe Checkout host before returning the URL.
- Returns to `/eu-test-result` after success or back to the EU preview on cancellation.
- Adds `elitecv_mode=eu-preview`, market, currency and total to Stripe session metadata.

## Sandbox test sequence

For each market separately:
1. Open the preview deployment with `?market=DE` or `?market=AT`.
2. Select a product and options.
3. Run the server-side quote check and compare amount/currency.
4. Open the optional Stripe sandbox checkout.
5. Use Stripe's official test card details only.
6. Confirm success/cancel return URL and market.
7. In Stripe Dashboard test mode, verify the session is `livemode=false`, currency is `eur`, and amount equals the server quote.
8. Verify no production order, customer email, file upload, or live payment was created.

## Important limitation

The preview sandbox checkout is intentionally a payment-flow test, not a complete legal-consent or production-order test. It does not create a production service order, store an immutable legal-text snapshot, send a customer confirmation, or prove VAT/legal compliance. Those remain separate release gates.

## Cost and production safety

- Reuse this existing branch; do not create more branches.
- Do not enable paid Vercel features or add subscriptions.
- Do not change production environment variables.
- Do not set `ELITECV_EU_CHECKOUT_MODE=live` or `ELITECV_EU_LEGAL_READY=yes`.
- Do not use a Stripe live key.
- Keep CH checkout untouched.
