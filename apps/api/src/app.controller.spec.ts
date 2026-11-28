import { Test, TestingModule } from '@nestjs/testing';
import { AppController } from './app.controller.js';
import { AppService, MENSAGEM_BOAS_VINDAS } from './app.service.js';

describe('AppController', () => {
  let appController: AppController;

  beforeEach(async () => {
    const modulo: TestingModule = await Test.createTestingModule({
      controllers: [AppController],
      providers: [AppService],
    }).compile();

    appController = modulo.get<AppController>(AppController);
  });

  describe('raiz', () => {
    it('deve retornar a mensagem de boas-vindas', () => {
      expect(appController.obterBoasVindas()).toBe(MENSAGEM_BOAS_VINDAS);
    });
  });
});
