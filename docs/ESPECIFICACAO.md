# Controlei — Especificação técnica

Sistema web de gestão simples para MEI (Microempreendedor Individual): fluxo de caixa, termômetro do limite anual, clientes/fornecedores, estoque básico e relatório para a DASN-SIMEI.

---

## 1. Arquitetura & estrutura de pastas

### Stack escolhida

| Camada | Tecnologia | Por quê |
|---|---|---|
| Frontend + Backend | **Next.js 14 (App Router)** + TypeScript | Um único projeto: páginas renderizadas no servidor (rápidas no celular) + rotas de API no mesmo deploy |
| Estilo | **Tailwind CSS** | Design limpo e responsivo sem CSS solto |
| Banco | **PostgreSQL** via **Prisma ORM** | Tipagem ponta a ponta, migrações versionadas |
| Validação | **Zod** | Mesmo schema valida a API e documenta o contrato |
| Autenticação | JWT (lib `jose`) em cookie **httpOnly** + senha com **bcrypt** | Sem dependência externa; fácil trocar por Supabase Auth/Auth.js depois |
| Gráficos | **Recharts** | Leve e responsivo |
| Exportação | CSV no servidor; PDF via impressão do navegador (`@media print`) | Zero dependência pesada |

### Fluxo de uma requisição

```
Navegador ──► middleware.ts (verifica JWT, bloqueia origem externa em POST/PATCH/DELETE)
            ├─► Páginas (Server Components) ──► lib/queries.ts ──► Prisma ──► PostgreSQL
            └─► /api/* (Route Handlers) ──► Zod ──► regras (lib/mei.ts) ──► Prisma
```

As páginas leem dados direto no servidor (sem “loading” no primeiro acesso). Componentes interativos (`"use client"`) fazem `fetch` nas rotas `/api/*` e chamam `router.refresh()` para atualizar os números.

### Estrutura

```
Controlei/
├── prisma/
│   ├── schema.prisma            # modelo de dados (fonte da verdade)
│   └── migrations/              # migrações SQL versionadas
├── db/schema.sql                # SQL completo gerado (npm run db:sql)
├── docs/ESPECIFICACAO.md        # este documento
├── src/
│   ├── middleware.ts            # proteção de rotas + CSRF por Origin
│   ├── app/
│   │   ├── (auth)/login, cadastro            # telas públicas
│   │   ├── (app)/layout.tsx                  # exige sessão; monta o AppShell
│   │   ├── (app)/dashboard                   # painel principal
│   │   ├── (app)/transacoes                  # fluxo de caixa completo
│   │   ├── (app)/clientes                    # clientes e fornecedores
│   │   ├── (app)/produtos                    # produtos/serviços + estoque
│   │   ├── (app)/relatorios                  # DASN-SIMEI (CSV / PDF)
│   │   └── api/
│   │       ├── auth/{register,login,logout}
│   │       ├── transactions (+ [id])         # ★ valida limite MEI
│   │       ├── customers (+ [id])
│   │       ├── products (+ [id])
│   │       └── reports/dasn                  # JSON ou CSV
│   ├── components/              # AppShell, MetricCard, MeiThermometer, RevenueChart,
│   │                            # TransactionsTable, TransactionModal, Modal, Alert...
│   └── lib/
│       ├── mei.ts               # ★ regras do limite (proporcional, 70/90/100/120%)
│       ├── queries.ts           # consultas do painel e da DASN
│       ├── validators.ts        # schemas Zod
│       ├── auth.ts / jwt.ts     # sessão
│       ├── api.ts               # wrapper de erros das rotas
│       ├── money.ts / dates.ts / cnpj.ts
│       └── rate-limit.ts
└── docker-compose.yml           # PostgreSQL local (porta 5433)
```

---

## 2. Modelagem de dados

Regras gerais:
- **Dinheiro em centavos (`INTEGER`)** — nunca `float`. `R$ 12,50` → `1250`.
- **Datas de lançamento como `DATE`** (sem hora). O “hoje” é calculado no fuso `America/Sao_Paulo`.
- Todas as tabelas de negócio têm `user_id` e **toda consulta filtra por ele** (isolamento entre MEIs).

