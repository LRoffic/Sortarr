import { json } from '@sveltejs/kit';
import { SESSION_COOKIE, revokeSessionToken } from '$lib/auth.server.js';

export async function POST({ cookies }) {
  const token = cookies.get(SESSION_COOKIE);
  if (token) {
    revokeSessionToken(token);
  }
  cookies.delete(SESSION_COOKIE, { path: '/' });
  return json({ ok: true });
}
