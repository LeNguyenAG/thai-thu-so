import cron from 'node-cron';
import { env } from '../config/env.js';
import prisma from '../config/prisma.js';
import { runWorldTick } from '../services/worldTick.service.js';
import { runEconomyCatchUp } from '../services/resourceEconomy.service.js';

if (!cron.validate(env.TICK_CRON)) {
  console.error(`TICK_CRON không hợp lệ: ${env.TICK_CRON}`);
  process.exit(1);
}

console.log(`World Tick Engine đã khởi động (${env.TICK_CRON}).`);

runEconomyCatchUp({ source: 'startup' })
  .then((result) => console.log('[Kinh tế theo giờ]', result))
  .catch((error) => console.error('[Kinh tế theo giờ] thất bại:', error));

cron.schedule(env.TICK_CRON, async () => {
  try {
    const result = await runWorldTick({ source: 'cron' });
    console.log(`[World Tick]`, result);
  } catch (error) {
    console.error('[World Tick] thất bại:', error);
  }
}, { noOverlap: true });

async function shutdown() {
  await prisma.$disconnect();
  process.exit(0);
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
