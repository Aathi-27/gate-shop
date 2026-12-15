# Gate Shop

A small shop built to be the subject of a deployment gate, not a product. It exists so that a production
obligation can be derived from a repository's own artifacts and then violated on purpose.

## What it has

- Product list, product detail, cart, checkout, order in a datastore, order confirmation through a stub
  notifier. Nothing else.
- Two dependency edges that can be broken from the environment, because a fault harness needs to break them:
  the datastore (`DB_MODE=fail|slow`) and the notification service (`NOTIFY_MODE=fail|skip`).
- `/version` reports the revision the deployment is actually running, read from the platform's commit
  variable, with `unknown` as the honest fallback.
- `/api/health` reports liveness and which dependency modes this instance is running.
- `scripts/smoke.mjs` drives the real flows against any base URL and exits non-zero when one breaks.
- `.github/workflows/qa-gate.yml` runs that suite against the preview deployment Vercel creates for each
  commit, so the check lives on the pull request.

## Run it

```
npm install
npm run dev
node scripts/smoke.mjs http://localhost:3000
```

## Break it on purpose

```
DB_MODE=fail npm run dev          # checkout fails at the datastore, health still 200
NOTIFY_MODE=fail npm run dev      # order is stored, confirmation fails, checkout reports 502
NOTIFY_MODE=skip npm run dev      # confirmation is not attempted at all
```

## What is deliberately not here

No real payment processor, no real email provider, no accounts, no admin, no analytics. Both external
services are stubs inside the app, so disabling them costs nothing and affects nobody.
