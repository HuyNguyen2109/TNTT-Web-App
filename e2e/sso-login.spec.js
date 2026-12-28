const path = require('node:path');
const { createRequire } = require('node:module');
const { test, expect } = require('@playwright/test');

const serverRequire = createRequire(path.resolve(__dirname, '..', 'server', 'package.json'));
const { createClient } = serverRequire('redis');

const backendDir = process.env.TNTT_BACKEND_DIR || path.resolve(__dirname, '..', '..', 'TNTT-Backend');
const backendRequire = createRequire(path.resolve(backendDir, 'package.json'));
const { Client } = backendRequire('pg');

const BACKEND_URL = 'http://127.0.0.1:4100';
const BFF_ORIGIN = 'http://127.0.0.1:3100';
const IDP_ORIGIN = 'http://127.0.0.1:4110';
const DATABASE_URL = process.env.E2E_DATABASE_URL || 'postgresql://tntt:tntt_password@localhost:5432/tntt';
const SESSION_PREFIX = 'tntt:bff:sess:';
const EXISTING_EMAIL = 'giao.ly@example.com';
const UNKNOWN_EMAIL = 'unknown.user@example.com';
const UNVERIFIED_EMAIL = 'unverified.user@example.com';
const USERINFO_EMAIL = 'userinfo.user@example.com';
const PROXY_WRITE_EMAIL = 'proxy.user@example.com';
const TEST_USER = {
  username: 'giao.ly',
  password: 'Password123!',
  fullname: 'Maria Giao Ly',
  holyname: 'Maria',
  email: EXISTING_EMAIL,
  phone_number: '0901234567',
};
const USERINFO_EMAIL_USER = {
  username: 'userinfo.user',
  password: 'Password123!',
  fullname: 'Userinfo User',
  holyname: 'Anna',
  email: USERINFO_EMAIL,
  phone_number: '0901234569',
};
const PROXY_WRITE_USER = {
  username: 'proxy.user',
  password: 'Password123!',
  fullname: 'Proxy User',
  holyname: 'Phaolô',
  email: PROXY_WRITE_EMAIL,
  phone_number: '0901234570',
};
const UNVERIFIED_EMAIL_USER = {
  username: 'unverified.user',
  password: 'Password123!',
  fullname: 'Unverified User',
  holyname: 'Phaolô',
  email: UNVERIFIED_EMAIL,
  phone_number: '0901234568',
};

let redis;
let cacheRedis;
let db;

async function sessionKeys() {
  return (await redis.keys(`${SESSION_PREFIX}*`)).sort();
}

async function clearTestSessions() {
  const keys = await sessionKeys();
  for (const key of keys) {
    await redis.del(key);
  }
}

async function loginThroughIdp(page, email) {
  await page.goto('/dashboard');
  await expect(page).toHaveURL(/\/login$/);
  await page.getByRole('button', { name: 'Đăng nhập với SSO' }).click();
  await page.waitForURL(new RegExp(`^${IDP_ORIGIN}/application/o/tntt/authorize/`));
  await expect(page.locator('input[name="email"]')).toBeVisible();
  await page.locator('input[name="email"]').fill(email);
  await page.getByRole('button', { name: 'Đăng nhập' }).click();
}

test.beforeAll(async ({ request }) => {
  // Test sessions live in Redis DB 1 (config.test.json), isolated from DB 0.
  redis = createClient({ url: 'redis://127.0.0.1:6379/1' });
  await redis.connect();
  await clearTestSessions();

  // Backend user profile cache lives in Redis DB 0; clear it after direct DB
  // fixture resets so a cache entry from a previous E2E run cannot mask them.
  cacheRedis = createClient({ url: 'redis://127.0.0.1:6379/0' });
  await cacheRedis.connect();

  db = new Client({ connectionString: DATABASE_URL });
  await db.connect();

  const register = await request.post(`${BACKEND_URL}/api/v1/users/register`, { data: TEST_USER });
  expect([201, 409]).toContain(register.status());

  const registerUserInfo = await request.post(`${BACKEND_URL}/api/v1/users/register`, {
    data: USERINFO_EMAIL_USER,
  });
  expect([201, 409]).toContain(registerUserInfo.status());

  const registerProxyWrite = await request.post(`${BACKEND_URL}/api/v1/users/register`, {
    data: PROXY_WRITE_USER,
  });
  expect([201, 409]).toContain(registerProxyWrite.status());

  const registerUnverified = await request.post(`${BACKEND_URL}/api/v1/users/register`, {
    data: UNVERIFIED_EMAIL_USER,
  });
  expect([201, 409]).toContain(registerUnverified.status());

  // Migration 0003: first-time SSO email linking is only allowed for verified
  // accounts. Reset fixtures so every run exercises first-time linking for
  // giao.ly / userinfo.user / proxy.user and rejection for unverified.user.
  await db.query(
    'UPDATE users SET sso_link_verified = true, sso_subject = NULL WHERE username = ANY($1::text[])',
    [[TEST_USER.username, USERINFO_EMAIL_USER.username, PROXY_WRITE_USER.username]],
  );
  await db.query(
    'UPDATE users SET fullname = $1 WHERE username = $2',
    [PROXY_WRITE_USER.fullname, PROXY_WRITE_USER.username],
  );
  await db.query(
    'UPDATE users SET sso_link_verified = false, sso_subject = NULL WHERE username = $1',
    [UNVERIFIED_EMAIL_USER.username],
  );

  const cacheKeys = await cacheRedis.keys('tntt:user:*');
  if (cacheKeys.length > 0) {
    await cacheRedis.del(cacheKeys);
  }

  const login = await request.post(`${BACKEND_URL}/api/v1/users/login`, {
    data: { username: TEST_USER.username, password: TEST_USER.password },
  });
  expect(login.status()).toBe(200);
});

