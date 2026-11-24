# PetVoyage customer-confidence project
Updated November 24, 2026. Owner approved implementation; preserve the simple homepage form, photographs and brand layout.

## Outcome
Help customers understand whether a trip needs further checks, complete preparation and confidently choose paid assistance or a booking. Do not imply that flight availability confirms pet space or that AI grants entry.

## Release 1 — foundation (published — ed5c708; live pages and tracking asset HTTP 200)
- Correct hotel Directions links to include both coordinates; retain address fallback.
- Measure planner submissions through the existing token-protected aggregate activity endpoint; no route, pet, contact or form values in event payloads.
- Fix tracking of pet-assistance buttons without links.
- Run isolated request, analytics and hotel-render regression checks. No customer requests, emails or bookings created by tests.
- Preserve the homepage exactly. Source ed5c708; rollback 0bff036. Homepage, hotels, flights and tracking asset verified HTTP 200. Hotel directions verified with rendered fixtures; no real booking or customer request created.

## Phase 2 — trip result clarity (first increment published)
Deliver a concise route/pet/date summary with three explicit sections: known requirements, missing details and next actions. Each policy assertion must retain its official source and checked date. Show uncertainty; never generate an eligibility guarantee.
Acceptance: dog, cat, mixed-pet, missing-date and transit fixtures; official-source links; usable mobile layout; failed AI requests still expose existing researched guidance.
Dependencies: inspect current Scout output and stored source schema before changing it. Avoid duplicating existing features.

## Phase 3 — preparation and assistance
Connect applicable tasks to My To-Do; derive deadlines only from verified rules and supplied dates. Explain what the $20 airline assistance covers before requesting it. Recheck taxi/concierge success and error paths, date selection and 24-hour response message.
Acceptance: no false success on rejected requests; retry retains inputs; success replaces form; no duplicate submissions; deadlines show the rule behind them. Verify delivery with isolated test services before any authorized live test.

## Phase 4 — booking confidence
Prioritize pet policy visibility in hotel and flight choices. Clearly distinguish provider inventory, published airline policy and separately confirmed pet space. Improve hotel fee/size/species details only when supported by provider or official property evidence.
Acceptance: unknown information stays unknown; missing fees never become zero; valid directions/share/save; filters preserve dates and occupancy; complete itinerary pricing remains clear.

## Phase 5 — useful AI
Sequence: sourced explanations, missing-detail questions, deadline assistance, then document field extraction and staff case summaries. Document tools flag missing data; they do not certify documents. Explain why a flight may fit using available facts only.
Dependencies: source freshness, evaluation fixtures, access controls, retention decisions and observed staff fulfillment capacity. Human review remains necessary for ambiguous rules and complex cases.

## Phase 6 — marketing and conversion experiments
Create route-specific landing campaigns and real travel stories tied to verified benefits. Add relevant gear recommendations using pet measurements and carrier limits. Update existing marketing plan after each feature is live; label drafts accurately. Paid campaigns remain drafts with no spend or launch.
Acceptance: every product claim matches delivered functionality; links work; separate internal/test activity; compare aggregate submit/search/checkout outcomes over comparable periods. Existing event counts are not a person-level conversion rate and may include bots.

## Delivery sequence and ownership
One application writer per release. First complete Phase 2, then Phase 3; release Phases 4–6 in bounded batches. Each release must list implemented versus pending work, tests, live verification and rollback. Dates for later phases follow source inspection and dependency validation rather than speculative promises.

## Measurement and limits
Use /admin/booking-analytics for aggregate event counts. Planner-submit measures an attempt, not a completed or successful plan. Add result-ready/error events only after the real asynchronous generation lifecycle is inspected. Track request delivery separately from form success. No baseline conversion claims until collection is validated. Search Console/Bing indexing and physical Safari testing remain separate access/device checks.

### November 24 trip-results release
Published 2034f89: compact Start here overview, existing requirements/preparation shortcuts and missing date/airline plus Scout questions. Existing official sources, To-Do handoff, photos and AI-failure fallback retained. Tests passed; live homepage, /plan and new assets HTTP 200. Visual/device review pending. Rollback e2207cd. Rule-derived deadlines and further AI improvements remain pending.

### November 24 checklist timing release
Published d313ea6. New saved/rebuilt plans use append-only stable task identifiers, preserving completed and in-progress tasks; legacy exact-text dedup retained. First verified timing increment: GOL dog/cat certificate suggested issuance window, Brazil domestic and Brazil–Mexico only, sourced to the August 2026 official guide checked November 24. Missing date/airline information and unsupported timing are explicit. Materially changed AI task wording may produce additional tasks. No customer migration. Tests passed and live /plan and JS verified HTTP 200; live customer save and physical device review not performed. Rollback f7a7407. Broader route deadlines remain pending.

### Owner correction: requirements first
November 24: removed Start here panel after owner feedback. Animal/country requirements now lead, follow-up questions are closed below them, and photos remain. This supersedes the prior overview design; future enhancements must not place generic planning instructions above the requested requirements. Published c4cc2a4.

### Owner-requested exact layout restoration
Published 8e29514: restore planner JS, CSS and template from e2207cd, before Start here; only script cache version changed. This supersedes the requirements-first layout experiment. Preserve this original heading, summary, photo placement and columns. Backend checklist deduplication and policy database corrections remain. The new preparation-date display is no longer on this restored page. Live JS verified byte-for-byte against baseline; broader device visual review not performed.

### Owner preference: open requirement questions
Published d427375: Questions that may affect your requirements restored below requirements, open by default, replacing the duplicate sidebar question card. Original top summary/photo placement retained; no Start here panel.

### Interactive requirements answers
Published 80e0f2a plus ca45d4c validation: optional textarea under each existing question, Ask Scout, inline replies with available policy sources, explicit save for signed-in users. Existing header/photo/layout retained. Replies do not overwrite the selected route/airline or official checklist. Mocked AI and simulated UI tests passed; deployed script and 400/403 guards verified. Live model output and actual customer saves were not exercised.

Owner correction: published 217ad20, one shared answer box below the existing questions instead of per-question inputs. All answers submitted together to Scout; inline replies and original top/photo layout retained.
