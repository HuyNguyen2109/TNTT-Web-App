'use strict';

const OidcStrategy = require('passport-openidconnect');
const config = require('./config');

function registerPassportSession(passport) {
  // Persist only the ID token (needed for backend verification during the
  // callback and for logout's id_token_hint); never store the access token in
  // the session. Register these at startup so existing Redis sessions still
  // deserialize before OIDC discovery loads on the first /auth request.
  passport.serializeUser((user, done) => done(null, { idToken: user.idToken }));
  passport.deserializeUser((user, done) => done(null, user));
}

module.exports = (passport, metadata) => {
  if (!metadata || !metadata.issuer || !metadata.authorizationEndpoint || !metadata.tokenEndpoint) {
    throw new Error('OIDC discovery metadata is required to configure Passport');
  }

  const { clientId, clientSecret, callbackUrl } = config.oidc;

  const strategyOptions = {
    issuer: metadata.issuer,
    authorizationURL: metadata.authorizationEndpoint,
    tokenURL: metadata.tokenEndpoint,
    clientID: clientId,
    clientSecret: clientSecret,
    callbackURL: callbackUrl,
    // passport-openidconnect always prepends `openid` itself.
    scope: 'profile email',
    nonce: true,
    // Identity claims are already present in the ID token; skip the extra
    // userinfo request and hand the raw idToken to the verify callback.
    skipUserProfile: true,
  };
  if (metadata.userinfoEndpoint) {
    strategyOptions.userInfoURL = metadata.userinfoEndpoint;
  }

  passport.use(
    new OidcStrategy(
      strategyOptions,
      // Arity 8 → passport-openidconnect passes
      // (issuer, profile, context, idToken, accessToken, refreshToken, params, done).
      (_issuer, _profile, _context, idToken, accessToken, _refreshToken, _params, done) => {
        if (!idToken) {
          return done(null, false, { message: 'Missing ID token' });
        }

        // The ID token is verified by the backend. The access token is passed
        // along for the callback only so the backend can call the discovered
        // userinfo endpoint when the ID token omits profile claims (Zitadel's
        // default when "User Info inside ID Token" is disabled).
        return done(null, { idToken, accessToken });
      },
    ),
  );

  registerPassportSession(passport);
};

module.exports.registerPassportSession = registerPassportSession;
