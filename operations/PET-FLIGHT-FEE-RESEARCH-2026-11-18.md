# Airline pet-fee database release — November 18, 2026

Status: PUBLISHED. All 143 database schedule fields verified by readback on November 18, 2026. Production Scout integration deployed; public homepage and flight search returned HTTP 200, and checkout/admin queue remained authentication-gated (HTTP 302).

The 143-record live airline inventory was triaged. This does not mean that every airline publishes a fixed pet price or that worldwide airline coverage is complete.

Coverage: 53 records have an official-source review; 48 record official URL access attempts or unresolved source checks; 42 record inventory/identity audits. Statuses: 50 partial, 38 unresolved, 41 identity review required, 11 quote required, 2 calculator required, 1 verified service exclusion. No record is silently treated as free when a fee is missing.

The manifest contains 388 numerical fee rules (including currency variants, ranges, ceilings, starting prices and surcharges), with additional quote/calculator entries. Each priced entry includes its airline, cabin/hold/cargo method, currency, route scope, billing basis, source URL, conditions and date checked. Examples include Volaris domestic MXN and international USD ceilings, Lufthansa route/currency/size tiers, and Turkish calculator requirements with interline add-ons kept distinct from the base fee.

## Data and safeguards

- `operations/airline-pet-fees.json` is the review manifest, with per-record status, evidence links and unresolved conditions.
- Only `airlines.petFeeSchedule` is written. Existing airline identity and policy fields and all customer, booking and payment collections are preserved.
- Name/code/source mismatches block fee import. These records need separate identity repair; another carrier's prices are not copied into them.
- One legacy airline document has a string ID that duplicates the text of an ObjectId on another document. The importer explicitly preserves ID types and checks both name and airline code before updating.
- The importer defaults to dry run, requires an explicit apply flag and rollback directory, saves before/after values before writing, uses conditional updates, and verifies every write by readback.
- No secondary-site prices, historical unconfirmed tariffs, currency conversions, or guessed route-band assignments were imported. Published starting prices, ceilings and add-ons remain labeled accordingly.
- Prices do not establish species/breed eligibility, aircraft compatibility, available pet space or a confirmed pet booking. Special cargo, seasonal, tax, airport-channel and interline conditions remain in the rule or coverage notes.

## Scout integration

Scout reads recently reviewed database fee references for the selected operating carriers and travel method. References older than 30 days are excluded from this lookup. Route and weight applicability must still match the displayed conditions. When the stored references cover the carriers, Scout can display them without another external AI request. Otherwise, official-source research remains a bounded fallback.

The checkout's fee-reference accordion displays scope, billing basis, restrictions and official sources. These reference prices do not change a payment amount, reserve a pet space or imply the airline accepts a pet on the selected flight. The US$20 PetVoyage setup service stays separate.

## Validation

Validated all manifest schedules and rejected fixtures with missing currency, missing source evidence, an inverted range, prices on unreviewed records, or a fixed amount on a quote-only entry. Verified selected-mode filtering, exclusion of stale data, safe template rendering, and desktop/mobile accordion behavior. No provider booking or payment calls were made.

## Remaining gaps

41 identity/source records remain blocked; 38 source checks are unresolved. Quote/calculator services need the actual route, pet/carrier information and airline response. Some reviewed carriers have partial species, seasonal or airport-band coverage. A complete inventory triage must not be described as complete numerical fee coverage.

## Production verification

All 388 numerical rules and all coverage statuses matched the approved manifest after import. A hash comparison confirmed every pre-existing airline field stayed unchanged. The deployed Scout helper read Air Canada hold references from the live database without making an external AI, booking or payment call. Source and database rollback records are in the owner-only production petvoyage-rollback/pet-fee-catalog release directory. Source base: abc65863c3e9d76befdb44d2bfaf789fdf47feef.
