Exact staging candidate b84523baeb9c02aacc7bf753f731d07554592133. The archive contains the Worker and matching client assets. Verify the archive and per-file SHA-256 manifests, then check the revision in dist/client/staging-revision.txt.

Stage from the extracted archive with authenticated Wrangler 4.92.0 using `wrangler versions upload --config dist/server/wrangler.staging.json --message 'ADP One application-only b84523b'`. Compare the uploaded version's binding metadata and asset router against the active staging version. Retain the current Supabase publishable-key secret, D1 and assets bindings, exact origin, invite-only flag, workers.dev route and disabled previews. Only STAGING_INGRESS should change to application. Use version deployment after verification. Do not run remote migrations. Roll back to f51ee6d5-9c86-428e-8442-0f38a6c05828 if cutover checks fail.

See issue #35 for test evidence and remaining verification.
