import {
  type VercelReq,
  type VercelRes,
  STATE_COOKIE_NAME,
  appendSetCookie,
  createSealedOAuthState,
  formatCookie,
  getAuth0ClientId,
  getAuth0ClientSecret,
  getAuth0Domain,
  getRedirectUri,
} from './_lib';

export default function handler(req: VercelReq, res: VercelRes) {
  if (req.method !== 'GET') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  const domain = getAuth0Domain();
  const clientId = getAuth0ClientId();
  if (!domain || !clientId || !getAuth0ClientSecret()) {
    res.status(503).json({
      error:
        'Auth0 is not configured yet on this deployment. Add AUTH0_DOMAIN, AUTH0_CLIENT_ID, and AUTH0_CLIENT_SECRET in your hosting environment variables.',
    });
    return;
  }

  const { state, cookieValue, codeChallenge, oidcNonce } = createSealedOAuthState();
  appendSetCookie(
    res,
    formatCookie(STATE_COOKIE_NAME, cookieValue, {
      path: '/auth/callback',
      maxAge: 600,
    })
  );

  const params = new URLSearchParams({
    response_type: 'code',
    client_id: clientId,
    redirect_uri: getRedirectUri(req),
    scope: 'openid profile email',
    state,
    nonce: oidcNonce,
    code_challenge: codeChallenge,
    code_challenge_method: 'S256',
    prompt: 'login',
  });

  res.setHeader('Cache-Control', 'no-store');
  res.status(200).json({ url: `https://${domain}/authorize?${params.toString()}` });
}
