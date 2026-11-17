# Flight page 502 investigation — 2026-11-17
Owner reported nginx 502 shortly after the button-style release. On inspection homepage and public flight search both returned HTTP 200. Latest deployment used a process restart, which caused a temporary upstream gap. A duplicate fork of the same app.js from the same directory was repeatedly failing to start while the other process listened on port 3000.
Stopped only the non-listening duplicate after matching listener PID. Saved PM2 process state; prior saved state backed up privately under /home/ec2-user/pv-process-stability-*. Active service was not restarted.
Verified three rounds of homepage and flight search HTTP 200, with hotel admin access still restricted. This verifies public availability and process stability, not a signed-in admin search or booking.
Future view-only updates should avoid unnecessary service restarts when production EJS caching permits. For code releases plan readiness/warm-up before switching traffic.
No customer or booking data modified; no provider booking/payment calls made.
