import { PrismaClient } from '@sweety/database';
import { seedDemo } from './demo.js';
const db = new PrismaClient();
try {
  console.log('Demo accounts ready. Sample readings added', await seedDemo(db));
} finally {
  await db.$disconnect();
}
