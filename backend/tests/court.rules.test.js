import test from 'node:test';
import assert from 'node:assert/strict';
import { COURT_OFFICES, OFFICE_GRADE_RULES, courtOfficeDefinition, courtReviewDecision, officeCapacity, officeEligibility, successionDecision } from '../src/services/court.rules.js';

test('quan chế có đủ trung ương, lục bộ, tư pháp và địa phương', () => {
  assert.ok(COURT_OFFICES.some((row) => row.ten === 'Phiêu Kỵ Đại Tướng Quân'));
  assert.ok(['BINH_BO', 'HO_BO', 'HINH_BO', 'LAI_BO', 'LE_BO', 'CONG_BO'].every((ma) => COURT_OFFICES.some((row) => row.ma === ma)));
  assert.ok(COURT_OFFICES.some((row) => row.ma === 'DAI_LY_TU'));
  assert.ok(COURT_OFFICES.some((row) => row.ma === 'THAI_THU'));
  assert.ok(COURT_OFFICES.length >= 38);
  assert.deepEqual(Object.keys(OFFICE_GRADE_RULES).map(Number), [1,2,3,4,5,6,7,8,9]);
});

test('mỗi chức quan giải thích rõ chức trách, quyền hành và giới hạn', () => {
  for (const office of COURT_OFFICES.filter((row) => row.ma !== 'THAI_THU')) {
    const definition = courtOfficeDefinition(office);
    assert.ok(definition?.purpose.length > 20, office.ma);
    assert.equal(definition.duties.length, office.rights.length, office.ma);
    assert.ok(definition.authority.length > 10, office.ma);
    assert.ok(definition.boundaries.length > 10, office.ma);
  }
  assert.equal(courtOfficeDefinition('DO_UY_15').code, 'DO_UY');
});

test('lo lót chỉ bù phần điểm công, không bù chiến thắng hoặc tước vị cứng', () => {
  const office = { phamCap: 5 };
  const candidate = { nangLuc: 90, kinhNghiem: 400, danhTieng: 65, trungThanh: 70, cityPrestige: 60, victories: 1, conquests: 0, titleRank: 1 };
  const before = officeEligibility(office, candidate, 0);
  assert.equal(before.canLobby, true);
  assert.ok(before.minimumSilver > 0);
  assert.equal(officeEligibility(office, candidate, before.minimumSilver).qualified, true);
  assert.equal(officeEligibility({ phamCap: 1 }, { ...candidate, victories: 0, titleRank: 0 }, 1000000).qualified, false);
});

test('tước/công lao làm tăng hạn mức điều quân nhưng có trần hợp lý', () => {
  assert.equal(officeCapacity(10000, 0, 0), 10000);
  assert.ok(officeCapacity(10000, 4, 3000) > 13000);
  assert.ok(officeCapacity(10000, 4, 3000) < 18000);
});

test('cha truyền con nối là lợi thế lớn nhưng vẫn được chấm cùng năng lực và mưu thuật', () => {
  const office = { chaTruyenConNoi: true, giaToc: 'Trần' };
  const result = successionDecision(office, [
    { ten: 'Trần Kế', giaToc: 'Trần', nangLuc: 40, trungThanh: 50 },
    { ten: 'Lý Tài', giaToc: 'Lý', nangLuc: 95, trungThanh: 90 },
  ], () => 0);
  assert.equal(result.candidate.ten, 'Trần Kế');
});

test('khảo công hằng năm hạ ngưỡng thay người khi nhiệm kỳ dài hoặc tham nhũng cao', () => {
  assert.equal(courtReviewDecision({ incumbentScore: 800, challengerScore: 900, yearsInOffice: 1, corruption: 0 }).replace, false);
  assert.equal(courtReviewDecision({ incumbentScore: 800, challengerScore: 900, yearsInOffice: 4, corruption: 30 }).replace, true);
  assert.equal(courtReviewDecision({ incumbentScore: 800, challengerScore: 785, yearsInOffice: 5, corruption: 0 }).replace, true);
});

test('khảo quan tính cả quân lực, tài lực, lãnh thổ và ảnh hưởng của ứng viên', () => {
  const office = { phamCap: 5 };
  const base = { nangLuc: 60, kinhNghiem: 200, danhTieng: 60, trungThanh: 65, cityPrestige: 60, victories: 1, conquests: 0, titleRank: 1 };
  const ordinary = officeEligibility(office, base, 0);
  const powerful = officeEligibility(office, { ...base, armyPower: 12000, financialPower: 500000, territoryCount: 3, influence: 1600 }, 0);
  assert.ok(powerful.merit > ordinary.merit + 250);
});
