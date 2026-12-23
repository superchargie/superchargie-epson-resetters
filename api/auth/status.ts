import {
  type VercelReq,
  type VercelRes,
  isAuth0Configured,
  readSessionFromRequest,
} from './_lib';

export default function handler(req: VercelReq, res: VercelRes) {
  if (req.method !== 'GET') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  res.setHeader('Cache-Control', 'no-store');
  const user = readSessionFromRequest(req);
  if (!user) {
    res.status(200).json({
      authenticated: false,
      configured: isAuth0Configured(),
      user: null,
    });
    return;
  }

  res.status(200).json({
    authenticated: true,
    configured: isAuth0Configured(),
    user,
  });
}
