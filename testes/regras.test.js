const test = require("node:test");
const assert = require("node:assert/strict");
const R = require("../regras.js");

const lanc = (extra) => ({ id: "a", tipo: "entrada", data: "2026-10-10", valor: 10000, descricao: "Venda", receita: "comercio", nota: false, ...extra });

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
  for (const ruim of [null, {}, { ...d, versao: 4 }, { ...d, lancamentos: [lanc({ nota: undefined })] }, { ...d, lancamentos: [lanc({ tipo: "saida", nota: true })] }, { ...d, mei: { ...d.mei, empregadoAnos: ["2026"] } }, { ...d, mei: { ...d.mei, empregadoAnos: undefined } }, { ...d, lancamentos: [lanc({ valor: "10" })] }, { ...d, lancamentos: [lanc(), lanc()] }, { ...d, lancamentos: [lanc({ receita: null })] }]) assert.throws(() => R.validarDados(ruim));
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
  assert.equal(d.versao, 3);
  assert.deepEqual(d.lancamentos, antigos.map((l) => ({ ...l, nota: null })));
  assert.deepEqual(d.mei, { nome: "Ana", cnpj: "", cidade: "", abertura: "", limite: 8100000, empregadoAnos: [2024, 2026, 2027] });
  assert.deepEqual(R.validarDados(v1(false, antigos), 2027).mei.empregadoAnos, []);
  assert.deepEqual(R.validarDados(d, 2030), d);
});
test("filtro por mês e descrição", () => {
  const ls = [lanc({ id: "1", descricao: "Pão de Açúcar", data: "2026-01-05" }), lanc({ id: "2", descricao: "Internet", data: "2026-01-20" }), lanc({ id: "3", descricao: "internet", data: "2026-02-20" }), lanc({ id: "4", descricao: "Internet", data: "2025-01-20" })];
  const ids = (mes, busca) => R.filtrar(ls, 2026, mes, busca).map((l) => l.id).join("");
  assert.deepEqual([ids(0, ""), ids(1, ""), ids(0, " INTERNET "), ids(1, "internet"), ids(0, "acucar"), ids(3, ""), ids(0, ".*")], ["321", "21", "32", "2", "1", "", ""]);
});
test("versão 2 é convertida", () => {
  const { nota, ...semNota } = lanc();
  const d = R.validarDados({ versao: 2, mei: { nome: "", cnpj: "", abertura: "", limite: 1, empregadoAnos: [2025] }, lancamentos: [semNota] }, 2030);
  assert.deepEqual([d.versao, d.mei.cidade, d.mei.empregadoAnos, d.lancamentos], [3, "", [2025], [lanc({ nota: null })]]);
});
test("relatório mensal separa por tipo e nota", () => {
  const r = R.resumoMensal([lanc(), lanc({ nota: true, valor: 200 }), lanc({ receita: "industria", nota: true, valor: 30 }), lanc({ receita: "servicos", nota: null, valor: 5 }),
    lanc({ tipo: "saida", receita: null, nota: null }), lanc({ data: "2026-09-30" }), lanc({ data: "2025-10-10" })], 2026, 10);
  assert.deepEqual(r, { comercio: { sem: 10000, com: 200, total: 10200 }, industria: { sem: 0, com: 30, total: 30 }, servicos: { sem: 5, com: 0, total: 5 }, total: 10235, semInfo: 1 });
});
test("CPF e CNPJ com letras", () => {
  assert.ok(R.cpfValido("529.982.247-25"));
  for (const c of ["529.982.247-26", "111.111.111-11", "", "123"]) assert.ok(!R.cpfValido(c), c);
  assert.ok(R.cnpjValido("12.ABC.345/01DE-35")); // exemplo da Receita Federal
  assert.ok(R.cnpjValido("12abc34501de35"));
  assert.ok(!R.cnpjValido("12.ABC.345/01DE-36"));
  assert.ok(!R.cnpjValido("x11.222.333/0001-81"));
  assert.equal(R.formatarDocumento("12abc34501de35"), "12.ABC.345/01DE-35");
  assert.equal(R.formatarDocumento("52998224725"), "529.982.247-25");
});
test("valor por extenso", () => {
  for (const [v, t] of [
    [1, "um centavo"], [50, "cinquenta centavos"], [100, "um real"], [1610, "dezesseis reais e dez centavos"], [10000, "cem reais"], [10100, "cento e um reais"],
    [100000, "mil reais"], [110000, "mil e cem reais"], [105000, "mil e cinquenta reais"], [123456, "mil duzentos e trinta e quatro reais e cinquenta e seis centavos"],
    [8100000, "oitenta e um mil reais"], [2130099, "vinte e um mil e trezentos reais e noventa e nove centavos"], [100000000, "um milhão de reais"],
    [100000100, "um milhão e um reais"], [250000000, "dois milhões e quinhentos mil reais"], [123456700, "um milhão duzentos e trinta e quatro mil quinhentos e sessenta e sete reais"], [10000000000, "cem milhões de reais"],
  ]) assert.equal(R.porExtenso(v), t);
});
test("orçamento: quantidade, subtotal e validade", () => {
  for (const [t, v] of [["2", 2000], ["1,5", 1500], ["1.5", 1500], ["0,125", 125], ["1.500", 1500000], ["1.500,5", 1500500]]) assert.equal(R.lerQuantidade(t), v, t);
  for (const t of ["", "0", "0,000", "-1", "x", "1,2345", "1,2,3"]) assert.ok(Number.isNaN(R.lerQuantidade(t)), t);
  assert.equal(R.subtotal(1500, 1999), 2999); // 1,5 x 19,99 = 29,985
  assert.equal(R.subtotal(3000, 10), 30);
  assert.equal(R.formatarQuantidade(1500), "1,5");
  assert.equal(R.somarDias("2026-12-22", 15), "2027-01-06");
  assert.equal(R.somarDias("2028-02-28", 1), "2028-02-29");
});
