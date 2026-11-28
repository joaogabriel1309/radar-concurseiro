# @radar/api

Back-end do Radar Concurseiro em NestJS.

- Porta padrão: `3333` (variável `PORT`)
- Prefixo das rotas: `/api`
- Documentação Swagger: http://localhost:3333/docs
- Health check: `GET /api/saude`

## Scripts

```bash
pnpm dev        # modo desenvolvimento (watch)
pnpm build      # compila para dist/
pnpm start:prod # roda a versão compilada
pnpm test       # testes unitários
pnpm test:e2e   # testes end-to-end
pnpm lint       # oxlint
```

As variáveis de ambiente estão documentadas em `.env.example`.
