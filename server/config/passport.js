'use strict';

const OidcStrategy = require('passport-openidconnect');
const config = require('./config');

function decodeIdTokenClaims(idToken) {
  try {
    const payload = idToken.split('.')[1];
    if (!payload) return null;
    return JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
  } catch {
    return null;
  }
}

module.exports = (passport) => {
  const { issuerUrl, clientId, clientSecret, callbackUrl } = config.oidc;
  const issuerBase = issuerUrl.replace(/\/$/, '');
  const issuer = `${issuerBase}/`;

  passport.use(
    new OidcStrategy(
      {
        issuer,
        authorizationURL: `${issuerBase}/authorize/`,
        tokenURL:         `${issuerBase}/token/`,
        userInfoURL:      `${issuerBase}/userinfo/`,
        clientID:         clientId,
        clientSecret:     clientSecret,
        callbackURL:      callbackUrl,
        scope:            'openid profile email',
        // Identity claims are already present in the ID token; skip the extra
        // userinfo request and hand the raw idToken to the verify callback.
        skipUserProfile:  true,
      },
      // Arity 8 → passport-openidconnect passes
      // (issuer, profile, context, idToken, accessToken, refreshToken, params, done).
      (issuer, profile, _context, idToken, _accessToken, _refreshToken, _params, done) => {
        if (!idToken) {
          return done(null, false, { message: 'Missing ID token' });
        }

        const claims = decodeIdTokenClaims(idToken);
        const user = {
          idToken,
          profile,
          claims: claims
            ? {
                sub: claims.sub,
                email: claims.email,
                name: claims.name,
                preferred_username: claims.preferred_username,
              }
            : null,
        };

        return done(null, user);
      },
    ),
  );

  passport.serializeUser((user, done) => done(null, user));
  passport.deserializeUser((user, done) => done(null, user));
};
