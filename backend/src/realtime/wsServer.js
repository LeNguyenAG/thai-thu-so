import crypto from 'node:crypto';
import prisma from '../config/prisma.js';
import { isSessionValid, onSessionReplaced, verifyToken } from '../services/auth.service.js';

const WS_GUID = '258EAFA5-E914-47DA-95CA-C5AB0DC85B11';

const userSockets = new Map(); // userId -> Set<ClientConn>
const allClients = new Set();
let messageHandler = null;
let disconnectHandler = null;

export function registerWsHandlers({ onMessage, onDisconnect } = {}) {
  messageHandler = onMessage || null;
  disconnectHandler = onDisconnect || null;
}

function encodeWsFrame(opcode, payloadBuf) {
  const len = payloadBuf.length;
  let header;
  if (len < 126) {
    header = Buffer.alloc(2);
    header[0] = 0x80 | opcode;
    header[1] = len;
  } else if (len < 65536) {
    header = Buffer.alloc(4);
    header[0] = 0x80 | opcode;
    header[1] = 126;
    header.writeUInt16BE(len, 2);
  } else {
    header = Buffer.alloc(10);
    header[0] = 0x80 | opcode;
    header[1] = 127;
    header.writeBigUInt64BE(BigInt(len), 2);
  }
  return Buffer.concat([header, payloadBuf]);
}

function sendRawFrame(socket, opcode, payloadBuf = Buffer.alloc(0)) {
  if (!socket || socket.destroyed || !socket.writable) return false;
  try {
    socket.write(encodeWsFrame(opcode, payloadBuf));
    return true;
  } catch {
    return false;
  }
}

export function sendWsEvent(clientOrSocket, type, payload = {}) {
  const sock = clientOrSocket?.socket || clientOrSocket;
  const text = JSON.stringify({ type, payload, ts: Date.now() });
  return sendRawFrame(sock, 0x1, Buffer.from(text, 'utf8'));
}

export function sendToUser(userId, type, payload = {}) {
  const uid = String(userId || '').trim();
  if (!uid) return 0;
  const set = userSockets.get(uid);
  if (!set || !set.size) return 0;
  const buf = encodeWsFrame(0x1, Buffer.from(JSON.stringify({ type, payload, ts: Date.now() }), 'utf8'));
  let sent = 0;
  for (const client of set) {
    if (!client.socket.destroyed && client.socket.writable) {
      try {
        client.socket.write(buf);
        sent += 1;
      } catch { /* ignore */ }
    }
  }
  return sent;
}

export function sendToUsers(userIds, type, payload = {}, excludeUserId = null) {
  const buf = encodeWsFrame(0x1, Buffer.from(JSON.stringify({ type, payload, ts: Date.now() }), 'utf8'));
  const excludeUid = excludeUserId !== null && excludeUserId !== undefined ? String(excludeUserId) : '';
  const seen = new Set();
  for (const rawId of userIds) {
    const uid = String(rawId || '').trim();
    if (!uid || (excludeUid && uid === excludeUid) || seen.has(uid)) continue;
    seen.add(uid);
    const set = userSockets.get(uid);
    if (!set) continue;
    for (const client of set) {
      if (!client.socket.destroyed && client.socket.writable) {
        try { client.socket.write(buf); } catch { /* ignore */ }
      }
    }
  }
}

export function broadcastAllOnline(type, payload = {}) {
  const buf = encodeWsFrame(0x1, Buffer.from(JSON.stringify({ type, payload, ts: Date.now() }), 'utf8'));
  for (const client of allClients) {
    if (!client.socket.destroyed && client.socket.writable) {
      try { client.socket.write(buf); } catch { /* ignore */ }
    }
  }
}

export function kickOlderUserSockets(userId, keepSid) {
  const uid = String(userId || '').trim();
  const set = userSockets.get(uid);
  if (!set || !set.size) return 0;
  let kicked = 0;
  for (const client of Array.from(set)) {
    if (!keepSid || (client.sid && client.sid !== keepSid)) {
      sendWsEvent(client, 'AUTH_KICKED', {
        reason: 'Tài khoản này vừa được đăng nhập trên thiết bị khác. Phiên hiện tại đã tự động đăng xuất để nhường quyền điều khiển!',
      });
      setTimeout(() => {
        try {
          sendRawFrame(client.socket, 0x8);
          client.socket.end();
        } catch { /* ignore */ }
      }, 80);
      kicked += 1;
    }
  }
  return kicked;
}

