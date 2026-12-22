# Controlei – controle simples para MEI

Responda sempre em **português do Brasil**. Este projeto **não** tem relação com o projeto Arduino/CYD descrito no CLAUDE.md da pasta pai.

- `main` é uma página estática (HTML, CSS e JavaScript puros) publicada pelo GitHub Pages a partir da raiz. Sem build, dependências, servidor ou Docker.
- A versão Next.js + PostgreSQL está na branch `versao-completa`.
- Os dados ficam no `localStorage` (chave `controlei:dados`). Mudou o formato? Aumente `versao` e converta os dados antigos em `validarDados`.
- Dinheiro sempre em **centavos (inteiro)**; datas como texto `AAAA-MM-DD`; "hoje" no fuso America/Sao_Paulo.
- Cálculos ficam só em `regras.js`, com testes em `testes/`. Rode `node --test`.
- Texto digitado pelo usuário entra na tela por `textContent`, nunca por `innerHTML`.
- Tudo na `main` pode ficar público: nunca commitar cópias de segurança nem dados reais.
