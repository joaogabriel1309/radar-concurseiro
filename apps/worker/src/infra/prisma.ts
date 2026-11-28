import { criarPrisma } from '@radar/db';

export const PRISMA = Symbol('PRISMA');
export type Prisma = ReturnType<typeof criarPrisma>;
