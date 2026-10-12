# Controlei – gestão simples para MEI

Responda sempre em **português do Brasil**. Este projeto é web (Next.js) e **não** tem relação com o projeto Arduino/CYD descrito no CLAUDE.md da pasta pai.

- Stack: Next.js 14 App Router + TypeScript + Tailwind + Prisma/PostgreSQL + Zod. Especificação em `docs/ESPECIFICACAO.md`.
- Banco local: `docker compose up -d` (porta **5433**, pois a 5432 é do PostgreSQL do sistema).
- Dinheiro sempre em **centavos (Int)**; datas de lançamento `@db.Date` em UTC; "hoje" via `todayISO()` (fuso America/Sao_Paulo).
- Toda query de dados de negócio deve filtrar por `userId`.
- Regras do limite MEI ficam só em `src/lib/mei.ts`.
- Rotas de API usam o wrapper `route()` de `src/lib/api.ts` e schemas de `src/lib/validators.ts`.
- Após mudar `prisma/schema.prisma`: `npx prisma migrate dev --name <nome>` e `npm run db:sql`.
- Validar com `npm run typecheck` e `npm run build`.
