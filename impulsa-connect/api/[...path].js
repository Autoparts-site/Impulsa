// Single Vercel Function dispatcher. All original route modules remain isolated in server/api.
// The explicit route allowlist prevents user-controlled import paths.
const ROUTES = {
  "login": "../server/api/login.js",
  "logout": "../server/api/logout.js",
  "me": "../server/api/me.js",
  "member/accept-invite": "../server/api/member/accept-invite.js",
  "member/login": "../server/api/member/login.js",
  "member/signup": "../server/api/member/signup.js",
  "merchant/context": "../server/api/merchant/context.js",
  "merchant/customers": "../server/api/merchant/customers.js",
  "merchant/dashboard": "../server/api/merchant/dashboard.js",
  "merchant/login": "../server/api/merchant/login.js",
  "merchant/logo": "../server/api/merchant/logo.js",
  "merchant/program-referrals": "../server/api/merchant/program-referrals.js",
  "merchant/programs": "../server/api/merchant/programs.js",
  "merchant/redeem": "../server/api/merchant/redeem.js",
  "merchant/rewards": "../server/api/merchant/rewards.js",
  "merchant/staff": "../server/api/merchant/staff.js",
  "merchant/stamps": "../server/api/merchant/stamps.js",
  "password-reset": "../server/api/password-reset.js",
  "password-update": "../server/api/password-update.js",
  "platform/applications": "../server/api/platform/applications.js",
  "platform/merchant-access": "../server/api/platform/merchant-access.js",
  "platform/merchants": "../server/api/platform/merchants.js",
  "platform/payments": "../server/api/platform/payments.js",
  "platform/policy-versions": "../server/api/platform/policy-versions.js",
  "platform/review-application": "../server/api/platform/review-application.js",
  "platform/summary": "../server/api/platform/summary.js",
  "public/card": "../server/api/public/card.js",
  "public/consent": "../server/api/public/consent.js",
  "public/join": "../server/api/public/join.js",
  "public/policy-versions": "../server/api/public/policy-versions.js",
  "public/program": "../server/api/public/program.js",
  "public/referral": "../server/api/public/referral.js",
  "public/referral-enabled": "../server/api/public/referral-enabled.js",
  "public/track": "../server/api/public/track.js",
  "push/config": "../server/api/push/config.js",
  "push/send": "../server/api/push/send.js",
  "push/subscribe": "../server/api/push/subscribe.js",
  "refresh": "../server/api/refresh.js",
  "signup": "../server/api/signup.js",
  "wallet/apple": "../server/api/wallet/apple.js",
  "wallet/google": "../server/api/wallet/google.js"
};

function json(res, status, body) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(body));
}

function routeName(req) {
  const host = req.headers?.host || 'localhost';
  const url = new URL(req.url || '/', `https://${host}`);
  const path = url.pathname.replace(/^\/api\/?/, '').replace(/\/$/, '');
  try { return path.split('/').map(decodeURIComponent).join('/'); }
  catch { return ''; }
}

export default async function handler(req, res) {
  const name = routeName(req);
  const target = ROUTES[name];
  if (!target) return json(res, 404, { error: 'Rota não encontrada.' });
  try {
    const module = await import(target);
    if (typeof module.default !== 'function') return json(res, 500, { error: 'Rota indisponível.' });
    return await module.default(req, res);
  } catch (error) {
    // Keep internal details out of public responses; route modules handle their own expected errors.
    return json(res, 500, { error: 'Erro interno ao processar a solicitação.' });
  }
}