```
users 1───N transactions N───1 customers
  │                │
  │                └──────N───1 products_services
  ├───N customers
  └───N products_services
```

SQL (resumo — o completo está em `db/schema.sql`):

```sql
CREATE TYPE "TransactionType"   AS ENUM ('INCOME', 'EXPENSE');
CREATE TYPE "TransactionStatus" AS ENUM ('PAID', 'PENDING', 'CANCELED');
CREATE TYPE "RevenueKind"       AS ENUM ('COMMERCE_INDUSTRY', 'SERVICES');  -- exigido pela DASN
CREATE TYPE "PartyKind"         AS ENUM ('CUSTOMER', 'SUPPLIER', 'BOTH');
CREATE TYPE "ItemType"          AS ENUM ('PRODUCT', 'SERVICE');

CREATE TABLE users (
  id                 UUID PRIMARY KEY,
  name               VARCHAR(120) NOT NULL,
  email              VARCHAR(160) NOT NULL UNIQUE,
  password_hash      TEXT NOT NULL,                 -- bcrypt custo 12
  cnpj               CHAR(14) NOT NULL UNIQUE,      -- só dígitos, validado (DV)
  razao_social       VARCHAR(160) NOT NULL,
  nome_fantasia      VARCHAR(160),
  opening_date       DATE NOT NULL,                 -- base do limite proporcional
  annual_limit_cents INTEGER NOT NULL DEFAULT 8100000,  -- R$ 81.000 (configurável)
  has_employee       BOOLEAN NOT NULL DEFAULT false,    -- pergunta da DASN
  token_version      INTEGER NOT NULL DEFAULT 0,        -- "sair de todos os dispositivos"
  created_at, updated_at TIMESTAMP
);

CREATE TABLE customers (
  id UUID PRIMARY KEY, user_id UUID NOT NULL REFERENCES users ON DELETE CASCADE,
  kind "PartyKind" NOT NULL DEFAULT 'CUSTOMER',
  name VARCHAR(160) NOT NULL, document VARCHAR(14), email VARCHAR(160),
  phone VARCHAR(20), notes VARCHAR(500), created_at, updated_at
);

CREATE TABLE products_services (
  id UUID PRIMARY KEY, user_id UUID NOT NULL REFERENCES users ON DELETE CASCADE,
  type "ItemType" NOT NULL DEFAULT 'PRODUCT',
  name VARCHAR(160) NOT NULL, sku VARCHAR(40),
  price_cents INTEGER NOT NULL DEFAULT 0, cost_cents INTEGER,
  stock_qty INTEGER,     -- NULL para serviço
  min_stock INTEGER,     -- alerta de estoque baixo
  active BOOLEAN NOT NULL DEFAULT true,   -- "excluir" = desativar (preserva histórico)
  created_at, updated_at
);

CREATE TABLE transactions (
  id UUID PRIMARY KEY, user_id UUID NOT NULL REFERENCES users ON DELETE CASCADE,
  type "TransactionType" NOT NULL,
  status "TransactionStatus" NOT NULL DEFAULT 'PAID',
  description VARCHAR(200) NOT NULL, category VARCHAR(60) NOT NULL,
  amount_cents INTEGER NOT NULL,          -- sempre positivo; sinal vem do type
  date DATE NOT NULL,
  revenue_kind "RevenueKind",             -- obrigatório em receitas
  payment_method VARCHAR(30),
  customer_id UUID REFERENCES customers ON DELETE SET NULL,
  product_service_id UUID REFERENCES products_services ON DELETE SET NULL,
  quantity INTEGER,
  created_at, updated_at
);
CREATE INDEX ON transactions (user_id, date);
CREATE INDEX ON transactions (user_id, type, date);
```

### Regras do limite MEI (`src/lib/mei.ts`)

