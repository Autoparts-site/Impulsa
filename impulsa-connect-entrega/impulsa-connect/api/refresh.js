import { json, method, requireOrigin, requireUser } from './_lib.js';
export default async function handler(req, res) {
  if (!method(req, res, 'POST') || !requireOrigin(req, res)) return;
  try { const { user } = await requireUser(req, res); return json(res, 200, { user: { id: user.id, email: user.email }, refreshed: true }); }
  catch (e) { return json(res, e.status || 401, { error: e.message }); }
}
