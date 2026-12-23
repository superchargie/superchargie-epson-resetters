import {
  type VercelReq,
  type VercelRes,
  BRIDGE_COOKIE_NAME,
  SESSION_COOKIE_NAME,
  formatCookie,
  isAllowedRequestOrigin,
  setCookies,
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

  setCookies(res, [
    formatCookie(SESSION_COOKIE_NAME, '', { path: '/', maxAge: 0 }),
    formatCookie(BRIDGE_COOKIE_NAME, '', { path: '/api/auth/firebase-bridge', maxAge: 0 }),
  ]);
  res.status(200).json({ ok: true });
}
