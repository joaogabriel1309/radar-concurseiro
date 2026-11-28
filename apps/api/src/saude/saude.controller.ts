import { Controller, Get } from '@nestjs/common';
import { Publico } from '../auth/decoradores.js';
import { HealthCheck, HealthCheckService, MemoryHealthIndicator } from '@nestjs/terminus';

const LIMITE_MEMORIA_HEAP = 512 * 1024 * 1024; // 512 MB

@Publico()
@Controller('saude')
export class SaudeController {
  constructor(
    private readonly verificadorSaude: HealthCheckService,
    private readonly indicadorMemoria: MemoryHealthIndicator,
  ) {}

  @Get()
  @HealthCheck()
  verificar() {
    return this.verificadorSaude.check([
      () => this.indicadorMemoria.checkHeap('memoria_heap', LIMITE_MEMORIA_HEAP),
    ]);
  }
}
