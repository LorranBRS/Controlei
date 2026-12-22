/* Tela do Controlei. Os dados ficam no localStorage deste navegador e nunca são enviados. */
(function () {
  "use strict";
  const R = window.Regras;
  const CHAVE = "controlei:dados";
  const CHAVE_COPIA = "controlei:copia"; // só datas, para o lembrete de cópia
  const CHAVE_ORC = "controlei:orcamento"; // rascunho, como foi digitado
  const MAX_ITENS = 50;
  const MESES = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"];
  const $ = (id) => document.getElementById(id);
  const formLanc = $("form-lanc");
  const formMei = $("form-mei");

  const hoje = () => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
  const novoId = () => Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 10);

  let dados = R.dadosVazios();
  let ano = Number(hoje().slice(0, 4));
  let editando = null;
  let bloqueado = false; // dados salvos ilegíveis: não sobrescrever

  function mostrar(el, texto, classe) {
    el.textContent = texto;
    el.className = "aviso " + (classe || "") + (el.classList.contains("largo") ? " largo" : "") + (el.classList.contains("nao-imprimir") ? " nao-imprimir" : "");
    el.hidden = !texto;
  }

  function carregar() {
    try {
      const bruto = localStorage.getItem(CHAVE);
      const lido = bruto && JSON.parse(bruto);
      dados = bruto ? R.validarDados(lido, Number(hoje().slice(0, 4))) : R.dadosVazios();
      if (bruto && lido.versao !== dados.versao) {
        // Formato antigo: guarda já convertido. Se falhar, converte de novo na próxima vez.
        try { localStorage.setItem(CHAVE, JSON.stringify(dados)); } catch (e) { /* segue com o original salvo */ }
      }
      bloqueado = false;
      mostrar($("erro-salvar"), "");
    } catch (e) {
      bloqueado = true;
      mostrar($("erro-salvar"), "Não consegui ler os dados salvos neste navegador. Nada foi apagado, mas novos lançamentos estão bloqueados. Restaure uma cópia de segurança para continuar.", "perigo");
    }
  }

  function lerCopia() {
    try { return JSON.parse(localStorage.getItem(CHAVE_COPIA)) || {}; } catch (e) { return {}; }
  }

  function gravarCopia(copia) {
    try { localStorage.setItem(CHAVE_COPIA, JSON.stringify(copia)); } catch (e) { /* só afeta o lembrete */ }
  }

  /** Só troca os dados em memória depois que o navegador confirmou a gravação. */
  function gravar(novos, forcar) {
    if (bloqueado && !forcar) return false;
    try {
      const antes = localStorage.getItem(CHAVE);
      const depois = JSON.stringify(novos);
      localStorage.setItem(CHAVE, depois);
      const copia = lerCopia();
      // Dados antigos que nunca tiveram cópia seguem sem "desde", para o lembrete aparecer já
      if (antes !== depois && !copia.desde && (copia.ultima || !dados.lancamentos.length)) gravarCopia({ ...copia, desde: hoje() });
    } catch (e) {
      mostrar($("erro-salvar"), "O navegador não deixou salvar. Libere espaço ou saia do modo anônimo e tente de novo.", "perigo");
      return false;
    }
    dados = novos;
    bloqueado = false;
    mostrar($("erro-salvar"), "");
    return true;
  }

  function el(tag, texto, classe) {
    const e = document.createElement(tag);
    if (texto !== undefined) e.textContent = texto;
    if (classe) e.className = classe;
    return e;
  }

  function desenharCopia() {
    const copia = lerCopia();
    const texto = bloqueado ? "" : R.lembreteCopia(copia, dados.lancamentos.length, hoje());
    $("txt-lembrete").textContent = texto;
    $("lembrete-copia").hidden = !texto;
    $("estado-copia").textContent = R.dataValida(copia.ultima)
      ? "Última cópia: " + copia.ultima.split("-").reverse().join("/") + (copia.desde ? ". Há mudanças depois dela." : ". Está em dia.")
      : "Nenhuma cópia feita neste navegador.";
  }

  /** Pede ao navegador para não apagar os dados sozinho. Alguns perguntam ao usuário, então só ao salvar. */
  let pediuProtecao = false;
  async function protegerDados(pedir) {
    if (!navigator.storage || !navigator.storage.persisted) return;
    try {
      let protegido = await navigator.storage.persisted();
      if (!protegido && pedir && !pediuProtecao) {
        pediuProtecao = true;
        protegido = await navigator.storage.persist();
      }
      $("estado-protecao").textContent = protegido
        ? "Este navegador aceitou não apagar os dados sozinho por falta de espaço."
        : "Este navegador ainda pode apagar os dados sozinho se faltar espaço. A cópia é a sua garantia.";
      $("estado-protecao").hidden = false;
    } catch (e) { /* sem suporte: a cópia continua sendo a proteção */ }
  }

  /** Atualiza o resumo do filtro e devolve os lançamentos que devem aparecer. */
  function desenharFiltro() {
    const mes = Number($("f-mes").value);
    const busca = $("f-busca").value;
    const lista = R.filtrar(dados.lancamentos, ano, mes, busca);
    const ativo = mes > 0 || busca.trim() !== "";
    const t = R.resumo(lista, ano);
    $("f-resultado").hidden = !ativo;
    $("f-texto").textContent = ativo
      ? lista.length + (lista.length === 1 ? " lançamento" : " lançamentos") + " · Entradas " + R.formatarValor(t.entradas) + " · Saídas " + R.formatarValor(t.saidas)
      : "";
    $("lista-vazia").textContent = ativo
      ? "Nenhum lançamento encontrado com esse filtro."
      : "Nenhum lançamento neste ano. Registre o primeiro no formulário acima.";
    return lista;
  }

  function limparFiltro() {
    $("f-mes").value = "0";
    $("f-busca").value = "";
  }

  function desenhar() {
    desenharCopia();
    const atual = Number(hoje().slice(0, 4));
    const anos = new Set([atual, atual - 1, ano, ...dados.lancamentos.map((l) => Number(l.data.slice(0, 4)))]);
    $("ano").replaceChildren(...[...anos].sort((a, b) => b - a).map((a) => new Option(a, a, false, a === ano)));
    document.querySelectorAll(".txt-ano").forEach((e) => { e.textContent = ano; });

    const f = R.formatarValor;
    const r = R.resumo(dados.lancamentos, ano);
    const limite = R.limiteDoAno(dados.mei.limite, dados.mei.abertura, ano);
    const s = R.situacao(r.entradas, limite);
    const mes = Number(hoje().slice(5, 7)) - 1;
    const noMes = (v) => (ano === atual ? f(v) + " em " + MESES[mes].toLowerCase() : "Total do ano");

    $("c-entradas").textContent = f(r.entradas);
    $("c-saidas").textContent = f(r.saidas);
    $("c-entradas-mes").textContent = noMes(r.meses[mes].entradas);
    $("c-saidas-mes").textContent = noMes(r.meses[mes].saidas);
    $("c-resultado").textContent = f(r.resultado);
    $("c-resultado").className = r.resultado < 0 ? "vermelho" : "";
    $("c-limite").textContent = s.percentual.toLocaleString("pt-BR") + "%";
    $("barra").value = Math.min(s.percentual, 100);
    $("barra").className = s.nivel;
    $("c-resta").textContent = "Resta " + f(s.resta) + " de " + f(limite);
    const semAviso = s.nivel === "ok" && limite > 0;
    mostrar($("aviso-limite"), semAviso ? "" : s.texto, s.nivel === "excedido" || s.nivel === "desenquadrado" ? "perigo" : "alerta");

    const lista = desenharFiltro();
    $("lista").replaceChildren(...lista.map((l) => {
      const li = el("li");
      const info = el("div", l.descricao, "info");
      const detalhe = l.tipo === "saida" ? "Saída" : R.RECEITAS[l.receita] + (l.nota ? " · Com nota" : "");
      info.append(el("small", l.data.split("-").reverse().join("/") + " · " + detalhe));
      const repetir = el("button", "Repetir");
      repetir.setAttribute("aria-label", "Repetir " + l.descricao);
      repetir.onclick = () => repetirLanc(l);
      const recibo = el("button", "Recibo");
      recibo.setAttribute("aria-label", "Recibo de " + l.descricao);
      recibo.onclick = () => abrirRecibo(l);
      const editar = el("button", "Editar");
      editar.setAttribute("aria-label", "Editar " + l.descricao);
      editar.onclick = () => editarLanc(l);
      const excluir = el("button", "Excluir");
      excluir.setAttribute("aria-label", "Excluir " + l.descricao);
      excluir.onclick = () => {
        if (!confirm('Excluir "' + l.descricao + '" de ' + f(l.valor) + "? Não dá para desfazer.")) return;
        if (gravar({ ...dados, lancamentos: dados.lancamentos.filter((x) => x.id !== l.id) })) {
          if (editando === l.id) limparForm();
          desenhar();
        }
      };
      li.append(info, el("b", (l.tipo === "entrada" ? "+ " : "− ") + f(l.valor), l.tipo === "entrada" ? "verde" : "vermelho"), repetir, ...(l.tipo === "entrada" ? [recibo] : []), editar, excluir);
      return li;
    }));
    $("lista-vazia").hidden = lista.length > 0;

    desenharMensal();
    desenharRecibo();
    desenharOrc();
    $("r-mei").textContent = [dados.mei.nome || "Preencha os dados do MEI abaixo", dados.mei.cnpj && "CNPJ " + dados.mei.cnpj].filter(Boolean).join(" · ");
    $("r-comercio").textContent = f(r.comercio + r.industria);
    $("r-servicos").textContent = f(r.servicos);
    $("r-total").textContent = f(r.entradas);
    $("r-empregado").textContent = dados.mei.empregadoAnos.includes(ano) ? "Sim" : "Não";
    $("r-limite").textContent = f(limite) + " (" + s.percentual.toLocaleString("pt-BR") + "% usado)";
    const linha = (nome, m) => {
      const tr = el("tr");
      const th = el("th", nome);
      th.scope = "row";
      tr.append(th, el("td", f(m.entradas)), el("td", f(m.saidas)));
      return tr;
    };
    $("r-meses").replaceChildren(...r.meses.map((m, i) => linha(MESES[i], m)));
    $("r-meses-total").replaceChildren(linha("Total", r));
  }

  function desenharMensal() {
    const mes = Number($("m-mes").value);
    const r = R.resumoMensal(dados.lancamentos, ano, mes);
    for (const tipo of Object.keys(R.RECEITAS)) {
      for (const parte of ["sem", "com", "total"]) $("m-" + tipo + "-" + parte).textContent = R.formatarValor(r[tipo][parte]);
    }
    $("m-total").textContent = R.formatarValor(r.total);
    $("m-nome").textContent = dados.mei.nome || "Preencha os dados do MEI abaixo";
    $("m-cnpj").textContent = dados.mei.cnpj || "Preencha os dados do MEI abaixo";
    $("m-periodo").textContent = MESES[mes - 1] + " de " + ano;
    $("m-local").textContent = (dados.mei.cidade || "______________________") + ", ____/____/________";
    mostrar($("m-aviso"), r.semInfo
      ? (r.semInfo === 1 ? "1 entrada antiga deste mês não diz" : r.semInfo + " entradas antigas deste mês não dizem") +
        " se teve nota fiscal e está contando como sem nota. Se era indústria, também pode estar em comércio. Para corrigir, use Editar e salve."
      : "", "alerta");
  }

  function novoItemOrc(item) {
    const div = el("div", undefined, "item-orc");
    const campo = (rotulo, nome, valor, tamanho, teclado) => {
      const label = el("label", rotulo);
      const input = el("input");
      input.dataset.campo = nome;
      input.value = valor;
      input.maxLength = tamanho;
      input.autocomplete = "off";
      if (teclado) input.inputMode = teclado;
      label.append(input);
      return label;
    };
    const tirar = el("button", "Tirar");
    tirar.type = "button";
    tirar.setAttribute("aria-label", "Tirar item");
    tirar.onclick = () => {
      div.remove();
      $("o-mais").disabled = false;
      if (!$("o-itens").children.length) novoItemOrc();
      mudouOrc();
    };
    const i = item || { descricao: "", quantidade: "1", preco: "" };
    div.append(campo("Descrição", "descricao", i.descricao, 200), campo("Qtd.", "quantidade", i.quantidade, 11, "decimal"), campo("Preço unitário (R$)", "preco", i.preco, 14, "decimal"), tirar);
    $("o-itens").append(div);
    $("o-mais").disabled = $("o-itens").children.length >= MAX_ITENS;
    return div;
  }

  /** Itens digitados; linhas em branco ficam de fora. */
  function lerItensOrc() {
    return [...$("o-itens").children].map((div, i) => {
      const v = (nome) => div.querySelector("[data-campo=" + nome + "]").value.trim();
      return { linha: i + 1, descricao: v("descricao"), quantidade: v("quantidade"), preco: v("preco") };
    }).filter((i) => i.descricao || i.preco);
  }

  const lerValidade = () => {
    const t = $("form-orc").elements.validade.value.trim();
    return /^\d{1,3}$/.test(t) && Number(t) > 0 ? Number(t) : NaN;
  };

  function preencherOrc(r) {
    const texto = (v, padrao) => (typeof v === "string" ? v : padrao);
    const c = $("form-orc").elements;
    c.cliente.value = texto(r.cliente, "");
    c.data.value = R.dataValida(r.data) ? r.data : hoje();
    c.validade.value = texto(r.validade, "15");
    c.obs.value = texto(r.obs, "");
    $("o-itens").replaceChildren();
    const itens = Array.isArray(r.itens) ? r.itens.filter((i) => i && typeof i === "object").slice(0, MAX_ITENS) : [];
    itens.forEach((i) => novoItemOrc({ descricao: texto(i.descricao, ""), quantidade: texto(i.quantidade, "1"), preco: texto(i.preco, "") }));
    if (!itens.length) novoItemOrc();
  }

  function mudouOrc() {
    const c = $("form-orc").elements;
    try {
      localStorage.setItem(CHAVE_ORC, JSON.stringify({ cliente: c.cliente.value, data: c.data.value, validade: c.validade.value, obs: c.obs.value, itens: lerItensOrc() }));
    } catch (e) { /* o orçamento ainda pode ser impresso */ }
    desenharOrc();
  }

  function desenharOrc() {
    const c = $("form-orc").elements;
    const br = (iso) => iso.split("-").reverse().join("/");
    const data = R.dataValida(c.data.value) ? c.data.value : hoje();
    const validade = lerValidade();
    let total = 0;
    $("o-linhas").replaceChildren(...lerItensOrc().map((i) => {
      const q = R.lerQuantidade(i.quantidade);
      const p = R.lerValor(i.preco);
      const ok = !Number.isNaN(q) && !Number.isNaN(p);
      if (ok) total += R.subtotal(q, p);
      const tr = el("tr");
      const th = el("th", i.descricao || "—");
      th.scope = "row";
      tr.append(th, el("td", Number.isNaN(q) ? "—" : R.formatarQuantidade(q)), el("td", Number.isNaN(p) ? "—" : R.formatarValor(p)), el("td", ok ? R.formatarValor(R.subtotal(q, p)) : "—"));
      return tr;
    }));
    $("o-total").textContent = R.formatarValor(total);
    $("o-data").textContent = br(data);
    $("o-nome").textContent = dados.mei.nome || "Preencha os dados do MEI abaixo";
    $("o-mei").textContent = [dados.mei.cnpj && "CNPJ " + dados.mei.cnpj, dados.mei.cidade].filter(Boolean).join(" · ");
    $("o-cliente").textContent = c.cliente.value.trim() || "____________________";
    $("o-obs").textContent = c.obs.value.trim();
    $("o-validade").textContent = Number.isNaN(validade) ? "" : "Orçamento válido até " + br(R.somarDias(data, validade)) + ".";
  }

  let reciboId = null;

  function abrirRecibo(l) {
    const c = $("form-recibo").elements;
    reciboId = l.id;
    c.cliente.value = "";
    c.documento.value = "";
    c.referente.value = l.descricao;
    c.data.value = l.data;
    mostrar($("erro-recibo"), "");
    desenharRecibo();
    $("titulo-recibo").scrollIntoView({ block: "center" });
    c.cliente.focus({ preventScroll: true });
  }

  function desenharRecibo() {
    const l = dados.lancamentos.find((x) => x.id === reciboId && x.tipo === "entrada");
    $("recibo").hidden = !l;
    if (!l) { reciboId = null; return; }
    const c = $("form-recibo").elements;
    const doc = c.documento.value.trim();
    const docOk = R.cpfValido(doc) ? "CPF " : R.cnpjValido(doc) ? "CNPJ " : "";
    const data = R.dataValida(c.data.value) ? c.data.value : l.data;
    const [a, m, d] = data.split("-").map(Number);
    $("rc-valor").textContent = R.formatarValor(l.valor);
    $("rc-texto").textContent = "Recebi de " + (c.cliente.value.trim() || "____________________") +
      (docOk ? ", " + docOk + R.formatarDocumento(doc) : "") + ", a quantia de " + R.formatarValor(l.valor) +
      " (" + R.porExtenso(l.valor) + "), referente a: " + c.referente.value.trim().replace(/\.+$/, "") + ".";
    $("rc-local").textContent = (dados.mei.cidade ? dados.mei.cidade + ", " : "") + (d === 1 ? "1º" : d) + " de " + MESES[m - 1].toLowerCase() + " de " + a + ".";
    $("rc-nome").textContent = dados.mei.nome || "Preencha os dados do MEI abaixo";
    $("rc-cnpj").textContent = dados.mei.cnpj && "CNPJ " + dados.mei.cnpj;
  }

  function ajustarTipo() {
    const entrada = formLanc.elements.tipo.value === "entrada";
    $("campo-receita").hidden = !entrada;
    $("campo-receita").disabled = !entrada;
  }

  function limparForm() {
    const { tipo, receita, nota } = formLanc.elements;
    const anterior = [tipo.value, receita.value, nota.checked];
    formLanc.reset();
    [tipo.value, receita.value, nota.checked] = anterior; // quem lança em sequência costuma repetir o tipo
    formLanc.elements.data.value = hoje();
    editando = null;
    $("titulo-form").textContent = "Novo lançamento";
    $("salvar-lanc").textContent = "Salvar lançamento";
    $("cancelar-edicao").hidden = true;
    mostrar($("erro-lanc"), "");
    ajustarTipo();
  }

  function preencherLanc(l, data) {
    const c = formLanc.elements;
    c.tipo.value = l.tipo;
    if (l.receita) c.receita.value = l.receita;
    c.nota.checked = l.nota === true;
    c.valor.value = (l.valor / 100).toFixed(2).replace(".", ",");
    c.data.value = data;
    c.descricao.value = l.descricao;
    $("cancelar-edicao").hidden = false;
    mostrar($("erro-lanc"), "");
    ajustarTipo();
    $("titulo-form").scrollIntoView({ block: "center" });
    c.valor.focus({ preventScroll: true });
  }

  function editarLanc(l) {
    editando = l.id;
    $("titulo-form").textContent = "Editar lançamento";
    $("salvar-lanc").textContent = "Salvar alteração";
    $("cancelar-edicao").textContent = "Cancelar edição";
    preencherLanc(l, l.data);
  }

  /** Copia para o formulário com a data de hoje. Só vira lançamento quando a pessoa salvar. */
  function repetirLanc(l) {
    editando = null;
    $("titulo-form").textContent = "Repetir lançamento";
    $("salvar-lanc").textContent = "Salvar lançamento";
    $("cancelar-edicao").textContent = "Cancelar";
    preencherLanc(l, hoje());
  }

  function preencherEmpregado() {
    formMei.elements.empregado.checked = dados.mei.empregadoAnos.includes(ano);
  }

  function mudarAno(novo) {
    if (novo === ano) return;
    ano = novo;
    preencherEmpregado();
    mostrar($("msg-mei"), "");
  }

  function preencherMei() {
    const c = formMei.elements;
    c.nome.value = dados.mei.nome;
    c.cnpj.value = dados.mei.cnpj;
    c.cidade.value = dados.mei.cidade;
    c.abertura.value = dados.mei.abertura;
    c.limite.value = (dados.mei.limite / 100).toLocaleString("pt-BR", { minimumFractionDigits: 2 });
    preencherEmpregado();
  }

  function baixar(nome, conteudo, tipo) {
    const url = URL.createObjectURL(new Blob([conteudo], { type: tipo }));
    const a = el("a");
    a.href = url;
    a.download = nome;
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  }

  $("ano").onchange = (e) => { mudarAno(Number(e.target.value)); desenhar(); };
  MESES.forEach((m, i) => $("f-mes").append(new Option(m, i + 1)));
  $("f-mes").onchange = desenhar;
  $("f-busca").oninput = desenhar;
  $("f-limpar").onclick = () => { limparFiltro(); desenhar(); $("f-busca").focus(); };
  formLanc.addEventListener("change", ajustarTipo);
  $("cancelar-edicao").onclick = limparForm;

  formLanc.onsubmit = (e) => {
    e.preventDefault();
    const c = formLanc.elements;
    const valor = R.lerValor(c.valor.value);
    const descricao = c.descricao.value.trim();
    const erro = Number.isNaN(valor) ? "Digite um valor válido, como 150,00." : !R.dataValida(c.data.value) ? "Escolha uma data válida." : !descricao ? "Escreva uma descrição." : "";
    if (erro) return mostrar($("erro-lanc"), erro, "perigo");
    const tipo = c.tipo.value;
    const l = { id: editando || novoId(), tipo, data: c.data.value, valor, descricao, receita: tipo === "entrada" ? c.receita.value : null, nota: tipo === "entrada" ? c.nota.checked : null };
    if (!gravar({ ...dados, lancamentos: [...dados.lancamentos.filter((x) => x.id !== l.id), l] })) {
      return mostrar($("erro-lanc"), "O lançamento não foi salvo. Veja o aviso no topo da página.", "perigo");
    }
    protegerDados(true);
    mudarAno(Number(l.data.slice(0, 4)));
    // O que acabou de ser salvo não pode sumir por causa de um filtro
    if (!R.filtrar([l], ano, Number($("f-mes").value), $("f-busca").value).length) limparFiltro();
    limparForm();
    desenhar();
  };

  formMei.onsubmit = (e) => {
    e.preventDefault();
    const c = formMei.elements;
    const cnpj = c.cnpj.value.trim();
    const limite = R.lerValor(c.limite.value);
    if (cnpj && !R.cnpjValido(cnpj)) return mostrar($("msg-mei"), "CNPJ inválido. Confira os caracteres.", "perigo");
    if (Number.isNaN(limite)) return mostrar($("msg-mei"), "Digite um limite válido, como 81.000,00.", "perigo");
    const mei = {
      nome: c.nome.value.trim(),
      cnpj: cnpj && R.formatarDocumento(cnpj),
      cidade: c.cidade.value.trim(),
      abertura: c.abertura.value,
      limite,
      empregadoAnos: [...dados.mei.empregadoAnos.filter((a) => a !== ano), ...(c.empregado.checked ? [ano] : [])].sort((a, b) => a - b),
    };
    if (!gravar({ ...dados, mei })) return mostrar($("msg-mei"), "Os dados não foram salvos. Veja o aviso no topo da página.", "perigo");
    preencherMei();
    desenhar();
    mostrar($("msg-mei"), "Dados salvos.");
  };

  // Só um documento sai por vez. Volta ao anual no próximo toque ou tecla, e não no "afterprint",
  // porque no celular ele pode disparar antes de a impressão ser montada.
  const doc = document.body.dataset;
  const voltarAoAnual = () => { doc.doc = "anual"; };
  window.addEventListener("pointerdown", voltarAoAnual, true);
  window.addEventListener("keydown", voltarAoAnual, true);
  function imprimir(qual) {
    doc.doc = qual;
    window.print();
  }
  const nomePdf = () => doc.doc === "mensal" ? "receitas-mei-" + ano + "-" + $("m-mes").value.padStart(2, "0")
    : doc.doc === "recibo" ? "recibo-" + $("form-recibo").elements.data.value
    : doc.doc === "orcamento" ? "orcamento-" + $("form-orc").elements.data.value : "relatorio-mei-" + ano;

  $("imprimir").onclick = () => imprimir("anual");
  $("imprimir-mensal").onclick = () => {
    if (!dados.mei.nome || !dados.mei.cnpj) return mostrar($("m-aviso"), "Antes de imprimir, preencha nome e CNPJ em Dados do MEI, no fim da página.", "perigo");
    imprimir("mensal");
  };
  // Começa no mês que se declara agora: até o dia 20, o anterior
  MESES.forEach((m, i) => $("m-mes").append(new Option(m, i + 1)));
  $("m-mes").value = String(Math.max(1, Number(hoje().slice(5, 7)) - (Number(hoje().slice(8)) <= 20 ? 1 : 0)));
  $("m-mes").onchange = desenharMensal;

  $("abrir-orc").onclick = () => {
    const abrir = $("corpo-orc").hidden;
    $("corpo-orc").hidden = !abrir;
    $("abrir-orc").textContent = abrir ? "Fechar orçamento" : "Fazer orçamento";
    $("abrir-orc").setAttribute("aria-expanded", abrir);
  };
  $("form-orc").oninput = mudouOrc;
  $("form-orc").onsubmit = (e) => e.preventDefault(); // Enter em um campo não deve imprimir
  $("o-mais").onclick = () => novoItemOrc().querySelector("input").focus();
  $("limpar-orc").onclick = () => {
    if (!confirm("Apagar este orçamento e começar outro?")) return;
    try { localStorage.removeItem(CHAVE_ORC); } catch (e) { /* nada guardado */ }
    preencherOrc({});
    mostrar($("erro-orc"), "");
    desenharOrc();
  };
  $("imprimir-orc").onclick = () => {
    const c = $("form-orc").elements;
    const itens = lerItensOrc();
    const ruim = itens.find((i) => !i.descricao || Number.isNaN(R.lerQuantidade(i.quantidade)) || Number.isNaN(R.lerValor(i.preco)));
    const erro = !dados.mei.nome ? "Antes de imprimir, preencha seu nome em Dados do MEI, no fim da página."
      : !c.cliente.value.trim() ? "Escreva o nome do cliente."
      : !R.dataValida(c.data.value) ? "Escolha uma data válida."
      : Number.isNaN(lerValidade()) ? "Digite a validade em dias, de 1 a 999."
      : !itens.length ? "Adicione pelo menos um item."
      : ruim ? "Confira o item " + ruim.linha + ": ele precisa de descrição, quantidade e preço válidos, como 2 e 150,00." : "";
    mostrar($("erro-orc"), erro, "perigo");
    if (!erro) imprimir("orcamento");
  };

  $("form-recibo").oninput = desenharRecibo;
  $("fechar-recibo").onclick = () => { reciboId = null; desenharRecibo(); };
  $("form-recibo").onsubmit = (e) => {
    e.preventDefault();
    const c = e.target.elements;
    const documento = c.documento.value.trim();
    const erro = !dados.mei.nome ? "Antes de imprimir, preencha seu nome em Dados do MEI, no fim da página."
      : !c.cliente.value.trim() ? "Escreva o nome do cliente."
      : documento && !R.cpfValido(documento) && !R.cnpjValido(documento) ? "CPF ou CNPJ do cliente inválido. Confira ou deixe em branco."
      : !c.referente.value.trim() ? "Escreva a que se refere o recibo."
      : !R.dataValida(c.data.value) ? "Escolha uma data válida." : "";
    mostrar($("erro-recibo"), erro, "perigo");
    if (!erro) imprimir("recibo");
  };
  // O título da página vira o nome sugerido do PDF
  window.addEventListener("beforeprint", () => { document.title = nomePdf(); });
  window.addEventListener("afterprint", () => { document.title = "Controlei"; });
  $("csv").onclick = () => baixar("controlei-" + ano + ".csv", R.gerarCSV(dados.lancamentos, ano), "text/csv;charset=utf-8");

  const baixarCopia = () => {
    if (bloqueado) return mostrar($("msg-copia"), "Os dados salvos estão ilegíveis, então não há cópia válida para baixar.", "perigo");
    baixar("controlei-copia-" + hoje() + ".json", JSON.stringify(dados, null, 2), "application/json");
    gravarCopia({ ultima: hoje() });
    desenharCopia();
    mostrar($("msg-copia"), "Cópia baixada. Confira o arquivo na pasta de downloads e guarde também fora deste aparelho.");
  };
  $("baixar").onclick = baixarCopia;
  $("baixar-lembrete").onclick = () => { baixarCopia(); $("msg-copia").scrollIntoView({ block: "center" }); };
  $("restaurar").onclick = () => $("arquivo").click();
  $("arquivo").onchange = async (e) => {
    const arquivo = e.target.files[0];
    e.target.value = "";
    if (!arquivo) return;
    try {
      let lido;
      try { lido = JSON.parse(await arquivo.text()); } catch (_) { throw new Error("Este arquivo não é um backup do Controlei."); }
      const novos = R.validarDados(lido, Number(hoje().slice(0, 4)));
      if (!confirm("Restaurar " + novos.lancamentos.length + " lançamento(s)? Isso substitui tudo o que está neste navegador (" + dados.lancamentos.length + " lançamento(s)).")) return;
      if (!gravar(novos, true)) throw new Error("A cópia não foi restaurada. Veja o aviso no topo da página.");
      gravarCopia({ ultima: hoje() }); // o que está na tela agora existe no arquivo
      limparForm();
      preencherMei();
      desenhar();
      mostrar($("msg-copia"), "Cópia restaurada.");
    } catch (erro) {
      mostrar($("msg-copia"), erro.message, "perigo");
    }
  };

  // Outra aba alterou os dados: recarrega para uma não apagar o que a outra salvou
  window.addEventListener("storage", (e) => {
    if (e.key === CHAVE_COPIA) return desenharCopia();
    if (e.key !== CHAVE && e.key !== null) return;
    carregar();
    if (editando && !dados.lancamentos.some((l) => l.id === editando)) limparForm();
    preencherMei();
    desenhar();
  });

  // Aplicativo: instalação e uso sem internet
  let convite = null;
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    convite = e;
    $("acoes-instalar").hidden = false;
  });
  $("botao-instalar").onclick = () => {
    if (!convite) return;
    convite.prompt();
    convite = null; // o navegador só aceita usar cada convite uma vez
    $("acoes-instalar").hidden = true;
  };
  window.addEventListener("appinstalled", () => { $("instalar").hidden = true; });
  $("instalar").hidden = matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
  if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => { /* sem ele, só não abre offline */ });

  carregar();
  limparForm();
  preencherMei();
  let rascunho = null;
  try { rascunho = JSON.parse(localStorage.getItem(CHAVE_ORC)); } catch (e) { /* começa em branco */ }
  preencherOrc(rascunho || {});
  desenhar();
  protegerDados(false);
})();
