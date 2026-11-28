# Radar do Concurseiro

Gerenciador da vida de concurseiro que se atualiza sozinho: do edital à posse, com monitoramento diário
dos diários oficiais (DOU, IOMAT e Jornal dos Municípios de MT) e alertas de nomeação.

Monorepo com **pnpm workspaces + Turborepo**.

```
apps/
  api/        NestJS: REST, login por link mágico, quadro, feed, alertas, admin (porta 3333, /api, Swagger em /docs)
  worker/     NestJS + BullMQ: coleta, extração (OCR), IA, deduplicação, cruzamento de nomes e envio de alertas
  web/        Next.js (PWA): quadro, feed, perfil, admin e páginas públicas de concurso (porta 3000)
packages/
  db/         Prisma: schema, migrations e client (@radar/db)
  shared/     Domínio: enums, schemas Zod, regras do quadro, cruzamento de nomes (@radar/shared)
  parsers/    Coletores e parsers por fonte: DOU (INLABS), IOMAT, AMM, filtro e OCR (@radar/parsers)
infra/        Produção: docker compose, Caddy (HTTPS) e variáveis
```

## Começando

Requisitos: Node 24+, Docker e `corepack enable` (pnpm).

```bash
pnpm install
docker compose up -d                 # Postgres (5433), Redis (6379) e S3/SeaweedFS (8333)

cp packages/db/.env.example packages/db/.env
cp apps/api/.env.example apps/api/.env          # preencha JWT_SEGREDO e ADMIN_EMAILS
cp apps/worker/.env.example apps/worker/.env    # preencha ANTHROPIC_API_KEY e INLABS_*
cp apps/web/.env.example apps/web/.env.local

pnpm db:migrar                       # cria as tabelas
pnpm db:seed                         # cadastra as fontes (dou, iomat, amm)
pnpm dev                             # sobe api, worker e web
```

- Sem `SMTP_URL`, o link mágico de login aparece no log da API.
- Coleta manual: `pnpm coletar iomat 2026-11-27` (ou `amm`, `dou`). O worker também agenda as coletas sozinho.
- OCR das páginas escaneadas (muito comum no Jornal da AMM): `brew install poppler tesseract tesseract-lang`.
  Sem eles o worker segue, mas as páginas escaneadas ficam sem texto. A imagem Docker do worker já inclui os dois.

## Pipeline (manual, seção 8)

1. **Coleta** (jobs agendados no horário de Cuiabá): baixa as edições e guarda o original no S3 com hash SHA-256.
2. **Extração**: o XML do DOU já vem por ato; PDFs do IOMAT e da AMM viram texto (pdf.js + OCR nas páginas sem texto)
   e são segmentados em atos.
3. **Filtro barato**: palavras-chave descartam a maioria dos atos antes da IA.
4. **IA**: o Claude devolve um JSON validado pelo schema Zod (`esquemaExtracao`). Confiança abaixo de 0,8 vai para a
   fila de revisão (`/admin`).
5. **Deduplicação**: órgão + número do edital + ano; sem edital, similaridade (pg_trgm) em 60 dias.
6. **Cruzamento**: concursos novos × perfis (feed) e nomes dos usuários × atos de pessoal (níveis alta, média e baixa).
7. **Alertas**: push, e-mail e Telegram, com horário silencioso, sem repetição e com no mínimo dois canais para
   alertas críticos.

Regra de ouro do quadro: movimentos para frente com confiança alta são automáticos; arquivar sempre pede confirmação.

## Configurações externas

| O quê    | Como                                                                                                         |
| -------- | ------------------------------------------------------------------------------------------------------------ |
| DOU      | Cadastro gratuito em https://inlabs.in.gov.br; `INLABS_EMAIL` e `INLABS_SENHA` no worker                     |
| IA       | `ANTHROPIC_API_KEY` no worker (modelo em `IA_MODELO`, padrão `claude-opus-5-5`)                              |
| E-mail   | `SMTP_URL` na API e no worker (ex.: `smtp://usuario:senha@smtp.provedor.com:587`)                            |
| Web Push | `npx web-push generate-vapid-keys`; chave pública na API e no worker, privada só no worker                   |
| Telegram | Bot no @BotFather; `TELEGRAM_BOT_TOKEN`, `TELEGRAM_BOT_USUARIO` e `TELEGRAM_WEBHOOK_SEGREDO`; webhook abaixo |
| Admin    | E-mails em `ADMIN_EMAILS` (API) recebem acesso ao `/admin` ao entrar                                         |

Registro do webhook do Telegram:

```bash
curl "https://api.telegram.org/bot$TELEGRAM_BOT_TOKEN/setWebhook" \
  -d url=https://seu-dominio/api/webhooks/telegram -d secret_token=$TELEGRAM_WEBHOOK_SEGREDO
```

## Scripts (raiz)

| Comando                                      | O que faz                                   |
| -------------------------------------------- | ------------------------------------------- |
| `pnpm dev`                                   | Todos os apps em modo desenvolvimento       |
| `pnpm build`                                 | Build de tudo (com cache do Turbo)          |
| `pnpm lint` / `pnpm typecheck` / `pnpm test` | Qualidade (o CI roda os três e o build)     |
| `pnpm test:e2e`                              | Testes e2e da API (precisa do Docker no ar) |
| `pnpm db:migrar` / `db:seed` / `db:studio`   | Banco de dados                              |
| `pnpm coletar <fonte> [data]`                | Coleta manual de uma fonte                  |

Rodar algo em um pacote só: `pnpm --filter @radar/api <script>`.

## Produção

Uma VPS com Docker Compose e HTTPS automático pelo Caddy:

```bash
cp infra/.env.producao.example infra/.env.producao     # preencha
docker compose -f infra/docker-compose.producao.yml --env-file infra/.env.producao up -d --build
```

As migrations rodam antes da API e do worker subirem. Faça backup diário do volume do Postgres e teste a
restauração todo mês (manual, seção 14).

## Convenções

- Código, comentários, testes e mensagens de commit em **português**.
- Commits seguem [Conventional Commits](https://www.conventionalcommits.org) (tipo em inglês, descrição em
  português), validados pelo commitlint.
- `lint-staged` formata os arquivos alterados no pre-commit.
- Ideias novas fora do MVP vão para a lista do "depois" (manual, seção 20).
