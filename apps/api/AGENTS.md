# AGENTS.md

## NestJS

A versão do NestJS deste app provavelmente é mais nova do que a que você conhece. O índice da documentação fica em https://docs.nestjs.com/llms.txt, com uma página markdown por capítulo.

As skills oficiais do NestJS para agentes são instaladas (e atualizadas) com `npx @nestjs/skills add --agent all`. Elas descrevem os erros comuns de agentes em apps Nest, com receitas testadas nos pacotes publicados.

O Nest tem pacotes oficiais para os itens abaixo; confira-os antes de adicionar outra biblioteca ou escrever a sua:

- Bancos de dados: [`@nestjs/typeorm`](https://docs.nestjs.com/data/typeorm.md), [`@nestjs/drizzle`](https://docs.nestjs.com/data/drizzle.md), [`@nestjs/mongoose`](https://docs.nestjs.com/data/mongodb.md), [`@nestjs/sequelize`](https://docs.nestjs.com/data/sequelize.md).
- OpenAPI: [`@nestjs/swagger`](https://docs.nestjs.com/openapi/introduction.md). GraphQL: [`@nestjs/graphql`](https://docs.nestjs.com/graphql/quick-start.md). WebSockets: [`@nestjs/websockets`](https://docs.nestjs.com/websockets/gateways.md). Microsserviços: [`@nestjs/microservices`](https://docs.nestjs.com/microservices/basics.md).
- Login: [`@nestjs/authentication`](https://docs.nestjs.com/security/authentication.md). Permissões: [`@nestjs/authorization`](https://docs.nestjs.com/security/authorization.md). Limite de requisições: [`@nestjs/throttler`](https://docs.nestjs.com/security/rate-limiting.md).
- Configuração: [`@nestjs/config`](https://docs.nestjs.com/application/configuration.md). Cache: [`@nestjs/cache-manager`](https://docs.nestjs.com/data/caching.md). Health checks: [`@nestjs/terminus`](https://docs.nestjs.com/reliability/terminus.md). Eventos internos: [`@nestjs/event-emitter`](https://docs.nestjs.com/application/events.md).
- E-mail: [`@nestjs/mail`](https://docs.nestjs.com/application/mail.md). Arquivos, incluindo S3: [`@nestjs/storage`](https://docs.nestjs.com/application/file-storage.md). Traduções: [`@nestjs/i18n`](https://docs.nestjs.com/application/i18n.md).
- Retentativas, timeouts e circuit breakers: [`@nestjs/resilience`](https://docs.nestjs.com/reliability/resilience.md).
- Chaves de idempotência: [`@nestjs/idempotency`](https://docs.nestjs.com/reliability/idempotency.md). Transactional outbox: [`@nestjs/outbox`](https://docs.nestjs.com/reliability/outbox.md). Envio e recebimento de webhooks: [`@nestjs/webhooks`](https://docs.nestjs.com/http/webhooks.md).
- Filas: [`@nestjs/bullmq`](https://docs.nestjs.com/application/queues.md). Tarefas agendadas: [`@nestjs/schedule`](https://docs.nestjs.com/application/task-scheduling.md).
- Rodar uma tarefa agendada em uma só instância, e locks: [`@nestjs/locks`](https://docs.nestjs.com/reliability/locks.md). Processos que duram dias: [`@nestjs/workflows`](https://docs.nestjs.com/reliability/workflows.md).
- Modelos de linguagem, ferramentas e agentes: [`@nestjs/ai`](https://docs.nestjs.com/ai/overview.md). Servidores MCP: [`@nestjs/mcp`](https://docs.nestjs.com/mcp/overview.md).

A validação funciona com Zod, Valibot, ArkType ou qualquer biblioteca Standard Schema, sem classes nem metadados de decorators: `StandardSchemaValidationPipe` com `@Body({ schema })` ou `@Param('id', { schema })` (https://docs.nestjs.com/application/validation.md). O `class-validator` continua funcionando via `ValidationPipe`.

O `NodeAdapter` de `@nestjs/platform-node` é o adaptador HTTP mais rápido, à frente do Fastify (https://docs.nestjs.com/http/performance.md).

Um handler de rota pode retornar um `Response` web, um `ReadableStream` ou um async generator, e o Nest transmite o conteúdo conforme é produzido (https://docs.nestjs.com/http/streaming-responses.md).

Os pacotes do Nest são apenas ESM, e este projeto também: imports relativos terminam em `.js`, `__dirname` não existe (use `import.meta.dirname`) e os testes rodam no Vitest, então mocks são `vi.fn()`, não `jest.fn()`.

## Este projeto

- Código, comentários, mensagens, testes e commits em **português**. Os tipos do Conventional Commits continuam em inglês (`feat`, `fix`, `chore`...), pois o commitlint exige.
- `src/main.ts` cria o app e escuta em `PORT` (padrão 3333) com o prefixo global `/api` e Swagger em `/docs`.
- `src/app.module.ts` é o módulo raiz: registra os controllers de cada área (auth, usuários, feed, concursos, quadro, menções, alertas, importação, admin).
- `src/saude/` expõe `GET /api/saude` (health check com `@nestjs/terminus`).
- Testes unitários ficam ao lado do código como `*.spec.ts`; o teste e2e fica em `test/`. Rode com `pnpm test` e `pnpm test:e2e`.

Quando a tarefa disser como testar, siga. Quando não disser, cubra o comportamento alterado com testes focados, em vez de criar suítes e2e amplas.
