# ADP One private staging Worker handoff

- Build revision `e403fc8a46540940f79ac2c1ed2139e75f1cb7a7`
- Build ID `ea429b1e-8af5-42ed-9248-383df9e3d9c4`
- Toolchain Node 24.22.3, pnpm 11.25.0, Vinext 1.0.0-beta.5, Wrangler 4.92.0
- Entry `dist/server/adp-staging-worker.mjs`, config `dist/server/wrangler.staging.json`, assets `dist/client`
- Provenance [original verification on issue #35](https://github.com/akilaperera7/ADP-ONE/issues/35#issuecomment-7351983085)

The 177 deployment build files are byte-for-byte copies of the retained build. Two local QA wrapper modules were omitted. A packaging-only Wrangler dry run reproduced all 61 deployable output files from the original dry run byte for byte, excluding the two QA wrappers and Wrangler's timestamped README. The archive was made without rebuilding the app.

## Verify the download

Download the archive and `SHA256SUMS` from the private release into the same directory. With GNU coreutils and tar, run:

```bash
sha256sum -c SHA256SUMS
mkdir adp-e403fc8
tar -xzf adp-one-staging-e403fc8.tar.gz -C adp-e403fc8
cd adp-e403fc8
sha256sum -c FILES.sha256
test "$(cat dist/client/staging-revision.txt)" = e403fc8a46540940f79ac2c1ed2139e75f1cb7a7
```

## After explicit deployment authorization

1. Save the active private Worker version and current Supabase redirect and template settings. Verify the Cloudflare account, the exact D1 binding, Workers Free, the existing Basic ingress, and the presence of the existing staging secrets by name. Keep preview URLs off. The included packaging config is deliberately route-disabled.
2. Use the extracted `dist` with Wrangler 4.92.0. Run the existing private release procedure against the absolute path to the packaged configuration. Compare the effective deployment settings with the active Worker before release. If the route is disabled during release, re-enable only the existing private staging endpoint under authorized change control after confirming the fail-closed ingress. This Auth patch needs no migrations.
3. Check the served revision through authenticated staging access, then confirm anonymous requests to the callback and password API receive the Basic ingress challenge. Apply the exact invite and recovery templates and callback allowlist described in `ACCOUNT-AUTH-ROLLOUT.md`. Verify mail delivery and the complete flow with authorized synthetic accounts.
4. To roll back, restore the previous private Worker version, confirm its ingress and revision, and restore the prior Supabase templates and redirect settings. Password updates that already succeeded remain in effect.

The detailed private release procedure is available in the [staging runbook at the verified revision](https://github.com/akilaperera7/ADP-ONE/blob/e403fc8a46540940f79ac2c1ed2139e75f1cb7a7/docs/handover/cloudflare-r2-free-staging.md).
