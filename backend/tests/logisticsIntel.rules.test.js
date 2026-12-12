import test from 'node:test';
import assert from 'node:assert/strict';
import { depotSnapshot, makeScoutEstimate, mergeDepotCargo, scoutFreshness, scoutValidityHours } from '../src/services/logisticsIntel.rules.js';

test('kho tiền tuyến không nhận quá sức chứa', () => {
  const camp = { quanNhu: { LUA_GAO: 700, MUOI: 100 }, metadata: { capacity: 1000 } };
  const merged = mergeDepotCargo(camp, { LUA_GAO: 300, DUOC_LIEU: 200 });
  assert.equal(merged.used, 1000); assert.equal(merged.accepted.LUA_GAO, 200); assert.equal(merged.overflow.LUA_GAO, 100); assert.equal(merged.overflow.DUOC_LIEU, 200);
  assert.equal(depotSnapshot({ ...camp, quanNhu: merged.stock }).fillPercent, 100);
});

test('báo cáo trinh sát tới hạn sẽ tự ẩn số liệu', () => {
  const report = { doChinhXac: 80, sanSangAt: new Date('2026-01-01T00:00:00Z'), hetHanAt: new Date('2026-01-02T00:00:00Z') };
  assert.equal(scoutFreshness(report, new Date('2026-01-01T06:00:00Z')).code, 'CON_HIEU_LUC');
  assert.equal(scoutFreshness(report, new Date('2026-01-03T00:00:00Z')).code, 'HET_HAN');
  assert.ok(scoutValidityHours(90) > scoutValidityHours(45));
});

test('phản gián mạnh có thể tạo ước lượng sai có cảnh báo', () => {
  const values = [0, .9, .9, .9]; let index = 0;
  const report = makeScoutEstimate({ armyRows: [{ binhChung: 'BO_BINH', capDo: 3, dangThuThanh: 1000 }], fortification: 100, prosperity: 60, commander: 'Tào Nhân', accuracy: 55, counterIntel: 90, random: () => values[index++ % values.length] });
  assert.equal(report.intelligence.mayBeDeception, true); assert.notEqual(report.army['BO_BINH@3'], 1000);
});
