import { json } from '@sveltejs/kit';
import QRCode from 'qrcode';
import {
  startTotpSetup,
  confirmTotpSetup,
  disableTotp,
  saveRecaptchaSettings,
  getSecuritySettings,
  changePassword,
  createSessionToken,
  setSessionCookie,
  checkRateLimit,
  recordFailedAttempt,
  clearFailedAttempts
} from '$lib/auth.server.js';
import {
  changePasswordSchema,
  totpConfirmSchema,
  totpDisableSchema,
  recaptchaSettingsSchema,
  validateForm
} from '$lib/validation.js';

export async function POST({ request, locals, cookies, getClientAddress }) {
  if (!locals.user) {
    return json({ ok: false, error: 'Non authentifié' }, { status: 401 });
  }
  let ip = 'unknown';
  try {
    ip = getClientAddress();
  } catch {}

  try {
    const body = await request.json();
    const { action } = body;

    if (action === 'change-password') {
      checkRateLimit(ip);
      const validation = await validateForm(changePasswordSchema, body);
      if (!validation.valid) {
        return json({ ok: false, error: validation.firstError, errors: validation.errors }, { status: 400 });
      }
      try {
        changePassword(locals.user.username, validation.data.currentPassword, validation.data.newPassword);
      } catch (err) {
        recordFailedAttempt(ip);
        throw err;
      }
      clearFailedAttempts(ip);
      setSessionCookie(cookies, createSessionToken(locals.user.username), request);
      return json({ ok: true });
    }

    if (action === 'setup') {
      const { secret, otpauthUri } = startTotpSetup(locals.user.username);
      const qrDataUrl = await QRCode.toDataURL(otpauthUri, { width: 170, margin: 1 });
      return json({ ok: true, secret, otpauthUri, qrDataUrl });
    }

    if (action === 'confirm') {
      checkRateLimit(ip);
      const validation = await validateForm(totpConfirmSchema, body);
      if (!validation.valid) {
        return json({ ok: false, error: validation.firstError, errors: validation.errors }, { status: 400 });
      }
      let backupCodes;
      try {
        ({ backupCodes } = confirmTotpSetup(locals.user.username, validation.data.code));
      } catch (err) {
        recordFailedAttempt(ip);
        throw err;
      }
      clearFailedAttempts(ip);
      setSessionCookie(cookies, createSessionToken(locals.user.username), request);
      return json({
        ok: true,
        backupCodes,
        security: getSecuritySettings(locals.user.username)
      });
    }

    if (action === 'disable') {
      checkRateLimit(ip);
      const validation = await validateForm(totpDisableSchema, body);
      if (!validation.valid) {
        return json({ ok: false, error: validation.firstError, errors: validation.errors }, { status: 400 });
      }
      try {
        disableTotp(locals.user.username, validation.data.codeOrPassword);
      } catch (err) {
        recordFailedAttempt(ip);
        throw err;
      }
      clearFailedAttempts(ip);
      setSessionCookie(cookies, createSessionToken(locals.user.username), request);
      return json({
        ok: true,
        security: getSecuritySettings(locals.user.username)
      });
    }

    if (action === 'save-recaptcha') {
      const validation = await validateForm(recaptchaSettingsSchema, body);
      if (!validation.valid) {
        return json({ ok: false, error: validation.firstError, errors: validation.errors }, { status: 400 });
      }
      saveRecaptchaSettings(
        validation.data.siteKey,
        validation.data.secretKey,
        validation.data.captchaDisabled
      );
      return json({
        ok: true,
        security: getSecuritySettings(locals.user.username)
      });
    }

    return json({ ok: false, error: 'Action inconnue' }, { status: 400 });
  } catch (e) {
    return json({ ok: false, error: e.message }, { status: 400 });
  }
}