| Situação | Cálculo / faixa | Nível na UI |
|---|---|---|
| Limite do ano | `annual_limit_cents` (R$ 81.000) | — |
| Ano de abertura | `limite / 12 × meses ativos` (mês de abertura conta inteiro) | — |
| < 70% | | `ok` (verde) |
| 70% – 90% | | `atencao` (amarelo) |
| 90% – 100% | | `critico` (laranja) |
| 100% – 120% | DAS complementar sobre o excesso; vira ME no ano seguinte | `excedido` (vermelho) |
| > 120% | Desenquadramento retroativo | `desenquadrado` — **API exige confirmação** |

Receita considerada: lançamentos `INCOME` com status ≠ `CANCELED`, pela data do lançamento. O limite fica em coluna própria para acompanhar eventuais mudanças na lei sem novo deploy.

---

## 3. Layout & wireframe da dashboard

### Desktop (≥ 768px)

```
┌──────────────┬──────────────────────────────────────────────────────────────────┐
│ Controlei    │  Olá, Ana                                                        │
│ Ana Doces    │  Resumo de Out/2026                                              │
│              │ ┌──────────────────────────────────────────────────────────────┐ │
│[+ Novo lanç.]│ │ ⚠ Limite do MEI: você passou de 70% do limite anual.          │ │
│              │ └──────────────────────────────────────────────────────────────┘ │
│ ▦ Painel     │ ┌─────────────┐┌─────────────┐┌─────────────┐┌─────────────────┐ │
│ ⇅ Caixa      │ │FATURAMENTO  ││DESPESAS OUT ││SALDO ATUAL  ││TETO MEI 2026    │ │
│ ☺ Clientes   │ │R$ 30.100,00 ││R$ 76,90     ││R$ 30.023,10 ││74,3%   Atenção  │ │
│ ▤ Estoque    │ │(verde)      ││(vermelho)   ││recebido−pago││▓▓▓▓▓▓▓▓▓░░░ 70 90│ │
│ ▧ DASN       │ └─────────────┘└─────────────┘└─────────────┘│resta R$10.400,00│ │
│              │                                              └─────────────────┘ │
│              │ ┌ Entradas x Saídas em 2026 ───────────────────────────────────┐ │
│              │ │  ▂  ▃  ▅  ▂  ▆  ▇  ▃  ▅  ▂  █        (barras verde/vermelho) │ │
│              │ │ Jan Fev Mar Abr Mai Jun Jul Ago Set Out Nov Dez               │ │
│              │ └──────────────────────────────────────────────────────────────┘ │
│              │ ┌ Últimas transações ─────────────────────────── Ver todas → ─┐ │
│              │ │ (Todas) (Entradas) (Saídas) (Pendentes)        [Buscar...  ] │ │
│ Ana Teste    │ │ 12/10  DAS outubro          Pago      − R$ 76,90  Cancelar…  │ │
│ Sair         │ │ 11/10  Buffet casamento     Pago   + R$ 30.000,00 Cancelar…  │ │
└──────────────┴──────────────────────────────────────────────────────────────────┘
```

### Mobile (< 768px)

```
┌───────────────────────┐
│ Controlei        Sair │  ← header fixo
├───────────────────────┤
│ Olá, Ana              │
│ ⚠ alerta do limite    │
│ ┌───────────────────┐ │
│ │ FATURAMENTO OUT   │ │  ← cards empilhados (1 coluna)
│ │ R$ 30.100,00      │ │
│ └───────────────────┘ │
│ ┌───────────────────┐ │
│ │ TETO MEI 74,3%    │ │
│ │ ▓▓▓▓▓▓▓▓░░░       │ │
│ └───────────────────┘ │
│ Buffet  + R$ 30.000   │  ← lista em cards no lugar de tabela
│                  (+)  │  ← botão flutuante "novo lançamento"
├───┬────┬────┬────┬────┤
│ ▦ │ ⇅  │ ☺  │ ▤  │ ▧  │  ← navegação inferior (alcance do polegar)
└───┴────┴────┴────┴────┘
```

### Cards de métricas

