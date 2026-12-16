import { createAuthenticatedClient, supabase } from '../supabase.js';

export async function requireAuth(req, res, next) {
  const authorization = req.get('authorization') ?? '';
  const match = authorization.match(/^Bearer\s+(\S+)$/i);

  if (!match) {
    return res.status(401).json({ error: 'A valid Bearer access token is required.' });
  }

  const accessToken = match[1];
  const { data, error } = await supabase.auth.getUser(accessToken);

  if (error) {
    if (error.status === 401 || error.status === 403) {
      return res.status(401).json({ error: 'The access token is invalid or expired.' });
    }
    return next(error);
  }

  if (!data.user) {
    return res.status(401).json({ error: 'The access token is invalid or expired.' });
  }

  req.user = data.user;
  req.supabase = createAuthenticatedClient(accessToken);
  return next();
}
