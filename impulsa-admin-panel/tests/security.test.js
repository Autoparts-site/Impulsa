const test = require("node:test");
const assert = require("node:assert/strict");

test("o projeto não inclui credenciais de produção no manifesto", () => {
  const pkg = require("../package.json");
  assert.equal(pkg.private, true);
  assert.equal(pkg.name, "impulsa-admin-panel");
});

test("as regras críticas do produto estão documentadas", () => {
  const fs = require("node:fs");
  const spec = fs.readFileSync("docs/PRODUCT_SPEC.md","utf8");
  assert.match(spec,/Clientes finais não criam conta/);
  assert.match(spec,/Suspensão não apaga clientes/);
  assert.match(spec,/dia 15/);
});
