import {
  type VercelReq,
  type VercelRes,
  BRIDGE_COOKIE_NAME,
  SESSION_COOKIE_NAME,
  STATE_COOKIE_NAME,
  createBridgeCookieValue,
  createSessionCookieValue,
  formatCookie,
  getAuth0ClientId,
  getAuth0ClientSecret,
  getAuth0Domain,
  getHeader,
  getQuery,
  getRedirectUri,
  isAdminEmailAddress,
  parseCookies,
  renderOAuthCallbackHtml,
  setCookies,
  verifyAuth0IdToken,
  verifySealedOAuthState,
} from './_lib';

export default async function handler(req: VercelReq, res: VercelRes) {
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');

  const clearStateCookie = formatCookie(STATE_COOKIE_NAME, '', {
    path: '/auth/callback',
    maxAge: 0,
  });

  if (req.method !== 'GET') {
    setCookies(res, [clearStateCookie]);
    res.status(405).send(renderOAuthCallbackHtml(false, 'Method not allowed'));
    return;
  }

  const error = getQuery(req, 'error');
  const errorDesc = getQuery(req, 'error_description');
  const code = getQuery(req, 'code');
  const state = getQuery(req, 'state');
  const cookies = parseCookies(getHeader(req, 'cookie'));
  const stateCookie = cookies[STATE_COOKIE_NAME];

  const stateEntry = verifySealedOAuthState(state, stateCookie);
  if (error || !code || !stateEntry) {
    setCookies(res, [clearStateCookie]);
    res
      .status(400)
      .send(renderOAuthCallbackHtml(false, errorDesc || error || 'Invalid or expired sign-in state'));
    return;
  }

  const domain = getAuth0Domain();
  const clientId = getAuth0ClientId();
  const clientSecret = getAuth0ClientSecret();
  if (!domain || !clientId || !clientSecret) {
    setCookies(res, [clearStateCookie]);
    res.status(500).send(renderOAuthCallbackHtml(false, 'Auth0 server configuration is incomplete.'));
    return;
  }

  try {
    const tokenResp = await fetch(`https://${domain}/oauth/token`, {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams({
        grant_type: 'authorization_code',
        client_id: clientId,
        client_secret: clientSecret,
        code,
        code_verifier: stateEntry.codeVerifier,
        redirect_uri: getRedirectUri(req),
      }),
    });

    const tokenData = (await tokenResp.json()) as {
      access_token?: string;
      id_token?: string;
      error?: string;
      error_description?: string;
    };

    if (!tokenResp.ok || !tokenData.id_token || !tokenData.access_token) {
      throw new Error(tokenData.error_description || tokenData.error || 'Token exchange failed');
    }

    const claims = await verifyAuth0IdToken(
      tokenData.id_token,
      domain,
      clientId,
      stateEntry.oidcNonce
    );

    let email = (claims.email || '').trim().toLowerCase();
    let emailVerified = Boolean(claims.email_verified);
    let displayName = (claims.name || claims.nickname || '').trim();
    let picture = claims.picture;

    if (!email) {
      const userInfoResp = await fetch(`https://${domain}/userinfo`, {
        headers: { Authorization: `Bearer ${tokenData.access_token}` },
      });
      if (userInfoResp.ok) {
        const info = (await userInfoResp.json()) as {
          email?: string;
          email_verified?: boolean;
          name?: string;
          nickname?: string;
          picture?: string;
        };
        email = (info.email || '').trim().toLowerCase();
        emailVerified = Boolean(info.email_verified);
        if (!displayName) displayName = (info.name || info.nickname || '').trim();
        if (!picture) picture = info.picture;
      }
    }

    if (!email) {
      throw new Error('Auth0 did not return an email address for this account.');
    }

    const userProfile = {
      uid: claims.sub,
      email,
      emailVerified,
      displayName: displayName || email.split('@')[0] || 'Customer',
      picture,
      isAdmin: isAdminEmailAddress(email, emailVerified),
    };

    const cookiesToSet = [
      clearStateCookie,
      formatCookie(SESSION_COOKIE_NAME, createSessionCookieValue(userProfile), {
        path: '/',
        maxAge: 7 * 24 * 60 * 60,
      }),
    ];

    const bridgeVal = createBridgeCookieValue(tokenData.id_token);
    if (bridgeVal) {
      cookiesToSet.push(
        formatCookie(BRIDGE_COOKIE_NAME, bridgeVal, {
          path: '/api/auth/firebase-bridge',
          maxAge: 7 * 24 * 60 * 60,
        })
      );
    }

    setCookies(res, cookiesToSet);
    res.status(200).send(renderOAuthCallbackHtml(true));
  } catch (err) {
    console.error('Auth0 Vercel callback error:', err instanceof Error ? err.message : err);
    setCookies(res, [clearStateCookie]);
    res.status(500).send(renderOAuthCallbackHtml(false, 'Could not complete Auth0 sign-in.'));
  }
}
