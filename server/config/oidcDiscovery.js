'use strict';

const DISCOVERY_TIMEOUT_MS = 8000;

function normalizeIssuer(value) {
  return value.replace(/\/+$/, '');
}

function parseHttpUrl(value, label) {
  let parsed;
  try {
    parsed = new URL(value);
  } catch {
    throw new Error(`OIDC discovery ${label} is not a valid URL`);
  }
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    throw new Error(`OIDC discovery ${label} must use http or https`);
  }
  return parsed.toString();
}

/**
 * Load OIDC provider metadata from `<issuer>/.well-known/openid-configuration`.
 * Endpoints and the exact issuer identifier come from the discovery document,
 * so providers with non-Authentik paths (e.g. Zitadel `/oauth/v2/...`) work.
 */
async function discoverOidc(config) {
  const configuredIssuer = config && config.oidc && config.oidc.issuerUrl;
  if (typeof configuredIssuer !== 'string' || configuredIssuer.trim().length === 0) {
    throw new Error('config.oidc.issuerUrl is required');
  }

  const expectedIssuer = normalizeIssuer(configuredIssuer.trim());
  const discoveryUrl = `${expectedIssuer}/.well-known/openid-configuration`;
  // Validate the discovery URL scheme before fetching.
  parseHttpUrl(discoveryUrl, 'discovery URL');

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), DISCOVERY_TIMEOUT_MS);
  let document;
  try {
    const response = await fetch(discoveryUrl, {
      method: 'GET',
      headers: { accept: 'application/json' },
      signal: controller.signal,
    });
    if (!response.ok) {
      throw new Error(`discovery returned HTTP ${response.status}`);
    }
    document = await response.json();
  } catch (error) {
    const reason = error && error.name === 'AbortError'
      ? `timed out after ${DISCOVERY_TIMEOUT_MS}ms`
      : (error && error.message) || 'request failed';
    throw new Error(`Failed to load OIDC discovery from ${discoveryUrl}: ${reason}`);
  } finally {
    clearTimeout(timer);
  }

  if (typeof document !== 'object' || document === null) {
    throw new Error('OIDC discovery document is not a JSON object');
  }

  const issuer = typeof document.issuer === 'string' ? document.issuer.trim() : '';
  if (!issuer) {
    throw new Error('OIDC discovery document is missing issuer');
  }
  parseHttpUrl(issuer, 'issuer');
  if (normalizeIssuer(issuer) !== expectedIssuer) {
    throw new Error(
      `OIDC discovery issuer mismatch: configured ${configuredIssuer}, discovery returned ${issuer}`,
    );
  }

  if (typeof document.authorization_endpoint !== 'string') {
    throw new Error('OIDC discovery document is missing authorization_endpoint');
  }
  if (typeof document.token_endpoint !== 'string') {
    throw new Error('OIDC discovery document is missing token_endpoint');
  }

  const metadata = {
    issuer,
    authorizationEndpoint: parseHttpUrl(document.authorization_endpoint, 'authorization_endpoint'),
    tokenEndpoint: parseHttpUrl(document.token_endpoint, 'token_endpoint'),
    userinfoEndpoint: undefined,
    endSessionEndpoint: undefined,
    jwksUri: undefined,
  };

  if (document.userinfo_endpoint !== undefined) {
    metadata.userinfoEndpoint = parseHttpUrl(document.userinfo_endpoint, 'userinfo_endpoint');
  }
  if (document.end_session_endpoint !== undefined) {
    metadata.endSessionEndpoint = parseHttpUrl(document.end_session_endpoint, 'end_session_endpoint');
  }
  if (document.jwks_uri !== undefined) {
    metadata.jwksUri = parseHttpUrl(document.jwks_uri, 'jwks_uri');
  }

  return metadata;
}

module.exports = { discoverOidc };
