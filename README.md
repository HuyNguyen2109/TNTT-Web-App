# Xứ Đoàn TNTT — Web App

Angular 21 (standalone, PrimeNG) SPA with an Express + Passport BFF in `server/`.

## Architecture

```
Browser (Angular SPA) ──cookie session──▶ BFF (Express + Passport)
                                             │  session stored in Redis
                                             │  (connect-redis)
                                             ▼
                                    Backend API (Bearer backendToken)
```

- The browser only holds the BFF session cookie (`connect.sid`, HttpOnly, SameSite=Lax, Secure in production).
- The BFF owns the OIDC flow and keeps both the IdP `idToken` (minimal Passport session payload) and the backend JWT (`session.backendToken`) server-side in Redis.
- `/api/*` requires an authenticated Passport session with `backendToken`; the proxy injects `Authorization: Bearer <backendToken>` and strips any client-supplied `Authorization` and `Cookie` headers before forwarding to `config.backend.url`.

## Roles & permissions

The Admin/Viewer role matrix, backend `type` normalization, and route/sidebar/UI enforcement are documented in [docs/role-matrix.md](docs/role-matrix.md).

## BFF / SSO configuration

Configuration lives in `server/config/config.<NODE_ENV>.json` (no `.env` file). Copy `server/config/config.example.json` and adjust:

| Field | Purpose |
| --- | --- |
| `port` | BFF listen port (default `3000`) |
| `trustProxy` | Passed to Express `app.set('trust proxy', ...)` when truthy (e.g. `1` behind one TLS-terminating reverse proxy; `0`/`false` when direct) |
| `session.secret` | `express-session` signing secret |
| `session.maxAgeHours` | Session/cookie TTL (default `1`). Keep aligned with the backend `JWT_TTL_SECONDS` (e.g. `3600` seconds = `1` hour) |
| `oidc.issuerUrl`, `oidc.clientId`, `oidc.clientSecret`, `oidc.callbackUrl`, `oidc.postLogoutRedirectUrl` | OIDC provider settings (scopes `openid profile email`, `nonce` enabled, `skipUserProfile: true`). Endpoints (`authorization_endpoint`, `token_endpoint`, `end_session_endpoint`) and the exact issuer are loaded from discovery at `<issuerUrl>/.well-known/openid-configuration` on first auth request and cached, so Zitadel (`/oauth/v2/authorize`, `/oauth/v2/token`, `/oidc/v1/end_session`) and Authentik both work; trailing slash on `issuerUrl` is optional |
| `backend.url` | Upstream backend base URL (e.g. `http://127.0.0.1:4000`) |
| `redis.url` | Redis connection URL for session storage (default `redis://127.0.0.1:6379`); `config.test.json` uses DB 1 |
| `cors.origin`, `staticDir` | CORS origin and Angular build output directory (`public/www`) |

### Session stores by environment

- **`NODE_ENV=local`**: uses Express's built-in in-memory session store (`MemoryStore`). No Redis client is created or connected, so local development works without Redis. Local development still uses the real SSO login flow and backend verification configured in `server/config/config.local.json` (there is no dummy user or auth bypass).
- **All other environments (`dev`, `qa`, `test`, `production`)**: uses Redis via `connect-redis` with key prefix `tntt:bff:sess:`. Redis is required; startup fails fast (5s connect timeout, non-zero exit) if it is unreachable, and runtime reconnects use a capped backoff. Startup logs redact Redis credentials.

### Production reverse proxy / TLS

Terminate TLS at the reverse proxy and forward `X-Forwarded-Proto: https`; set `trustProxy` to match the proxy hop count (e.g. `1`). We rely on Express `req.secure` (via `trust proxy`) to emit the `Secure` session cookie. Without `trustProxy`, production cookies are omitted behind an ingress and login can loop. In `NODE_ENV=production`, cookies are `HttpOnly; SameSite=Lax; Secure; Path=/` with `maxAge` from `session.maxAgeHours`.

## Auth routes

- `GET /auth/login` — loads OIDC discovery metadata if needed, then redirects the browser to the discovered provider `authorization_endpoint` via Passport (`passport-openidconnect`, state + nonce).
- `GET /auth/callback` — completes Passport OIDC login, then verifies the ID token server-side with `POST ${backend.url}/api/v1/auth/sso/verify` (`Authorization: Bearer <idToken>` plus `X-OIDC-Access-Token: <accessToken>`, used only for the backend's discovered userinfo fallback when the ID token omits email/email_verified; access token is not persisted in the session):
  - `200` with `data.token`: saves `backendToken` (and cached `backendUser`) in the session and redirects to `/dashboard`.
  - `403` with `error.code === 'USER_NOT_FOUND'`: destroys the session, clears the cookie and redirects to `/access-denied`.
  - Any other failure (including `401`, `5xx`, timeouts, `403 SSO_IDENTITY_CONFLICT`, OIDC errors such as `?error=server_error`): logs concisely, destroys the session, clears the cookie and redirects to `/login?error=sso_failed`. No stack traces or HTML error pages are returned.
- `GET /auth/logout` — builds the IdP end-session URL from the discovered `end_session_endpoint` with `post_logout_redirect_uri` and `id_token_hint` (from the stored Passport `idToken`), destroys the session, clears the cookie and redirects to the IdP.
- `GET /auth/user` — thin authenticated session endpoint returning the cached `backendUser` (or `401 AUTH_REQUIRED`); the Angular app uses `/api/v1/users/me` through the proxy.
- `/auth/*` errors fall through to the final error handler, which redirects to `/login?error=sso_failed`; other unhandled errors return JSON `500 INTERNAL_ERROR`.

## Running

```bash
# Install dependencies
npm install
cd server && npm install && cd ..

# Build Angular SPA into server/public/www
npm run build

# Local dev BFF (NODE_ENV=local: MemoryStore, real SSO via config.local.json, no Redis required)
npm run start:server:local

# Other environments (e.g. test) require reachable Redis + backend + IdP
NODE_ENV=test node server/app.js
```

### Tests

```bash
npx ng test --watch=false   # Angular unit tests (Vitest)
npm run e2e                 # Playwright SSO E2E; see e2e/README.md
```

## Development server (Angular CLI)

`ng serve` is not the normal workflow for this app (the BFF serves `server/public/www`). Use `npm run build` / `npm run build:watch` and open `http://localhost:3000`.
