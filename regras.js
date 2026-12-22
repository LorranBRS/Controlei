/*
 * Regras de cálculo do Controlei. Sem acesso à tela, para poder testar com Node.
 * Dinheiro sempre em centavos (inteiro) e datas como texto AAAA-MM-DD.
 */
(function (raiz) {
  "use strict";

  const LIMITE_PADRAO = 8100000; // R$ 81.000,00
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

  function cnpjValido(texto) {
    const c = String(texto).replace(/\D/g, "");
    if (c.length !== 14 || /^(\d)\1{13}$/.test(c)) return false;
    const digito = (pesos) => {
      const resto = pesos.reduce((soma, p, i) => soma + Number(c[i]) * p, 0) % 11;
      return resto < 2 ? 0 : 11 - resto;
    };
    const p1 = [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
    return digito(p1) === Number(c[12]) && digito([6, ...p1]) === Number(c[13]);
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
    const r = { comercio: 0, servicos: 0, entradas: 0, saidas: 0, resultado: 0, meses };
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
    versao: 2,
    mei: { nome: "", cnpj: "", abertura: "", limite: LIMITE_PADRAO, empregadoAnos: [] },
    lancamentos: [],
  });

  /**
   * Confere dados salvos ou de backup. Lança erro em vez de aceitar algo pela metade.
   * Na versão 1 "empregado" valia para todos os anos: vira os anos com lançamento mais o atual,
   * para os relatórios continuarem mostrando o que já mostravam.
   */
  function validarDados(d, anoAtual) {
    if (!d || (d.versao !== 1 && d.versao !== 2) || !d.mei || !Array.isArray(d.lancamentos)) {
      throw new Error("Este arquivo não é um backup do Controlei.");
    }
    const m = d.mei;
    if (typeof m.nome !== "string" || typeof m.cnpj !== "string" || !Number.isSafeInteger(m.limite) || m.limite <= 0 ||
        (m.abertura !== "" && !dataValida(m.abertura))) {
      throw new Error("Os dados do MEI no arquivo estão inválidos.");
    }
    const anoOk = (a) => Number.isInteger(a) && a >= 1900 && a <= 9999;
    if (d.versao === 2 && !(Array.isArray(m.empregadoAnos) && m.empregadoAnos.every(anoOk))) {
      throw new Error("Os dados do MEI no arquivo estão inválidos.");
    }
    const ids = new Set();
    const lancamentos = d.lancamentos.map((l, i) => {
      const ok = l && typeof l.id === "string" && l.id && !ids.has(l.id) &&
        (l.tipo === "entrada" || l.tipo === "saida") && dataValida(l.data) &&
        Number.isSafeInteger(l.valor) && l.valor > 0 && l.valor <= VALOR_MAXIMO &&
        typeof l.descricao === "string" && l.descricao.trim() &&
        (l.tipo === "saida" || l.receita === "comercio" || l.receita === "servicos");
      if (!ok) throw new Error("O lançamento " + (i + 1) + " do arquivo está inválido.");
      ids.add(l.id);
      return { id: l.id, tipo: l.tipo, data: l.data, valor: l.valor, descricao: l.descricao.slice(0, 200), receita: l.tipo === "entrada" ? l.receita : null };
    });
    const anos = d.versao === 2 ? m.empregadoAnos
      : m.empregado === true ? [...lancamentos.map((l) => Number(l.data.slice(0, 4))), anoAtual].filter(anoOk) : [];
    return {
      versao: 2,
      mei: { nome: m.nome.slice(0, 160), cnpj: m.cnpj.slice(0, 18), abertura: m.abertura, limite: m.limite, empregadoAnos: [...new Set(anos)].sort((a, b) => a - b) },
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
        l.receita === "comercio" ? "Comércio/Indústria" : l.receita === "servicos" ? "Serviços" : "",
        l.descricao,
        (l.valor / 100).toFixed(2).replace(".", ","),
      ]);
    return "\uFEFF" + [["Data", "Tipo", "Receita", "Descrição", "Valor (R$)"], ...linhas].map((l) => l.map(celula).join(";")).join("\r\n");
  }

  const api = { LIMITE_PADRAO, lerValor, formatarValor, dataValida, cnpjValido, limiteDoAno, situacao, resumo, filtrar, dadosVazios, validarDados, lembreteCopia, gerarCSV };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else raiz.Regras = api;
})(typeof window !== "undefined" ? window : globalThis);
