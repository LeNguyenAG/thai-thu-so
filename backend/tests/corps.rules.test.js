import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateMustering, commanderCapacity, corpsArmyObject, corpsReadiness } from '../src/services/corps.rules.js';

const commander = { dangSong: true, thongLinh: 76, capDo: 4 };
const deputy = { dangSong: true, thongLinh: 64, capDo: 3 };
const adviser = { dangSong: true, nangLuc: 81 };

test('quân đoàn giữ riêng chính xác binh chủng và cấp lính', () => {
  const corps = { bienChe: [
    { soLuong: 320, daoQuan: { binhChung: 'BO_BINH', capDo: 1, soLuong: 800 } },
    { soLuong: 120, daoQuan: { binhChung: 'BO_BINH', capDo: 5, soLuong: 150 } },
    { soLuong: 90, daoQuan: { binhChung: 'CUNG_THU', capDo: 3, soLuong: 200 } },
  ] };
  assert.deepEqual(corpsArmyObject(corps), { 'BO_BINH@1': 320, 'BO_BINH@5': 120, 'CUNG_THU@3': 90 });
});

test('phó tướng, quân sư và phối hợp nâng giới hạn chỉ huy', () => {
  const lone = commanderCapacity(commander, null, null, 20);
  const staffed = commanderCapacity(commander, deputy, adviser, 70);
  assert.ok(staffed > lone);
});

test('tập kết khẩn nhanh hơn nhưng chịu phạt tổ chức', () => {
  const input = { army: { 'BO_BINH@2': 900, 'CUNG_THU@3': 400, 'KY_BINH@4': 200 }, commander, deputy, adviser, buildings: [{ loai: 'DOANH_TRAI', capDo: 4 }, { loai: 'DICH_TRAM', capDo: 2 }], city: { triAn: 82 } };
  const normal = calculateMustering(input);
  const urgent = calculateMustering({ ...input, urgency: 'KHAN_CAP' });
  assert.ok(urgent.hours < normal.hours);
  assert.ok(urgent.moralePenalty > 0 && urgent.equipmentPenalty > 0 && urgent.missingRate > 0);
  assert.equal(normal.moralePenalty, 0);
});

test('quân đoàn không sẵn sàng khi vượt quyền chỉ huy hoặc biên chế lớn hơn quân còn lại', () => {
  const depleted = { chuTuong: commander, phoTuong: null, quanSu: null, phoiHop: 10, bienChe: [{ soLuong: 9000, daoQuan: { binhChung: 'KY_BINH', capDo: 4, soLuong: 500 } }] };
  const readiness = corpsReadiness(depleted);
  assert.equal(readiness.ready, false);
  assert.ok(readiness.issues.some((item) => item.includes('vượt quân số còn lại')));
  assert.ok(readiness.issues.some((item) => item.includes('Vượt giới hạn chỉ huy')));
});
