import test from 'node:test';
import assert from 'node:assert/strict';
import { filterAllianceHistory, filterVisibleMilitaryBattles } from '../src/services/military.service.js';

test('lịch sử liên minh chỉ giữ quốc thư liên quan theo cả hai chiều', () => {
  const events = [
    { id: 1, loai: 'NGOAI_GIAO_VUNG', metadata: { vungNguon: 'ICH_CHAU', vungDich: 'KINH_CHAU' } },
    { id: 2, loai: 'NGOAI_GIAO_VUNG', metadata: { vungNguon: 'DU_CHÂU', vungDich: 'ICH_CHAU' } },
    { id: 3, loai: 'NGOAI_GIAO_VUNG', metadata: { vungNguon: 'DU_CHÂU', vungDich: 'KINH_CHAU' } },
    { id: 4, loai: 'CHIẾN_TRANH', metadata: { vungNguon: 'ICH_CHAU', vungDich: 'KINH_CHAU' } },
  ];
  assert.deepEqual(filterAllianceHistory(events, 'ICH_CHAU').map((event) => event.id), [1, 2]);
});

test('lịch sử liên minh luôn bị giới hạn để giao diện không tải quá nhiều', () => {
  const events = Array.from({ length: 30 }, (_, id) => ({ id, loai: 'NGOAI_GIAO_VUNG', metadata: { vungNguon: 'ICH_CHAU', vungDich: 'KINH_CHAU' } }));
  assert.equal(filterAllianceHistory(events, 'ICH_CHAU').length, 12);
});

test('danh sách chiến trường lọc cầu viện liên minh trong JavaScript, không cần OR quan hệ Prisma', () => {
  const rows = [
    { id: 1, thanhTanCongId: 7, thanhPhongThuId: 8, daGuiCauVien: false, createdAt: '2026-01-01', thanhPhongThu: { vungKiemSoat: 'TU_LE', chau: 'ICH_CHAU' } },
    { id: 2, thanhTanCongId: 9, thanhPhongThuId: 10, daGuiCauVien: true, createdAt: '2026-01-03', thanhPhongThu: { vungKiemSoat: 'ICH_CHAU', chau: 'ICH_CHAU' } },
    { id: 3, thanhTanCongId: 11, thanhPhongThuId: 12, daGuiCauVien: true, createdAt: '2026-01-04', thanhPhongThu: { vungKiemSoat: 'DU_CHAU', chau: 'DU_CHAU' } },
    { id: 2, thanhTanCongId: 9, thanhPhongThuId: 10, daGuiCauVien: true, createdAt: '2026-01-03', thanhPhongThu: { vungKiemSoat: 'ICH_CHAU', chau: 'ICH_CHAU' } },
  ];
  assert.deepEqual(filterVisibleMilitaryBattles(rows, 7, ['TU_LE', 'ICH_CHAU']).map((battle) => battle.id), [2, 1]);
});
