# @radar/web

Front-end do Radar Concurseiro em Next.js (App Router) com Tailwind CSS e React Query.

- Porta padrão: `3000`
- URL da API: variável `NEXT_PUBLIC_API_URL` (veja `.env.example`)
- Cliente HTTP: `src/lib/api.ts` (`requisitarApi`)
- Provedores globais: `src/app/providers.tsx` (`Provedores`)

## Scripts

```bash
pnpm dev        # modo desenvolvimento
pnpm build      # build de produção
pnpm start      # roda o build
pnpm lint       # ESLint
pnpm typecheck  # checagem de tipos
```
