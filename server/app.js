'use strict';

const path = require('path');
const express = require('express');
const session = require('express-session');
const passport = require('passport');
const helmet = require('helmet');
const cors = require('cors');
const { createClient } = require('redis');
const RedisStore = require('connect-redis').default;
const { createProxyMiddleware } = require('http-proxy-middleware');

const config = require('./config/config');
const configurePassport = require('./config/passport');
const { discoverOidc } = require('./config/oidcDiscovery');
const appRouter = require('./routes/appRoute');

const app = express();
const PORT = config.port || 3000;
const NODE_ENV = process.env.NODE_ENV || 'dev';
// Local development uses Express's built-in MemoryStore so it can run without
// Redis. Every other environment uses the Redis-backed connect-redis store.
const USE_MEMORY_STORE = NODE_ENV === 'local';
const SESSION_COOKIE_NAME = 'connect.sid';
const SESSION_MAX_AGE_MS = (config.session.maxAgeHours || 1) * 60 * 60 * 1000;
const SESSION_COOKIE_OPTIONS = {
  httpOnly: true,
  secure: NODE_ENV === 'production',
  sameSite: 'lax',
  path: '/',
};
const REDIS_URL = (config.redis && config.redis.url) || 'redis://127.0.0.1:6379';
const SESSION_PREFIX = (config.redis && config.redis.prefix) || 'tntt:bff:sess:';
const REDIS_CONNECT_TIMEOUT_MS = 5000;

if (config.trustProxy) {
  app.set('trust proxy', config.trustProxy);
}

function sanitizeRedisUrl(rawUrl) {
  try {
    const parsed = new URL(rawUrl);
    parsed.username = '';
    parsed.password = '';
    return parsed.toString();
  } catch {
    return '<invalid redis url>';
  }
}

const SANITIZED_REDIS_URL = sanitizeRedisUrl(REDIS_URL);

// ── Session store (Redis except local dev) ────────────────────────────────────
let redisClient = null;
let sessionStore = null;

if (!USE_MEMORY_STORE) {
  redisClient = createClient({
    url: REDIS_URL,
    socket: {
      connectTimeout: REDIS_CONNECT_TIMEOUT_MS,
      // Always return a finite, capped delay so node-redis keeps reconnecting
      // after transient outages instead of terminating the loop forever.
      reconnectStrategy: (retries) => Math.min(Math.max(retries, 1) * 200, 2000),
    },
  });

  redisClient.on('error', (err) => {
    console.error('[BFF] Redis client error:', err.message);
  });

  sessionStore = new RedisStore({
    client: redisClient,
    prefix: SESSION_PREFIX,
    ttl: Math.floor(SESSION_MAX_AGE_MS / 1000),
  });
}

// ── Security ──────────────────────────────────────────────────────────────────
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'", "'unsafe-inline'"],   // Angular needs inline scripts
      styleSrc:  ["'self'", "'unsafe-inline'"],
      imgSrc:    ["'self'", 'data:'],
      upgradeInsecureRequests: null,               // Disable — server is HTTP-only
      scriptSrcAttr: null,                         // Disable — allows onclick etc.
    },
  },
  strictTransportSecurity: false,                  // Disable — no HTTPS
  crossOriginOpenerPolicy: false,                  // Disable — HTTP-only dev env
  crossOriginResourcePolicy: false,
}));

app.use(cors({
  origin: config.cors.origin || false,
  credentials: true,
}));

// ── Session ───────────────────────────────────────────────────────────────────
const sessionMiddlewareOptions = {
  name: SESSION_COOKIE_NAME,
  secret: config.session.secret,
  resave: false,
  saveUninitialized: false,
  cookie: {
    ...SESSION_COOKIE_OPTIONS,
    maxAge: SESSION_MAX_AGE_MS,
  },
};

if (sessionStore) {
  sessionMiddlewareOptions.store = sessionStore;
}

app.use(session(sessionMiddlewareOptions));

