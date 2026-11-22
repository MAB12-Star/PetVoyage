# Booking activity tracking — published November 22, 2026

Owner approved adding booking-step, policy-link and shopping-link tracking in chat.

## Published

- First-party aggregate collection and admin-only report at `/admin/booking-analytics` (customer default; internal and sandbox filters).
- Flight/hotel searches, results, fare/room selection, room modal opening, checkout steps, payment step and verified payment-completed views, confirmed/pending booking views, My To-Do views/links, airline/country policy links, shop links, and pet setup request form submissions.
- Context derives from server-rendered selection and environment; mounted flight routes retain their full route category. Sandbox is separate from internal/admin and customer activity.
- Allowlisted event dimensions only: UTC day, event, page kind, mode and checkout stage. No names, emails, pet details, full URLs, booking IDs/codes, payment details or IP addresses in the new collection. Existing operational session used for daily per-event session counts and expiring collector tokens; no extra tracking cookie.
- Same-origin/session-token collection, bounded payload, per-session rate cap, admin authorization and no-store report. Aggregate retention TTL 90 days.
- Metricool page tracking and existing Google Ads tag retained. No GA4 property or third-party custom conversion mapping was invented or configured.

## Interpretation

New data starts on deployment, not retroactively. Counts are activity events and per-event daily sessions, not a linked sequential user funnel or accounting totals. Confirmed view requires a confirmed provider result but reloads/revisits may increase event counts. Payment step views are not successful payments. Session counts can repeat across dates/devices. Internal tests before the mounted-route fix left an internal-only site-category probe; customer data was not altered or deleted.

## Verification

- `node tests/booking-analytics.cjs`: allowlist, invalid dimensions, nested flight route context, checkout stages, internal/sandbox isolation, same-origin/token checks, privacy filtering, confirmed result and client link events passed.
- JS syntax and footer EJS compile passed; scoped diff check passed.
- Public `/flights/searchFlights` and `/hotels`: HTTP 200, activity script/token present. Collector returned 204 from excluded verification address; final flight context explicitly `flight`.
- Mongo aggregate checked for internal flight/hotel policy events; unique aggregate and 90-day TTL indexes verified.
- Anonymous admin-report request redirected to sign-in; report not exposed.
- PM2 process `app` reloaded; other stopped process left unchanged. Unrelated marketing image directory preserved.

Rollback: restore `app.js` and `views/partials/footer.ejs` from `/home/ec2-user/petvoyage-rollback/tracking-20261122/`, reload `app`. New aggregate collection can remain; do not delete customer or operational data.
