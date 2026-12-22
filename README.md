# Controlei

Controle simples para MEI, direto no navegador: entradas, saídas, limite anual e relatório para imprimir na hora da declaração (DASN-SIMEI).

É uma página estática publicada no GitHub Pages. **Não precisa de Docker, banco de dados, servidor nem instalação.**

## Seus dados

Os lançamentos ficam só no navegador em que você usa a página. Eles não vão para o GitHub nem para outro lugar. Por isso:

- cada navegador ou aparelho tem os próprios dados;
- limpar os dados do navegador apaga os lançamentos;
- a página lembra você quando há mudanças sem cópia há 15 dias ou quando nunca houve cópia;
- use **Baixar cópia** com frequência, e **Restaurar cópia** para recuperar ou levar para outro aparelho.

Nunca coloque o arquivo da cópia neste repositório.

## Arquivos

| Arquivo | O que faz |
|---|---|
| `index.html`, `style.css` | Página e visual, incluindo a impressão |
| `app.js` | Formulários, lista, relatório e cópia de segurança |
| `regras.js` | Cálculos: valores, limite do MEI, CNPJ e CSV |
| `testes/` | Testes dos cálculos: `node --test` |

A versão com login, banco de dados, clientes e estoque está na branch `versao-completa`.
