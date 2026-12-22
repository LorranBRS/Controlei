const test = require("node:test");
const assert = require("node:assert/strict");
const R = require("../regras.js");

const lanc = (extra) => ({ id: "a", tipo: "entrada", data: "2026-10-10", valor: 10000, descricao: "Venda", receita: "comercio", ...extra });

test("lê valores digitados", () => {
  for (const [t, v] of [["1.234,56", 123456], ["1234,5", 123450], ["1234.56", 123456], ["30.000", 3000000], ["R$ 50", 5000], ["0,29", 29]]) assert.equal(R.lerValor(t), v, t);
  for (const t of ["", "0", "abc", "-5", "1,234", "1.23,45", "1,2,3"]) assert.ok(Number.isNaN(R.lerValor(t)), t);
});
test("limite proporcional", () => {
  assert.equal(R.limiteDoAno(8100000, "2026-07-31", 2026), 4050000);
  assert.equal(R.limiteDoAno(8100000, "2026-12-01", 2026), 675000);
  assert.equal(R.limiteDoAno(8100000, "2025-07-01", 2026), 8100000);
  assert.equal(R.limiteDoAno(8100000, "2027-01-01", 2026), 0);
  assert.equal(R.limiteDoAno(8100000, "", 2026), 8100000);
});
test("níveis do limite", () => {
  const n = (r) => R.situacao(r, 10000).nivel;
  assert.deepEqual([6999, 7000, 9000, 10000, 10001, 12000, 12001].map(n), ["ok", "atencao", "critico", "critico", "excedido", "excedido", "desenquadrado"]);
});
test("resumo separa ano, mês e tipo de receita", () => {
  const r = R.resumo([lanc(), lanc({ receita: "servicos", valor: 500 }), lanc({ tipo: "saida", receita: null, valor: 300 }), lanc({ data: "2025-12-31" })], 2026);
  assert.deepEqual([r.comercio, r.servicos, r.entradas, r.saidas, r.resultado, r.meses[9].entradas], [10000, 500, 10500, 300, 10200, 10500]);
});
test("CNPJ e datas", () => {
  assert.ok(R.cnpjValido("11.222.333/0001-81"));
  assert.ok(!R.cnpjValido("11.222.333/0001-82"));
  assert.ok(!R.cnpjValido("11111111111111"));
  assert.ok(R.dataValida("2028-02-29"));
  assert.ok(!R.dataValida("2026-02-30"));
});
test("backup: ida e volta, e recusa dados inválidos", () => {
  const d = { ...R.dadosVazios(), lancamentos: [lanc()] };
  assert.deepEqual(R.validarDados(JSON.parse(JSON.stringify(d))), d);
  for (const ruim of [null, {}, { ...d, versao: 3 }, { ...d, mei: { ...d.mei, empregadoAnos: ["2026"] } }, { ...d, mei: { ...d.mei, empregadoAnos: undefined } }, { ...d, lancamentos: [lanc({ valor: "10" })] }, { ...d, lancamentos: [lanc(), lanc()] }, { ...d, lancamentos: [lanc({ receita: null })] }]) assert.throws(() => R.validarDados(ruim));
});
test("CSV escapa aspas e fórmulas", () => {
  const csv = R.gerarCSV([lanc({ descricao: '=1+"x"' })], 2026);
  assert.ok(csv.includes(`"'=1+""x"""`));
  assert.ok(csv.includes('"100,00"'));
});

test("lembrete de cópia", () => {
  const l = (copia, total = 3) => R.lembreteCopia(copia, total, "2026-12-22");
  assert.equal(l({}, 0), "");
  assert.match(l({}), /ainda não baixou/);
  assert.match(l(null), /ainda não baixou/);
  assert.equal(l({ ultima: "2026-01-01" }), ""); // antiga, mas nada mudou
  assert.equal(l({ desde: "2026-12-08" }), "");
  assert.match(l({ desde: "2026-12-07" }), /há 15 dias/);
  assert.match(l({ ultima: "2026-11-01", desde: "2026-11-22" }), /há 30 dias/);
  assert.equal(l({ desde: "2027-01-10" }), ""); // relógio adiantado
  assert.match(l({ ultima: "x", desde: 5 }), /ainda não baixou/);
});

test("versão 1 é convertida sem perder lançamentos", () => {
  const v1 = (empregado, lancamentos) => ({ versao: 1, mei: { nome: "Ana", cnpj: "", abertura: "", limite: 8100000, empregado }, lancamentos });
  const antigos = [lanc(), lanc({ id: "b", data: "2024-01-05" }), lanc({ id: "c" })];
  const d = R.validarDados(v1(true, antigos), 2027);
  assert.equal(d.versao, 2);
  assert.deepEqual(d.lancamentos, antigos);
  assert.deepEqual(d.mei, { nome: "Ana", cnpj: "", abertura: "", limite: 8100000, empregadoAnos: [2024, 2026, 2027] });
  assert.deepEqual(R.validarDados(v1(false, antigos), 2027).mei.empregadoAnos, []);
  assert.deepEqual(R.validarDados(d, 2030), d);
});
test("filtro por mês e descrição", () => {
  const ls = [lanc({ id: "1", descricao: "Pão de Açúcar", data: "2026-01-05" }), lanc({ id: "2", descricao: "Internet", data: "2026-01-20" }), lanc({ id: "3", descricao: "internet", data: "2026-02-20" }), lanc({ id: "4", descricao: "Internet", data: "2025-01-20" })];
  const ids = (mes, busca) => R.filtrar(ls, 2026, mes, busca).map((l) => l.id).join("");
  assert.deepEqual([ids(0, ""), ids(1, ""), ids(0, " INTERNET "), ids(1, "internet"), ids(0, "acucar"), ids(3, ""), ids(0, ".*")], ["321", "21", "32", "2", "1", "", ""]);
});
