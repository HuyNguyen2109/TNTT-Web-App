// Minimal OIDC provider used only by the Playwright E2E tests.
// Supports discovery, authorization (email login form), token exchange,
// JWKS, userinfo and end-session so the real BFF + backend SSO flow can run
// end to end without an external IdP.
import crypto from 'node:crypto';
import http from 'node:http';

const PORT = Number(process.env.MOCK_IDP_PORT || 4110);
const ISSUER = (process.env.MOCK_IDP_ISSUER || `http://127.0.0.1:${PORT}/application/o/tntt/`).replace(/\/?$/, '/');
const CLIENT_ID = process.env.MOCK_IDP_CLIENT_ID || 'tntt-web';
const CLIENT_SECRET = process.env.MOCK_IDP_CLIENT_SECRET || 'tntt-test-secret';
const KEY_ID = 'mock-idp-key-1';
const CODE_TTL_MS = 5 * 60 * 1000;
const TOKEN_TTL_SECONDS = 3600;

const { publicKey, privateKey } = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 });
const publicJwk = {
  ...publicKey.export({ format: 'jwk' }),
  kid: KEY_ID,
  alg: 'RS256',
  use: 'sig',
};

const authCodes = new Map();
const accessTokens = new Map();

function base64Url(value) {
  return Buffer.from(value).toString('base64url');
}

function signJwt(claims) {
  const header = { alg: 'RS256', typ: 'JWT', kid: KEY_ID };
  const signingInput = `${base64Url(JSON.stringify(header))}.${base64Url(JSON.stringify(claims))}`;
  const signature = crypto.sign('RSA-SHA256', Buffer.from(signingInput), privateKey).toString('base64url');
  return `${signingInput}.${signature}`;
}

function escapeHtml(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function json(res, status, body) {
  const payload = JSON.stringify(body);
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
  });
  res.end(payload);
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    req.on('data', (chunk) => chunks.push(chunk));
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

function isAllowedRedirect(uri) {
  try {
    const parsed = new URL(uri);
    return ['127.0.0.1', 'localhost'].includes(parsed.hostname)
      && parsed.port === '3100'
      && parsed.pathname === '/auth/callback';
  } catch {
    return false;
  }
}

