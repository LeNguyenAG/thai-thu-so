import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateHourlyEconomy, checkBuildingUpgrade, cityDevelopment, environmentalResourceFactor, getSeasonAt, upgradeCost } from '../src/services/resourceEconomy.rules.js';

const baseCity = {
  id: 7, danSo: 12000, capDoThanh: 1, danY: 72,
  trangThaiAnNinh: 'HOA_BINH', loaiDiaHinh: 'DONG_BANG',
};
const buildings = [
  { loai: 'NONG_TRAI', capDo: 1 }, { loai: 'TRAI_GO', capDo: 1 },
  { loai: 'MO_DA', capDo: 1 }, { loai: 'BEN_CA', capDo: 1 },
  { loai: 'KHU_DAN_CU', capDo: 1 }, { loai: 'CHO', capDo: 1 },
];

test('một năm kinh tế gồm đúng 24 giờ và bốn mùa 6 giờ', () => {
  const epoch = new Date('2026-01-01T00:00:00Z');
  assert.deepEqual(getSeasonAt(epoch, new Date('2026-01-01T05:00:00Z')), { year: 1, season: 1, dayInYear: 0, hourInYear: 5 });
  assert.deepEqual(getSeasonAt(epoch, new Date('2026-01-01T18:00:00Z')), { year: 1, season: 4, dayInYear: 3, hourInYear: 18 });
  assert.deepEqual(getSeasonAt(epoch, new Date('2026-01-02T00:00:00Z')), { year: 2, season: 1, dayInYear: 0, hourInYear: 0 });
});

test('địa hình tạo lợi thế riêng nhưng không làm tài nguyên khác về không', () => {
  const slot = new Date('2026-01-01T03:00:00Z');
  const plain = calculateHourlyEconomy(baseCity, buildings, { season: 1, year: 1, slot, allowRare: false });
  const mountain = calculateHourlyEconomy({ ...baseCity, loaiDiaHinh: 'NUI' }, buildings, { season: 1, year: 1, slot, allowRare: false });
  assert.ok(plain.output.LUA_GAO > mountain.output.LUA_GAO);
  assert.ok(mountain.output.DA > plain.output.DA);
  assert.ok(plain.output.CA > 0 && mountain.output.CA > 0);
});

test('rừng vẫn lợi gỗ nhưng chênh lệch địa lý được giữ trong biên cân bằng', () => {
  const slot = new Date('2026-01-01T03:00:00Z');
  const craftCity = { ...baseCity, chuyenMon: 'THU_CONG', capChuyenMon: 4 };
  const forest = calculateHourlyEconomy({ ...craftCity, loaiDiaHinh: 'RUNG' }, buildings, { season: 1, year: 1, slot, allowRare: false });
  const desert = calculateHourlyEconomy({ ...craftCity, loaiDiaHinh: 'SA_MAC' }, buildings, { season: 1, year: 1, slot, allowRare: false });
  assert.ok(forest.output.GO > desert.output.GO);
  assert.ok(forest.output.GO < desert.output.GO * 1.75);
});

test('mọi vùng có sản lượng nền và lợi thế môi trường không vượt biên', () => {
  const slot = new Date('2026-01-01T03:00:00Z');
  const harsh = { ...baseCity, chau: 'TAY_VUC', loaiDiaHinh: 'SA_MAC' };
  const rich = { ...baseCity, chau: 'ICH_CHAU', loaiDiaHinh: 'DONG_BANG' };
  const harshOutput = calculateHourlyEconomy(harsh, [], { season: 4, year: 1, slot, allowRare: false, climate: { productionFactor: .8 } });
  const richOutput = calculateHourlyEconomy(rich, [], { season: 3, year: 1, slot, allowRare: false, climate: { productionFactor: 1.08 } });
  for (const resource of ['LUA_GAO','GO','DA','SAT','CA','VAI','MUOI','DUOC_LIEU','GIA_SUC','DO_GOM']) {
    assert.ok(harshOutput.output[resource] > 0 && richOutput.output[resource] > 0);
  }
  assert.ok(environmentalResourceFactor(harsh, 'LUA_GAO', 4, { productionFactor: .8 }) >= .82);
  assert.ok(environmentalResourceFactor(rich, 'LUA_GAO', 3, { productionFactor: 1.08 }) <= 1.22);
});

test('thành lớn tăng hiệu suất theo căn bậc hai thay vì tuyến tính', () => {
  const slot = new Date('2026-01-01T03:00:00Z');
  const small = calculateHourlyEconomy(baseCity, buildings, { season: 2, year: 1, slot, allowRare: false });
  const large = calculateHourlyEconomy({ ...baseCity, danSo: 48000 }, buildings, { season: 2, year: 1, slot, allowRare: false });
  assert.ok(large.output.LUA_GAO > small.output.LUA_GAO);
  assert.ok(large.output.LUA_GAO < small.output.LUA_GAO * 3);
});

test('chi phí nâng cấp tăng lũy tiến', () => {
  assert.ok(upgradeCost('NONG_TRAI', 8).silver > upgradeCost('NONG_TRAI', 2).silver * 5);
});

test('công trình quân sự cao cấp bị khóa bởi cấp thành và chuỗi công trình', () => {
  const blocked = checkBuildingUpgrade({ capDoThanh: 4 }, [{ loai: 'DOANH_TRAI', capDo: 3 }, { loai: 'XUONG_REN', capDo: 1 }], 'KHO_VU_KHI', 0);
  assert.equal(blocked.eligible, false);
  assert.ok(blocked.missing.some((row) => row.includes('thành cấp 5')));
  assert.ok(blocked.missing.some((row) => row.includes('Xưởng rèn cấp 2')));
  assert.equal(checkBuildingUpgrade({ capDoThanh: 5 }, [{ loai: 'DOANH_TRAI', capDo: 3 }, { loai: 'XUONG_REN', capDo: 2 }], 'KHO_VU_KHI', 0).eligible, true);
});

test('vật phẩm hiếm cố định theo thành và mốc giờ', () => {
  const slot = new Date('2026-01-03T09:00:00Z');
  const first = calculateHourlyEconomy({ ...baseCity, loaiDiaHinh: 'SONG' }, buildings, { season: 3, year: 1, slot });
  const second = calculateHourlyEconomy({ ...baseCity, loaiDiaHinh: 'SONG' }, buildings, { season: 3, year: 1, slot });
  assert.deepEqual(first.rare, second.rare);
});

test('cấp thành tính cả công trình, quân lực, tài nguyên và ưu thế hoàng đô', () => {
  const buildingsState = [{ capDo: 3 }, { capDo: 5 }, { capDo: 2 }];
  const armies = [{ soLuong: 2000, capDo: 3, tinhNhue: 40 }];
  const resources = [{ soLuong: 20000 }, { soLuong: 15000 }];
  const normal = cityDevelopment({ ...baseCity, slug: 'thuong-thanh', nganKho: 50000, vang: 300, doPhonVinh: 65, phongThu: 120, kinhNghiemThanh: 500 }, buildingsState, armies, resources);
  const capital = cityDevelopment({ ...baseCity, slug: 'tuong-duong', nganKho: 50000, vang: 300, doPhonVinh: 65, phongThu: 120, kinhNghiemThanh: 500 }, buildingsState, armies, resources);
  assert.ok(normal.parts.buildings > 0 && normal.parts.army > 0 && normal.parts.resources > 0);
  assert.equal(capital.level, 12);
  assert.ok(capital.level > normal.level);
});
