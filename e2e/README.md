# SSO E2E tests (Playwright)

Full functional test for the SSO login flow:

```
Browser -> Angular /login -> BFF /auth/login -> Mock IdP -> BFF /auth/callback
       -> backend POST /api/v1/auth/sso/verify (ID token via JWKS; optional
          X-OIDC-Access-Token -> discovered userinfo when ID token has no email)
       -> existing user: /dashboard (BFF session in Redis, backend JWT attached
          to proxied /api/* requests)
       -> unknown user: /access-denied
       -> unverified email user: /access-denied (no link, no session)
       -> OIDC callback error: /login?error=sso_failed with visible alert
```

## Prerequisites

- Redis running on `127.0.0.1:6379`. BFF test sessions use DB 1
  (`server/config/config.test.json` → `redis://127.0.0.1:6379/1`); the tests
  clear `tntt:bff:sess:*` in DB 1 before/after the run and after each test.
- PostgreSQL database migrated in `../TNTT-Backend` through migration `0003`
  (default `DATABASE_URL`: `postgresql://tntt:tntt_password@localhost:5432/tntt`),
  e.g.:

  ```bash
  cd ../TNTT-Backend
  cp .env.example .env
  npm run migrate
  ```

  Migration `0003_sso_link_eligibility.sql` adds `users.sso_link_verified`.
  The test suite connects with `pg` resolved from the backend checkout,
  registers (`201`/`409`) and resets `sso_link_verified`/`sso_subject` for its
  fixtures before each run:
  - `giao.ly` / `giao.ly@example.com` (`Maria Giao Ly`) →
    `sso_link_verified = true`, `sso_subject = NULL` (exercises first-time
    verified-email linking on every run).
  - `userinfo.user` / `userinfo.user@example.com` (`Userinfo User`) →
    `sso_link_verified = true`, `sso_subject = NULL` (mock IdP omits email
    claims from this ID token so login exercises the access-token/userinfo
    fallback).
  - `unverified.user` / `unverified.user@example.com` (`Unverified User`) →
    `sso_link_verified = false`, `sso_subject = NULL` (must be rejected with
    no link created).
- BFF dependencies installed (`cd server && npm install`) and Angular built
  into `server/public/www` (`npm run build`).
- Playwright Chromium browser installed (`npx playwright install chromium`).

## Run

```bash
npm run e2e
```

The Playwright config starts (and stops) three servers on dedicated ports, so
it does not conflict with local dev servers that may be running on 3000/4000:

| Service | Port | Notes |
| --- | --- | --- |
| Mock OIDC IdP (`e2e/mock-idp.mjs`) | 4110 | RS256 ID tokens, discovery + JWKS + token + authorize; echoes `nonce`; `MOCK_IDP_PORT=4110`, issuer `http://127.0.0.1:4110/application/o/tntt/` |
| TNTT Backend (`../TNTT-Backend`, `tsx src/server.ts`) | 4100 | `PORT=4100`, `OIDC_ISSUER_URL=http://127.0.0.1:4110/application/o/tntt/`, `OIDC_CLIENT_ID=tntt-web`, uses OIDC discovery for JWKS |
| BFF (`server/app.js`, `NODE_ENV=test`) | 3100 | Uses `server/config/config.test.json` (ports 3100/4100/4110, Redis sessions in DB 1, OIDC pointing at mock IdP) |

Override the backend checkout location with `TNTT_BACKEND_DIR=/path/to/TNTT-Backend`
and the E2E database with `E2E_DATABASE_URL` if needed.

Coverage includes:

- unauthenticated `/dashboard` → `/login`: bare SSO card outside the app shell
  (`.layout-topbar` count 0), single "Đăng nhập với SSO" button and no inputs
  (desktop and 390x844 mobile screenshots);
- existing-user login → `/dashboard`: header shows avatar, `Maria Giao Ly`,
  the user pill (`.layout-topbar-user` with chevron) and the notification
  button (`.layout-topbar-notification`), no login button; Redis session,
  cookie flags (`HttpOnly`, `SameSite=Lax`, `Path=/`) and proxy Authorization
  injection;
- ID-token-without-email login (`userinfo.user`) → backend calls discovered
  userinfo with `X-OIDC-Access-Token`, links/binds the account and reaches
  `/dashboard`;
- authenticated JSON `PATCH` through the BFF proxy (`proxy.user`) → request
  body reaches the backend, client `X-OIDC-Access-Token` is stripped, and the
  updated profile is returned by `/api/v1/users/me`;
- Redis sessions contain `backendToken` and never the OIDC `accessToken`;
- unknown-user login → `/access-denied` with header login button and no session
  granted;
- unverified-email-user login → `/access-denied` with no session cookie, `/api/v1/users/me` 401,
  no new Redis session key, and the DB row still has `sso_subject IS NULL`;
- logout via the topbar user dropdown (user pill `.layout-topbar-user` →
  "Đăng xuất" menuitem in the `layout-topbar-user-menu` overlay) → lands on
  `/login` as the bare SSO card (no topbar), Redis session removed, protected
  routes blocked, and end-session URL carries `id_token_hint` plus
  `post_logout_redirect_uri`;
- OIDC callback error (`?error=server_error`) → `302 /login?error=sso_failed`
  with the Vietnamese alert and no stack trace/502 HTML;
- unauthenticated and forged-token rejection at BFF and backend.
