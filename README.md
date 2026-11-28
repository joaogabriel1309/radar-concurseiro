# Radar Concurseiro

Monorepo com **pnpm workspaces + Turborepo**.

```
apps/
  api/      NestJS (porta 3333, prefixo /api, Swagger em /docs, saúde em /api/saude)
  web/      Next.js + Tailwind + React Query (porta 3000)
packages/
  shared/   Tipos e schemas Zod compartilhados (@radar/shared)
```

## Começando

```bash
corepack enable          # habilita o pnpm
pnpm install
docker compose up -d     # Postgres (5432) + Redis (6379)
cp apps/api/.env.example apps/api/.env
cp apps/web/.env.example apps/web/.env.local
pnpm dev                 # sobe api + web + shared em watch
```

## Scripts (raiz)

| Comando          | O que faz                           |
| ---------------- | ----------------------------------- |
| `pnpm dev`       | Todos os apps em modo dev           |
| `pnpm build`     | Build de tudo (com cache do Turbo)  |
| `pnpm lint`      | Lint (oxlint na API, ESLint no web) |
| `pnpm typecheck` | Checagem de tipos                   |
| `pnpm test`      | Testes (Vitest na API)              |
| `pnpm format`    | Prettier em todo o repo             |

Rodar algo em um app só: `pnpm --filter @radar/api <script>`.

## Convenções

- Código, comentários, testes e mensagens de commit em **português**.
- Commits seguem [Conventional Commits](https://www.conventionalcommits.org) (validado por commitlint via Husky).
- `lint-staged` formata os arquivos alterados no pre-commit.
