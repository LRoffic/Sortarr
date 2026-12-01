import { json } from '@sveltejs/kit';
import { getSchedulerStatus } from '$lib/scheduler.server.js';

export async function GET({ locals }) {
  if (!locals.user) {
    return json({ error: 'Non authentifié' }, { status: 401 });
  }
  return json(getSchedulerStatus());
}
