import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { AppModule } from './../src/app.module.js';
import { MENSAGEM_BOAS_VINDAS } from './../src/app.service.js';

describe('AppController (e2e)', () => {
  let app: INestApplication<App>;

  beforeEach(async () => {
    const moduloDeTeste: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduloDeTeste.createNestApplication();
    await app.init();
  });

  it('GET / retorna a mensagem de boas-vindas', () => {
    return request(app.getHttpServer()).get('/').expect(200).expect(MENSAGEM_BOAS_VINDAS);
  });

  it('GET /saude retorna status ok', () => {
    return request(app.getHttpServer())
      .get('/saude')
      .expect(200)
      .expect((res) => expect(res.body.status).toBe('ok'));
  });

  afterEach(async () => {
    await app.close();
  });
});
