/**
 * SvelteKit server hook — runs once at server startup.
 * Initialises the background auto-sort scheduler and enforces mandatory authentication.
 */
import { redirect, json } from '@sveltejs/kit';
import { restartScheduler } from '$lib/scheduler.server.js';
import { hasUsers, verifySessionToken, SESSION_COOKIE } from '$lib/auth.server.js';
import { initServerLifecycle } from '$lib/lifecycle.server.js';

// Permettre les connexions TLS aux instances locales et aux reverse proxies internes (certificats auto-signés)
process.env.NODE_TLS_REJECT_UNAUTHORIZED = '0';

// Initialise la gestion du cycle de vie du serveur (SIGHUP, SIGUSR1, SIGUSR2, arrêt propre)
initServerLifecycle();

// Kick off the scheduler when the server boots
restartScheduler();

const PUBLIC_AUTH_ROUTES = new Set([
  '/api/auth/login',
  '/api/auth/register',
  '/api/auth/captcha',
  '/api/auth/verify-2fa'
]);

function applySecurityHeaders(response, pathname = '') {
  response.headers.set('X-Content-Type-Options', 'nosniff');
  response.headers.set('X-Frame-Options', 'SAMEORIGIN');
  response.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  response.headers.set('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  response.headers.set('Cross-Origin-Opener-Policy', 'same-origin-allow-popups');
  response.headers.set('X-Permitted-Cross-Domain-Policies', 'none');
  response.headers.set(
    'Content-Security-Policy',
    "base-uri 'self'; form-action 'self'; frame-ancestors 'self'; object-src 'none'"
  );
  if (pathname.startsWith('/api/') && !response.headers.has('Cache-Control')) {
    response.headers.set('Cache-Control', 'no-store');
  }
  return response;
}

/** @type {import('@sveltejs/kit').Handle} */
export async function handle({ event, resolve }) {
  const { pathname } = event.url;
  const registered = hasUsers();
  const token = event.cookies.get(SESSION_COOKIE);
  const user = registered ? verifySessionToken(token) : null;

  event.locals.user = user;
  event.locals.hasUsers = registered;

  // Autoriser uniquement les routes publiques (auth + endpoints de consultation publique en GET comme /api/update et /api/contributors)
  const isPublicRoute =
    PUBLIC_AUTH_ROUTES.has(pathname) ||
    ((pathname === '/api/update' || pathname === '/api/contributors') && event.request.method === 'GET');

  if (isPublicRoute) {
    const response = await resolve(event);
    return applySecurityHeaders(response, pathname);
  }

  // 1) Aucun utilisateur enregistré -> rediriger vers /register
  if (!registered) {
    if (pathname.startsWith('/api/')) {
      return applySecurityHeaders(
        json({ ok: false, error: 'Configuration initiale requise (/register)' }, { status: 401 }),
        pathname
      );
    }
    if (pathname !== '/register') {
      throw redirect(302, '/register');
    }
    const response = await resolve(event);
    return applySecurityHeaders(response, pathname);
  }

  // 2) Un utilisateur existe déjà -> interdire l'accès à /register
  if (pathname === '/register') {
    throw redirect(302, user ? '/' : '/login');
  }

  // 3) Utilisateur non connecté -> rediriger vers /login
  if (!user) {
    if (pathname.startsWith('/api/')) {
      return applySecurityHeaders(json({ ok: false, error: 'Authentification requise' }, { status: 401 }), pathname);
    }
    if (pathname !== '/login') {
      throw redirect(302, '/login');
    }
    const response = await resolve(event);
    return applySecurityHeaders(response, pathname);
  }

  // 4) Utilisateur déjà connecté qui visite /login -> rediriger vers /
  if (pathname === '/login') {
    throw redirect(302, '/');
  }

  const response = await resolve(event);
  return applySecurityHeaders(response, pathname);
}
