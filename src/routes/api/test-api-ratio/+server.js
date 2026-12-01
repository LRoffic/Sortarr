import { json } from '@sveltejs/kit';
import { testApiRatioConnection } from '$lib/tracker.server.js';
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
  const apiRatioUrl = String(body?.apiRatioUrl ?? '').trim();
  if (!apiRatioUrl) {
    return json({ ok: false, error: 'URL api-ratio requise (ex: http://localhost:8679)' }, { status: 400 });
  }
  if (!isValidHttpUrl(apiRatioUrl)) {
    return json({ ok: false, error: "L'URL api-ratio doit commencer par http:// ou https://" }, { status: 400 });
  }
  const result = await testApiRatioConnection(apiRatioUrl);
  return json(result);
}
