import assert from 'node:assert/strict';
import test from 'node:test';
import { battleForces, battleLosses, buildWarOverview } from '../src/services/warReport.rules.js';

test('báo cáo chiến sự cộng quân chính quy và viện binh', () => {
  assert.deepEqual(battleForces({
    lucLuongTanCong: { army: { BO_BINH: 100, KY_BINH: 20 } }, vienTroTanCong: { BO_BINH: 30 },
    lucLuongPhongThu: { army: { BO_BINH: 90 } }, vienTroPhongThu: { CUNG_THU: 10 },
  }), { attacker: 150, defender: 100 });
});

test('tổng quan chỉ lấy tổn thất từ trận đã kết thúc', () => {
  const battles = [
    { trangThai: 'DA_KET_THUC', ketQua: 'TAN_CONG', baoCao: { casualties: { attacker: 20, defender: 45 } } },
    { trangThai: 'DA_KET_THUC', ketQua: 'PHONG_THU', baoCao: { casualties: { attacker: 50, defender: 15 } } },
    { trangThai: 'DANG_DIEN_RA', ketQua: null, baoCao: null },
  ];
  assert.deepEqual(battleLosses(battles[0]), { attacker: 20, defender: 45 });
  assert.deepEqual(buildWarOverview(battles), {
    total: 3, active: 1, completed: 2, attackerWins: 1, defenderWins: 1,
    totalLosses: 130, losses: { attacker: 70, defender: 60 },
  });
});
