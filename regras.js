/*
 * Regras de cálculo do Controlei. Sem acesso à tela, para poder testar com Node.
 * Dinheiro sempre em centavos (inteiro) e datas como texto AAAA-MM-DD.
 */
(function (raiz) {
  "use strict";

  const LIMITE_PADRAO = 8100000; // R$ 81.000,00
  const RECEITAS = { comercio: "Comércio", industria: "Indústria", servicos: "Serviços" };
  const TOLERANCIA = 0.2;
  const VALOR_MAXIMO = 10000000000; // R$ 100 milhões

  /** Aceita "1.234,56", "1234,56", "1234.56" e "30.000". Devolve centavos ou NaN. */
  function lerValor(texto) {
    let s = String(texto).trim().replace(/[R$\s]/g, "");
    if (s.includes(",")) {
      if (!/^(\d+|\d{1,3}(\.\d{3})+),\d{1,2}$/.test(s)) return NaN;
      s = s.replace(/\./g, "").replace(",", ".");
    } else if (/^\d{1,3}(\.\d{3})+$/.test(s)) {
      s = s.replace(/\./g, "");
    }
    if (!/^\d+(\.\d{1,2})?$/.test(s)) return NaN;
    const centavos = Math.round(Number(s) * 100);
    return centavos > 0 && centavos <= VALOR_MAXIMO ? centavos : NaN;
  }

  const moeda = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
  const formatarValor = (centavos) => moeda.format(centavos / 100);

  function dataValida(iso) {
    if (typeof iso !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return false;
    const d = new Date(iso + "T00:00:00Z");
    return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === iso;
  }

  /** Tira a pontuação de CPF ou CNPJ. */
  const limparDocumento = (texto) => String(texto).replace(/[\s./-]/g, "").toUpperCase();

  /** Aceita também o CNPJ com letras: cada caractere vale seu código ASCII menos 48. */
  function cnpjValido(texto) {
    const c = limparDocumento(texto);
    if (!/^[0-9A-Z]{12}\d{2}$/.test(c) || /^(\d)\1{13}$/.test(c)) return false;
    const digito = (pesos) => {
      const resto = pesos.reduce((soma, p, i) => soma + (c.charCodeAt(i) - 48) * p, 0) % 11;
      return resto < 2 ? 0 : 11 - resto;
    };
    const p1 = [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
    return digito(p1) === Number(c[12]) && digito([6, ...p1]) === Number(c[13]);
  }

  function cpfValido(texto) {
    const c = limparDocumento(texto);
    if (!/^\d{11}$/.test(c) || /^(\d)\1{10}$/.test(c)) return false;
    const digito = (n) => {
      let soma = 0;
      for (let i = 0; i < n; i++) soma += Number(c[i]) * (n + 1 - i);
      return ((soma * 10) % 11) % 10;
    };
    return digito(9) === Number(c[9]) && digito(10) === Number(c[10]);
  }

  /** Põe a pontuação de um CPF ou CNPJ já conferido. */
  function formatarDocumento(texto) {
    const c = limparDocumento(texto);
    return c.length === 11
      ? c.replace(/^(...)(...)(...)(..)$/, "$1.$2.$3-$4")
      : c.replace(/^(..)(...)(...)(....)(..)$/, "$1.$2.$3/$4-$5");
  }

  /** Quantidade com até 3 casas ("2", "1,5", "1.500"). Devolve milésimos (inteiro) ou NaN. */
  function lerQuantidade(texto) {
    let s = String(texto).trim();
    if (/^\d{1,3}(\.\d{3})+(,\d{1,3})?$/.test(s)) s = s.replace(/\./g, "");
    s = s.replace(",", ".");
    if (!/^\d{1,6}(\.\d{1,3})?$/.test(s)) return NaN;
    return Math.round(Number(s) * 1000) || NaN;
  }

  const formatarQuantidade = (milesimos) => (milesimos / 1000).toLocaleString("pt-BR", { maximumFractionDigits: 3 });

  /** Subtotal em centavos: quantidade em milésimos vezes preço em centavos. */
  const subtotal = (quantidade, preco) => Math.round((quantidade * preco) / 1000);

  function somarDias(iso, dias) {
    const d = new Date(iso + "T00:00:00Z");
    d.setUTCDate(d.getUTCDate() + dias);
    return d.toISOString().slice(0, 10);
  }

  const UNIDADES = ["", "um", "dois", "três", "quatro", "cinco", "seis", "sete", "oito", "nove", "dez", "onze", "doze", "treze", "quatorze", "quinze", "dezesseis", "dezessete", "dezoito", "dezenove"];
  const DEZENAS = ["", "", "vinte", "trinta", "quarenta", "cinquenta", "sessenta", "setenta", "oitenta", "noventa"];
  const CENTENAS = ["", "cento", "duzentos", "trezentos", "quatrocentos", "quinhentos", "seiscentos", "setecentos", "oitocentos", "novecentos"];

  /** 1 a 999 */
  function grupoPorExtenso(n) {
    if (n === 100) return "cem";
    const resto = n % 100;
    const dezena = resto < 20 ? [UNIDADES[resto]] : [DEZENAS[Math.floor(resto / 10)], UNIDADES[resto % 10]];
    return [CENTENAS[Math.floor(n / 100)], ...dezena].filter(Boolean).join(" e ");
  }

  /** Centavos (até R$ 999 milhões) para texto: 123456 vira "mil duzentos e trinta e quatro reais e cinquenta e seis centavos". */
  function porExtenso(centavos) {
    const reais = Math.floor(centavos / 100);
    const cent = centavos % 100;
    const milhoes = Math.floor(reais / 1000000);
    const mil = Math.floor(reais / 1000) % 1000;
    const resto = reais % 1000;
    const grupos = [];
    if (milhoes) grupos.push([milhoes, grupoPorExtenso(milhoes) + (milhoes === 1 ? " milhão" : " milhões")]);
    if (mil) grupos.push([mil, mil === 1 ? "mil" : grupoPorExtenso(mil) + " mil"]);
    if (resto) grupos.push([resto, grupoPorExtenso(resto)]);
    let texto = "";
    grupos.forEach(([n, t], i) => {
      const comE = i === grupos.length - 1 && (n <= 100 || n % 100 === 0);
      texto += (i ? (comE ? " e " : " ") : "") + t;
    });
    const partes = [];
    if (reais) partes.push(texto + (reais === 1 ? " real" : milhoes && !mil && !resto ? " de reais" : " reais"));
    if (cent) partes.push(grupoPorExtenso(cent) + (cent === 1 ? " centavo" : " centavos"));
    return partes.join(" e ");
  }

  /** No ano de abertura o limite é proporcional; o mês de abertura conta inteiro. */
  function limiteDoAno(limiteAnual, abertura, ano) {
    if (!abertura) return limiteAnual;
    const [anoAbertura, mes] = abertura.split("-").map(Number);
    if (anoAbertura > ano) return 0;
    if (anoAbertura < ano) return limiteAnual;
    return Math.round((limiteAnual / 12) * (13 - mes));
  }

  function situacao(receita, limite) {
    if (limite <= 0) {
      return { nivel: "ok", percentual: 0, resta: 0, texto: "O CNPJ ainda não estava aberto neste ano." };
    }
    const percentual = (receita / limite) * 100;
    const base = { percentual: Math.round(percentual * 10) / 10, resta: Math.max(limite - receita, 0) };
    if (receita > Math.round(limite * (1 + TOLERANCIA))) {
      return { ...base, nivel: "desenquadrado", texto: "Você passou mais de 20% do limite. Há risco de desenquadramento retroativo: procure um contador." };
    }
    if (receita > limite) {
      return { ...base, nivel: "excedido", texto: "Você passou do limite em até 20%. Haverá DAS complementar sobre o excesso e mudança para ME no próximo ano." };
    }
    if (percentual >= 90) return { ...base, nivel: "critico", texto: "Você já usou 90% ou mais do limite do ano. Planeje os próximos faturamentos." };
    if (percentual >= 70) return { ...base, nivel: "atencao", texto: "Você já usou 70% ou mais do limite do ano. Acompanhe de perto." };
    return { ...base, nivel: "ok", texto: "Faturamento dentro do limite." };
  }

  function resumo(lancamentos, ano) {
    const meses = Array.from({ length: 12 }, () => ({ entradas: 0, saidas: 0 }));
    const r = { comercio: 0, industria: 0, servicos: 0, entradas: 0, saidas: 0, resultado: 0, meses };
    for (const l of lancamentos) {
      if (Number(l.data.slice(0, 4)) !== ano) continue;
      const mes = meses[Number(l.data.slice(5, 7)) - 1];
      if (l.tipo === "entrada") {
        r.entradas += l.valor;
        mes.entradas += l.valor;
        r[l.receita] += l.valor;
      } else {
        r.saidas += l.valor;
        mes.saidas += l.valor;
      }
    }
    r.resultado = r.entradas - r.saidas;
    return r;
  }

  /** Receitas do mês (1 a 12) separadas como no modelo oficial. semInfo: entradas antigas, sem indicação de nota. */
  function resumoMensal(lancamentos, ano, mes) {
    const zero = () => ({ sem: 0, com: 0, total: 0 });
    const r = { comercio: zero(), industria: zero(), servicos: zero(), total: 0, semInfo: 0 };
    for (const l of lancamentos) {
      if (l.tipo !== "entrada" || Number(l.data.slice(0, 4)) !== ano || Number(l.data.slice(5, 7)) !== mes) continue;
      const g = r[l.receita];
      g[l.nota ? "com" : "sem"] += l.valor;
      g.total += l.valor;
      r.total += l.valor;
      if (l.nota === null) r.semInfo++;
    }
    return r;
  }

  /** Compara sem ligar para maiúsculas nem acentos. */
  const simplificar = (t) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();

  /** Lançamentos do ano, do mais novo ao mais antigo. mes: 1 a 12, ou 0 para todos. */
  function filtrar(lancamentos, ano, mes, busca) {
    const procurado = simplificar(busca || "");
    return lancamentos
      .filter((l) => Number(l.data.slice(0, 4)) === ano &&
        (!mes || Number(l.data.slice(5, 7)) === mes) &&
        simplificar(l.descricao).includes(procurado))
      .sort((a, b) => b.data.localeCompare(a.data));
  }

  const dadosVazios = () => ({
    versao: 3,
    mei: { nome: "", cnpj: "", cidade: "", abertura: "", limite: LIMITE_PADRAO, empregadoAnos: [] },
    lancamentos: [],
  });

  /**
   * Confere dados salvos ou de backup. Lança erro em vez de aceitar algo pela metade.
   * Na versão 1 "empregado" valia para todos os anos: vira os anos com lançamento mais o atual,
   * para os relatórios continuarem mostrando o que já mostravam.
   * Até a versão 2 não havia cidade nem nota: a nota fica null (não informado).
   */
  function validarDados(d, anoAtual) {
    if (!d || ![1, 2, 3].includes(d.versao) || !d.mei || !Array.isArray(d.lancamentos)) {
      throw new Error("Este arquivo não é um backup do Controlei.");
    }
    const m = d.mei;
    if (typeof m.nome !== "string" || typeof m.cnpj !== "string" || !Number.isSafeInteger(m.limite) || m.limite <= 0 ||
        (m.abertura !== "" && !dataValida(m.abertura))) {
      throw new Error("Os dados do MEI no arquivo estão inválidos.");
    }
    const anoOk = (a) => Number.isInteger(a) && a >= 1900 && a <= 9999;
    if (d.versao >= 2 && !(Array.isArray(m.empregadoAnos) && m.empregadoAnos.every(anoOk))) {
      throw new Error("Os dados do MEI no arquivo estão inválidos.");
    }
    if (d.versao >= 3 && typeof m.cidade !== "string") throw new Error("Os dados do MEI no arquivo estão inválidos.");
    const ids = new Set();
    const lancamentos = d.lancamentos.map((l, i) => {
      const ok = l && typeof l.id === "string" && l.id && !ids.has(l.id) &&
        (l.tipo === "entrada" || l.tipo === "saida") && dataValida(l.data) &&
        Number.isSafeInteger(l.valor) && l.valor > 0 && l.valor <= VALOR_MAXIMO &&
        typeof l.descricao === "string" && l.descricao.trim() &&
        (l.tipo === "saida" || ["comercio", "industria", "servicos"].includes(l.receita)) &&
        (d.versao < 3 || l.nota === null || (l.tipo === "entrada" && typeof l.nota === "boolean"));
      if (!ok) throw new Error("O lançamento " + (i + 1) + " do arquivo está inválido.");
      ids.add(l.id);
      return { id: l.id, tipo: l.tipo, data: l.data, valor: l.valor, descricao: l.descricao.slice(0, 200), receita: l.tipo === "entrada" ? l.receita : null, nota: d.versao >= 3 ? l.nota : null };
    });
    const anos = d.versao >= 2 ? m.empregadoAnos
      : m.empregado === true ? [...lancamentos.map((l) => Number(l.data.slice(0, 4))), anoAtual].filter(anoOk) : [];
    return {
      versao: 3,
      mei: { nome: m.nome.slice(0, 160), cnpj: m.cnpj.slice(0, 18), cidade: (d.versao >= 3 ? m.cidade : "").slice(0, 80), abertura: m.abertura, limite: m.limite, empregadoAnos: [...new Set(anos)].sort((a, b) => a - b) },
      lancamentos,
    };
  }

  const DIAS_PARA_LEMBRAR = 15;

  /**
   * Texto do lembrete de cópia de segurança, ou "" se não precisa lembrar.
   * copia.ultima: dia da última cópia; copia.desde: dia da primeira mudança ainda sem cópia.
   */
  function lembreteCopia(copia, totalLancamentos, hoje) {
    if (!totalLancamentos) return "";
    const ultima = copia && dataValida(copia.ultima) ? copia.ultima : null;
    const desde = copia && dataValida(copia.desde) ? copia.desde : null;
    if (!desde) return ultima ? "" : "Você ainda não baixou uma cópia de segurança dos seus lançamentos.";
    const dias = Math.round((Date.parse(hoje) - Date.parse(desde)) / 86400000);
    if (dias < DIAS_PARA_LEMBRAR) return "";
    return "Há mudanças feitas há " + dias + " dias que ainda não estão em nenhuma cópia de segurança.";
  }

  function gerarCSV(lancamentos, ano) {
    const celula = (v) => {
      let s = String(v);
      if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; // impede fórmula ao abrir no Excel
      return '"' + s.replace(/"/g, '""') + '"';
    };
    const linhas = lancamentos
      .filter((l) => Number(l.data.slice(0, 4)) === ano)
      .sort((a, b) => a.data.localeCompare(b.data))
      .map((l) => [
        l.data.split("-").reverse().join("/"),
        l.tipo === "entrada" ? "Entrada" : "Saída",
        l.receita ? RECEITAS[l.receita] : "",
        l.nota === null ? "" : l.nota ? "Sim" : "Não",
        l.descricao,
        (l.valor / 100).toFixed(2).replace(".", ","),
      ]);
    return "\uFEFF" + [["Data", "Tipo", "Receita", "Nota fiscal", "Descrição", "Valor (R$)"], ...linhas].map((l) => l.map(celula).join(";")).join("\r\n");
  }

  const api = { LIMITE_PADRAO, RECEITAS, lerValor, formatarValor, dataValida, cnpjValido, cpfValido, formatarDocumento, lerQuantidade, formatarQuantidade, subtotal, somarDias, porExtenso, limiteDoAno, situacao, resumo, resumoMensal, filtrar, dadosVazios, validarDados, lembreteCopia, gerarCSV };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else raiz.Regras = api;
})(typeof window !== "undefined" ? window : globalThis);
