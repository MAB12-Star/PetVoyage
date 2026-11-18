Published: filter accordion defaults closed after search (selected values retained); initial page keeps it open. Interactive results map displays coordinates and room-price pins for returned hotels, property popup, matching View rooms action, and Google Maps directions links. OpenStreetMap basemap attribution remains visible. Existing pet filters, photographs, promotions and admin-only hotel access preserved.

Data: only valid provider coordinates are mapped; missing/invalid coordinates are skipped with mapped/total count. Example price labels preserved in popups. Map loads no customer/pet data and requests tiles only for the current view, with normal caching and per-image origin Referer policy.
Libraries: locally vendored Leaflet 1.9.4 JS/CSS/LICENSE.
References reviewed:
https://leafletjs.com/download.html
https://operations.osmfoundation.org/policies/tiles/
https://developers.google.com/maps/documentation/urls/get-started

Validation: coordinate ranges/missing data, original result-dialog index mapping, safe JSON encoding, EJS compile, hotel flow/reprice regression tests. Playwright 390/1440 with real Leaflet and fixture tiles: collapsed filters, two hotel markers, correct Google directions link, marker-to-room dialog, no horizontal overflow or page errors. External tile service is best effort; addresses/results remain available on map error. No authenticated production purchase or live customer session used.
Live verification: warm candidate/primary 200; new map script bytes match source; vendored assets HTTP 200; hotels login gate HTTP 302. Rollback pointer: /tmp/pv-hotel-results-map-rollback-path.
