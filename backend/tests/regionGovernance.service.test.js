import test from 'node:test';
import assert from 'node:assert/strict';
import { selectRegionLeaders } from '../src/services/regionGovernance.service.js';

test('màu vùng lấy từ thành lớn nhất trong chính vùng kiểm soát', () => {
  const leaders = selectRegionLeaders([
    { id: 1, ten: 'Thành nhỏ', vungKiemSoat: 'ICH_CHAU', capDoThanh: 3, danSo: 90000, mauDanhDau: '#111111' },
    { id: 2, ten: 'Thành lớn', vungKiemSoat: 'ICH_CHAU', capDoThanh: 8, danSo: 40000, mauDanhDau: '#aabbcc' },
    { id: 3, ten: 'Vùng khác', vungKiemSoat: 'KY_CHAU', capDoThanh: 5, danSo: 50000, mauDanhDau: '#123456' },
  ]);
  assert.equal(leaders.get('ICH_CHAU').id, 2);
  assert.equal(leaders.get('KY_CHAU').id, 3);
});
