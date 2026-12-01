import { json } from '@sveltejs/kit';
import { runAutoSort } from '$lib/scheduler.server.js';

/** Manual trigger of one auto-sort cycle */
export async function POST({ locals }) {
  if (!locals.user) {
    return json({ ok: false, error: 'Non authentifié' }, { status: 401 });
  }
  const result = await runAutoSort();
  return json(result);
}