onSessionReplaced((userId, newSid) => {
  kickOlderUserSockets(userId, newSid);
});

export function getOnlineUserIds() {
  const out = [];
  for (const [uid, set] of userSockets.entries()) {
    if (set.size > 0) out.push(uid);
  }
  return out;
}

const MAX_WS_MESSAGE_BYTES = 512 * 1024;

export function parseClientFrames(client) {
  let buf = client.buffer;
  while (buf.length >= 2) {
    const firstByte = buf[0];
    const secondByte = buf[1];
    const fin = Boolean(firstByte & 0x80);
    const opcode = firstByte & 0x0f;
    const masked = Boolean(secondByte & 0x80);
    let payloadLen = secondByte & 0x7f;
    let offset = 2;

    if (payloadLen === 126) {
      if (buf.length < 4) break;
      payloadLen = buf.readUInt16BE(2);
      offset = 4;
    } else if (payloadLen === 127) {
      if (buf.length < 10) break;
      payloadLen = Number(buf.readBigUInt64BE(2));
      offset = 10;
    }

    // Chặn gói quá lớn (> 512 KB) để tránh DoS bộ nhớ
    if (payloadLen > MAX_WS_MESSAGE_BYTES) {
      sendRawFrame(client.socket, 0x8);
      client.socket.destroy();
      return;
    }

    const frameLen = offset + (masked ? 4 : 0) + payloadLen;
    if (buf.length < frameLen) break;

    let payload = buf.subarray(offset + (masked ? 4 : 0), frameLen);
    if (masked) {
      const maskKey = buf.subarray(offset, offset + 4);
      const unmasked = Buffer.allocUnsafe(payloadLen);
      for (let i = 0; i < payloadLen; i += 1) {
        unmasked[i] = payload[i] ^ maskKey[i & 3];
      }
      payload = unmasked;
    }

    buf = buf.subarray(frameLen);

    // Control frames (Close/Ping/Pong) có thể chen vào giữa các fragmented frames theo RFC 6455
    if (opcode === 0x8) {
      sendRawFrame(client.socket, 0x8);
      client.socket.end();
      break;
    } else if (opcode === 0x9) {
      sendRawFrame(client.socket, 0xA, payload);
      continue;
    } else if (opcode === 0xA) {
      client.alive = true;
      continue;
    }

    // Hỗ trợ đầy đủ RFC 6455 Multi-Frame Fragmentation (Render/Cloudflare Proxy hay tách gói JSON lớn thành FIN=0 + opcode=0x0!)
    let fullPayload = null;
    if (opcode === 0x1 || opcode === 0x2) {
      if (fin) {
        client.fragChunks = null;
        client.fragBytes = 0;
        client.fragOpcode = 0;
        if (opcode === 0x1) fullPayload = payload;
      } else {
        client.fragOpcode = opcode;
        client.fragChunks = [payload];
        client.fragBytes = payload.length;
      }
    } else if (opcode === 0x0 && client.fragChunks) {
      client.fragBytes = (client.fragBytes || 0) + payload.length;
      if (client.fragBytes > MAX_WS_MESSAGE_BYTES) {
        client.fragChunks = null;
        client.fragBytes = 0;
        sendRawFrame(client.socket, 0x8);
        client.socket.destroy();
        return;
      }
      client.fragChunks.push(payload);
      if (fin) {
        if (client.fragOpcode === 0x1) {
          fullPayload = Buffer.concat(client.fragChunks, client.fragBytes);
        }
        client.fragChunks = null;
        client.fragBytes = 0;
        client.fragOpcode = 0;
      }
    }

    if (fullPayload) {
      try {
        const parsed = JSON.parse(fullPayload.toString('utf8'));
        if (parsed?.type === 'PING') {
          sendWsEvent(client, 'PONG', { clientTs: parsed.payload?.clientTs || Date.now() });
        } else if (messageHandler) {
          messageHandler(client, parsed);
        }
      } catch { /* ignore malformed json */ }
    }
  }
  client.buffer = buf;
}

