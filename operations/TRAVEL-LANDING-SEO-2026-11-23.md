# Flight and hotel landing SEO — published November 23, 2026

Owner authorization: “Please do those changes” following the audit of noindex search entry pages, generic descriptions and the missing hotel sitemap entry.

## Published scope

- `/flights/searchFlights` and `/hotels`: public entry pages now use index/follow in both HTML robots metadata and X-Robots-Tag. Admin views, sandbox/query/form/result variants retain noindex/nofollow. Marketing tracking parameters canonicalize to the clean entry URL. Classification uses the original browser URL because customer-access middleware injects environment=production internally.
- Specific flight/hotel titles, meta descriptions and inherited social descriptions replace generic regulation copy. Clean canonical URLs are explicit.
- Added useful initial HTML planning sections with links to country requirements, airline policies, guides, blog, My To-Do and the other travel service. Existing photos, forms, shopping promotions and booking behavior preserved. No live pet inventory or guaranteed pet acceptance claims added.
- WebPage JSON-LD accurately describes the visible page; no invented ratings, prices, offers or rich-result eligibility claims.
- Added `/hotels` to sitemap. Both entry URLs verified; 743 URL entries after release. Robots.txt unchanged and broadly permits crawler access.
- No changes to checkout/private booking indexing, customer data, launch flags, tracking, credentials, billing or external search accounts.

## Verification

Prepared and tested in `/home/ec2-user/petvoyage-seo-review-20261123`.
Tests: tests/travel-landing-seo.cjs, tests/checkout-clarity.cjs, tests/checkout-steps.cjs; syntax checks for both controllers and sitemap.
The SEO test covers anonymous and signed-in public users, admin exclusion, tracking canonicals, query/sandbox variants, internally mutated query fields, structured data, rendered planning content, header integration and hotel sitemap inclusion.

Fresh production requests recorded 2026-11-23T15:40:22Z:

- Flight/hotel clean and UTM entry URLs: HTTP200, matching index/follow meta and HTTP header, one H1 each, clean canonicals, valid WebPage JSON-LD and useful initial HTML.
- Safe non-searching `?nuiteeSearch=0` / `?search=0` variants: HTTP200, matching noindex/nofollow meta and headers, no landing-only content. No provider fare search executed by checks.
- Hotel requests with Googlebot, bingbot and OAI-SearchBot user agents: HTTP200, index/follow and useful initial HTML. These are synthetic accessibility checks, not proof of a real crawler visit or indexing.
- Evidence: operations/TRAVEL-LANDING-SEO-LIVE-2026-11-23.json.

Google Search Console/Bing Webmaster URL Inspection and sitemap submission were not available or performed. Actual indexing, rankings and AI citations remain unverified. No mobile browser visual review performed in this release; responsive CSS uses bounded single-column layout below 700px and template rendering passed.

Official guidance used: https://developers.google.com/search/docs/appearance/ai-features ; https://developers.openai.com/api/docs/bots ; https://www.bing.com/webmasters/help/webmaster-guidelines-30fba23a . Google documents that normal SEO principles apply to AI search features; no special AI indexing or citation guarantee is represented.

## Provenance / rollback

Before commit: 91f02b018191780069b3a75f135cf8723c6e8dae.
Scoped backups: `/home/ec2-user/petvoyage-rollback/travel-seo-20261123-153855`; manifest records prior existence and deployed hashes (updated after the middleware classification correction).
Restore prior listed files and remove only newly created listed files, then reload PM2 app, to reverse this release. Customer data and unrelated untracked marketing images were untouched.
