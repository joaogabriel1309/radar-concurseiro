import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from './generated/client.js';

export * from './generated/client.js';
export * from './generated/enums.js';

/** Cria o client do Prisma conectado ao Postgres de DATABASE_URL. */
export function criarPrisma(url = process.env.DATABASE_URL) {
  if (!url) throw new Error('DATABASE_URL não definida');
  return new PrismaClient({ adapter: new PrismaPg({ connectionString: url }) });
}
