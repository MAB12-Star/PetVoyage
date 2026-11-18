# Dated booking workspace — November 17, 2026
Status: published. Warm candidate and production both HTTP 200. Live homepage, My To-Do and public flights HTTP 200; hotel/admin profile/calendar remain login protected (302). No live authenticated booking was performed. Rollback pointer: /tmp/pv-timeline-rollback-path.

Scope: chronological flight departures/arrivals, hotel check-in/out, receipt-only booking tasks, route-specific stored country requirements, verified US/Mexico dog inspection windows, calendar snapshot with one-day display reminders; existing manual/completed task states preserved. Exact appointment windows beyond the explicitly verified rules remain veterinarian-confirmed, not AI-inferred deadlines. Unknown airport countries require review rather than guessed rules. Selected saved pets determine the species used for country tasks; profile history is displayed for review and is not automatically treated as verified.

Profile: owner-scoped private_pet_profiles, CSRF/same-site guarded add/delete, checkout snapshots selected pets before starting checkout. Does not assert airline acceptance or alter booked ancillaries. Up to 20 saved profiles, 10 selected per checkout.

Checkout: substantive stored airline and country facts inline; original official sources retained. Organization only after receipt. Concierge and My To-Do links after receipt. Existing provider/payment confirmation gates unchanged; estimates cannot become payable pet services without provider support.

Verified primary sources on 2026-11-17:
- https://www.aphis.usda.gov/pet-travel/us-to-another-country-export/pet-travel-us-mexico — US-origin/proceeding dogs, NWS certificate no more than five days before entry, effective Aug 3 2026; cats excluded.
- https://www.aphis.usda.gov/pet-travel/another-country-to-us-import/dogs — Mexico→US dog inspection within five days before shipment; trained authorized clinical veterinarian permitted; CDC rules separate.

Validation: JavaScript syntax; EJS compilation; isolated mocked route tests both directions, cats excluded from dog window, year boundary, receipt gating, trip filtering, chronological hotel events; calendar window start/reminder/completed exclusion/byte folding. Fictional rendered timeline at desktop 1440 and mobile 390: no horizontal overflow. No real bookings, charges, production test users or customer-data changes.

Limits: no email/push delivery configured; in-app notices and user-imported calendar reminders only. Calendar import is a snapshot. No blanket claim that every country deadline is automated. Airline pet-service inventory/fees remain provider-dependent. Saved profiles currently updated by remove/re-add. Production authenticated end-to-end booking not exercised.

Search fare dialog also includes readable route-country requirements and verified inspection windows; compiled and deployed in the same scoped release.
