# Booking flow recording follow-up
Recording: Recording 2026-11-17 200511.mp4. Audio locally transcribed and visual frames reviewed. No content uploaded to an external transcription provider.
Prepared scope:
- Consolidate identical airline policies across operating legs. Compact inline key details with complete text and sources in expandable sections; country inspection windows remain visible.
- Show loading overlay on checkout/profile navigation links as well as submits. Close open fare dialog before loading so top-layer dialogs do not obscure the indicator.
- Put pet profiles first, account/password settings in a separate expandable section.
- Add owner-scoped profile edits, pounds/kilograms and inches/centimeters, structured carrier type/measurements and empty weight. Persist normalized kilograms/centimeters without converting any existing stored pet weight silently.
- Validate a return checkout by owner and review stage. Saving/editing pets attaches them to that checkout then redirects back to the pet selector. Explicit selected-pet summary; normal pet-selection POST now uses redirect-after-save.
- Airline species summary uses selected saved pets where available. Profile selection does not create ancillary inventory, guarantee acceptance, or add a pet fee.

Tests: isolated in-memory database/store and loopback Express route tests for unit conversions, invalid values, CSRF, owner isolation, profile edit retaining ID, two pets, save/return/select and route validation; actual modified EJS compilation. Playwright rendered fictional profile/policy fixtures at 390/1440 pixels without horizontal overflow. Tested continue-link loading state and fare dialog closure. No real bookings, charges or production test-user writes.
Limits: authenticated production end-to-end booking not performed. No new claim of airline pet inventory or automated fee payment. Existing customer pets are preserved; an incorrectly entered old weight must be edited with the intended unit.
Release: published after candidate and primary warmup returned HTTP 200. Live homepage, To-Do and public flight route 200; hotel/profile/checkout remain login protected (302). Live loading-script bytes match deployed source. Rollback pointer: /tmp/pv-recording-flow-rollback-path.
