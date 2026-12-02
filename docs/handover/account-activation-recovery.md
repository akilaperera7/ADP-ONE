# ADP One account activation and password recovery

Base revision is `2d67d5c20077969b10480bcc6a9351a1f9a755dc`. Review the patch against this deployed release tree. Apply it to the release branch after approval.

## Private staging rollout

1. Confirm the current Worker deployment and save its rollback version. Save the current Supabase email templates and redirect configuration. Keep existing Basic ingress, exact `APP_ORIGIN`, publishable key, D1 binding, RLS and invite-only settings. This patch needs no database migration or new service.
2. Build the candidate in a clean checkout with Node 24 and pnpm 11.25.0. Run the first group below. Use the existing [private staging runbook](cloudflare-r2-free-staging.md) to compare the prepared artifact with the active Worker configuration. The generated dry-run configuration disables routes, and the authorized release must preserve the active private route and secrets. Keep Workers and Supabase on the existing free plans.

   ```bash
   pnpm install --frozen-lockfile
   pnpm exec tsc --noEmit --incremental false
   node --test tests/auth-session-recovery.test.mjs tests/staging-access-client.test.mjs
   adp_revision=$(git rev-parse HEAD)
   node scripts/prepare-private-staging.mjs "$adp_revision"
   node scripts/prepare-r2-free-staging.mjs "$adp_revision" basic
   WRANGLER_SEND_METRICS=false WRANGLER_WRITE_LOGS=false \
     pnpm exec wrangler deploy --config dist/server/wrangler.staging.json --dry-run
   ```

3. After the owner authorizes that exact revision, deploy it through the existing private Worker release process. Verify that unauthenticated GET `/auth/password` and POST `/api/auth/password` both receive the ingress challenge before changing mail configuration. The callback page and Auth responses must be served with `Cache-Control: private, no-store`. Keep request bodies, cookies and upstream response bodies out of logging, tracing and analytics.
4. In the existing staging Supabase project's **Authentication → URL Configuration**, keep the current HTTPS Site URL and add only `https://adp-one-staging.chatackhiieng.workers.dev/auth/password` for this flow. In **Email Templates**, keep the existing email copy and replace the call-to-action URL in each template with the respective link below. Keep the token in the fragment and turn off click tracking or link rewriting for these messages. For another authorized environment, use its exact HTTPS origin in both templates, the allowlist and `APP_ORIGIN`.

   **Invite user**

   ```html
   <a href="https://adp-one-staging.chatackhiieng.workers.dev/auth/password#type=invite&amp;token_hash={{ .TokenHash }}">Activate your ADP One account</a>
   ```

   **Reset password**

   ```html
   <a href="https://adp-one-staging.chatackhiieng.workers.dev/auth/password#type=recovery&amp;token_hash={{ .TokenHash }}">Reset your ADP One password</a>
   ```

5. Use disposable accounts only for hosted confirmation after approval. Complete an invite, request a recovery email, check that the reset returns to sign-in, and use the new password. Confirm the account ID stays the same and signup stays blocked. Use the app's generic response to check the UI and the test inbox to verify delivery. Supabase default SMTP may restrict recipients and throttle sends. If delivery is limited, wait for the provider limit or use an owner-approved free delivery path. Do not retry repeatedly or enable paid services.
6. Send a fresh invitation to the exact existing unconfirmed address. Use recovery for an already confirmed account. Compare UUIDs in the dashboard before and after. Legacy provider-generated implicit links from earlier templates direct users to the fresh-link screen. If standard mail cannot reach a confirmed account, an authorized owner may generate a recovery link for the existing email with Supabase's server-side admin API. Use its hashed token only in the recovery fragment above, and deliver it privately to the verified recipient. Keep admin credentials and generated links off the client, command history and issue tracker.

Rollback by restoring the prior private Worker deployment and the saved Supabase templates and redirect settings. Previously issued new-format links may need to be reissued after rollout resumes. Password changes that already succeeded remain in effect. Supabase invalidates refresh sessions on password change or global sign-out. Previously issued access JWTs can remain valid until expiration.

Supabase references: [email templates](https://supabase.com/docs/guides/auth/auth-email-templates), [redirect URLs](https://supabase.com/docs/guides/auth/redirect-urls), [verify OTP](https://supabase.com/docs/reference/javascript/auth-verifyotp), [sign out](https://supabase.com/docs/reference/javascript/auth-signout).
