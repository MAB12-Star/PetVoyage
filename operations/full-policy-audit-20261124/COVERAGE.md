# PetVoyage policy research coverage — November 24, 2026

**Initial partial pass, with scoped corrections now published. No airline or country is certified complete.**

The three specialist research files cover all **131 active airline records** (indices 0–130). The **35 archived/blocked airline records are excluded**. Coverage means a research/source attempt; it does not mean every pertinent requirement has been checked. No production database snapshot was used to build this report.

In the initial evidence matrix, 90 airline records had at least one category with selected official airline evidence. The remaining 41 initially had no category established beyond gaps, inaccessible/historical sources or unreviewed content. None has a complete government cross-check.

## Published corrections

Two batches plus the GOL follow-up: 24 airlines received source-supported corrections; unsupported content was removed/withheld in four other records. Canada received age-specific dog/cat additions. All 30 directly affected policy URLs passed live content checks. See [publication.json](publication.json) and [live-verification.json](live-verification.json), plus [second-publication.json](second-publication.json) and [second-live-verification.json](second-live-verification.json). The category counts below remain the initial research baseline; publication does not certify a complete policy. Google/Bing indexing is unverified; public site search was inconclusive and authorized URL Inspection is unavailable.

## Category coverage

“Selected evidence” is partial. “Combined only” means a specialist grouped categories together; it does not establish each individual category independently. Every other cell remains a gap or explicit limitation.

| Category | Selected evidence | Combined only | Other gaps/limits |
|---|---:|---:|---:|
| Age, weaning and age-dependent rules | 43 | 0 | 88 |
| Personal, service, working or commercial purpose | 36 | 0 | 95 |
| Owner accompaniment and third-party travel | 0 | 0 | 131 |
| Country, origin and recent travel history | 42 | 0 | 89 |
| Transit, connections and return direction | 53 | 0 | 78 |
| Species eligibility | 26 | 48 | 57 |
| Breed restrictions | 8 | 48 | 75 |
| Vaccinations, rabies and waiting periods | 28 | 0 | 103 |
| Internal/external parasite treatments | 7 | 0 | 124 |
| Permits, passports and health documents | 34 | 0 | 97 |
| Quarantine and entry assessment | 10 | 0 | 121 |
| Passenger cabin | 24 | 62 | 45 |
| Accompanied checked pets | 21 | 62 | 48 |
| Separately booked cargo | 15 | 62 | 54 |
| Carrier dimensions, fit and construction | 0 | 0 | 131 |
| Fees and scope of charging | 52 | 0 | 79 |
| Seasonal, weather and aircraft limits | 56 | 0 | 75 |

Owner accompaniment and carrier requirements were not separately tracked in the three inputs. Their normalized status is **not separately assessed for all 131 records**; the JSON preserves any selected narrative evidence. Age evidence does not automatically verify age-dependent rabies waits, purpose or country eligibility.

## Source and uncertainty handling

Dates, URLs, original coverage values, access outcomes and findings are preserved per airline in [consolidated-research-inventory.json](consolidated-research-inventory.json). Methods reported only indirectly by an access status are labeled inferred. Original records are embedded without treating a successful fetch as policy verification.

Direct access failures include bot blocks, HTTP errors, JavaScript shells, old sources, operator mismatches and missing policy bodies. A missing or unreadable rule is never recorded as “not required.” Government requirements remain separate from airline operational acceptance.

Explicit conflicts still needing resolution include: AI Air India, DE Condor, EK Emirates, G3 Gol, JB Helijet, KQ Kenya Airways. Some conflicts concern limited subsections, not the entire carrier policy.

## Country coverage

The parent reports **131 country records**. A public name/species inventory is now recorded in [country-inventory.json](country-inventory.json). This does not establish complete source coverage. **Canada’s personal-dog and domestic-cat age-dependent subsections are published and live verified**, with CFIA sources in publication.json. This is not a complete Canada review. **The other 130 countries are unreviewed in this pass.** Canada’s other categories are also unreviewed. No current country-wide completeness or trust certification is claimed.

## Next bounded work

1. Both scoped correction batches are published/live verified. Continue the remaining corrections and track each subsequent batch separately.
2. Resolve blocked, conflicting and operator-specific sources, then complete age, purpose, owner accompaniment, carrier and each transport mode independently.
3. Audit country requirements using government sources by route direction, species, origin/residence history and transit. Prioritize U.S.–Mexico screwworm rules in both directions.
4. Record effective dates, source checks, prior/corrected wording, waiting periods, permits, parasites and quarantine conditions; retain unresolved uncertainty.

