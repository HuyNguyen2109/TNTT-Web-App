'use strict';

const OidcStrategy = require('passport-openidconnect');
const config = require('./config');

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
        // passport-openidconnect always prepends `openid` itself.
        scope:            'profile email',
        nonce:            true,
        // Identity claims are already present in the ID token; skip the extra
        // userinfo request and hand the raw idToken to the verify callback.
        skipUserProfile:  true,
      },
      // Arity 8 → passport-openidconnect passes
      // (issuer, profile, context, idToken, accessToken, refreshToken, params, done).
      (_issuer, _profile, _context, idToken, _accessToken, _refreshToken, _params, done) => {
        if (!idToken) {
          return done(null, false, { message: 'Missing ID token' });
        }

        // Keep the session payload minimal: only the ID token is needed for
        // backend verification during the callback and logout's id_token_hint.
        return done(null, { idToken });
      },
    ),
  );

  passport.serializeUser((user, done) => done(null, { idToken: user.idToken }));
  passport.deserializeUser((user, done) => done(null, user));
};
