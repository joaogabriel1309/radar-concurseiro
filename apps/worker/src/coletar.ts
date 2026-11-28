import { Queue } from 'bullmq';
import { Redis } from 'ioredis';
import { FILAS } from './config.js';

/** Enfileira uma coleta manual: pnpm coletar <dou|iomat|amm> [AAAA-MM-DD] */
const [fonte, data] = process.argv.slice(2);
if (!fonte || !['dou', 'iomat', 'amm'].includes(fonte)) {
  console.error('Uso: pnpm coletar <dou|iomat|amm> [AAAA-MM-DD]');
  process.exit(1);
}
const conexao = new Redis(process.env.REDIS_URL ?? 'redis://localhost:6379', {
  maxRetriesPerRequest: null,
});
const fila = new Queue(FILAS.coleta, { connection: conexao });
const job = await fila.add('coletar', { fonte, data });
console.log(`Coleta de ${fonte} ${data ?? '(hoje)'} enfileirada: job ${job.id}`);
await fila.close();
await conexao.quit();
