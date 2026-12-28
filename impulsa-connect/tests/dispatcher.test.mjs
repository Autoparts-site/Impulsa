import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const source = readFileSync(new URL('../api/[...path].js', import.meta.url), 'utf8');
test('dispatcher preserves every original API endpoint', () => {
  const routes = [...source.matchAll(/^  "([^"]+)": "\.\.\/server\/api\//gm)].map(m => m[1]);
  assert.equal(routes.length, ROUTE_COUNT);
  for (const route of REQUIRED) assert.ok(routes.includes(route), `missing route ${route}`);
});
const ROUTE_COUNT = 41;
const REQUIRED = ["login", "logout", "me", "member/accept-invite", "member/login", "member/signup", "merchant/context", "merchant/customers", "merchant/dashboard", "merchant/login", "merchant/logo", "merchant/program-referrals", "merchant/programs", "merchant/redeem", "merchant/rewards", "merchant/staff", "merchant/stamps", "password-reset", "password-update", "platform/applications", "platform/merchant-access", "platform/merchants", "platform/payments", "platform/policy-versions", "platform/review-application", "platform/summary", "public/card", "public/consent", "public/join", "public/policy-versions", "public/program", "public/referral", "public/referral-enabled", "public/track", "push/config", "push/send", "push/subscribe", "refresh", "signup", "wallet/apple", "wallet/google"];
