# Admin flight test checkout — published 2026-11-17

## Published behavior
- Admin-only sandbox flight selection now continues through verified fare acceptance, fictional traveler details, provider-returned seats/baggage/pet services, updated provider total, Nuitée/Stripe test payment, and an explicit test-booking submission.
- Production flight mutations are rejected before any provider request. The mutation client reads only the server sandbox credential and validates its prefix. No account-card payment option is exposed by the website.
- Country in flight search is an optional supported-country dropdown. Empty selection omits country from the provider request; no nationality or market is guessed. Provider accepted a sandbox search without country. Traveler nationality belongs to the checkout form.
- Mobile departure and return date fields stack and remain inside their container. Checked at 320, 390, 768 and 1440 pixels.
- Visible Choose this flight action opens the lowest displayed fare. Other returned fares remain selectable. A Nuitée Air test-search link is provided.
- Existing hotel review links now use the protected /travel-checkout path. Hotel payment is still unfinished and disabled.

## Payment and pet limitations
Only sandbox payment and booking are enabled. Test card 4242 4242 4242 4242 was used with a fictional traveler and non-deliverable example.invalid contact. No real ticket or charge was created.
The test provider returned seats and baggage but no pet service. UI explicitly excludes unquoted pet fees, requires acknowledgment, and does not equate general airline policy with reserved pet space. Pet services can only be offered when returned by the provider. This release does not establish real pet-booking support for Volaris or any other airline.
Checkout selections are private to the admin account, held in memory, expire within 20–30 minutes, and require a fresh search after a process restart. This is an admin test flow, not a public production commerce launch.
Provider booking response can be PENDING_CONFIRMATION. The UI displays that actual status rather than claiming a ticket was issued.

## Verification
- Full browser run passed: search-derived sandbox offer, fare verification, sample passenger form, seat and 23 kg baggage selection, updated total, Stripe test payment, payment return URL, and booking result with provider ID/reference/status.
- Mobile confirmation had zero horizontal overflow at 390 pixels.
- Production mutation, wrong anti-forgery token, and cross-account selection checks failed closed before any provider mutation.
- Canonical booking endpoint is /v3.0/flights/bookings/ with trailing slash. The documented no-slash URL returns 307. Requests use the exact same-host endpoint and retain redirect protection.
- Final booking retries reuse the same prebook ID and transaction ID, relying on documented provider idempotency. Prebook/add-on ambiguous failures do not auto-repeat.
- Live homepage and public flight page returned HTTP 200. Guest checkout GET, return GET and mutation POST returned 403.
- Provider confirmations were tested in the isolated localhost-only harness, not by impersonating an existing admin on the live service.

## Deployment and rollback
A warmed candidate on localhost:3001 served while the main app restarted, then traffic returned to the ready main app on port 3000. Nginx configuration was validated before both graceful reloads. The first candidate readiness attempt safely rolled back because the probe omitted canonical HTTPS proxy headers (received a redirect); live traffic was unchanged. Corrected readiness headers passed.
Rollback source/config copies are in /home/ec2-user/pv-flight-checkout-release-*.
The temporary localhost QA server and candidate service are removed after validation. Preserve existing keys, customer data, and previous operations records.

## Official references checked
https://docs.nuitee.com/docs/booking-flow-recipes
https://docs.nuitee.com/docs/user-payment
https://docs.nuitee.com/docs/getting-access-to-flights
https://docs.nuitee.com/reference/post_flights-prebooks
https://docs.nuitee.com/reference/post_flights-prebooks-prebookid-services
https://docs.nuitee.com/reference/post_flights-bookings
