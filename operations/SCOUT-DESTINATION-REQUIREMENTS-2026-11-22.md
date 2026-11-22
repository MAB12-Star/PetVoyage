# Scout destination requirements — November 22, 2026

Owner requested decision-useful species/route requirements in Scout rather than generic paragraphs.

## Published implementation

- Corrected grouped species lookup: Belgium's `Dog & Cat & Ferret` record now matches dog/cat/ferret; pet-bird aliases supported; wolf/dog-hybrid records do not match ordinary dogs.
- Scout displays a deterministic 12-category checklist from the complete supplied species policy record, not the model's 3–7 bullet compression. Categories: entry eligibility/age/history; breed/species restrictions; identification; vaccines; tests/waits; parasites; health certificates; permits/applications/declarations; quarantine/isolation/official holds; arrival controls; transit/return; other conditions.
- Original conditions and timing retained. Each source sentence shown once; related topics cross-reference rather than repeating full paragraphs. Empty/Not specified fields remain unknown, never interpreted as no restriction or no quarantine.
- Matched species, route, coverage gaps and attached official references visible. Stored policy evidence is not described as a live source check or an entry approval. Airline cabin/hold/cargo decisions distinguished from border controls.
- Checklist also available when AI generation fails or is rate limited. Existing saved short summaries show a rebuild prompt; they are not silently rewritten.
- Mobile styling and versioned browser script deployed; existing booking/store/photo links retained.

## Verified policy correction, separate from checklist implementation

Belgium dogs/cats/ferrets, origin-dependent rabies titration: prior record described waiting “3 months” after sampling. FASFC current page specifies at least 90 days when a required sample is taken outside the EU, with a qualifying pre-EU-departure test exception. Corrected that sentence and attached current official source via compare-and-set. Do not apply this wait to every origin or infer United States/origin eligibility. Effective date not established; checked November 22, 2026.

Official source: https://www.fasfc.be/import-belgium/going-holiday/travelling-your-pet/travelling-belgium-0

USDA source reviewed for context, without claiming all its current details have been incorporated: https://www.aphis.usda.gov/pet-travel/us-to-another-country-export/pet-travel-us-belgium

Rollback record: `/home/ec2-user/petvoyage-rollback/scout-requirements-20261122/belgium-before.json`. Source-file rollback copies in the same directory. Preserve concurrent changes and customer data.

## Validation and limits

Passed `tests/scout-destination-requirements.cjs`, `tests/scout-recovery.cjs`, `tests/journey-cross-promotion.cjs`, `tests/journey-shopping-photos.cjs`, JS syntax and scoped diff checks. Live Scout United States → Belgium dog plan showed the matched record, all categories, detailed vaccine/identification/document rules, unknown breed/parasite/quarantine conditions, and corrected 90-day conditional text. Mobile checked at 390px. The checklist is a coverage improvement, not a completed worldwide source audit. Belgium gaps and broader-country gaps remain explicit; no unsupported absence-of-restriction claims published.

## Owner presentation refinement

Owner requested hiding missing categories and gap callouts while retaining the layout. Published: destination cards render only categories with recorded details; gap counts and empty-category warnings removed. Entirely empty per-species checklists are hidden. Internal coverage metadata remains intact and no missing rule becomes a claim of no restrictions. Source links and substantive conditions retained. Browser asset version updated.
