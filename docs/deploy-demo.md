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
