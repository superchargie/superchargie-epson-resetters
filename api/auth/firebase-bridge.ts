import {
  type VercelReq,
  type VercelRes,
  isAllowedRequestOrigin,
  readBridgeTokenFromRequest,
  readSessionFromRequest,
} from './_lib';

export default function handler(req: VercelReq, res: VercelRes) {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  if (!isAllowedRequestOrigin(req)) {
    res.status(403).json({ error: 'Forbidden origin' });
    return;
  }

  const user = readSessionFromRequest(req);
  const idToken = readBridgeTokenFromRequest(req);
  if (!user || !idToken) {
    res.status(401).json({ error: 'Not authenticated' });
    return;
  }

  res.setHeader('Cache-Control', 'no-store');
  res.status(200).json({
    providerId: 'oidc.auth0',
    idToken,
  });
}
