# Hotel recording follow-up — 2026-11-17
Owner recording: Recording 2026-11-17 201307.mp4. Local transcription and all eight extracted visual frames reviewed. No third-party transcription upload.

Prepared:
- Compact hotel results: image, hotel/pet details and price/action columns, with stacked mobile layout; border-box/date-input fixes and branded filter button. Photos and promotions retained.
- Default Pets welcome excludes genuine contradictions (positive amenities vs false petsAllowed or written prohibition). Optional Include unverified listings shows these with explicit evidence. No unverified species permission is asserted.
- Only properties with returned room offers are shown; failed availability lookup cannot leave stale prices/cards visible.
- Reprice failure invalidates the selected quote, hides stale total/purchase form and provides another-room/date links. Start is blocked server-side. Actual nationality is retained in the return search. Successful reprice updates the real offer and redirects to guest entry.
- Nationality recheck appears before guest details, with an explicit Confirm room price first link instead of an unexplained disabled continue button.
- Selected pet profiles automatically populate provider guest remarks at final booking submission. Extra request text stays optional. UI describes request transmission and separate property approval/fees in plain language. This does not assert the hotel has accepted a request.
- Contradictory policies require owner confirmation from the hotel before payment for selected pets; explicit prohibitions/verified size and number limits are enforced.
- Reviews load automatically on opening a property, bounded to six, with dates/source and no reviewer name. Empty/error states remain truthful.

Investigation:
Five sampled Redding properties returned petsAllowed=false alongside a Pets allowed amenity. Nuitée documents petsAllowed as nullable permission, not a documented default to ignore. Those statements cannot be silently treated as agreement.
Official API references:
https://docs.liteapi.travel/reference/get_data-hotel
https://docs.liteapi.travel/docs/adding-guests-during-the-booking-step (guest remarks supported; no pet-acceptance confirmation field established)
https://docs.liteapi.travel/reference/get_data-reviews

Verified property correction:
Sheraton Redding Hotel at the Sundial Bridge, matched full name and 820 Sundial Bridge address. Official Marriott policy: up to 2 dogs per room, 80 lb each, USD 75 nonrefundable per room/stay. Cats not specified. Use this property policy over the contradictory provider flag; source/date displayed. This is not a pet-room availability confirmation.
https://www.marriott.com/en-us/hotels/rddsi-sheraton-redding-hotel-at-the-sundial-bridge/overview/
Checked 2026-11-17. Unverified Americana policy was not invented or copied from a third party.

Validation:
One read-only production Redding availability check returned 3 priced options; authentic public reviews returned visible text. No booking/payment calls.
Isolated tests: strict/review filtering, policy contradictions/unknowns, official property weight limits, profile-to-request text, excluding unpriced properties, provider failure, failed reprice invalidation/start block, successful reprice/new price, actual nationality retention, complete EJS rendering.
Playwright 390/1440: no horizontal overflow, compact results and property dialog fit, reviews auto-fetched once, unavailable checkout contains no purchase form or stale price, nationality recheck before guest details, no nested forms.
All earlier isolated pet-profile/payment-total regression checks passed. No customer-data changes or real payment/booking test.
Release: published. Candidate and primary warmup HTTP 200. Live homepage, public flights and My To-Do HTTP 200; hotels, profile and hotel-reviews endpoints remain login protected (302). Live shopping/reviews script bytes match source. Authenticated production purchase not exercised. Rollback pointer: /tmp/pv-hotel-flow-rollback-path.
