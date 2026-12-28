import { json, method, requireOrigin, setSessionCookies, supabaseAnon, safeError } from './_lib.js';
export default async function handler(req, res) {
  if (!method(req, res, 'POST') || !requireOrigin(req, res)) return;
  try {
    const { email, password } = req.body || {};
    if (typeof email !== 'string' || typeof password !== 'string' || email.length > 254 || password.length < 8 || password.length > 256) return json(res, 400, { error: 'Informe e-mail e senha válidos.' });
    const auth = supabaseAnon();
    const { data, error } = await auth.auth.signInWithPassword({ email: email.trim().toLowerCase(), password });
    if (error || !data.session || !data.user) return json(res, 401, { error: 'E-mail ou senha inválidos.' });
    const client = (await import('./_lib.js')).createUserClient(data.session.access_token);
    const { error: gateError } = await client.rpc('fid_platform_list_merchants');
    if (gateError) { await auth.auth.signOut(); return json(res, 403, { error: 'Esta conta não possui acesso administrativo à plataforma.' }); }
    setSessionCookies(res, data.session);
    return json(res, 200, { user: { id: data.user.id, email: data.user.email }, expires_in: data.session.expires_in });
  } catch (e) { return json(res, 500, { error: safeError(e, 'Falha ao autenticar. Verifique a configuração do servidor.') }); }
}
