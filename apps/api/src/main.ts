import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import helmet from 'helmet';
import { AppModule } from './app.module.js';

async function iniciar() {
  const app = await NestFactory.create(AppModule);

  // Cabeçalhos HTTP de segurança.
  app.use(helmet());

  // Libera o front-end para chamar a API.
  app.enableCors({
    origin: process.env.WEB_URL ?? 'http://localhost:3000',
    credentials: true,
  });

  // Todas as rotas ficam em /api (ex.: /api/saude).
  app.setGlobalPrefix('api');

  // Valida e converte os dados de entrada usando os DTOs.
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
      forbidNonWhitelisted: true,
    }),
  );

  // Documentação da API em /docs.
  const configuracaoSwagger = new DocumentBuilder()
    .setTitle('API do Radar Concurseiro')
    .setVersion('0.0.1')
    .addBearerAuth()
    .build();
  SwaggerModule.setup('docs', app, SwaggerModule.createDocument(app, configuracaoSwagger));

  await app.listen(process.env.PORT ?? 3333);
}
await iniciar();
