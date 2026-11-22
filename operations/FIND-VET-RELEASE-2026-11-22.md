# Find a Vet — published November 22, 2026

Owner explicitly approved deployment of the prepared request-reduction change after the previous approval-review rejection. Deployment completed without changing Google account, quota or billing settings.

## Live changes

- Maps API callback initializes the map only after the library is available; loading/auth errors offer an external Google Maps fallback.
- Search waits for map initialization; ZIP/postal code input has an accessible label.
- Places results restricted to veterinary care and actual distance within the selected radius. Stale asynchronous searches ignored; basic listings retained if detail lookup fails.
- Clinic/card selection synchronizes with map markers; Show on map scrolls the map into view.
- Contact details loaded for the selected clinic only (initial nearest selection once), cached in page memory and duplicate in-flight calls suppressed. Google quota/denial responses stop further detail requests and show an external-contact fallback.

## Verification

`node tests/find-vet-map.cjs` passed delayed library startup, denied geolocation fallback, actual radius and veterinary filtering, list preservation on quota failure, one selected-clinic request for multiple results, stopping detail requests after quota errors, and map failure recovery. `node tests/auto-vet-location.cjs` passed existing To-Do location regression checks. Scoped diff check passed.

Before the final request-reduction release, live desktop review verified ZIP 94103 and 10001, Enter submission, filters/radii, marker-to-card/card-to-marker selection, and external Google Maps navigation to the correct clinic. Final live HTTP check: page 200 and published lazy-detail, quota-guard, callback-loader and radius-filter code present. Extra external Places requests deliberately avoided during final deployment verification because Google previously reported daily quota exhaustion.

A genuine phone viewport review remains unconfirmed: available browser sizing controls did not alter document width. Do not claim a completed mobile browser pass.

## Limits and rollback

The code reduces requests; it does not restore exhausted Google quota or establish which certificates a clinic issues. No appointments, messages or calls made. No customer data changed. Unrelated marketing images preserved.

Prior template before this deployment: `/home/ec2-user/petvoyage-rollback/vet-review-20261122/before-quota-update.ejs`. Prior template before the workflow review: `/home/ec2-user/petvoyage-rollback/vet-review-20261122/findAVet.ejs`. Restore only the intended template and reload PM2 `app`; preserve concurrent work.