// ── Passport ──────────────────────────────────────────────────────────────────
app.use(passport.initialize());
configurePassport.registerPassportSession(passport);
app.use(passport.session());

// OIDC discovery is loaded lazily on the first auth request and cached. The
// discovered issuer/endpoints are authoritative (e.g. Zitadel uses
// /oauth/v2/authorize, /oauth/v2/token, /oidc/v1/end_session rather than
// Authentik-style paths derived from the issuer URL).
let oidcMetadata = null;
let oidcMetadataPromise = null;

function ensureOidcConfigured() {
  if (oidcMetadata) return Promise.resolve(oidcMetadata);
  if (!oidcMetadataPromise) {
    oidcMetadataPromise = discoverOidc(config)
      .then((metadata) => {
        configurePassport(passport, metadata);
        oidcMetadata = metadata;
        oidcMetadataPromise = null;
        console.log(`[BFF] OIDC discovery loaded: issuer=${metadata.issuer}`);
        return metadata;
      })
      .catch((error) => {
        oidcMetadataPromise = null;
        throw error;
      });
  }
  return oidcMetadataPromise;
}

function withOidc(handler) {
  return (req, res, next) => {
    ensureOidcConfigured()
      .then(() => handler(req, res, next))
      .catch((error) => {
        console.error(`[BFF] OIDC discovery/configuration failed: ${error.message}`);
        next(error);
      });
  };
}

// ── Auth guard (inlined) ──────────────────────────────────────────────────────
const ensureAuthenticated = (req, res, next) => {
  if (req.isAuthenticated() && req.session && req.session.backendToken) return next();
  res.status(401).json({
    success: false,
    error: { code: 'AUTH_REQUIRED', message: 'Unauthenticated' },
  });
};

// ── Auth routes ───────────────────────────────────────────────────────────────
const clearSessionCookie = (res) => {
  res.clearCookie(SESSION_COOKIE_NAME, {
    httpOnly: SESSION_COOKIE_OPTIONS.httpOnly,
    secure: SESSION_COOKIE_OPTIONS.secure,
    sameSite: SESSION_COOKIE_OPTIONS.sameSite,
    path: SESSION_COOKIE_OPTIONS.path,
  });
};

const destroySessionAndRedirect = (req, res, redirectTo) => {
  const finish = () => {
    clearSessionCookie(res);
    res.redirect(302, redirectTo);
  };

  if (!req.session) return finish();

  req.session.destroy((err) => {
    if (err) console.error('[BFF] Failed to destroy session:', err.message);
    finish();
  });
};

const verifySsoToken = async (idToken, accessToken) => {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10000);

  const headers = {
    Authorization: `Bearer ${idToken}`,
    Accept: 'application/json',
  };
  if (accessToken) {
    headers['X-OIDC-Access-Token'] = accessToken;
  }

  try {
    const response = await fetch(
      `${config.backend.url.replace(/\/$/, '')}/api/v1/auth/sso/verify`,
      {
        method: 'POST',
        headers,
        signal: controller.signal,
      },
    );

    let body = null;
    try {
      body = await response.json();
    } catch {
      body = null;
    }

    return { status: response.status, body };
  } finally {
    clearTimeout(timeout);
  }
};

const describeOidcError = (err) => {
  if (!err) return 'unknown error';
  const name = err.name || 'Error';
  const code = err.code || (err.oauthError && err.oauthError.statusCode);
  return code ? `${name} (${code})` : name;
};

