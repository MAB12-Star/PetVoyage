# Published: connected travel dates and searchable travel fields
Date: 2026-11-17. Previous deployed revision: 3cdf978. Scope: existing admin-only hotel/flight checkout and owned trip/task workspace. Public research pages remain available; production booking remains admin-only.

## Published behavior
- From/To airport suggestions include city, state, country, airport name and IATA. Operating-airline picker supports names/codes; after a route search its list comes from actual returned operating carriers. Before a matching route search, catalog suggestions explicitly do not claim route availability.
- Hotel destination suggestions accept city, state/region, country and hotel names worldwide. Selected place details determine metadata geography. Countries use country code; geographic viewports use clearly labeled approximate radius (maximum 1,000 km); specific properties use provider place ID. Up to 24 checked properties are shown, not a claim of complete destination inventory.
- Hotel photos, amenities and cat/dog uncertainty are preserved. Bookable rates are requested for the same hotel IDs that were checked. Nationality remains optional for browsing; provider requires it to request priced rooms.
- Checkout can explicitly link a selection/booking to a new trip, an owned existing group, or owned Scout plan. Test/live trips cannot mix. My Trips and My To-Do show linked flight/hotel dates and missing linked accommodation nights.
- Generated tasks guide pet acceptance/space checks for every segment/species and separate airline pet reservation where necessary. Volaris guide uses official My Trips and policy/contact links; airline PNR is distinguished from provider booking reference. Completing a task does not reserve a pet.
- Task identities stay stable across date changes; completed/in-progress and manual tasks survive sync. Deleted generated tasks remain suppressed until explicitly restored. Mobile task status select persists to the board.
- Booking/traveler payloads remain encrypted. Trip/task queries and links are owner-scoped. No schema replacement or customer-data migration.

## Verification
- All 17 changed/new JavaScript and EJS files passed syntax/template compilation.
- Dedicated test-account database tests passed: idempotent sync; completed/manual retention; deletion/restore; foreign-owner rejection; test/live isolation; stable task IDs after changed dates; dog+cat and both flight legs; hotel-night gaps.
- Desktop 1440px and mobile 390px browser checks passed: airport/airline suggestions, stale hidden selection clearing, actual Belize City hotel metadata/photos without nationality, trip rendering, no horizontal overflow or page JavaScript errors.
- Actual sandbox route LAX-MEX round trip returned route-scoped carriers including Volaris. Actual Puerto Vallarta sandbox room rates produced checkout selections. Mobile task status change persisted on reload.
- Authenticated live HTTPS checks passed for /hotels, /flights/searchFlights, /toDoList, /my-trips, an owned /travel-checkout record and /travel-search/airlines. Anonymous hotel/lookup access redirected; public flight research remained accessible.
- Warm candidate on 3001, nginx switch, primary app restart on 3000, warm checks, nginx restored. Only PM2 app is the production process; temporary preview/candidate stopped.
- Dedicated fake account and all owned test checkout/trip/task records removed. No real booking, charge, external message or ad spend.

## Limits and rollback
Nuitée production pet-service purchasing is still blocked pending provider confirmation. Airline policy support is not confirmed space. Species restrictions/fees remain subject to airline/hotel confirmation where provider data is incomplete. No automatic provider change monitoring was added; refreshed booking details sync after owner refresh/action.
Place autocomplete/resolve uses the existing provider endpoint, which documents per-request usage pricing; debounced, cached and session-limited. No provider billing settings were changed.
Rollback location is recorded on the server in /tmp/pv-trip-search-rollback-path, with prior HEAD, changed/new file lists, original files and nginx configuration. Preserve encryption keys and booking/customer records during any source rollback.
