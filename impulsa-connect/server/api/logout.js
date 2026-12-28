import { json, method, requireOrigin, requireUser, clearSessionCookies } from './_lib.js';
export default async function handler(req, res) {
  if (!method(req, res, 'POST') || !requireOrigin(req, res)) return;
  try { const { client } = await requireUser(req, res); await client.auth.signOut({ scope: 'local' }); } catch {}
  clearSessionCookies(res); return json(res, 200, { ok: true });
}