async function authenticateUpgrade(req) {
  const url = new URL(req.url, 'http://localhost');
  if (url.pathname !== '/ws') return null;
  const token = url.searchParams.get('token');
  if (!token) return null;
  try {
    const payload = verifyToken(token);
    if (payload.sid && !isSessionValid(payload.sub, payload.sid)) return null;
    const user = await prisma.user.findUnique({
      where: { id: payload.sub },
      include: {
        assignments: {
          where: { active: true },
          include: { thanh: { select: { id: true, ten: true, chau: true, vungKiemSoat: true } } },
        },
      },
    });
    if (!user || !user.isActive) return null;
    const primaryThanh = user.assignments?.[0]?.thanh || null;
    return {
      userId: String(user.id),
      sid: payload.sid || null,
      displayName: user.displayName,
      systemRole: user.systemRole,
      cityId: primaryThanh?.id || null,
      cityName: primaryThanh?.ten || (user.systemRole === 'ADMIN' ? 'Đại Quản Trò' : user.systemRole === 'KING' ? 'Trung Thư Tỉnh' : 'Chưa nhận thành'),
      regionCode: primaryThanh?.chau || primaryThanh?.vungKiemSoat || 'TU_LE',
    };
  } catch {
    return null;
  }
}

export function attachWebSocketServer(httpServer) {
  httpServer.on('upgrade', async (req, socket) => {
    const key = req.headers['sec-websocket-key'];
    const upgradeHeader = String(req.headers.upgrade || '').toLowerCase();
    if (!key || upgradeHeader !== 'websocket') {
      socket.destroy();
      return;
    }

    const userInfo = await authenticateUpgrade(req);
    if (!userInfo) {
      socket.write('HTTP/1.1 401 Unauthorized\r\nConnection: close\r\n\r\n');
      socket.destroy();
      return;
    }

    const acceptKey = crypto.createHash('sha1').update(`${key}${WS_GUID}`).digest('base64');
    socket.write(
      'HTTP/1.1 101 Switching Protocols\r\n'
      + 'Upgrade: websocket\r\n'
      + 'Connection: Upgrade\r\n'
      + `Sec-WebSocket-Accept: ${acceptKey}\r\n\r\n`
    );
    socket.setNoDelay(true);

    const client = {
      id: crypto.randomUUID(),
      sid: userInfo.sid || null,
      socket,
      user: userInfo,
      buffer: Buffer.alloc(0),
      fragChunks: null,
      fragBytes: 0,
      fragOpcode: 0,
      alive: true,
    };

    allClients.add(client);
    const uidKey = String(userInfo.userId);
    if (!userSockets.has(uidKey)) userSockets.set(uidKey, new Set());
    userSockets.get(uidKey).add(client);

    // Đuổi mọi kết nối cũ khác sid của cùng tài khoản
    if (client.sid) kickOlderUserSockets(uidKey, client.sid);

    sendWsEvent(client, 'WS_READY', {
      user: userInfo,
      onlineUserIds: getOnlineUserIds(),
    });

    socket.on('data', (chunk) => {
      client.buffer = Buffer.concat([client.buffer, chunk]);
      parseClientFrames(client);
    });

    const cleanup = () => {
      if (!allClients.has(client)) return;
      allClients.delete(client);
      const set = userSockets.get(uidKey);
      if (set) {
        set.delete(client);
        if (set.size === 0) userSockets.delete(uidKey);
      }
      if (disconnectHandler) disconnectHandler(client);
    };

    socket.on('close', cleanup);
    socket.on('error', cleanup);
  });

  // Heartbeat mỗi 25s để giữ kết nối WebSocket xuyên qua Render / Koyeb / Cloudflare Proxy!
  const heartbeat = setInterval(() => {
    for (const client of allClients) {
      if (!client.alive) {
        client.socket.destroy();
        continue;
      }
      client.alive = false;
      sendRawFrame(client.socket, 0x9, Buffer.from('hb'));
    }
  }, 25_000);
  heartbeat.unref?.();

  return {
    close() {
      clearInterval(heartbeat);
      for (const client of allClients) client.socket.destroy();
      allClients.clear();
      userSockets.clear();
    },
  };
}
