-- Extensões para busca por similaridade de nomes (seção 9) e texto sem acento.
CREATE EXTENSION IF NOT EXISTS pg_trgm;
CREATE EXTENSION IF NOT EXISTS unaccent;

-- CreateEnum
CREATE TYPE "Plano" AS ENUM ('gratis', 'pago');

-- CreateEnum
CREATE TYPE "Papel" AS ENUM ('usuario', 'admin');

-- CreateEnum
CREATE TYPE "Esfera" AS ENUM ('federal', 'estadual', 'municipal');

-- CreateEnum
CREATE TYPE "Escolaridade" AS ENUM ('fundamental', 'medio', 'tecnico', 'superior');

-- CreateEnum
CREATE TYPE "StatusDocumento" AS ENUM ('baixado', 'extraido', 'processado', 'erro');

-- CreateEnum
CREATE TYPE "Revisao" AS ENUM ('pendente', 'aprovado', 'corrigido', 'descartado');

-- CreateEnum
CREATE TYPE "StatusConcurso" AS ENUM ('previsto', 'aberto', 'em_andamento', 'homologado', 'expirado', 'cancelado');

-- CreateEnum
CREATE TYPE "TipoEvento" AS ENUM ('abertura', 'retificacao', 'local_prova', 'gabarito', 'resultado_preliminar', 'resultado_final', 'homologacao', 'nomeacao', 'convocacao', 'prorrogacao', 'cancelamento', 'previsao', 'outro');

-- CreateEnum
CREATE TYPE "Coluna" AS ENUM ('previsao', 'inscricoes', 'inscrito', 'resultado', 'aprovado', 'nomeado', 'arquivo');

-- CreateEnum
CREATE TYPE "MotivoArquivo" AS ENUM ('reprovado', 'desistiu', 'nao_inscrito', 'expirado', 'cancelado', 'concluido');

-- CreateEnum
CREATE TYPE "OrigemMudanca" AS ENUM ('automatico', 'manual');

-- CreateEnum
CREATE TYPE "NivelConfianca" AS ENUM ('alta', 'media', 'baixa');

-- CreateEnum
CREATE TYPE "TipoCanal" AS ENUM ('push', 'email', 'telegram');

-- CreateEnum
CREATE TYPE "PrioridadeAlerta" AS ENUM ('critica', 'alta', 'normal');

-- CreateTable
CREATE TABLE "usuario" (
    "id" UUID NOT NULL,
    "email" TEXT NOT NULL,
    "nome_inscricao" TEXT,
    "nome_normalizado" TEXT,
    "fuso" TEXT NOT NULL DEFAULT 'America/Cuiaba',
    "plano" "Plano" NOT NULL DEFAULT 'gratis',
    "papel" "Papel" NOT NULL DEFAULT 'usuario',
    "preferencias_alerta" JSONB NOT NULL DEFAULT '{}',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "usuario_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "link_magico" (
    "id" UUID NOT NULL,
    "usuario_id" UUID NOT NULL,
    "token_hash" TEXT NOT NULL,
    "expira_em" TIMESTAMP(3) NOT NULL,
    "usado_em" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "link_magico_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "perfil_interesse" (
    "usuario_id" UUID NOT NULL,
    "ufs" TEXT[],
    "esferas" "Esfera"[],
    "escolaridades" "Escolaridade"[],
    "palavras_chave" TEXT[],
    "salario_minimo" DECIMAL(12,2),
    "aceita_temporario" BOOLEAN NOT NULL DEFAULT true,
    "cidade_prova" TEXT,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "perfil_interesse_pkey" PRIMARY KEY ("usuario_id")
);

-- CreateTable
CREATE TABLE "concurso_ignorado" (
    "usuario_id" UUID NOT NULL,
    "concurso_id" UUID NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "concurso_ignorado_pkey" PRIMARY KEY ("usuario_id","concurso_id")
);

