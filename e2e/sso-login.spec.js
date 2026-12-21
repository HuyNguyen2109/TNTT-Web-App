const path = require('node:path');
const { createRequire } = require('node:module');
const { test, expect } = require('@playwright/test');

const serverRequire = createRequire(path.resolve(__dirname, '..', 'server', 'package.json'));
const { createClient } = serverRequire('redis');

const BACKEND_URL = 'http://127.0.0.1:4000';
const IDP_ORIGIN = 'http://127.0.0.1:4010';
const SESSION_PREFIX = 'tntt:bff:sess:';
const EXISTING_EMAIL = 'giao.ly@example.com';
const UNKNOWN_EMAIL = 'unknown.user@example.com';
const TEST_USER = {
  username: 'giao.ly',
  password: 'Password123!',
  fullname: 'Maria Giao Ly',
  holyname: 'Maria',
  email: EXISTING_EMAIL,
  phone_number: '0901234567',
};

let redis;

async function sessionKeys() {
  return (await redis.keys(`${SESSION_PREFIX}*`)).sort();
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
  redis = createClient({ url: 'redis://127.0.0.1:6379' });
  await redis.connect();

  const register = await request.post(`${BACKEND_URL}/api/v1/users/register`, { data: TEST_USER });
  expect([201, 409]).toContain(register.status());

  const login = await request.post(`${BACKEND_URL}/api/v1/users/login`, {
    data: { username: TEST_USER.username, password: TEST_USER.password },
  });
  expect(login.status()).toBe(200);
});

test.afterAll(async () => {
  if (redis) await redis.quit();
});

test('unauthenticated /dashboard redirects to /login with a single SSO button', async ({ page }, testInfo) => {
  const response = await page.goto('/dashboard');
  expect(response.ok()).toBeTruthy();
  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByRole('heading', { name: 'Chào mừng đến với Xứ Đoàn!' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Đăng nhập với SSO' })).toBeVisible();
  await expect(page.locator('.auth-card button')).toHaveCount(1);
  await expect(page.locator('.auth-card input')).toHaveCount(0);
  await page.screenshot({ path: testInfo.outputPath('login-page.png'), fullPage: true });
});

test('SSO login for an existing user reaches /dashboard, stores session in Redis and injects Authorization to backend', async ({ page, context }) => {
  const keysBefore = await sessionKeys();

  await loginThroughIdp(page, EXISTING_EMAIL);
  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(page.locator('.layout-topbar-username')).toHaveText('Maria Giao Ly');

  // HttpOnly cookie belongs to the BFF session; JS cannot read it.
  const cookies = await context.cookies('http://127.0.0.1:3000');
  const sid = cookies.find((cookie) => cookie.name === 'connect.sid');
  expect(sid).toBeTruthy();
  expect(sid.httpOnly).toBe(true);
  expect(sid.value.length).toBeGreaterThan(0);
  expect(await page.evaluate(() => document.cookie)).not.toContain('connect.sid');

  // New Redis session key exists and holds a backend token.
  const keysAfter = await sessionKeys();
  const newKeys = keysAfter.filter((key) => !keysBefore.includes(key));
  expect(newKeys.length).toBeGreaterThan(0);
  const sessionValues = await Promise.all(newKeys.map((key) => redis.get(key)));
  expect(sessionValues.some((value) => value && value.includes('"backendToken"'))).toBe(true);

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

test('SSO login for an unknown user goes to /access-denied and grants no session', async ({ page, context }) => {
  const keysBefore = await sessionKeys();

  await loginThroughIdp(page, UNKNOWN_EMAIL);
  await expect(page).toHaveURL(/\/access-denied$/);
  await expect(page.getByRole('heading', { name: 'Truy cập bị từ chối' })).toBeVisible();
  await expect(page.getByText('Tài khoản của bạn chưa được cấp quyền truy cập vào hệ thống.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Quay lại đăng nhập' })).toBeVisible();

  const cookies = await context.cookies('http://127.0.0.1:3000');
  expect(cookies.some((cookie) => cookie.name === 'connect.sid' && cookie.value)).toBe(false);

  const meStatus = await page.evaluate(async () => (await fetch('/api/v1/users/me')).status);
  expect(meStatus).toBe(401);

  await page.getByRole('button', { name: 'Quay lại đăng nhập' }).click();
  await expect(page).toHaveURL(/\/login$/);
  await page.goto('/dashboard');
  await expect(page).toHaveURL(/\/login$/);

  await expect.poll(async () => sessionKeys()).toEqual(keysBefore);
});

test('logout clears the Redis session and blocks protected routes', async ({ page, context }) => {
  const keysBefore = await sessionKeys();

  await loginThroughIdp(page, EXISTING_EMAIL);
  await expect(page).toHaveURL(/\/dashboard$/);

  const newKeys = (await sessionKeys()).filter((key) => !keysBefore.includes(key));
  expect(newKeys.length).toBeGreaterThan(0);

  await page.getByRole('button', { name: 'Đăng xuất' }).click();
  await expect(page).toHaveURL(/\/login$/);

  for (const key of newKeys) {
    await expect.poll(async () => redis.get(key)).toBeNull();
  }
  const cookies = await context.cookies('http://127.0.0.1:3000');
  expect(cookies.some((cookie) => cookie.name === 'connect.sid' && cookie.value)).toBe(false);

  await page.goto('/dashboard');
  await expect(page).toHaveURL(/\/login$/);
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

  const ssoMissing = await request.post(`${BACKEND_URL}/api/v1/auth/sso/verify`);
  expect(ssoMissing.status()).toBe(401);
  expect((await ssoMissing.json()).error.code).toBe('INVALID_SSO_TOKEN');

  const ssoInvalid = await request.post(`${BACKEND_URL}/api/v1/auth/sso/verify`, {
    headers: { Authorization: 'Bearer not-a-jwt' },
  });
  expect(ssoInvalid.status()).toBe(401);
});
