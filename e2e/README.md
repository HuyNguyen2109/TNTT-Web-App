# SSO E2E tests (Playwright)

Full functional test for the SSO login flow:

```
Browser -> Angular /login -> BFF /auth/login -> Mock IdP -> BFF /auth/callback
       -> backend POST /api/v1/auth/sso/verify (ID token via JWKS)
       -> existing user: /dashboard (BFF session in Redis, backend JWT attached
          to proxied /api/* requests)
       -> unknown user: /access-denied
       -> OIDC callback error: /login?error=sso_failed with visible alert
```

## Prerequisites

- Redis running on `127.0.0.1:6379`. BFF test sessions use DB 1
  (`server/config/config.test.json` → `redis://127.0.0.1:6379/1`); the tests
  clear `tntt:bff:sess:*` in DB 1 before/after the run and after each test.
- PostgreSQL database migrated in `../TNTT-Backend` (default `DATABASE_URL`:
  `postgresql://tntt:tntt_password@localhost:5432/tntt`), e.g.:

  ```bash
  cd ../TNTT-Backend
  cp .env.example .env
  npm run migrate
  ```

- BFF dependencies installed (`cd server && npm install`) and Angular built
  into `server/public/www` (`npm run build`).
- Playwright Chromium browser installed (`npx playwright install chromium`).

## Run

```bash
npm run e2e
```

The Playwright config starts (and stops) three servers on its own:

| Service | Port | Notes |
| --- | --- | --- |
| Mock OIDC IdP (`e2e/mock-idp.mjs`) | 4010 | RS256 ID tokens, discovery + JWKS + token + authorize; echoes `nonce` |
| TNTT Backend (`../TNTT-Backend`, `tsx src/server.ts`) | 4000 | `OIDC_ISSUER_URL=http://127.0.0.1:4010/application/o/tntt/`, `OIDC_CLIENT_ID=tntt-web`, uses OIDC discovery for JWKS |
| BFF (`server/app.js`, `NODE_ENV=test`) | 3000 | Uses `server/config/config.test.json` (Redis sessions in DB 1, OIDC pointing at mock IdP) |

Override the backend checkout location with `TNTT_BACKEND_DIR=/path/to/TNTT-Backend`
and the E2E database with `E2E_DATABASE_URL` if needed.

The test seeds the existing user via `POST /api/v1/users/register`
(`giao.ly@example.com` / `Maria Giao Ly`) and uses `unknown.user@example.com`
for the access-denied case. Coverage includes:

- unauthenticated `/dashboard` → `/login` with a single SSO button;
- existing-user login → `/dashboard`, Redis session, cookie flags
  (`HttpOnly`, `SameSite=Lax`, `Path=/`) and proxy Authorization injection;
- unknown-user login → `/access-denied` with no session granted;
- logout → Redis session removed, protected routes blocked;
- OIDC callback error (`?error=server_error`) → `302 /login?error=sso_failed`
  with the Vietnamese alert and no stack trace/502 HTML;
- unauthenticated and forged-token rejection at BFF and backend.
