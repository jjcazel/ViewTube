# Optional public demo (free-tier preview)

The historical Heroku deployment is not the current live app. The supported
free-tier recipe below is intentionally **read-only**, with one bundled synthetic
video. Browsing, search, and playback remain available. Signing up, signing in,
views, liking, commenting, uploading, and deleting are disabled by the server.
All of these original interactions remain available locally.

Use the recipe only after reviewing and merging the security changes, passing
both CI smoke tests, and obtaining approval for any external account setup. Do
not share the live URL until testing the actual public deployment over HTTPS.

- [Render Free web service](https://render.com/docs/free): sleeps after 15 minutes
  without traffic; cold starts can take about a minute. The filesystem is erased
  by restarts and redeploys. Free Postgres expires after 30 days, so use a separate
  database rather than relying on Render's temporary database.
- [Neon Free Postgres](https://neon.com/docs/introduction/plans): use a new, dedicated
  empty project/database for the synthetic catalog (not a copy of your local or
  historical production data). Its free tier has finite compute, storage, and
  network allowances; expect cold starts and suspension if you reach quotas.
- Keep both providers on Free **without a payment method or paid add-ons**. Render
  can charge for bandwidth and build overages when a payment method is attached;
  without one, usage-limit behavior is suspension/disabled builds. External DB
  traffic can also trigger a Render Free-service suspension. If the free deployment
  requires a payment method or recurring spend, stop rather than upgrading.

### Render configuration (manual, after approval)

Create a Free **Web Service**, using the native Ruby runtime and the reviewed
Git commit. Disable automatic deployments initially. Use these commands:

| Setting | Value |
| --- | --- |
| Build command | `bin/render-build` |
| Start command | `bin/render-start` |
| Health check path | `/` |

Environment variables (set in Render, never commit their values):

- `VIEWTUBE_READ_ONLY_DEMO=1` (required; the start script refuses to boot otherwise).
- `VIEWTUBE_ASSUME_SSL=1` (only on a trusted HTTPS-terminating reverse proxy like Render).
- `SECRET_KEY_BASE`: a fresh strong random value, kept secret and stable across
  restarts; generate it locally with `ruby -rsecurerandom -e 'puts SecureRandom.hex(64)'`.
- `DATABASE_URL`: the direct connection string for the new Neon Free database,
  with TLS (`sslmode=require`). Never reuse a personal database.
- `BUNDLE_WITHOUT=development:test`, `NODE_VERSION=22.24.0`,
  `RAILS_MAX_THREADS=2`. Ruby comes from `.ruby-version` and `Gemfile.lock`.

`bin/render-build` installs the locked dependencies, bundles JavaScript, and
precompiles Rails assets. `bin/render-start` prepares the dedicated demo DB,
seeds the synthetic catalog if absent, and binds Rails to Render's `PORT`.
On each start, the seed restores only missing bytes of the exact bundled WebM
file into ephemeral storage using the existing blob key. It refuses unexpected
records or changed fixture metadata/content instead of deleting or replacing
user data. It never accesses AWS. No persistent upload account is required.

After deploying, check that the HTTPS home page loads, search for `sample`,
play the full clip, and confirm write controls are unavailable. Recheck playback
after idle sleep/restart. Review logs and account usage; stop the service if it
cannot stay within free allowances. The checked-in CI runs the actual production
entry point and tests a missing-file restart in a disposable database, but
provider-specific runtime resources, DNS/TLS, live service quotas, and Render
cold starts still need the approved post-deployment check.

A short local recording and screenshots of the original interactive flows are
also a valid no-cost alternative to a live demo.


### Restricted interactive demo (optional, still Free)

Keep the same dedicated Render and Neon Free project with no payment method.
Provision a **private** bucket in this project's production branch using
[Neon Object Storage](https://neon.com/docs/storage/overview), and create a
branch-scoped credential with only storage:read and storage:write. Do not use a
general Neon API key or personal AWS credentials. Set the following **private
Render environment variables** (never in source, logs, or browser scripts):

- `VIEWTUBE_READ_ONLY_DEMO=0`, `VIEWTUBE_RESTRICTED_DEMO=1`
- `VIEWTUBE_STORAGE_ENDPOINT`, `VIEWTUBE_STORAGE_BUCKET`, `VIEWTUBE_STORAGE_REGION`
- `VIEWTUBE_STORAGE_ACCESS_KEY_ID`, `VIEWTUBE_STORAGE_SECRET_ACCESS_KEY`
- `VIEWTUBE_DEMO_TESTER_PASSWORD`: a unique random 20–72-byte password. The
  reserved tester email is `viewtube-tester@example.test`. Share credentials
  privately only with trusted testers. Public signup is disabled. A new login
  invalidates previous sessions for that account (original session behavior).

The startup script preserves the existing sample clip and restores its local
bytes after idle/redeploy. Tester uploads use the existing Rails Active Storage
S3 adapter pointed at the Neon private endpoint. Signed GET URLs permit public
video playback without exposing the storage secret. Uploads, likes, comments,
view counts and owner deletions require the reserved tester. Limits: 25 MiB per
video, 20 tester videos (500 MiB active uploads), 10 upload attempts per hour,
100 active comments, and per-IP login throttling. Rate limits use the Rails
cache and reset when its process/cache resets. All uploaded clips are visible
publicly; never upload private or unlicensed material.

The provider's 5 GB free object storage and 5 GB monthly egress are separate
limits (egress is shared with the database); upload caps do not prevent public
playback from consuming network allowance. No automatic upgrades or payment
method. Check provider usage after deployment. Test sign-in/out and denied
registration/anonymous writes, upload/play/delete with the tester, and
playback of an uploaded test clip after a restart. Do not publish credentials
or enable open signup or public uploads. To return to read-only, disable the
restricted flag and restore the previous read-only deployment with its original
dedicated catalog/database; the strict read-only seed intentionally refuses
unexpected tester records, so do not delete user data to force rollback.