test.afterEach(async () => {
  if (redis) await clearTestSessions();
});

test.afterAll(async () => {
  if (redis) {
    await clearTestSessions();
    await redis.quit();
  }
  if (cacheRedis) await cacheRedis.quit();
  if (db) await db.end();
});

test('unauthenticated /dashboard redirects to /login with a single SSO button and no shell topbar', async ({ page }, testInfo) => {
  const response = await page.goto('/dashboard');
  expect(response.ok()).toBeTruthy();
  await expect(page).toHaveURL(/\/login$/);

  // The login route renders the bare SSO card outside the app shell: no
  // topbar, no header Login/Logout buttons, no avatar.
  await expect(page.locator('.layout-topbar')).toHaveCount(0);

  await expect(page.getByRole('heading', { name: 'Chào mừng đến với Xứ Đoàn!' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Đăng nhập với SSO' })).toBeVisible();
  await expect(page.locator('.auth-card button')).toHaveCount(1);
  await expect(page.locator('.auth-card input')).toHaveCount(0);
  await page.screenshot({ path: testInfo.outputPath('login-page.png'), fullPage: true });

  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.getByRole('button', { name: 'Đăng nhập với SSO' })).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath('login-page-mobile.png'), fullPage: true });
});

test('SSO login for an existing user reaches /dashboard, stores session in Redis and injects Authorization to backend', async ({ page, context }, testInfo) => {
  const keysBefore = await sessionKeys();

  await loginThroughIdp(page, EXISTING_EMAIL);
  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(page.locator('.layout-topbar .p-avatar')).toBeVisible();
  await expect(page.locator('.layout-topbar-username')).toHaveText('Maria Giao Ly');
  // Logout lives in the user dropdown, not a standalone header button.
  const userPill = page.locator('.layout-topbar-user');
  await expect(userPill).toBeVisible();
  await expect(userPill.locator('.layout-topbar-user-chevron')).toBeVisible();
  await expect(page.locator('.layout-topbar-notification')).toBeVisible();
  await expect(page.locator('.layout-topbar').getByRole('button', { name: 'Đăng nhập', exact: true })).toHaveCount(0);
  await page.screenshot({ path: testInfo.outputPath('signed-in-header.png'), fullPage: true });

  // HttpOnly cookie belongs to the BFF session; JS cannot read it.
  const cookies = await context.cookies(BFF_ORIGIN);
  const sid = cookies.find((cookie) => cookie.name === 'connect.sid');
  expect(sid).toBeTruthy();
  expect(sid.httpOnly).toBe(true);
  expect(sid.sameSite).toBe('Lax');
  expect(sid.path).toBe('/');
  expect(sid.value.length).toBeGreaterThan(0);
  expect(await page.evaluate(() => document.cookie)).not.toContain('connect.sid');

  // New Redis session key exists and holds a backend token.
  const keysAfter = await sessionKeys();
  const newKeys = keysAfter.filter((key) => !keysBefore.includes(key));
  expect(newKeys.length).toBeGreaterThan(0);
  const sessionValues = await Promise.all(newKeys.map((key) => redis.get(key)));
  expect(sessionValues.some((value) => value && value.includes('"backendToken"'))).toBe(true);
  expect(sessionValues.some((value) => value && value.includes('"accessToken"'))).toBe(false);

  // Same-origin API request through the BFF proxy returns the current user,
  // even if the browser tries to supply a forged Authorization header.
  const me = await page.evaluate(async () => {
    const res = await fetch('/api/v1/users/me', {
      headers: { Authorization: 'Bearer client-forged-token' },
    });
    return { status: res.status, body: await res.json() };
  });
  expect(me.status).toBe(200);
  expect(me.body.success).toBe(true);
  expect(me.body.data.email).toBe(EXISTING_EMAIL);
  expect(me.body.data.fullname).toBe('Maria Giao Ly');
});

