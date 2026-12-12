import test from 'node:test';
import assert from 'node:assert/strict';
import { campaignLogistics, findRouteGraph } from '../src/services/strategicRoute.rules.js';

const cities = [
  { id: 1, ten: 'Bắc Thành', toaDoX: 0, toaDoY: 0, chau: 'BAC', vungKiemSoat: 'BAC' },
  { id: 2, ten: 'Trung Thành', toaDoX: 1, toaDoY: 0, chau: 'TRUNG', vungKiemSoat: 'TRUNG' },
  { id: 3, ten: 'Nam Thành', toaDoX: 2, toaDoY: 0, chau: 'NAM', vungKiemSoat: 'NAM' },
];
const roads = [
  { id: 11, thanhAId: 1, thanhBId: 2, ten: 'Bắc–Trung', trangThai: 'MO', khoangCach: 100, tocDoBonus: .1, mucNguyHiem: 20 },
  { id: 12, thanhAId: 2, thanhBId: 3, ten: 'Trung–Nam', trangThai: 'MO', khoangCach: 100, tocDoBonus: .1, mucNguyHiem: 60 },
];

test('không cho nhảy qua vùng trung gian chưa cấp quyền mượn đường', () => {
  const route = findRouteGraph({ cities, roads, originId: 1, targetId: 3, relations: [] });
  assert.equal(route.reachable, false);
  assert.equal(route.blocked[0].kind, 'TRUNG_LAP_CHUA_THOA_THUAN');
});

test('dùng đúng chuỗi quan đạo và hiện xanh khi đi qua vùng đồng minh', () => {
  const route = findRouteGraph({ cities, roads, originId: 1, targetId: 3, relations: [{ vungNguon: 'BAC', vungDich: 'TRUNG', quanHe: 'DONG_MINH', choMuonQuan: true }] });
  assert.equal(route.reachable, true);
  assert.deepEqual(route.cityIds, [1, 2, 3]);
  assert.deepEqual(route.borrowedRegions, ['TRUNG']);
});

test('địa đồ đúng phiên bản mở lối bí mật, né tên thành và giảm nguy hiểm', () => {
  const route = findRouteGraph({ cities, roads, originId: 1, targetId: 3, relations: [], access: { mapRegions: new Set(['TRUNG']), routeSpeed: 5, routeDangerReduction: 4 } });
  assert.equal(route.reachable, true);
  assert.deepEqual(route.mapsUsed, ['TRUNG']);
  assert.match(route.cities[1].ten, /Ngoại vi/);
  assert.equal(route.segments[0].quyenQuaDuong, 'DIA_DO_BI_MAT');
  assert.ok(route.danger < 40);
});

test('đất trung lập hiện màu vàng, tính đủ bạc và vàng để thỏa thuận', () => {
  const route = findRouteGraph({ cities, roads, originId: 1, targetId: 3, relations: [], access: { passagePolicy: 'THOA_THUAN', troopCount: 1000 } });
  assert.equal(route.reachable, true);
  assert.equal(route.corridor[1].mau, 'VANG');
  assert.equal(route.corridor[1].hanhDong, 'HOI_LO_QUA_DUONG');
  assert.ok(route.passageFees.silver > 0 && route.passageFees.gold > 0);
});

test('đất địch hiện đỏ và trỏ đúng thành phải đánh dọc đường', () => {
  const relations = [{ vungNguon: 'BAC', vungDich: 'TRUNG', quanHe: 'THU_DICH' }];
  const blocked = findRouteGraph({ cities, roads, originId: 1, targetId: 3, relations, access: { passagePolicy: 'THOA_THUAN', troopCount: 500 } });
  const combat = findRouteGraph({ cities, roads, originId: 1, targetId: 3, relations, access: { passagePolicy: 'GIAO_CHIEN', troopCount: 500 } });
  assert.equal(blocked.reachable, false);
  assert.equal(combat.reachable, true);
  assert.deepEqual(combat.hostileEncounters[0], { cityId: 2, city: 'Trung Thành', region: 'TRUNG', action: 'CO_THE_DANH_DOC_DUONG' });
  assert.equal(combat.corridor[1].mau, 'DO');
});

test('kẻ thù của kẻ thù hiện trắng và mở phương án hợp tác lợi ích chung', () => {
  const relations = [
    { vungNguon: 'BAC', vungDich: 'TRUNG', quanHe: 'THU_DICH' },
    { vungNguon: 'TRUNG', vungDich: 'NAM', quanHe: 'THU_DICH' },
  ];
  const route = findRouteGraph({ cities, roads, originId: 1, targetId: 3, relations, access: { passagePolicy: 'THOA_THUAN', troopCount: 800 } });
  assert.equal(route.reachable, true);
  assert.equal(route.corridor[1].mau, 'TRANG');
  assert.equal(route.corridor[1].loai, 'KE_THU_CHUNG');
  assert.ok(route.passageFees.silver > 0);
});

test('quân nhu tăng theo quân số, kỵ binh và số ngày', () => {
  const short = campaignLogistics({ BO_BINH: 100 }, 24);
  const long = campaignLogistics({ BO_BINH: 100, KY_BINH: 100 }, 72);
  assert.ok(long.recommended.LUA_GAO > short.recommended.LUA_GAO);
  assert.ok(long.recommended.GIA_SUC > short.recommended.GIA_SUC);
  assert.equal(long.days, 3);
});
