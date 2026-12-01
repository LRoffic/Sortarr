import { json } from '@sveltejs/kit';
import { testConnection } from '$lib/prowlarr.server.js';
import { isValidHttpUrl } from '$lib/validation.js';

export async function POST({ request, locals }) {
  if (!locals.user) {
    return json({ ok: false, error: 'Non authentifié' }, { status: 401 });
  }
  let body;
  try {
    body = await request.json();
  } catch {
    return json({ ok: false, error: 'Requête JSON invalide' }, { status: 400 });
  }
  const { prowlarrUrl, prowlarrApiKey } = body || {};
  if (!prowlarrUrl || !prowlarrApiKey) {
    return json({ ok: false, error: 'URL et clé API requis' }, { status: 400 });
  }
  const cleanUrl = String(prowlarrUrl).trim().replace(/\/$/, '');
  if (!isValidHttpUrl(cleanUrl)) {
    return json({ ok: false, error: "L'URL Prowlarr doit commencer par http:// ou https://" }, { status: 400 });
  }
  const result = await testConnection(cleanUrl, String(prowlarrApiKey).trim());
  return json(result);
}
