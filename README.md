# Controlei

Gestão simples para MEI: fluxo de caixa, termômetro do limite anual, clientes/fornecedores, estoque básico e relatório para a DASN-SIMEI.

**Stack:** Next.js 14 (App Router) · TypeScript · Tailwind · Prisma · PostgreSQL · Zod · Recharts

A especificação completa (arquitetura, banco, wireframes, API, segurança e UX) está em [docs/ESPECIFICACAO.md](docs/ESPECIFICACAO.md).

## Rodando localmente

Requisitos: Node 20+ e Docker (ou um PostgreSQL próprio).

```bash
npm install
cp .env.example .env        # depois troque o AUTH_SECRET: openssl rand -base64 48
docker compose up -d        # PostgreSQL na porta 5433
npx prisma migrate dev      # cria as tabelas
npm run dev                 # http://localhost:3000
```

Acesse `/cadastro`, crie a conta do MEI e comece a lançar.

## Scripts

| Comando | O que faz |
|---|---|
| `npm run dev` | Servidor de desenvolvimento |
| `npm run build && npm start` | Build e servidor de produção |
| `npm run db:migrate` | Cria/aplica migrações em dev |
| `npm run db:deploy` | Aplica migrações em produção |
| `npm run db:studio` | Interface visual do banco (Prisma Studio) |
| `npm run db:sql` | Regenera `db/schema.sql` a partir do `schema.prisma` |
| `npm run typecheck` | Checagem de tipos |

## Pendências conhecidas

- Tela de configurações (editar dados do MEI, limite anual, "teve empregado", trocar senha, sair de todos os dispositivos — a API de logout global já existe).
- Edição de lançamentos (hoje: mudar status, cancelar ou excluir).
- Recuperação de senha por e-mail.
- Rate limit do login é em memória; usar Redis em produção com várias instâncias.