| Card | Fórmula | Cor |
|---|---|---|
| Faturamento do mês | Σ `INCOME` do mês, status ≠ CANCELED | verde |
| Despesas do mês | Σ `EXPENSE` do mês, status ≠ CANCELED (+ resultado do mês na legenda) | vermelho |
| Saldo atual | Σ `INCOME` PAID − Σ `EXPENSE` PAID (todo o período) | neutro / vermelho se negativo |
| Termômetro do teto MEI | receita do ano ÷ limite (proporcional) | verde → amarelo → laranja → vermelho, marcas em 70% e 90% |

### Tabela de últimas transações
- Filtros rápidos em *chips*: **Todas / Entradas / Saídas / Pendentes** + busca por texto (descrição, categoria, cliente). Filtragem instantânea no cliente.
- Ações por linha: **Recebido/Pago** (só pendentes), **Cancelar**, **Excluir** (com confirmação). Cancelar/excluir devolve o estoque automaticamente.
- Desktop: tabela. Mobile: lista com valor alinhado à direita.

### Lançamento rápido (o fluxo mais usado)
Modal aberto pelo botão “+” de qualquer tela: **Entrada/Saída → valor (foco automático, teclado numérico) → descrição → categoria**. Data já vem com hoje e pagamento “Pix”. Ao escolher um produto, descrição, preço e categoria são preenchidos e o tipo de receita da DASN é inferido.

---

## 4. Código das rotas principais

| Arquivo | O que mostra |
|---|---|
| `src/app/(app)/dashboard/page.tsx` | Dashboard em Server Component + Tailwind |
| `src/components/MeiThermometer.tsx` | Termômetro do teto com barra e níveis |
| `src/components/TransactionsTable.tsx` | Tabela com filtros rápidos (desktop/mobile) |
| `src/app/api/transactions/route.ts` | **POST com validação do limite MEI** |
| `src/lib/mei.ts` | Regras de cálculo do limite |

### Contrato do `POST /api/transactions`

```http
POST /api/transactions
Content-Type: application/json

{
  "type": "INCOME",
  "description": "Buffet casamento",
  "category": "Prestacao de servico",
  "amount": "30.000,00",          // aceita "30000.00" ou 30000
  "date": "2026-10-11",
  "revenueKind": "SERVICES",      // opcional se productServiceId for informado
  "status": "PAID",               // PAID | PENDING
  "customerId": "uuid?", "productServiceId": "uuid?", "quantity": 1,
  "confirmExceed": false
}
```

| Resposta | Quando |
|---|---|
| `201 { transaction, mei }` | Salvo. `mei.level` diz se a UI deve exibir alerta (atencao/critico/excedido) |
| `409 { code: "MEI_LIMIT_EXCEEDED", mei }` | Levaria o faturamento a > 120% do limite. Reenviar com `confirmExceed: true` |
| `409 { code: "LOW_STOCK" }` | Venda maior que o estoque. Reenviar com `confirmExceed: true` |
| `422 { details }` | Erro de validação (Zod) por campo |
| `401` | Sem sessão |

O cálculo e a inserção acontecem dentro de `prisma.$transaction`, assim como a baixa de estoque.

Trecho central:

```ts
const result = await prisma.$transaction(async (tx) => {
  const countsForLimit = data.type === "INCOME" && data.status !== "CANCELED";
  const currentRevenue = await getYearRevenueCents(user.id, year, tx);
  const after = meiStatus(currentRevenue + (countsForLimit ? data.amount : 0), limitCents);

  if (countsForLimit && after.level === "desenquadrado" && !data.confirmExceed) {
    throw new HttpError(409, after.message, { code: "MEI_LIMIT_EXCEEDED", mei: after });
  }
  const transaction = await tx.transaction.create({ data: { ... } });
  // baixa/reposição de estoque...
  return { transaction, mei: after };
});
```

### Demais endpoints

