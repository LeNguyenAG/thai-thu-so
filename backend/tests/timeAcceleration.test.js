import test from 'node:test';
import assert from 'node:assert/strict';
import { fullWorldDays, shiftDateBack } from '../src/services/timeAcceleration.rules.js';

test('tua 3 giờ làm hạn đến gần đúng 3 giờ', () => {
  const due = new Date('2026-08-18T12:00:00.000Z');
  assert.equal(shiftDateBack(due, 3).toISOString(), '2026-08-18T09:00:00.000Z');
});

test('chỉ mỗi 24 giờ trọn vẹn mới tăng một ngày thế giới', () => {
  assert.equal(fullWorldDays(23), 0);
  assert.equal(fullWorldDays(24), 1);
  assert.equal(fullWorldDays(72), 3);
  assert.equal(fullWorldDays(168), 7);
});
