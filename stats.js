import { config } from 'dotenv';
config({path: '.env'});
import { PrismaClient } from '@prisma/client';
const p = new PrismaClient();
async function main() {
  const stats = await p.student.groupBy({
    by: ['nivel', 'grado'],
    _count: { id: true },
    orderBy: [{nivel: 'asc'}, {grado: 'asc'}]
  });
  const total = await p.student.count();
  console.log(JSON.stringify({total, stats}, null, 2));
}
main().finally(() => p.$disconnect());