## Inputs

| Research file | Records | Last checked |
|---|---:|---|
| [a-c-research.json](a-c-research.json) | 43 | 2026-11-24 |
| [c-p-research.json](c-p-research.json) | 45 | 2026-11-24 |
| [q-z-research.json](q-z-research.json) | 43 | 2026-11-24 |

Input SHA-256 hashes are stored in the consolidated JSON. No source research file was changed.

## Published change register

Checked November 24, 2026. These are website corrections, not a claim that every rule changed today. Prior/touched values are in owner-only rollback records; corrected fields, authoritative URLs and per-URL live evidence are in the publication manifests.

| Airline | Published change | Effective date / source qualification | Official sources | Live |
|---|---|---|---|---|
| Air India (AI) | Cabin 10 kg, minimum eight weeks, advance booking and carrier/document rules; conflicting route direction wording remains qualified. | Not stated by reviewed source; checked 2026-11-24 | [Source 1](https://www.airindia.com/in/en/travel-information/travelling-with-pets.html) | Verified HTTP200 |
| Contour Airlines (LF) | USD150 each way and maximum three cabin containers, replacing free-pet/two-container wording. | 2026-07-01 | [Source 1](https://www.contourairlines.com/travel-information/passengers/traveling-with-pets) | Verified HTTP200 |
| Etihad Airways (EY) | Sixteen-week minimum, current USD399 cabin fee, document deadlines and directional destination exclusions. | Not stated by reviewed source; checked 2026-11-24 | [Source 1](https://www.etihad.com/en-us/plan/travel-companion/travelling-with-pets) | Verified HTTP200 |
| Virgin Atlantic (VS) | Current separate pet-cargo product unavailable; no restart date claimed. | Not stated by reviewed source; checked 2026-11-24 | [Source 1](https://www.virginatlanticcargo.com/gb/en/book/pets2.html) | Verified HTTP200 |
| JetBlue Airways (B6) | Wrong-airline AI template and unsupported historical price removed; passenger-count conflict, general age and current fee unresolved. | Not stated by reviewed source; checked 2026-11-24 | [Source 1](https://www.jetblue.com/traveling-together/traveling-with-pets) | Verified HTTP200 |
| Euroairlines, S.L. (Q4) | Unsupported acceptance, microchip, vaccination and parasite assertions withheld. | Not stated by reviewed source; checked 2026-11-24 |  | Verified HTTP200 |
| ABX Air (GB) | Unsupported pet-acceptance, vaccination, parasite and document claims withheld. | Not stated by reviewed source; checked 2026-11-24 | [Source 1](https://www.abxair.com/) | Verified HTTP200 |
| Virgin Australia (VA) | Operating cabin service; age/health branches, 8–16-week flight-duration restriction and route booking windows. | Linked terms dated 2025-10-13; route booking windows separately qualified | [Source 1](https://www.virginaustralia.com/au/en/travel-info/specific-travel/pets/pets-in-cabin/), [Source 2](https://www.virginaustralia.com/au/en/travel-info/flying-with-us/cargo/pet-transport/), [Source 3](https://www.virginaustralia.com/au/en/travel-info/specific-travel/pets/pets-in-cabin/terms-and-conditions/) | Verified HTTP200 |
| WestJet (WS) | Checked-only holiday embargo, destination directions, Iceland and heat restrictions; no year-round holiday ban. | Recurring Dec18–Jan4; heat dates route-specific; adoption unstated | [Source 1](https://www.westjet.com/en-ca/pets) | Verified HTTP200 |
| Air China (CA) | U.S.-bound dog suspension includes checked and guide/hearing dogs; ordinary cabin acceptance not inferred. | Suspension from 2025-02-01; no resumption stated | [Source 1](https://www.airchina.us/US/GB/info/assistance/pets.html) | Verified HTTP200 |
| Allegiant Air (G4) | Eight-week minimum, current soft/hard carrier limits, USD50 per carrier/segment and no ordinary hold service. | Not stated by reviewed source; checked 2026-11-24 | [Source 1](https://www.allegiantair.com/traveling-with-pets) | Verified HTTP200 |
| Provincial Airlines (PB) | Ten-week cabin/checked versus eight-week cargo minimum; dated holiday embargo and Air Borealis cargo qualification. | Checked embargo 2026-12-18 through 2027-01-01 | [Source 1](https://palairlines.ca/travel-hub/travelling-with-pets/), [Source 2](https://cargo.palairlines.ca/WebContent/EN/PALAirlinesLiveAnimals), [Source 3](https://airborealis.ca/travel-hub/travelling-with-pets/) | Verified HTTP200 |
| Central Mountain Air (9M) | Ten-week floor, current carrier/capacity rules and accompanied checked service with holiday embargo. | Not stated by reviewed source; checked 2026-11-24 | [Source 1](https://www.flycma.com/terms-conditions) | Verified HTTP200 |
| Frontier Airlines (F9) | Eight-week domestic dog/cat floor and no new ordinary-pet international bookings; unsupported blanket health flags removed. | Not stated by reviewed source; checked 2026-11-24 | [Source 1](https://www.flyfrontier.com/travel/travel-info/family-pets/?mobile=true) | Verified HTTP200 |
| Kenya Airways (KQ) | Ordinary pets cargo only; service dogs separate; obsolete 2021 U.S. no-paperwork advice replaced. | Not stated by reviewed source; checked 2026-11-24 | [Source 1](https://www.kenya-airways.com/en/plan/baggage-information/pet-carriage/), [Source 2](https://www.cdc.gov/importation/dogs/index.html) | Verified HTTP200 |
| ITA Airways (AZ) | Three-month floor, new-booking dogs/cats scope, domestic/international weights and brachycephalic hold cutoff. | New species bookings 2025-12-01; brachycephalic hold cutoff 2025-10-26 | [Source 1](https://www.ita-airways.com/it/en/book-and-prepare/other-requests/travelling-with-pets/pets-in-cabin), [Source 2](https://www.ita-airways.com/it/en/book-and-prepare/other-requests/travelling-with-pets/pets-as-cargo), [Source 3](https://www.ita-airways.com/it/en/book-and-prepare/other-requests/travelling-with-pets/pets-travel-documents) | Verified HTTP200 |
| Finnair (AY) | Cabin eight-week floor, operator-specific checked weights, no pet transport to Australia and open-water-container requirement. | Not stated by reviewed source; checked 2026-11-24 | [Source 1](https://www.finnair.com/en/pets-on-finnair-flights) | Verified HTTP200 |
| Emirates (EK) | Ordinary cabin exclusion, Dubai direction/journey/connection rules, species, heat and transport-document qualifications. | Not stated by reviewed source; checked 2026-11-24 | [Source 1](https://www.emirates.com/us/english/help/faq-topics/baggage-and-lost-property/faq/what-are-the-rules-and-charges-for-travelling-with-animals/), [Source 2](https://www.emirates.com/us/english/help/accessibility-hub/) | Verified HTTP200 |
| Nippon Cargo Airlines (KZ) | ANA passenger-policy contamination removed; separate freight identified, animal-specific requirements still withheld. | Not stated by reviewed source; checked 2026-11-24 | [Source 1](https://www.nca.aero/e/service/transport/nca_avi.html) | Verified HTTP200 |
| All Nippon Airways (NH) | Four-month airline floor, accompanied checked/cage rules, seasonal/route limits and verified Changi agent requirement. | Changi agent rule 2026-04-01; other rule onset unstated | [Source 1](https://www.ana.co.jp/en/us/travel-information/pet-policy/), [Source 2](https://avs.nparks.gov.sg/about-us/our-centres/changi-animal-plant-quarantine-station/) | Verified HTTP200 |
| Air Transat (TS) | Cabin ages by destination, one-way origin exclusions, mandatory form, mode-specific Bulldog restrictions and route direction. | Not stated by reviewed source; checked 2026-11-24 | [Source 1](https://www.airtransat.com/en-US/travel-information/special-services/pets-and-service-dogs) | Verified HTTP200 |
| EVA Air (BR) | Four-month floor, no ordinary cabin, one pet per cage, aircraft/weight/fee transition and corrected breed list. | Fee/limit transition from 2026-09-29 through 2027-03-31; see ticket dates | [Source 1](https://www.evaair.com/en-us/fly-prepare/baggage/travelling-with-pets/), [Source 2](https://www.evaair.com/en-us/fly-prepare/special-assistance-and-inquiry/service-pets/) | Verified HTTP200 |
| China Airlines (CI) | Ten-week floor, no ordinary cabin, aircraft/route/season exclusions, declarations and U.S.-bound airline AWB. | Airline AWB from 2025-02-01; Phoenix embargo recurring Apr1–Oct31 | [Source 1](https://www.china-airlines.com/us/en/prepare-for-the-fly/information/baggage/pet-transport.html), [Source 2](https://www.china-airlines.com/us/en/prepare-for-the-fly/special-assistance/service-dog) | Verified HTTP200 |
| Seaborne Airlines (BB) | Seaplane accompanied-hold scope, capacity/kennel/heat limits; generic cabin and unaccompanied-cargo claims withheld. | Contract revision 2026-08-10; specific restriction adoption unstated | [Source 1](https://seaborneairlines.com/traveling-with-pets/), [Source 2](https://seaborneairlines.com/fleet/), [Source 3](https://seaborneairlines.com/contract-of-carriage/), [Source 4](https://seaborneairlines.com/cabin-and-cargo-kennel-size-requirements/) | Verified HTTP200 |
| Turkish Airlines (TK) | Passenger checked species corrected; separate freight distinguished; country directions and legacy Etlik report handling. | Respiratory-risk AVIH restriction from 2021-10-01; other onset unstated | [Source 1](https://www.turkishairlines.com/en-int/any-questions/traveling-with-pets/transport-in-the-cabin/), [Source 2](https://www.turkishairlines.com/en-int/any-questions/traveling-with-pets/transport-in-the-cargo-compartment/), [Source 3](https://www.turkishairlines.com/en-int/any-questions/traveling-with-pets/all-terms-and-conditions/), [Source 4](https://www.turkishairlines.com/en-int/any-questions/traveling-with-pets/pets-allowed-on-board/), [Source 5](https://www.turkishairlines.com/en-int/any-questions/traveling-with-pets/country-based-situations/) | Verified HTTP200 |
| SKY express (GQ) | Twelve-week floor, cabin/ATR-only hold limits, documents and owner authorization; verified operational policy replaces placeholder. | Not stated by reviewed source; checked 2026-11-24 | [Source 1](https://www.skyexpress.gr/en/sky-experience/sky-pets) | Verified HTTP200 |
| SkyAlps (BQ) | Twelve-week floor, cabin-only limits, UK exclusion and species-qualified passport/document advice. | Not stated by reviewed source; checked 2026-11-24 | [Source 1](https://www.skyalps.com/en/plan-your-trip/special-requests/animal-transport/), [Source 2](https://europa.eu/youreurope/citizens/travel/carry/pets-and-other-animals/index_en.htm) | Verified HTTP200 |

Canada: [dog requirements](https://www.petvoyage.ai/country/Canada?petType=dog-personal-assistance-dog-commercial), [cat requirements](https://www.petvoyage.ai/country/Canada?petType=cat-domestic-non-domestic). Sources: [CFIA tool](https://active.inspection.gc.ca/english/fieldflow/anima/pet-import-tool-content-e.aspx), [Import Reference Document](https://inspection.canada.ca/en/animal-health/terrestrial-animals/imports/import-policies/general/reference-document). Live verified. Eight-week examination minimum is scoped to ordinary personal dogs under eight months without their owner; it is not a universal Canada minimum.

Species selection: Canada, Ecuador and Montenegro shortcuts now resolve correctly. Unsupported animal categories return404 instead of another species. Ten dog/cat shortcut URLs and an unsupported-species case were checked. Origin matching was tested with fixtures; these ten live pages had no origin-map entries to exercise. See species-route-verification.json.

JetBlue blocker: current November3 contract and Help disagree on one versus two pets per passenger; current general age and fee remain unverified. Keep the review gate. See b6-current-contract-followup.json. Other source conflicts and inaccessible content remain explicit in the matrix. No complete-airline or complete-country certification.

## GOL follow-up — published and live verified

G3 now has visible cabin eligibility, carrier sizes, route restrictions, health/vaccination and assistance sections. Added current regional fees in BRL/USD: Brazil200/250 or45/50; South America1000/1050 or200/210; other international1100/1250 or220/250 (more/less than48hours, per pet/segment). Sale-market currency and local-tax conditions apply. The old conflicting comparison table is hidden (display:none); current rendered fee blocks were verified in the browser. Current embedded cabin terms supply the previously missed carrier dimensions and check-in details. Dog&Cat+Espaco checked service and GOLLOG dog/cat cargo are explicitly suspended; other-species cargo needs separate approval.

[Publication and official sources](../gol-followup-20261124/publication.json), [live verification](../gol-followup-20261124/live-verification.json). Source adoption date not stated; checked November24,2026. This does not certify the guide’s country-law checklists. Future source reviews must inspect linked live iframes, expandable terms and actual visibility before treating hidden legacy markup as a current contradiction.