async function completeSsoLogin(req, res, user) {
  const idToken = user && user.idToken;
  if (!idToken) {
    console.warn('[BFF] OIDC callback succeeded without an ID token');
    return destroySessionAndRedirect(req, res, '/login?error=sso_failed');
  }

  let result;
  try {
    result = await verifySsoToken(idToken, user && user.accessToken);
  } catch (err) {
    const reason = err && err.name === 'AbortError' ? 'timeout' : (err && err.message) || 'network error';
    console.error('[BFF] SSO verify request failed:', reason);
    return destroySessionAndRedirect(req, res, '/login?error=sso_failed');
  }

  const errorCode = result.body && result.body.error && result.body.error.code;
  if (result.status === 403 && errorCode === 'USER_NOT_FOUND') {
    return destroySessionAndRedirect(req, res, '/access-denied');
  }

  const data = result.body && result.body.data;
  if (
    result.status !== 200 ||
    !result.body ||
    result.body.success !== true ||
    !data ||
    typeof data.token !== 'string' ||
    !data.token
  ) {
    console.warn(`[BFF] SSO verify rejected with status ${result.status}`);
    return destroySessionAndRedirect(req, res, '/login?error=sso_failed');
  }

  req.session.backendToken = data.token;
  if (data.user) req.session.backendUser = data.user;

  req.session.save((err) => {
    if (err) {
      console.error('[BFF] Failed to save session:', err.message);
      return destroySessionAndRedirect(req, res, '/login?error=sso_failed');
    }
    res.redirect(302, '/dashboard');
  });
}

app.get('/auth/login', withOidc((req, res, next) => {
  passport.authenticate('openidconnect')(req, res, next);
}));

app.get('/auth/callback', withOidc((req, res, next) => {
  passport.authenticate('openidconnect', (err, user, info) => {
    if (err) {
      console.warn(`[BFF] OIDC callback error: ${describeOidcError(err)}`);
      return destroySessionAndRedirect(req, res, '/login?error=sso_failed');
    }

    if (!user) {
      const reason = info && info.message
        ? String(info.message).replace(/[\u0000-\u001f\u007f]+/g, ' ').slice(0, 120)
        : 'authentication failed';
      console.warn(`[BFF] OIDC callback rejected: ${reason}`);
      return destroySessionAndRedirect(req, res, '/login?error=sso_failed');
    }

    req.logIn(user, { session: true }, (loginErr) => {
      if (loginErr) {
        console.error(`[BFF] Failed to establish login session: ${describeOidcError(loginErr)}`);
        return destroySessionAndRedirect(req, res, '/login?error=sso_failed');
      }

      completeSsoLogin(req, res, user).catch((verifyErr) => {
        console.error(`[BFF] Unexpected SSO callback error: ${describeOidcError(verifyErr)}`);
        if (!res.headersSent) {
          destroySessionAndRedirect(req, res, '/login?error=sso_failed');
        }
      });
    });
  })(req, res, next);
}));

app.get('/auth/logout', withOidc((req, res) => {
  const idToken = req.user && req.user.idToken;
  const postLogoutRedirect = config.oidc.postLogoutRedirectUrl || '/';
  let endSessionUrl = postLogoutRedirect;
  if (oidcMetadata && oidcMetadata.endSessionEndpoint) {
    const endSession = new URL(oidcMetadata.endSessionEndpoint);
    endSession.searchParams.set('post_logout_redirect_uri', postLogoutRedirect);
    if (idToken) endSession.searchParams.set('id_token_hint', idToken);
    endSessionUrl = endSession.toString();
  }

  const finish = () => {
    clearSessionCookie(res);
    res.redirect(302, endSessionUrl);
  };

  req.logout((err) => {
    if (err) console.error('[BFF] Logout error:', err.message);

    if (!req.session) return finish();

    req.session.destroy((destroyErr) => {
      if (destroyErr) console.error('[BFF] Failed to destroy session on logout:', destroyErr.message);
      finish();
    });
  });
}));

// Thin compatibility endpoint; the Angular app uses /api/v1/users/me.
app.get('/auth/user', (req, res) => {
  if (req.isAuthenticated() && req.session && req.session.backendUser) {
    return res.json({ success: true, data: req.session.backendUser, user: req.session.backendUser });
  }
  res.status(401).json({
    success: false,
    error: { code: 'AUTH_REQUIRED', message: 'Unauthenticated' },
  });
});