| Método | Rota | Descrição |
|---|---|---|
| POST | `/api/auth/register` | Cria conta (valida CNPJ) e abre sessão |
| POST | `/api/auth/login` | Login (rate limit 5 tentativas / 15 min) |
| POST | `/api/auth/logout[?all=1]` | Sai; `all=1` derruba todas as sessões |
| GET | `/api/transactions?type&status&year&q` | Lista com filtros |
| PATCH | `/api/transactions/:id` | Muda status (pago/cancelado) |
| DELETE | `/api/transactions/:id` | Exclui (devolve estoque) |
| GET/POST | `/api/customers` · PATCH/DELETE `/:id` | Clientes/fornecedores |
| GET/POST | `/api/products` · DELETE `/:id` (desativa) | Produtos/serviços |
| GET | `/api/reports/dasn?year=2026&format=csv` | Totais da DASN (JSON) ou planilha CSV |

---

## 5. Segurança & UX para web

### Login e sessão (implementado)
- **Senha com bcrypt (custo 12)**; política mínima de 8 caracteres com letra e número.
- **Cookie `httpOnly` + `SameSite=Lax` + `Secure` em produção** — o token nunca fica acessível ao JavaScript (protege contra XSS roubar sessão). Nada de token em `localStorage`.
- **Expiração de 8h**. Ao expirar, a API responde 401 e o front redireciona para `/login?expired=1&next=...` mostrando “Sua sessão expirou”.
- **Sair de todos os dispositivos**: `token_version` no usuário; incrementar invalida todos os JWTs emitidos.
- **Rate limit no login** (5 tentativas/15 min por IP+e-mail) e comparação de hash mesmo com e-mail inexistente (evita descobrir e-mails por tempo de resposta).
- **Mensagens genéricas** (“E-mail ou senha incorretos”, “Não foi possível concluir o cadastro”) para não revelar contas existentes.
- **CSRF**: middleware rejeita POST/PATCH/DELETE com `Origin` de outro domínio + `SameSite=Lax`.
- **Open redirect**: o parâmetro `next` só aceita caminhos internos.
- **Isolamento entre usuários (IDOR)**: toda query filtra `user_id`; cliente/produto informado num lançamento é verificado como pertencente ao usuário.
- **Validação no servidor com Zod** em toda entrada (a validação do front é só conforto).
- **CSV seguro**: células que começam com `= + - @` são escapadas (evita injeção de fórmula no Excel).
- **Headers**: `X-Frame-Options: DENY`, `nosniff`, `HSTS`, `Referrer-Policy`, `Permissions-Policy` (em `next.config.mjs`).

### Próximos passos de segurança (produção)
- Rate limit distribuído (Redis/Upstash) — o atual é em memória, por processo.
- Recuperação de senha por e-mail com token de uso único (expira em 30 min).
- 2FA opcional (TOTP).
- Content-Security-Policy com nonce.
- Backups automáticos do PostgreSQL e logs de auditoria (quem alterou o quê).
- LGPD: exportar e excluir conta (dados de clientes são dados pessoais).

### UX (implementado)
- **Mobile-first**: navegação inferior, botão flutuante “+”, modal em formato *bottom sheet*, `inputMode="decimal"` para abrir teclado numérico.
- **Lançar em ~5 segundos**: campos com padrão (hoje, Pix, pago), foco automático no valor, preenchimento a partir do produto.
- **Cores com significado fixo**: verde = entrada, vermelho = saída, amarelo/laranja = atenção.
- **Alertas em camadas**: banner no painel (≥ 70%), aviso pós-lançamento (modal), bloqueio com confirmação explícita (> 120%), alerta de estoque baixo.
- **Estados vazios orientam a ação** (“Toque em + para registrar o primeiro”).
- **Ações destrutivas pedem confirmação**; produtos são desativados, não apagados.
- Acessibilidade: `label` em todos os campos, `role="progressbar"` no termômetro, `role="alert"` em erros, fechar modal com `Esc`.

### Ideias de evolução
- PWA (instalar na tela inicial, funcionar offline com fila de sincronização).
- Lembrete do DAS mensal (dia 20) e da DASN (31/05) por e-mail/notificação.
- Lançamentos recorrentes (aluguel, internet).
- Importar extrato OFX do banco.
- Emissão de recibo simples em PDF para o cliente.