function renderLoginPage(params) {
  const hidden = ['client_id', 'redirect_uri', 'state', 'nonce', 'scope']
    .map((name) => `<input type="hidden" name="${name}" value="${escapeHtml(params.get(name) || '')}" />`)
    .join('\n        ');
  return `<!doctype html>
<html lang="vi">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Mock IdP — TNTT SSO</title>
  <style>
    body { margin: 0; min-height: 100vh; display: grid; place-items: center; background: linear-gradient(135deg, #e6ecfa, #f4eefb); font-family: system-ui, sans-serif; color: #1e293b; }
    .card { width: min(420px, calc(100vw - 32px)); background: #fff; border-radius: 20px; padding: 32px; box-shadow: 0 18px 45px rgba(100, 116, 139, .25); }
    .badge { display: inline-block; margin-bottom: 16px; padding: 4px 10px; border-radius: 999px; background: #ecfdf5; color: #047857; font-size: 12px; font-weight: 700; letter-spacing: .04em; text-transform: uppercase; }
    h1 { margin: 0 0 8px; font-size: 22px; }
    p { margin: 0 0 24px; color: #64748b; font-size: 14px; }
    label { display: block; margin-bottom: 8px; font-weight: 600; font-size: 14px; }
    input[type=email] { width: 100%; box-sizing: border-box; padding: 12px 14px; border: 1px solid #cbd5e1; border-radius: 10px; font-size: 15px; margin-bottom: 20px; }
    button { width: 100%; border: 0; border-radius: 10px; padding: 12px 16px; background: linear-gradient(135deg, #10b981, #0ea5e9); color: #fff; font-size: 15px; font-weight: 700; cursor: pointer; }
  </style>
</head>
<body>
  <main class="card">
    <span class="badge">Mock OpenID Provider</span>
    <h1>Đăng nhập SSO TNTT</h1>
    <p>Nhập email để mô phỏng tài khoản trả về từ IdP.</p>
    <form method="post" action="${ISSUER}authorize/approve/">
        ${hidden}
      <label for="email">Email</label>
      <input id="email" name="email" type="email" placeholder="ten.nguoidung@example.com" autocomplete="off" required />
      <button type="submit">Đăng nhập</button>
    </form>
  </main>
</body>
</html>`;
}

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url || '/', `http://127.0.0.1:${PORT}`);
    const pathname = url.pathname.length > 1 ? url.pathname.replace(/\/+$/, '') : url.pathname;

    if (pathname === '/health') {
      return json(res, 200, { ok: true, issuer: ISSUER });
    }

    if (pathname === '/application/o/tntt/.well-known/openid-configuration') {
      return json(res, 200, {
        issuer: ISSUER,
        authorization_endpoint: `${ISSUER}authorize/`,
        token_endpoint: `${ISSUER}token/`,
        userinfo_endpoint: `${ISSUER}userinfo/`,
        jwks_uri: `${ISSUER}jwks/`,
        end_session_endpoint: `${ISSUER}end-session/`,
        response_types_supported: ['code'],
        subject_types_supported: ['public'],
        id_token_signing_alg_values_supported: ['RS256'],
        scopes_supported: ['openid', 'profile', 'email'],
      });
    }

    if (pathname === '/application/o/tntt/jwks') {
      return json(res, 200, { keys: [publicJwk] });
    }

    if (pathname === '/application/o/tntt/authorize' && req.method === 'GET') {
      const clientId = url.searchParams.get('client_id');
      const redirectUri = url.searchParams.get('redirect_uri') || '';
      if (clientId !== CLIENT_ID || !isAllowedRedirect(redirectUri)) {
        return json(res, 400, { error: 'invalid_request', error_description: 'Unknown client or redirect_uri' });
      }
      if (url.searchParams.get('response_type') !== 'code') {
        return json(res, 400, { error: 'unsupported_response_type' });
      }
      res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' });
      return res.end(renderLoginPage(url.searchParams));
    }

    if (pathname === '/application/o/tntt/authorize/approve' && req.method === 'POST') {
      const body = new URLSearchParams(await readBody(req));
      const clientId = body.get('client_id');
      const redirectUri = body.get('redirect_uri') || '';
      const email = (body.get('email') || '').trim().toLowerCase();
      if (clientId !== CLIENT_ID || !isAllowedRedirect(redirectUri) || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        return json(res, 400, { error: 'invalid_request' });
      }

      const code = crypto.randomBytes(24).toString('base64url');
      authCodes.set(code, {
        email,
        clientId,
        redirectUri,
        nonce: body.get('nonce') || undefined,
        expiresAt: Date.now() + CODE_TTL_MS,
      });

      const redirect = new URL(redirectUri);
      redirect.searchParams.set('code', code);
      const state = body.get('state');
      if (state) redirect.searchParams.set('state', state);
      res.writeHead(302, { location: redirect.toString() });
      return res.end();
    }

    if (pathname === '/application/o/tntt/token' && req.method === 'POST') {
      const body = new URLSearchParams(await readBody(req));
      let clientId = body.get('client_id');
      let clientSecret = body.get('client_secret');
      const authHeader = req.headers.authorization;
      if ((!clientId || !clientSecret) && authHeader && authHeader.startsWith('Basic ')) {
        const decoded = Buffer.from(authHeader.slice(6), 'base64').toString('utf8');
        const idx = decoded.indexOf(':');
        if (idx >= 0) {
          clientId = decodeURIComponent(decoded.slice(0, idx));
          clientSecret = decodeURIComponent(decoded.slice(idx + 1));
        }
      }
      if (body.get('grant_type') !== 'authorization_code') {
        return json(res, 400, { error: 'unsupported_grant_type' });
      }
      if (clientId !== CLIENT_ID || clientSecret !== CLIENT_SECRET) {
        return json(res, 401, { error: 'invalid_client' });
      }

      const code = body.get('code') || '';
      const record = authCodes.get(code);
      authCodes.delete(code);
      if (!record || record.expiresAt < Date.now() || record.clientId !== clientId) {
        return json(res, 400, { error: 'invalid_grant' });
      }
      if (body.get('redirect_uri') && body.get('redirect_uri') !== record.redirectUri) {
        return json(res, 400, { error: 'invalid_grant', error_description: 'redirect_uri mismatch' });
      }

      const now = Math.floor(Date.now() / 1000);
      const localPart = record.email.split('@')[0];
      const claims = {
        iss: ISSUER,
        sub: `mock-idp|${record.email}`,
        aud: CLIENT_ID,
        azp: CLIENT_ID,
        iat: now,
        exp: now + TOKEN_TTL_SECONDS,
        auth_time: now,
        email: record.email,
        email_verified: true,
        preferred_username: localPart,
        name: localPart,
        ...(record.nonce ? { nonce: record.nonce } : {}),
      };
      // Emails starting with "userinfo." simulate providers (Zitadel default)
      // that omit profile/email claims from the ID token; backend must fetch
      // them from the discovered userinfo endpoint with the access token.
      const idTokenClaims = localPart.startsWith('userinfo.')
        ? (() => {
            const { email: _email, email_verified: _emailVerified, ...rest } = claims;
            return rest;
          })()
        : claims;
      const idToken = signJwt(idTokenClaims);
      const accessToken = crypto.randomBytes(24).toString('base64url');
      const refreshToken = crypto.randomBytes(24).toString('base64url');
      accessTokens.set(accessToken, { claims, expiresAt: Date.now() + TOKEN_TTL_SECONDS * 1000 });

      return json(res, 200, {
        access_token: accessToken,
        token_type: 'Bearer',
        expires_in: TOKEN_TTL_SECONDS,
        refresh_token: refreshToken,
        id_token: idToken,
        scope: 'openid profile email',
      });
    }

    if (pathname === '/application/o/tntt/userinfo' && req.method === 'GET') {
      const authHeader = req.headers.authorization || '';
      const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : '';
      const record = accessTokens.get(token);
      if (!record || record.expiresAt < Date.now()) {
        return json(res, 401, { error: 'invalid_token' });
      }
      const { iss: _iss, aud: _aud, azp: _azp, exp: _exp, iat: _iat, auth_time: _authTime, nonce: _nonce, ...profile } = record.claims;
      return json(res, 200, profile);
    }

    if (pathname === '/application/o/tntt/end-session') {
      const postLogout = url.searchParams.get('post_logout_redirect_uri') || '';
      let target = 'http://127.0.0.1:3100';
      try {
        const parsed = new URL(postLogout);
        if (['127.0.0.1', 'localhost'].includes(parsed.hostname) && parsed.port === '3100') {
          target = parsed.toString();
        }
      } catch {
        // Keep default redirect target.
      }
      res.writeHead(302, { location: target });
      return res.end();
    }

    return json(res, 404, { error: 'not_found', path: pathname });
  } catch (error) {
    console.error('[mock-idp] request failed:', error);
    return json(res, 500, { error: 'server_error' });
  }
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`[mock-idp] listening on http://127.0.0.1:${PORT} (issuer ${ISSUER})`);
});