test('SSO login for an ID token without email claims falls back to userinfo and links the account', async ({ page }) => {
  await loginThroughIdp(page, USERINFO_EMAIL);
  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(page.locator('.layout-topbar-username')).toHaveText('Userinfo User');

  const result = await db.query(
    'SELECT sso_subject FROM users WHERE username = $1',
    [USERINFO_EMAIL_USER.username],
  );
  expect(result.rows).toHaveLength(1);
  expect(result.rows[0].sso_subject).toBe(`mock-idp|${USERINFO_EMAIL}`);
});

test('authenticated JSON PATCH through BFF proxy forwards body and strips client headers', async ({ page }) => {
  await loginThroughIdp(page, PROXY_WRITE_EMAIL);
  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(page.locator('.layout-topbar-username')).toHaveText('Proxy User');

  const result = await page.evaluate(async () => {
    const meRes = await fetch('/api/v1/users/me');
    const me = await meRes.json();
    const patchRes = await fetch(`/api/v1/users/${me.data.id}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        'X-OIDC-Access-Token': 'client-forged-access-token',
      },
      body: JSON.stringify({ fullname: 'Proxy User Updated' }),
    });
    const patchBody = await patchRes.json();
    const afterRes = await fetch('/api/v1/users/me');
    const afterBody = await afterRes.json();
    return { patchStatus: patchRes.status, patchBody, after: afterBody.data };
  });

  expect(result.patchStatus).toBe(200);
  expect(result.patchBody.success).toBe(true);
  expect(result.patchBody.data.fullname).toBe('Proxy User Updated');
  expect(result.after.fullname).toBe('Proxy User Updated');
});

test('SSO login for an unknown user goes to /access-denied and grants no session', async ({ page, context }) => {
  const keysBefore = await sessionKeys();

  await loginThroughIdp(page, UNKNOWN_EMAIL);
  await expect(page).toHaveURL(/\/access-denied$/);
  await expect(page.locator('.layout-topbar')).toBeVisible();
  await expect(page.locator('.layout-topbar').getByRole('button', { name: 'Đăng nhập', exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Truy cập bị từ chối' })).toBeVisible();
  await expect(page.getByText('Tài khoản của bạn chưa được cấp quyền truy cập vào hệ thống.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Quay lại đăng nhập' })).toBeVisible();

  const cookies = await context.cookies(BFF_ORIGIN);
  expect(cookies.some((cookie) => cookie.name === 'connect.sid' && cookie.value)).toBe(false);

  const meStatus = await page.evaluate(async () => (await fetch('/api/v1/users/me')).status);
  expect(meStatus).toBe(401);

  await page.getByRole('button', { name: 'Quay lại đăng nhập' }).click();
  await expect(page).toHaveURL(/\/login$/);
  await page.goto('/dashboard');
  await expect(page).toHaveURL(/\/login$/);

  await expect.poll(async () => sessionKeys()).toEqual(keysBefore);
});

test('SSO login for an unverified email account goes to /access-denied without linking or session', async ({ page, context }) => {
  const keysBefore = await sessionKeys();

  await loginThroughIdp(page, UNVERIFIED_EMAIL);
  await expect(page).toHaveURL(/\/access-denied$/);
  await expect(page.getByRole('heading', { name: 'Truy cập bị từ chối' })).toBeVisible();

  const cookies = await context.cookies(BFF_ORIGIN);
  expect(cookies.some((cookie) => cookie.name === 'connect.sid' && cookie.value)).toBe(false);

  const meStatus = await page.evaluate(async () => (await fetch('/api/v1/users/me')).status);
  expect(meStatus).toBe(401);

  await expect.poll(async () => sessionKeys()).toEqual(keysBefore);

  const result = await db.query(
    'SELECT sso_subject FROM users WHERE username = $1',
    [UNVERIFIED_EMAIL_USER.username],
  );
  expect(result.rows).toHaveLength(1);
  expect(result.rows[0].sso_subject).toBeNull();
});

test('logout clears the Redis session and blocks protected routes', async ({ page, context }) => {
  const keysBefore = await sessionKeys();

  await loginThroughIdp(page, EXISTING_EMAIL);
  await expect(page).toHaveURL(/\/dashboard$/);

  const newKeys = (await sessionKeys()).filter((key) => !keysBefore.includes(key));
  expect(newKeys.length).toBeGreaterThan(0);

  const endSessionRequestPromise = page.waitForRequest((request) =>
    request.url().includes('/application/o/tntt/end-session'),
  );
  // Logout lives in the topbar user dropdown: click the user pill, then the
  // single "Đăng xuất" menuitem in the p-menu overlay appended to body.
  await page.locator('.layout-topbar-user').click();
  const userMenu = page.locator('.layout-topbar-user-menu');
  await expect(userMenu).toBeVisible();
  await userMenu.getByRole('menuitem', { name: 'Đăng xuất' }).click();
  const endSessionRequest = await endSessionRequestPromise;
  const endSessionUrl = new URL(endSessionRequest.url());
  expect(endSessionUrl.searchParams.get('id_token_hint')).toBeTruthy();
  expect(endSessionUrl.searchParams.get('post_logout_redirect_uri')).toBe(BFF_ORIGIN);
  await expect(page).toHaveURL(/\/login$/);

  // After logout, /login is the bare SSO card outside the shell: no topbar.
  await expect(page.getByRole('button', { name: 'Đăng nhập với SSO' })).toBeVisible();
  await expect(page.locator('.layout-topbar')).toHaveCount(0);

  for (const key of newKeys) {
    await expect.poll(async () => redis.get(key)).toBeNull();
  }
  const cookies = await context.cookies(BFF_ORIGIN);
  expect(cookies.some((cookie) => cookie.name === 'connect.sid' && cookie.value)).toBe(false);

  await page.goto('/dashboard');
  await expect(page).toHaveURL(/\/login$/);
});

test('OIDC callback error redirects to /login with error alert and no stack trace', async ({ page, request }) => {
  const redirect = await request.get('/auth/callback?error=server_error', { maxRedirects: 0 });
  expect(redirect.status()).toBe(302);
  expect(redirect.headers()['location']).toBe('/login?error=sso_failed');

  const response = await page.goto('/auth/callback?error=server_error');
  expect(response.status()).toBe(200);
  await expect(page).toHaveURL(/\/login\?error=sso_failed$/);

  const alert = page.getByRole('alert');
  await expect(alert).toBeVisible();
  await expect(alert).toContainText('Đăng nhập SSO không thành công. Vui lòng thử lại.');
  await expect(page.getByRole('button', { name: 'Đăng nhập với SSO' })).toBeVisible();

  const bodyText = await page.locator('body').innerText();
  expect(bodyText).not.toMatch(/AuthorizationError|TokenError|InternalOAuthError/);
  expect(bodyText).not.toMatch(/\n\s+at\s+\S+:\d+:\d+/);
  expect(bodyText).not.toContain('502 Bad Gateway');
});

test('BFF and backend reject unauthenticated API requests and forged tokens', async ({ request }) => {
  const backendDirect = await request.get(`${BACKEND_URL}/api/v1/users/me`);
  expect(backendDirect.status()).toBe(401);

  const backendForged = await request.get(`${BACKEND_URL}/api/v1/users/me`, {
    headers: { Authorization: 'Bearer forged.token.value' },
  });
  expect(backendForged.status()).toBe(401);

  const bffDirect = await request.get('/api/v1/users/me');
  expect(bffDirect.status()).toBe(401);
  expect((await bffDirect.json()).error.code).toBe('AUTH_REQUIRED');

  const bffForged = await request.get('/api/v1/users/me', {
    headers: { Authorization: 'Bearer forged.token.value' },
  });
  expect(bffForged.status()).toBe(401);

  const unauthPatch = await request.patch('/api/v1/users/1', {
    data: { fullname: 'Should Not Apply' },
  });
  expect(unauthPatch.status()).toBe(401);

  const ssoMissing = await request.post(`${BACKEND_URL}/api/v1/auth/sso/verify`);
  expect(ssoMissing.status()).toBe(401);
  expect((await ssoMissing.json()).error.code).toBe('INVALID_SSO_TOKEN');

  const ssoInvalid = await request.post(`${BACKEND_URL}/api/v1/auth/sso/verify`, {
    headers: { Authorization: 'Bearer not-a-jwt' },
  });
  expect(ssoInvalid.status()).toBe(401);
});
