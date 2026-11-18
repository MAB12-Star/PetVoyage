# Seats/payment accordion and pet ticket budget
User recording: Recording 2026-11-17 200844.mp4. Local audio transcription and all extracted visual frames reviewed.

Prepared changes:
- Collapse trip/fare/pet details and country/airline requirements after the first review stage. They remain readable in place.
- Replace repeated unavailable-reservation prose with one Pet ticket / Not purchased yet guide, compact next steps, post-booking Volaris My Trips link and concierge request CTA. Actual airline code is distinguished from a provider ID.
- Add prepayment cabin / checked hold / dedicated cargo preference. Dedicated cargo is never priced as checked baggage.
- Scout automatically retrieves the current official Volaris fee PDF, parses bounded USD/MXN published maximum service values, caches six hours, and fails closed when retrieval or format validation fails. No LLM invents fees.
- Calculate a separate planning allowance for selected dogs/cats and verified US/Mexico or domestic Mexico legs. Assumption: one service charge for each pet on each segment, explicitly labeled; actual connection pricing may differ. Known oversize/overweight, unsupported species or other operating airlines are not assigned a pet price. Missing carrier weight requires confirmation. Mixed currencies remain separate; a combined passenger + pet budget appears only for complete, single-currency planning rows in the payment currency.
- Never change provider total, payment amount, pet-service inventory or confirmation with an estimate. Existing admin-only gates remain. Selecting a preference is not buying a pet ticket.
- More spacing and shorter consent labels.

Official sources checked November 17, 2026:
https://cms.volaris.com/en/travel-info/optional-services/fly-with-your-pet/
https://cms.volaris.com/globalassets/pdfs/eng/ancillariesandfees.en.pdf (linked directly from current pet-policy page)
Current parsed reference values: international cabin up to USD 192; hold up to USD 190; domestic Mexico cabin seasonal maximum MXN 1900, hold MXN 1750. These are service ceilings, not live reservation quotes, and do not establish a maximum total for any connecting trip.

Validation:
Live official PDF extraction matched reviewed tariff. Isolated tests cover per-leg/pet calculations, weight/dimension limits, unsupported operator/species, cargo distinction, source failure, mixed currencies and immutable payable total. Full EJS rendering for review/extras/payment-review/payment. Playwright at 390/1440: no horizontal overflow; earlier sections collapsed after review, one mode form before payment, no nested forms. Prior owner isolation / pet profile workflow tests pass.
No real booking, payment, customer-data modification or external message sent.
Release: published. Candidate and primary warmup HTTP 200. Live homepage, public flights and My To-Do HTTP 200; hotel/checkout remain login protected (302). Authenticated live booking was not exercised. Rollback pointer: /tmp/pv-pet-budget-rollback-path.
