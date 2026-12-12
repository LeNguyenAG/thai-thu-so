import http from 'node:http';
import app from './app.js';
import { env } from './config/env.js';
import prisma from './config/prisma.js';
import { attachWebSocketServer } from './realtime/wsServer.js';
import { initMultiplayerWsBridge } from './services/multiplayer.service.js';

const server = http.createServer(app);
initMultiplayerWsBridge();
const wsServer = attachWebSocketServer(server);

server.listen(env.PORT, '0.0.0.0', () => {
  console.log(`Thái Thú Số API + WebSocket đang chạy tại http://0.0.0.0:${env.PORT}`);
});

async function shutdown(signal) {
  console.log(`\nNhận ${signal}, đang đóng máy chủ an toàn...`);
  wsServer.close();
  server.close(async () => {
    await prisma.$disconnect();
    process.exit(0);
  });
  setTimeout(() => process.exit(1), 10_000).unref();
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
