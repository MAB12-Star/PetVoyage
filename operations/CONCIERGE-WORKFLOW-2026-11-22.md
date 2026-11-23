# Pet-flight setup workflow — published

Owner request: implement the reviewed optional US$20 setup flow, staff progress controls, corrected staff email wording and hotel email check.

## Published changes

- Checkout presents PetVoyage assistance (US$20 per passenger booking) and self-service (no PetVoyage setup fee) as explicit buttons. Selected state is accessible; DIY instructions remain open before payment. Airline pet charges are separate. The US$20 is billed separately after accepting the work, not collected with passenger payment.
- Staff queue `/admin/pet-flight-requests` supports request received, customer contacted, awaiting airline confirmation, pet space confirmed and unable to arrange. No automated airline booking, charge, invoice or cancellation is performed by these controls.
- Staff updates require admin authorization, same-origin/CSRF checks and a booking processing lock. Confirmed status requires an airline pet confirmation reference and staff attestation for every selected pet and flight leg, with all operating-airline codes already available. Cancelled, uncertain-cancellation and unconfirmed passenger bookings are guarded. Progress and bounded change history are stored inside the encrypted booking payload; queue status is synchronized.
- Booking confirmation, notification email and My To-Do display saved progress. Confirmed tasks ask customers to review the airline evidence; tasks are not automatically completed. Identical submissions do not queue another update. Legacy snapshots do not generate spurious setup notifications.
- Staff email wording now reflects actual configuration. Existing initial ready alert remains addressed to admin@petvoyage.ai. Progress changes use the existing purchaser-only outbox and duplicate protection.
- Hotel email flight link says “Search flights for this stay.” Link tests tolerate decorative arrows while checking exact destination URLs and the single My To-Do link.

## Validation

Prepared in `/home/ec2-user/petvoyage-concierge-review-20261122` before release. All scoped tests passed there and again on deployed source:

- tests/pet-flight-setup.cjs — admin/CSRF/origin guards, airline-code readiness, reference/attestation, cancelled guard, persistence, duplicate submission, legacy suppression, customer email, confirmed task and rendered customer/staff templates.
- tests/trip-email.cjs — mocked purchaser/staff routing, encryption, cancellation and duplicate/idempotency checks.
- tests/hotel-confirmation-email.cjs — hotel next-step order, HTML/text destination links and mocked delivery payload.
- tests/checkout-clarity.cjs, tests/checkout-steps.cjs, tests/trip-task-options.cjs.
- JavaScript syntax checks; git diff --check.

Production smoke checks: homepage HTTP 200; unauthenticated GET and POST staff routes HTTP 302 to authentication. PM2 app reloaded successfully; unrelated stopped process left unchanged. No customer booking, payment, progress or task was changed for testing. No test email was sent and no fresh provider acceptance or inbox delivery is claimed. Browser preview access returned unavailable, so visual/mobile browser verification remains pending; EJS rendering and security/workflow checks passed.

## Provenance and rollback

Before release: `77c0c6a68f61386bc9e9a08160ebfa378c4aafc3`.
Scoped backups and SHA-256 manifest: `/home/ec2-user/petvoyage-rollback/concierge-flow-20261122-020700`.
New test file did not exist before release; manifest records this. Restore listed prior files and reload PM2 app to roll back code; retain any recorded customer/staff progress and notification data.
Existing untracked `public/images/marketing/features-20261122/` preserved. No environment, credentials, email sender, customer access rollout or pricing configuration changed.
