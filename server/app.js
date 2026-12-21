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
const appRouter = require('./routes/appRoute');

const app = express();
const PORT = config.port || 3000;
const NODE_ENV = process.env.NODE_ENV || 'dev';
const BYPASS_AUTH = process.env.BYPASS_AUTH === 'true' || !!config.bypassAuth;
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

const DEV_USER = {
  id: 1,
  username: 'dev',
  email: 'dev@local',
  holyname: 'Gioan Baotixita',
  fullname: 'Dev User (bypass)',
  phone_number: '0901234567',
  birthday: '1995-01-01',
  holy_birthday: '2007-06-24',
  type: 'admin',
  class: null,
  avatar: '',
  avatarMimeType: '',
  avatarLocation: '',
  notifications: [],
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
};

if (BYPASS_AUTH) {
  console.warn('[BFF] ⚠️  AUTH BYPASS ENABLED — do not use in production');
}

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

// ── Body parsing ──────────────────────────────────────────────────────────────
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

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

// ── Passport (skipped when bypassAuth is true) ────────────────────────────────
if (!BYPASS_AUTH) {
  app.use(passport.initialize());
  app.use(passport.session());
  require('./config/passport')(passport);
}

// ── Auth guard (inlined) ──────────────────────────────────────────────────────
const ensureAuthenticated = BYPASS_AUTH
  ? (_req, _res, next) => next()
  : (req, res, next) => {
      if (req.isAuthenticated() && req.session && req.session.backendToken) return next();
      res.status(401).json({
        success: false,
        error: { code: 'AUTH_REQUIRED', message: 'Unauthenticated' },
      });
    };

// ── Stub API (when bypassAuth is enabled and no backend is running) ───────────
if (BYPASS_AUTH) {
  app.use('/api', (req, res, next) => {
    if (req.method === 'OPTIONS') return next();
    console.warn(`[stub] ${req.method} ${req.path}`);
    next();
  });

  app.get('/api/v1/users/me', (_req, res) => res.json({ success: true, data: DEV_USER }));

  // Fund entries (used by both dashboard and funds list pages)
  app.get('/api/childrenFund', (_req, res) => res.json([
    { date: '2026-06-15', amount: 5000000, note: 'Đóng góp đầu năm', type: 'income' },
    { date: '2026-06-20', amount: 2000000, note: 'Mua sách giáo lý', type: 'expense' },
    { date: '2026-06-25', amount: 3000000, note: 'Ủng hộ', type: 'income' },
    { date: '2026-06-28', amount: 1500000, note: 'Văn phòng phẩm', type: 'expense' },
    { date: '2026-06-29', amount: 1000000, note: 'Quỹ học bổng', type: 'income' },
  ]));
  app.get('/api/internalFund', (_req, res) => res.json([
    { date: '2026-06-10', amount: 3000000, note: 'Thu quỹ tháng 6', type: 'income' },
    { date: '2026-06-18', amount: 1500000, note: 'Chi phí sinh hoạt', type: 'expense' },
    { date: '2026-06-22', amount: 2000000, note: 'Đóng góp từ thiện', type: 'income' },
    { date: '2026-06-27', amount: 1000000, note: 'Sửa chữa CSVC', type: 'expense' },
    { date: '2026-06-29', amount: 1500000, note: 'Đóng góp', type: 'income' },
  ]));
  app.get('/api/user/all',      (_req, res) => res.json([
    { holyName: 'Gioan Baotixita', firstName: 'Nguyễn', lastName: 'Văn A', phone: '0901234567', email: 'vana@example.com' },
    { holyName: 'Maria',           firstName: 'Trần',   lastName: 'Thị B', phone: '0901234568', email: 'thib@example.com' },
  ]));
  app.get('/api/children/count', (_req, res) => res.json({ count: 42 }));
  app.get('/api/children/all/:page', (_req, res) => res.json([
    { holyName: 'Phêrô', firstName: 'Lê', lastName: 'Văn C', birthday: '2015-03-15', classID: 'Lớp 1A', active: true },
    { holyName: 'Anna',   firstName: 'Phạm', lastName: 'Thị D', birthday: '2016-07-22', classID: 'Lớp 2B', active: true },
    { holyName: 'Phaolô', firstName: 'Đỗ', lastName: 'Văn E', birthday: '2014-11-08', classID: 'Lớp 3C', active: false },
  ]));
  app.get('/api/class/all',        (_req, res) => res.json([]));
  app.get('/api/event/all',        (_req, res) => res.json([]));
  app.get('/api/document/all',     (_req, res) => res.json([]));
  // Funds detail (stubbed above as summary totals)
}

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

const verifySsoToken = async (idToken) => {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10000);

  try {
    const response = await fetch(
      `${config.backend.url.replace(/\/$/, '')}/api/v1/auth/sso/verify`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${idToken}`,
          Accept: 'application/json',
        },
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
    result = await verifySsoToken(idToken);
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

if (BYPASS_AUTH) {
  // When IdP is unavailable: stub all auth endpoints so Angular keeps working.
  app.get('/auth/login',    (_req, res) => res.redirect('/'));
  app.get('/auth/callback', (_req, res) => res.redirect('/'));
  app.get('/auth/logout',   (_req, res) => res.redirect('/login'));
  app.get('/auth/user',     (_req, res) => res.json({ success: true, data: DEV_USER, user: DEV_USER }));
} else {
  app.get('/auth/login', passport.authenticate('openidconnect'));

  app.get('/auth/callback', (req, res, next) => {
    passport.authenticate('openidconnect', (err, user, info) => {
      if (err) {
        console.warn(`[BFF] OIDC callback error: ${describeOidcError(err)}`);
        return destroySessionAndRedirect(req, res, '/login?error=sso_failed');
      }

      if (!user) {
        const reason = info && info.message ? String(info.message).slice(0, 120) : 'authentication failed';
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
  });

  app.get('/auth/logout', (req, res) => {
    const idToken = req.user && req.user.idToken;
    const issuer = config.oidc.issuerUrl.replace(/\/$/, '');
    const postLogoutUri = encodeURIComponent(config.oidc.postLogoutRedirectUrl || '/');
    let endSessionUrl = `${issuer}/end-session/?post_logout_redirect_uri=${postLogoutUri}`;
    if (idToken) endSessionUrl += `&id_token_hint=${encodeURIComponent(idToken)}`;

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
  });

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
}

// ── API proxy (protected) ─────────────────────────────────────────────────────
const apiProxyMiddleware = createProxyMiddleware({
  target: config.backend.url,
  changeOrigin: true,
  // Express strips the mounted `/api` prefix from req.url; restore the original
  // path so `/api/v1/users/me` maps to the backend's `/api/v1/users/me`.
  pathRewrite: (path, req) => req.originalUrl || path,
  on: {
    proxyReq: (proxyReq, req) => {
      // Never forward a browser-supplied Authorization header or the BFF cookie.
      proxyReq.removeHeader('authorization');
      proxyReq.removeHeader('cookie');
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
