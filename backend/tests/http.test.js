import test from 'node:test';
import assert from 'node:assert/strict';
import { errorHandler } from '../src/utils/http.js';

test('lỗi Prisma 500 được ghi ở backend nhưng không lộ truy vấn nội bộ ra giao diện', () => {
  const raw = 'Invalid prisma.tranDanh.findMany() invocation: Argument vungKiemSoat is missing.';
  let response;
  const res = { headersSent: false, status(code) { response = { code }; return this; }, json(body) { response.body = body; return this; } };
  const original = console.error; console.error = () => {};
  try { errorHandler(new Error(raw), {}, res, () => {}); } finally { console.error = original; }
  assert.equal(response.code, 500);
  assert.doesNotMatch(response.body.message, /prisma|vungKiemSoat/i);
});
