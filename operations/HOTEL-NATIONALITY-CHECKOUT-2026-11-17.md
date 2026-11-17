# Admin travel shopping update — 2026-11-17
Hotel guest nationality uses the provider-supported country dropdown and is optional for browsing. Blank nationality skips all rates requests, retains hotel content and pet-policy filters, and explicitly defers rate-dependent filters. Selecting Canada was tested against production room rates.
Source: https://docs.nuitee.com/reference/post_hotels-rates
Nuitee requires guestNationality for rate retrieval; nationality is not inferred from IP, currency or destination.
Admin room and fare selection now opens an owner-bound review with a 12-minute expiry. Flight selection verifies the current fare through /flights/verify. Production room prices are search quotes, not final prebook quotes. Account-isolation and full-layout rendering checks passed.
Checkout status: selection/review implemented. Traveler details, payment, final booking, ancillary selection and confirmation remain unfinished and disabled. No prebook, payment or booking endpoint was invoked. Do not represent these pages as a completed checkout or guaranteed pet reservation.
Flight search: previous release 306c0e2 added admin-only Nuitée search and operating-airline policy cross-reference. Guest flight search remains existing flow.
Browser checks: dropdown is optional, blank by default, supports Canada, and content has no horizontal overflow at 1440 and 390 pixels. Rendered fixtures used; no browser login as owner.
Rollback: pre-change copies in /home/ec2-user/pv-checkout-review-*; source changes committed separately. No customer data changed.
