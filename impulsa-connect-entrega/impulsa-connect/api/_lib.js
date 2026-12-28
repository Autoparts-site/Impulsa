import { createClient } from '@supabase/supabase-js';
export const ACCESS_COOKIE = 'ic_access';
export const REFRESH_COOKIE = 'ic_refresh';
const ACCESS_TTL = 55 * 60;
const REFRESH_TTL = 30 * 24 * 60 * 60;

export function json(res, status, body) {
  res.status(status).setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.send(JSON.stringify(body));
}
export function method(req, res, expected) {
  if (req.method !== expected) { res.setHeader('Allow', expected); json(res, 405, { error: 'Método não permitido.' }); return false; }
  return true;
}
export function checkEnv() {
  for (const k of ['SUPABASE_URL', 'SUPABASE_ANON_KEY']) if (!process.env[k]) throw new Error(`Configuração ausente no servidor: ${k}`);
}
export function supabaseAnon() {
  checkEnv();
  return createClient(process.env.SUPABASE_URL, process.env.SUPABASE_ANON_KEY, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } });
}
function cookie(req, name) {
  const raw = req.headers.cookie || '';
  const item = raw.split(';').map(v => v.trim()).find(v => v.startsWith(`${name}=`));
  if (!item) return null;
  try { return decodeURIComponent(item.slice(name.length + 1)); } catch { return null; }
}
function serialize(name, value, maxAge) {
  return `${name}=${encodeURIComponent(value)}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${maxAge}`;
}
export function setSessionCookies(res, session) {
  const values = [serialize(ACCESS_COOKIE, session.access_token, Math.min(session.expires_in || ACCESS_TTL, ACCESS_TTL)), serialize(REFRESH_COOKIE, session.refresh_token, REFRESH_TTL)];
  res.setHeader('Set-Cookie', values);
}
export function clearSessionCookies(res) {
  res.setHeader('Set-Cookie', [serialize(ACCESS_COOKIE, '', 0), serialize(REFRESH_COOKIE, '', 0)]);
}
export function originAllowed(req) {
  const origin = req.headers.origin;
  if (!origin) return req.method === 'GET' || req.method === 'HEAD';
  const allowed = (process.env.APP_ORIGIN || '').split(',').map(s => s.trim()).filter(Boolean);
  if (allowed.includes(origin)) return true;
  const host = req.headers['x-forwarded-host'] || req.headers.host;
  const proto = (req.headers['x-forwarded-proto'] || 'https').split(',')[0].trim();
  if (host && `${proto}://${host}` === origin) return true;
  return false;
}
export function requireOrigin(req, res) {
  if (!originAllowed(req)) { json(res, 403, { error: 'Origem não autorizada.' }); return false; }
  return true;
}
export async function requireUser(req, res) {
  checkEnv();
  let access = cookie(req, ACCESS_COOKIE);
  const refresh = cookie(req, REFRESH_COOKIE);
  const client = supabaseAnon();
  if (access) {
    const { data, error } = await client.auth.getUser(access);
    if (!error && data.user) return { user: data.user, token: access, client: createUserClient(access) };
  }
  if (refresh) {
    const { data, error } = await client.auth.refreshSession({ refresh_token: refresh });
    if (!error && data.session && data.user) {
      setSessionCookies(res, data.session);
      return { user: data.user, token: data.session.access_token, client: createUserClient(data.session.access_token) };
    }
  }
  clearSessionCookies(res);
  throw Object.assign(new Error('Sua sessão expirou. Entre novamente.'), { status: 401 });
}
export function createUserClient(token) {
  return createClient(process.env.SUPABASE_URL, process.env.SUPABASE_ANON_KEY, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    global: { headers: { Authorization: `Bearer ${token}` } }
  });
}
export function safeError(error, fallback = 'Não foi possível concluir a operação.') {
  const msg = String(error?.message || '');
  if (/not authorized|permission|42501/i.test(msg)) return 'Você não tem permissão para esta operação.';
  if (/not found/i.test(msg)) return 'Registro não encontrado.';
  return fallback;
}
export function validUuid(value) { return typeof value === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value); }
