import { json } from '@sveltejs/kit';
import { testArrConnection } from '$lib/arr.server.js';

export async function POST({ request, locals }) {
  if (!locals.user) {
    return json({ ok: false, error: 'Non authentifié' }, { status: 401 });
  }
  try {
    const { url, apiKey, type } = await request.json();
    const result = await testArrConnection(url, apiKey, type === 'sonarr' ? 'sonarr' : 'radarr');
    return json(result);
  } catch (e) {
    return json({ ok: false, error: e.message }, { status: 400 });
  }
}