// ── API proxy (protected) ─────────────────────────────────────────────────────
const apiProxyMiddleware = createProxyMiddleware({
  target: config.backend.url,
  changeOrigin: true,
  // Express strips the mounted `/api` prefix from req.url; restore the original
  // path so `/api/v1/users/me` maps to the backend's `/api/v1/users/me`.
  pathRewrite: (path, req) => req.originalUrl || path,
  on: {
    proxyReq: (proxyReq, req) => {
      // Never forward client-supplied credentials/headers or the BFF cookie.
      proxyReq.removeHeader('authorization');
      proxyReq.removeHeader('cookie');
      proxyReq.removeHeader('x-oidc-access-token');
      const backendToken = req.session && req.session.backendToken;
      if (backendToken) {
        proxyReq.setHeader('Authorization', `Bearer ${backendToken}`);
      }
    },
    error: (err, _req, res) => {
      console.error('[proxy error]', err.message);
      if (res && !res.headersSent && typeof res.status === 'function') {
        res.status(502).json({
          success: false,
          error: { code: 'PROXY_ERROR', message: 'Bad Gateway' },
        });
      } else if (res && typeof res.end === 'function') {
        res.end();
      }
    },
  },
});

app.use('/api', ensureAuthenticated, apiProxyMiddleware);

// Body parsing for BFF-owned routes only. `/api/*` is proxied above while the
// raw request stream is intact so POST/PATCH/PUT bodies reach the backend.
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true, limit: '1mb' }));

// ── SPA: serve Angular static build from server/public/www ───────────────────
const staticDir = path.join(__dirname, config.staticDir);
app.use(express.static(staticDir));
app.use('/', appRouter);

// ── Final error handler ───────────────────────────────────────────────────────
app.use((err, req, res, next) => {
  console.error(`[BFF] Unhandled error on ${req.method} ${req.path}: ${describeOidcError(err)}`);

  if (res.headersSent) return next(err);

  if (req.path === '/auth' || req.path.startsWith('/auth/')) {
    return destroySessionAndRedirect(req, res, '/login?error=sso_failed');
  }

  const errorStatus =
    err && typeof err === 'object'
      ? Number(err.statusCode ?? err.status)
      : Number.NaN;
  if (Number.isInteger(errorStatus) && errorStatus >= 400 && errorStatus < 500) {
    const tooLarge = errorStatus === 413;
    return res.status(errorStatus).json({
      success: false,
      error: {
        code: tooLarge ? 'PAYLOAD_TOO_LARGE' : 'BAD_REQUEST',
        message: tooLarge ? 'Request payload is too large' : 'Malformed request',
      },
    });
  }

  res.status(500).json({
    success: false,
    error: { code: 'INTERNAL_ERROR', message: 'Internal server error' },
  });
});

// ── Start ─────────────────────────────────────────────────────────────────────
function connectRedisWithTimeout() {
  return new Promise((resolve, reject) => {
    let settled = false;

    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      reject(new Error(`connection timed out after ${REDIS_CONNECT_TIMEOUT_MS}ms`));
    }, REDIS_CONNECT_TIMEOUT_MS);

    redisClient.connect().then(
      () => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        resolve();
      },
      (err) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        reject(err);
      },
    );
  });
}

async function start() {
  if (USE_MEMORY_STORE) {
    console.log('[BFF] NODE_ENV=local — using in-memory session store (Redis disabled)');
  } else {
    try {
      await connectRedisWithTimeout();
      console.log(`[BFF] Redis connected: ${SANITIZED_REDIS_URL}`);
    } catch (err) {
      const reason = err && err.message ? err.message : 'unknown error';
      console.error(`[BFF] Failed to connect to Redis at ${SANITIZED_REDIS_URL}: ${reason}`);
      process.exit(1);
    }
  }

  app.listen(PORT, () => {
    console.log(`[BFF] listening on port ${PORT} (${NODE_ENV})`);
    console.log(`[BFF] serving static files from: ${staticDir}`);
  });
}

start();
