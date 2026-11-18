# Published: recording-driven hotel and flight shopping redesign
Owner reference: Recording 2026-11-17 185956.mp4 (6m17s), reviewed through extracted screens and a complete local narration transcript. Owner chose clearly labeled example hotel prices, rechecked using actual nationality before booking. Prior production revision: a0dcd8a.

## Published
- Flight search: compact image/logo cards, grouped departures, matched return choices, a fare-comparison dialog and per-leg pet-policy summaries. Long policy text is collapsed behind explicit detail controls. Operating airline changes still block checkout pending a fresh search/policy match.
- Visual airplane-style seat map per passenger and segment. Provider seat row/column, price, availability and service IDs drive selection. Unknown/unavailable positions stay disabled. ALL passenger type handled. Accessible seat list retained. Server rejects unavailable, ineligible and duplicate physical seats. If seat positions are absent, the interface explicitly falls back to a returned list.
- Animated loading line/spinner during submitted searches and checkout transitions; no fabricated completion percentage.
- Hotel shopping: photo-led cards and saves on the current device; property dialogs with galleries, descriptions, amenities, coordinates-based OpenStreetMap, sourced provider guest reviews and room choices. mappedRoomId joins from rate to hotel rooms at display time. Exact room photos are distinguished from labeled property-photo fallbacks.
- Main hotel search no longer asks nationality. Example market is explicit and adjustable. Example checkout cannot start prebooking/payment until actual nationality is supplied and the same room/meal/refund option is repriced. No matching rate requires another selection. Final prebook conditions and consent remain required.
- Photo/blog/concierge promotion rail and existing brand fonts/colors preserved.
- Successful checkout creates an owned trip if none is linked, then syncs dated booking reminders. Existing trip linking remains explicit; unrelated bookings are not silently combined.

## Validation and live status
- Changed JavaScript passed syntax checks; EJS templates compiled.
- Isolated MongoDB test environments contained public airline policies and fictional accounts only; no production customer accounts created for this release.
- Desktop 1440px and mobile 390px browser checks passed departure/return flow, fare dialog, real sandbox seat services on connecting flights, seat choice/provider add-on total, example hotel prices without nationality, property/review request/room choice and actual-nationality reprice gate. Mobile loading line/spinner captured during a real sandbox search. No payment was submitted and no booking was ordered.
- Volaris sandbox verification changed operating airline from Y4 to F9; checkout correctly blocked. Stable Nuitée Air test inventory used for seat-flow verification. This does not prove production Volaris pet-service support.
- Production warm switch: candidate 3001, nginx reload, main app restart/warm check on 3000, nginx restored. Temporary release process removed.
- Live home/public flight research returned 200. Anonymous hotel/review access redirected to authentication. All four new JS/CSS assets returned 200 and matched deployed source bytes. Authenticated shopping interactions were tested in isolation; no authenticated production test session was created.
- Rollback: server /tmp/pv-shopping-redesign-rollback-path records backup directory, previous HEAD, original files, new/changed lists and nginx configuration. No key or customer-record changes.
- Automatic approval rejected the initial production-database QA account/auth-bypass proposal; testing moved to a separate test database and localhost-only test harness. Optional post-deployment line-ending cleanup was also rejected and omitted.

## Remaining boundaries
Production pet-service purchasing is still blocked pending provider confirmation. No airline acceptance/space is inferred from a policy record or test inventory. Hotel production room availability remains dependent on Nuitée account/supplier inventory; the existing support request is pending. No live hotel-rate activation is claimed.
Price watches/notifications and a redesigned chronological regulation-deadline board were not added in this release. The owner said the To-Do redesign can follow after the booking workflow. Regulation deadlines must remain origin/transit/species-specific and verified; this release does not invent due dates.

Source whitespace check reported mixed/repeated CR line endings and extra blank lines in copied files. JavaScript syntax, template compilation and browser checks passed. Formatting was preserved after automatic review rejected the optional cleanup; no logic failure was suppressed.
