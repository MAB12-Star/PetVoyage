Published scope: synchronized selection between hotel result cards and map pins. Clicking a card or its keyboard-accessible Show on map button highlights its pin and opens its popup; pin selection highlights and reveals the matching card. One selection at a time, selected pin raised above neighbors, visual/ARIA state updated, reduced-motion preference honored, live status announced. Save action does not change selection; room dialogs/directions retain behavior. Missing-coordinate cards have no Show on map action. Map script URL versioned to avoid stale cached behavior.

Validation: isolated hotel flow regression and EJS render. Playwright 390/1440 using actual Leaflet with fixture tiles: card→pin, pin→card, selection replacement, keyboard Enter, save unchanged, Google directions and room dialog behavior; no page errors or horizontal overflow. No booking/payment or customer-data mutations.
Rollback pointer: /tmp/pv-hotel-map-selection-rollback-path.

Live verification: candidate/primary warmup HTTP 200; versioned script bytes match deployed source; hotel route remains login protected (302). Authenticated production session not used.
