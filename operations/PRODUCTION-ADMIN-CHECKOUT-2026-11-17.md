# Admin production hotel and flight checkout — published 2026-11-17

## Authorization and scope
Owner explicitly requested production hotel/flight checkout, payment details, seats and pet-ticket purchase. Prior admin-only restriction is preserved. This supersedes the earlier booking deferral for this scope. No public booking launch, ad spending, refunds, account-card billing or assistant-made live purchase was performed.

## Deployed
- Hotel and flight search selections create encrypted, durable MongoDB checkout records bound to the signed-in admin.
- Traveler/guest details, provider prebook/transaction linkage, separate Stripe intent ID, totals/currency, processing stages and receipts survive process restarts.
- A dedicated server-private AES-GCM key protects stored checkout details. It is outside source control, mode 0600, and backed up privately for this release.
- Atomic database leases prevent concurrent submissions. Persistent Your bookings supports resuming selected checkouts and checking confirmations.
- Real hotel checkout collects holder and one primary guest per booked room, checks final room/cancellation conditions, displays separately payable property fees when returned, and uses the provider's live payment SDK.
- Flight checkout verifies the fare, checks the operating itinerary did not change, collects traveler/contact details, offers only provider-returned seats/baggage/services, refreshes the total/intent after add-ons, and requires consent to the final total.
- Before displaying payment and before booking, the server retrieves the stored Stripe intent with the matching environment publishable key/client secret, checking intent ID, amount, currency, livemode and readiness. Browser flags are not payment proof.
- Payment return triggers server-verified finalization. Unpaid, mismatched or obsolete payment versions cannot create a booking.
- Hotel ambiguous book outcomes are held for clientReference reconciliation, not blindly resubmitted. Flight retry handling uses the original prebook/transaction and respects 409 processing states.
- Pending provider confirmation is displayed as pending, never as an issued ticket.
- Booking country remains optional in flight search; hotel nationality remains optional for browsing and required for priced offers. Search cabin codes normalized to documented API enums.
- The private production enable file allows hotel/flight checkout, while all routes remain admin-only. A production search query verified 24 matching Volaris options; no live prebook/payment/booking was created by the assistant.

## Pet-ticket blocker — not completed or sold
Volaris sandbox prebook returned seat and baggage options, but no purchasable pet service. No official supported-airline/provider matrix or required pet-attribute workflow was found. Production pet-service charging is explicitly blocked until provider capability is verified. The admin may explicitly continue with a passenger ticket only and arrange the pet separately; this does not reserve pet space.
Hotel remarks are non-guaranteed requests, not pet acceptance. Unquoted pet fees are excluded.
Owner approved the exact support request to hello@nuitee.com. Sent from verified admin@petvoyage.ai with subject 'PetVoyage production pet booking support', requesting airline/provider activation, per-leg availability/fee/confirmation and species/breed/weight/carrier workflow. No pet booking was represented as completed.

## Tests
- Volaris Y4 sandbox: fictional traveler -> provider prebook -> returned seat/baggage selection -> final price consent -> Stripe test card -> independent server payment verification -> provider booking result. Payment succeeded; initial ticket status was PENDING_CONFIRMATION.
- Hotel sandbox: actual property photo/offer -> primary guest -> final quote/cancellation review -> Stripe test card -> independently verified payment -> provider booking result.
- Hotel saved checkout reloaded through Your bookings. Volaris receipt decrypted and loaded from a separate process; cross-owner access denied.
- Durable encryption and key permissions, exclusive concurrent claim, cross-site request rejection, disabled production gate, mismatched payment amount rejection, and no blind duplicate hotel booking after an unknown outcome passed.
- Mobile payment/confirmation checks passed without horizontal overflow. Search date fields had already passed 320/390/768/1440 pixel checks.
- Test contacts used example.invalid and fictional identity details; no real card, customer contact or ticket used.
- Live homepage/public flight search HTTP 200; hotel, saved bookings, checkout and payment POST protected from guests. Corrected Google callback remains intact.

## Deployment and recovery
Warm localhost candidate served during main-process restart, then traffic returned to ready port 3000. Nginx validation passed before both reloads. Existing failing duplicate remains stopped.
Rollback source/config/key copies: /home/ec2-user/pv-production-checkout-release-*.
Private test harness stopped before live activation; temporary tunnel and staged harness files removed.
Existing customer/order/account data and existing provider pricing/commission settings were preserved. Only fictional test checkout/booking records were created during validation.

## References
https://docs.nuitee.com/docs/booking-flow-recipes
https://docs.nuitee.com/docs/user-payment
https://docs.nuitee.com/docs/direct-stripe-integration-stripe-elements
https://docs.stripe.com/api/payment_intents/retrieve
https://docs.nuitee.com/reference/post_rates-prebook
https://docs.nuitee.com/reference/post_rates-book
https://docs.nuitee.com/reference/post_flights-prebooks-prebookid-services
https://docs.nuitee.com/docs/using-liteapi-webhooks
