import test from 'node:test';
import assert from 'node:assert/strict';
import { parseClientFrames, registerWsHandlers } from '../src/realtime/wsServer.js';

function makeMaskedClientFrame({ fin = true, opcode = 0x1, payload = Buffer.alloc(0), maskKey = Buffer.from([0x12, 0x34, 0x56, 0x78]) }) {
  const len = payload.length;
  let header;
  if (len < 126) {
    header = Buffer.alloc(2);
    header[0] = (fin ? 0x80 : 0x00) | (opcode & 0x0f);
    header[1] = 0x80 | len;
  } else if (len < 65536) {
    header = Buffer.alloc(4);
    header[0] = (fin ? 0x80 : 0x00) | (opcode & 0x0f);
    header[1] = 0x80 | 126;
    header.writeUInt16BE(len, 2);
  } else {
    header = Buffer.alloc(10);
    header[0] = (fin ? 0x80 : 0x00) | (opcode & 0x0f);
    header[1] = 0x80 | 127;
    header.writeBigUInt64BE(BigInt(len), 2);
  }
  const masked = Buffer.allocUnsafe(len);
  for (let i = 0; i < len; i += 1) masked[i] = payload[i] ^ maskKey[i & 3];
  return Buffer.concat([header, maskKey, masked]);
}

test('wsServer ghép hoàn hảo WebSocket fragmented frames (FIN=0 + continuation opcode=0x0) khi Render/Proxy chia nhỏ gói snapshot lớn', () => {
  const received = [];
  registerWsHandlers({
    onMessage(_client, msg) {
      received.push(msg);
    },
  });

  const bigNodes = Array.from({ length: 42 }, (_, i) => ({
    code: `CITY_${i}`,
    ownerId: i % 2 === 0 ? 'F1' : 'F2',
    troops: 35 + i,
    wallHp: 80,
  }));
  const jsonBuf = Buffer.from(JSON.stringify({
    type: 'MP_CONQUEST_STATE',
    payload: { roomId: 'ROOM99', snapshot: { elapsed: 42.5, nodes: bigNodes } },
  }), 'utf8');

  const part1 = jsonBuf.subarray(0, 700);
  const part2 = jsonBuf.subarray(700, 1600);
  const part3 = jsonBuf.subarray(1600);

  const f1 = makeMaskedClientFrame({ fin: false, opcode: 0x1, payload: part1 });
  const ping = makeMaskedClientFrame({ fin: true, opcode: 0x9, payload: Buffer.from('hi') });
  const f2 = makeMaskedClientFrame({ fin: false, opcode: 0x0, payload: part2 });
  const f3 = makeMaskedClientFrame({ fin: true, opcode: 0x0, payload: part3 });

  const written = [];
  const client = {
    socket: {
      destroyed: false,
      writable: true,
      write(chunk) { written.push(chunk); },
      destroy() {},
      end() {},
    },
    buffer: Buffer.concat([f1, ping, f2, f3]),
    fragChunks: null,
    fragBytes: 0,
    fragOpcode: 0,
    alive: true,
  };

  parseClientFrames(client);

  assert.equal(received.length, 1);
  assert.equal(received[0].type, 'MP_CONQUEST_STATE');
  assert.equal(received[0].payload.roomId, 'ROOM99');
  assert.equal(received[0].payload.snapshot.nodes.length, 42);
  assert.equal(received[0].payload.snapshot.elapsed, 42.5);
  // Ping chen giữa fragmentation vẫn được trả Pong (0x8A)
  assert.equal(written.length, 1);
  assert.equal(written[0][0], 0x8a);
  assert.equal(client.buffer.length, 0);
});
