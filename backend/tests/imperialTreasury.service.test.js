import test from 'node:test';
import assert from 'node:assert/strict';
import { deleteRoyalTreasuryHistories } from '../src/services/imperialTreasury.service.js';

test('xóa nhiều mật sử trong một giao dịch và chỉ ghi số lượng vào audit', async () => {
  const calls = [];
  const db = {
    lichSuQuocKho: {
      findMany: async () => [{ id: 3, thuongVuId: 30 }, { id: 5, thuongVuId: null }],
      deleteMany: (args) => { calls.push(['history', args]); return Promise.resolve({ count: 2 }); },
    },
    thuongVu: {
      deleteMany: (args) => { calls.push(['trade', args]); return Promise.resolve({ count: 1 }); },
    },
    adminAuditLog: {
      create: (args) => { calls.push(['audit', args]); return Promise.resolve(args.data); },
    },
    $transaction: async (operations) => Promise.all(operations),
  };

  const result = await deleteRoyalTreasuryHistories([3, 5, 5], 'king-1', db);
  assert.deepEqual(result, { deletedIds: [3, 5], deletedCount: 2 });
  assert.deepEqual(calls[0][1].where.id.in, [3, 5]);
  assert.deepEqual(calls[1][1].where, { id: { in: [30] }, loai: 'LENH_HOANG_GIA' });
  assert.deepEqual(calls[2][1].data.chiTiet, { confidentialRecordsRemoved: 2 });
  assert.equal('amounts' in calls[2][1].data.chiTiet, false);
});

test('không xóa khi danh sách mật sử không hợp lệ', async () => {
  await assert.rejects(() => deleteRoyalTreasuryHistories([], 'king-1', {}), /Chưa chọn bản ghi/);
});
