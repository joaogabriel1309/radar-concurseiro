import 'dotenv/config';
import { criarPrisma } from '../dist/index.js';

// Fontes monitoradas no MVP (manual, seção 7).
const FONTES = [
  { id: 'dou', nome: 'Diário Oficial da União (INLABS)' },
  { id: 'iomat', nome: 'Diário Oficial de Mato Grosso (IOMAT)' },
  { id: 'amm', nome: 'Jornal Oficial dos Municípios de MT (AMM)' },
];

const prisma = criarPrisma();
for (const fonte of FONTES) {
  await prisma.fonte.upsert({
    where: { id: fonte.id },
    update: { nome: fonte.nome },
    create: fonte,
  });
}
await prisma.$disconnect();
console.log(`Fontes cadastradas: ${FONTES.map((f) => f.id).join(', ')}`);
