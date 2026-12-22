const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { createHash } = require("node:crypto");

const ler = (f) => fs.readFileSync(path.join(__dirname, "..", f));
const sw = ler("sw.js").toString();
const arquivos = JSON.parse(sw.match(/const ARQUIVOS = (\[.*\]);/)[1]);

test("VERSAO do sw.js acompanha os arquivos", () => {
  const h = createHash("sha256");
  for (const f of arquivos) h.update(f + "\0").update(ler(f));
  const certa = h.digest("hex").slice(0, 12);
  assert.equal(sw.match(/const VERSAO = "(.*)";/)[1], certa, 'Os arquivos mudaram: em sw.js, use VERSAO = "' + certa + '"');
});
test("tudo que a página carrega funciona sem internet", () => {
  const usados = [...ler("index.html").toString().matchAll(/<(?:script|link)[^>]+(?:src|href)="(?!data:)([^"]+)"/g)].map((m) => m[1]);
  usados.push(...JSON.parse(ler("manifest.webmanifest")).icons.map((i) => i.src));
  assert.ok(usados.length > 4);
  for (const u of usados) assert.ok(arquivos.includes(u), u);
});
