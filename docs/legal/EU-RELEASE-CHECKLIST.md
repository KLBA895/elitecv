# EU Release Readiness – DE / AT

**Branch:** `release/eu-legal-readiness`  
**Contract version:** `eu-contract-2026-12-30-v1`  
**Consent version:** `eu-2026-12-30-v1`  
**Status:** Preparation only. Do not merge to production or enable EU live checkout.

## Test evidence recorded by the project owner

- DE and AT preview pages and configurators opened successfully.
- Server-side quote test for CV Professional returned EUR 219.
- Stripe sandbox checkout completed successfully for both markets (owner-confirmed).
- These tests do not prove production order creation, legal consent capture, email delivery, tax treatment, or legal compliance.

## Existing implementation findings

- `/agb` currently contains generic Swiss-law terms, not the supplied DE/AT versions.
- `/widerrufsrecht` currently contains Swiss cancellation information, not the supplied German withdrawal and Austrian withdrawal/return information.
- The order configurator currently records a generic `acceptedTerms` boolean.
- `normalizeEuOrderDetails` currently validates `acceptedTerms` and `persistEuOrderDetails` stores a timestamp, but no immutable contract version, consent version, acceptance timestamp bundle, or snapshot/hash of the displayed legal text was found in the inspected implementation.
- The production EU order route is guarded by production environment, `ELITECV_EU_CHECKOUT_MODE=live`, `ELITECV_EU_LEGAL_READY=yes`, and a live Stripe secret key. Do not change these settings as part of this preparation.

## Required implementation before release

1. Add market-specific legal content routing:
   - DE: German AGB and Widerrufsbelehrung.
   - AT: Austrian AGB and Rücktrittsbelehrung.
   - Keep CH's current legal content and checkout unchanged.
2. At checkout, display and link the exact legal documents for the resolved market before the final order action.
3. Capture separate affirmative consent fields where legally required:
   - acceptance/acknowledgement of applicable terms;
   - explicit request for service commencement before expiry of the withdrawal/return period (only if user elects it);
   - separate acknowledgement of loss of right only where the statutory conditions for the relevant service/digital content are met.
   Do not pre-check any box or bundle these choices into one generic consent.
4. Persist with each EU order: market, contract version, consent version, legal text snapshot or immutable content hash, language, timestamp (UTC), exact consent flags, order/catalog version, and relevant document delivery metadata.
5. Ensure the order confirmation is sent on the correct market language and includes the applicable contract/legal text or durable links and the required confirmation on a durable medium.
6. Verify cancellation/withdrawal request handling and refund flow separately for DE and AT.
7. Confirm checkout button wording, total price/tax disclosure, VAT handling, provider identity, contact details, and statutory consumer information with qualified DE/AT counsel.
8. Run automated tests for DE, AT and regression tests for CH. Include invalid/missing consent, duplicate submission, retries/idempotency, payment success/failure/cancel, webhook reconciliation, and email delivery.
9. Verify privacy/data retention and access controls for stored consent evidence.

## Release gate

Release is blocked until the implementation above is complete, reviewed, and tested. A sandbox payment is not a live-order acceptance test and must not be described as proof of legal compliance.

**No production environment variables, live Stripe credentials, deployment aliases, or production checkout settings were changed in this preparation branch.**