-- CreateTable
CREATE TABLE "fonte" (
    "id" TEXT NOT NULL,
    "nome" TEXT NOT NULL,
    "ativa" BOOLEAN NOT NULL DEFAULT true,
    "ultima_coleta" TIMESTAMP(3),

    CONSTRAINT "fonte_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "documento" (
    "id" UUID NOT NULL,
    "fonte_id" TEXT NOT NULL,
    "data_edicao" DATE NOT NULL,
    "edicao" TEXT NOT NULL,
    "hash_sha256" TEXT NOT NULL,
    "url_origem" TEXT NOT NULL,
    "caminho_arquivo" TEXT NOT NULL,
    "status" "StatusDocumento" NOT NULL DEFAULT 'baixado',
    "erro" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "documento_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ato" (
    "id" UUID NOT NULL,
    "documento_id" UUID NOT NULL,
    "titulo" TEXT NOT NULL,
    "orgao_texto" TEXT,
    "texto" TEXT NOT NULL,
    "pagina" INTEGER,
    "url" TEXT,
    "passou_filtro" BOOLEAN NOT NULL DEFAULT false,
    "categorias" TEXT[],
    "extracao_json" JSONB,
    "auditoria_ia" JSONB,
    "confianca" DECIMAL(3,2),
    "revisao" "Revisao",
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ato_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "concurso" (
    "id" UUID NOT NULL,
    "orgao" TEXT NOT NULL,
    "orgao_normalizado" TEXT NOT NULL,
    "esfera" "Esfera" NOT NULL,
    "uf" CHAR(2) NOT NULL,
    "municipio" TEXT,
    "numero_edital" TEXT,
    "ano" INTEGER NOT NULL,
    "banca" TEXT,
    "status" "StatusConcurso" NOT NULL DEFAULT 'previsto',
    "inscricao_inicio" DATE,
    "inscricao_fim" DATE,
    "data_prova" DATE,
    "taxa" DECIMAL(10,2),
    "validade_meses" INTEGER,
    "validade_ate" DATE,
    "url_edital" TEXT,
    "slug" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "concurso_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "cargo" (
    "id" UUID NOT NULL,
    "concurso_id" UUID NOT NULL,
    "nome" TEXT NOT NULL,
    "escolaridade" "Escolaridade",
    "salario" DECIMAL(12,2),
    "vagas" INTEGER,
    "cadastro_reserva" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "cargo_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "evento" (
    "id" UUID NOT NULL,
    "concurso_id" UUID NOT NULL,
    "ato_id" UUID,
    "tipo" "TipoEvento" NOT NULL,
    "data_publicacao" DATE NOT NULL,
    "data_referencia" DATE,
    "resumo" TEXT NOT NULL,
    "trecho" TEXT,
    "url" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "evento_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "inscricao" (
    "id" UUID NOT NULL,
    "usuario_id" UUID NOT NULL,
    "concurso_id" UUID,
    "cargo_id" UUID,
    "titulo_cartao" TEXT NOT NULL,
    "coluna" "Coluna" NOT NULL DEFAULT 'previsao',
    "motivo_arquivo" "MotivoArquivo",
    "sugestao" JSONB,
    "numero_inscricao" TEXT,
    "taxa_paga" DECIMAL(10,2),
    "nota" DECIMAL(7,2),
    "classificacao" INTEGER,
    "prazo_posse_ate" DATE,
    "observacoes" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "inscricao_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "historico_status" (
    "id" UUID NOT NULL,
    "inscricao_id" UUID NOT NULL,
    "de" "Coluna",
    "para" "Coluna" NOT NULL,
    "origem" "OrigemMudanca" NOT NULL,
    "evento_id" UUID,
    "observacao" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "historico_status_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "mencao_nome" (
    "id" UUID NOT NULL,
    "ato_id" UUID NOT NULL,
    "usuario_id" UUID NOT NULL,
    "inscricao_id" UUID,
    "nivel" "NivelConfianca" NOT NULL,
    "trecho" TEXT NOT NULL,
    "confirmado_usuario" BOOLEAN,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "mencao_nome_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "canal_usuario" (
    "id" UUID NOT NULL,
    "usuario_id" UUID NOT NULL,
    "tipo" "TipoCanal" NOT NULL,
    "destino" TEXT NOT NULL,
    "ativo" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "canal_usuario_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "alerta" (
    "id" UUID NOT NULL,
    "usuario_id" UUID NOT NULL,
    "tipo" TEXT NOT NULL,
    "prioridade" "PrioridadeAlerta" NOT NULL,
    "evento_id" UUID,
    "titulo" TEXT NOT NULL,
    "mensagem" TEXT NOT NULL,
    "url" TEXT,
    "chave_dedupe" TEXT NOT NULL,
    "enviar_apos" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "enviado_em" TIMESTAMP(3),
    "canais_entregues" TEXT[],
    "entregas" JSONB NOT NULL DEFAULT '[]',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "alerta_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "usuario_email_key" ON "usuario"("email");

-- CreateIndex
CREATE INDEX "usuario_nome_normalizado_idx" ON "usuario"("nome_normalizado");

-- CreateIndex
CREATE UNIQUE INDEX "link_magico_token_hash_key" ON "link_magico"("token_hash");

-- CreateIndex
CREATE UNIQUE INDEX "documento_hash_sha256_key" ON "documento"("hash_sha256");

-- CreateIndex
CREATE INDEX "documento_fonte_id_data_edicao_idx" ON "documento"("fonte_id", "data_edicao");

-- CreateIndex
CREATE INDEX "ato_documento_id_idx" ON "ato"("documento_id");

-- CreateIndex
CREATE INDEX "ato_revisao_idx" ON "ato"("revisao");

-- CreateIndex
CREATE UNIQUE INDEX "concurso_slug_key" ON "concurso"("slug");

-- CreateIndex
CREATE INDEX "concurso_orgao_normalizado_numero_edital_ano_idx" ON "concurso"("orgao_normalizado", "numero_edital", "ano");

-- CreateIndex
CREATE INDEX "concurso_uf_status_idx" ON "concurso"("uf", "status");

-- CreateIndex
CREATE INDEX "evento_concurso_id_data_publicacao_idx" ON "evento"("concurso_id", "data_publicacao");

-- CreateIndex
CREATE UNIQUE INDEX "evento_concurso_id_ato_id_tipo_key" ON "evento"("concurso_id", "ato_id", "tipo");

-- CreateIndex
CREATE INDEX "inscricao_usuario_id_coluna_idx" ON "inscricao"("usuario_id", "coluna");

-- CreateIndex
CREATE UNIQUE INDEX "inscricao_usuario_id_concurso_id_cargo_id_key" ON "inscricao"("usuario_id", "concurso_id", "cargo_id");

-- CreateIndex
CREATE INDEX "historico_status_inscricao_id_idx" ON "historico_status"("inscricao_id");

-- CreateIndex
CREATE UNIQUE INDEX "mencao_nome_ato_id_usuario_id_key" ON "mencao_nome"("ato_id", "usuario_id");

-- CreateIndex
CREATE UNIQUE INDEX "canal_usuario_usuario_id_tipo_destino_key" ON "canal_usuario"("usuario_id", "tipo", "destino");

-- CreateIndex
CREATE UNIQUE INDEX "alerta_chave_dedupe_key" ON "alerta"("chave_dedupe");

-- CreateIndex
CREATE INDEX "alerta_enviado_em_enviar_apos_idx" ON "alerta"("enviado_em", "enviar_apos");

-- AddForeignKey
ALTER TABLE "link_magico" ADD CONSTRAINT "link_magico_usuario_id_fkey" FOREIGN KEY ("usuario_id") REFERENCES "usuario"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "perfil_interesse" ADD CONSTRAINT "perfil_interesse_usuario_id_fkey" FOREIGN KEY ("usuario_id") REFERENCES "usuario"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "concurso_ignorado" ADD CONSTRAINT "concurso_ignorado_usuario_id_fkey" FOREIGN KEY ("usuario_id") REFERENCES "usuario"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "concurso_ignorado" ADD CONSTRAINT "concurso_ignorado_concurso_id_fkey" FOREIGN KEY ("concurso_id") REFERENCES "concurso"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "documento" ADD CONSTRAINT "documento_fonte_id_fkey" FOREIGN KEY ("fonte_id") REFERENCES "fonte"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ato" ADD CONSTRAINT "ato_documento_id_fkey" FOREIGN KEY ("documento_id") REFERENCES "documento"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cargo" ADD CONSTRAINT "cargo_concurso_id_fkey" FOREIGN KEY ("concurso_id") REFERENCES "concurso"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "evento" ADD CONSTRAINT "evento_concurso_id_fkey" FOREIGN KEY ("concurso_id") REFERENCES "concurso"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "evento" ADD CONSTRAINT "evento_ato_id_fkey" FOREIGN KEY ("ato_id") REFERENCES "ato"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inscricao" ADD CONSTRAINT "inscricao_usuario_id_fkey" FOREIGN KEY ("usuario_id") REFERENCES "usuario"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inscricao" ADD CONSTRAINT "inscricao_concurso_id_fkey" FOREIGN KEY ("concurso_id") REFERENCES "concurso"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inscricao" ADD CONSTRAINT "inscricao_cargo_id_fkey" FOREIGN KEY ("cargo_id") REFERENCES "cargo"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "historico_status" ADD CONSTRAINT "historico_status_inscricao_id_fkey" FOREIGN KEY ("inscricao_id") REFERENCES "inscricao"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "historico_status" ADD CONSTRAINT "historico_status_evento_id_fkey" FOREIGN KEY ("evento_id") REFERENCES "evento"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "mencao_nome" ADD CONSTRAINT "mencao_nome_ato_id_fkey" FOREIGN KEY ("ato_id") REFERENCES "ato"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "mencao_nome" ADD CONSTRAINT "mencao_nome_usuario_id_fkey" FOREIGN KEY ("usuario_id") REFERENCES "usuario"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "canal_usuario" ADD CONSTRAINT "canal_usuario_usuario_id_fkey" FOREIGN KEY ("usuario_id") REFERENCES "usuario"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "alerta" ADD CONSTRAINT "alerta_usuario_id_fkey" FOREIGN KEY ("usuario_id") REFERENCES "usuario"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "alerta" ADD CONSTRAINT "alerta_evento_id_fkey" FOREIGN KEY ("evento_id") REFERENCES "evento"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Busca full-text em português nos atos.
CREATE INDEX "ato_texto_fts_idx" ON "ato" USING GIN (to_tsvector('portuguese', "texto"));

-- Similaridade de órgão (deduplicação, seção 8.5) e de nomes (seção 9).
CREATE INDEX "concurso_orgao_trgm_idx" ON "concurso" USING GIN ("orgao_normalizado" gin_trgm_ops);
CREATE INDEX "usuario_nome_trgm_idx" ON "usuario" USING GIN ("nome_normalizado" gin_trgm_ops);
