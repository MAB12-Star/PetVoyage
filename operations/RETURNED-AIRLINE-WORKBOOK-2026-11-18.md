# Returned airline workbook import
Published November 18, 2026. Source: PetVoyage-airline-fee-research-final.xlsx supplied by the owner. The original workbook was not changed. Its SHA256 and row-level provenance are recorded in the import plan.
## Applied
175 fee rows imported from 218 supplied Fee entry rows. These include 119 published numerical references/components, 29 explicitly labeled estimate rows, and 27 quote/calculator rows. The importer merges matching references and preserves unrepresented existing fee rules. This is a row-import count, not a claim that all rows were newly published fees or that all pet prices are known.
37 of 41 identity dispositions verified. Twenty-one current carrier records created separately; 31 historical/non-flight entities archived from current matching. Existing legacy document IDs, names, reviews and other historical fields were preserved, apart from explicit code archival and review metadata. Reused codes are held separately from their historical entities. Controlled duplicate codes require matching the actual operator name before policy/fee use. Existing five verified identity corrections were retained.
43 fee rows held: missing method/amount/evidence or unresolved/excluded identities. Four identities remain blocked: PassionAir OP, AirTanker 9L, Luxwing BN, European Air Charter H6. See the JSON report for per-row reasons.
## Corrections and qualifications
- Trinity international fee rows 208–210 corrected to dogs and cats only. Domestic bird allowances do not establish international eligibility.
- American/Piedmont extra connection charges use four hours or more, not strictly more than four hours.
- Calm Air checked-hold billing retained per animal/kennel per segment. TUI hold direction basis corroborated by its official page.
- Air Chathams freight rate/minimum, handling and surcharge remain separate components. No all-in cargo quote was invented.
- Historical prices, inferred currencies, conditional regional-carrier proxies and unverified applicability remain estimates with source and assumption text.
- Estimated ranges now render as ranges instead of an undefined amount.
## Itinerary checks
Added sourced China Southern checked-pet connection restriction; LATAM operating-carrier, maximum-one-connection and under-seven-hour layover checks; Azores North America checked-hold restriction; ordinary-pet exclusions supported by reviewed sources; and Trinity international itinerary review. Ambiguous timing/country context requires confirmation. Explicit timezone offsets are required for hard layover-time comparisons. Existing Viva source-date limitations remain.
## Production verification
All modified fields and all created carrier records verified by database readback. Unchanged fields on legacy records compared against the rollback snapshot. Active list has 129 records, with 31 archived and 4 blocked. Live homepage, flight search, airline directory, SkyAlps and Trinity pages returned HTTP200. Historical Baltia page redirects HTTP301 to SkyAlps; excluded Amtrak page returns HTTP410. Admin queue remains authentication-gated HTTP302.
Sitemap contains current SkyAlps/Trinity pages and excludes archived Baltia/Amtrak. This verifies live accessibility and sitemap content, not actual Google/Bing indexing.
Tests cover estimate ranges, missing currency/evidence, reused/archived identities, source-backed operating-carrier selection, connection limits, seven-hour boundary, excluded countries and templates. No passenger booking, payment or paid AI test calls were made. No customer/booking collection writes were performed by this import.
Rollback: owner-only production petvoyage-rollback/returned-workbook release directory contains original source, modified-record snapshots and created-record IDs. Source base 4240c51993dcd0d2be14d3e6c1d0fdc9e0bd97f3.
