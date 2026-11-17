# Google login return-address fix — published 2026-11-17
Owner reported redirect_uri_mismatch on desktop Google sign-in.
Live request used https://www.petvoyage.ai/google/callback from GOOGLE_CALLBACK_URL. Actual mounted route and Google-accepted address is https://www.petvoyage.ai/auth/google/callback.
Anonymous Google authorization checks showed the correct www + /auth/ address reaches Google's account identifier page. The old path and non-www variant return redirect mismatch.
Corrected only GOOGLE_CALLBACK_URL in the protected environment file and active PM2 process environment. OAuth secrets, session secrets, permissions and customer data unchanged.
Deployment used a warm localhost candidate and validated nginx reloads. Main app remains on port 3000. Protected rollback copies are in /home/ec2-user/pv-google-login-fix-*.
Verified live: /auth/google emits the correct redirect_uri; Google's resulting authorization page has no authError or redirect_uri_mismatch and reaches the account identifier page. Homepage HTTP 200.
Full authenticated login still requires the owner to complete Google sign-in. No owner account was impersonated.
Reference: https://developers.google.com/identity/protocols/oauth2/web-server
