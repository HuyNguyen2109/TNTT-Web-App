// Playwright config for the full SSO E2E flow:
// browser -> BFF (Redis session) -> backend (OIDC ID token verification + JWT)
// plus a local mock OIDC provider for deterministic runs.
// Dedicated ports (3100/4100/4110) keep E2E isolated from local dev servers
// that may be running on 3000/4000.
const path = require('node:path');
const { defineConfig, devices } = require('@playwright/test');

const rootDir = path.resolve(__dirname, '..');
const backendDir = process.env.TNTT_BACKEND_DIR || path.resolve(rootDir, '..', 'TNTT-Backend');
const reuseExistingServer = false;

const MOCK_IDP_PORT = 4110;
const MOCK_IDP_ISSUER = `http://127.0.0.1:${MOCK_IDP_PORT}/application/o/tntt/`;
const BACKEND_PORT = 4100;
const BFF_PORT = 3100;

const backendEnv = {
  NODE_ENV: 'test',
  PORT: String(BACKEND_PORT),
  LOG_LEVEL: 'warn',
  APP_NAME: 'tntt',
  CORS_ORIGIN: '*',
  DATABASE_URL: process.env.E2E_DATABASE_URL || 'postgresql://tntt:tntt_password@localhost:5432/tntt',
  REDIS_URL: process.env.E2E_BACKEND_REDIS_URL || 'redis://127.0.0.1:6379/0',
  JWT_SECRET: 'e2e-jwt-secret-at-least-32-characters-long',
  JWT_TTL_SECONDS: '3600',
  OIDC_ISSUER_URL: MOCK_IDP_ISSUER,
  OIDC_CLIENT_ID: 'tntt-web',
  // Empty value makes the backend use OIDC discovery for jwks_uri.
  OIDC_JWKS_URI: '',
};

module.exports = defineConfig({
  testDir: __dirname,
  testMatch: '*.spec.js',
  fullyParallel: false,
  workers: 1,
  timeout: 45_000,
  expect: { timeout: 10_000 },
  reporter: [['list']],
  use: {
    baseURL: `http://127.0.0.1:${BFF_PORT}`,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
  webServer: [
    {
      command: 'node e2e/mock-idp.mjs',
      cwd: rootDir,
      env: {
        ...process.env,
        MOCK_IDP_PORT: String(MOCK_IDP_PORT),
        MOCK_IDP_ISSUER,
      },
      url: `http://127.0.0.1:${MOCK_IDP_PORT}/health`,
      reuseExistingServer,
      timeout: 30_000,
    },
    {
      command: './node_modules/.bin/tsx src/server.ts',
      cwd: backendDir,
      env: backendEnv,
      url: `http://127.0.0.1:${BACKEND_PORT}/health`,
      reuseExistingServer,
      timeout: 60_000,
    },
    {
      command: 'node server/app.js',
      cwd: rootDir,
      env: { ...process.env, NODE_ENV: 'test' },
      url: `http://127.0.0.1:${BFF_PORT}/login`,
      reuseExistingServer,
      timeout: 30_000,
    },
  ],
});
