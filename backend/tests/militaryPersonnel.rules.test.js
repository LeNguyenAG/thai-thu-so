import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateDesertion, commanderReliability, politicalRisk, relationCoordination, splitCasualties, treatmentPlan } from '../src/services/militaryPersonnel.rules.js';

test('đủ lương và sĩ khí cao gần như không có đào ngũ', () => {
  const result = calculateDesertion({ troops: 5000, requiredFood: 1300, availableFood: 1300, morale: 82, discipline: 75, loyalty: 85, ambition: 40 }, 0);
  assert.ok(result.rate < .002);
  assert.ok(result.deserters < 10);
});

test('cạn lương, sĩ khí thấp và chủ tướng bất ổn làm đào ngũ tăng nhưng có trần', () => {
  const stable = calculateDesertion({ troops: 5000, requiredFood: 1300, availableFood: 1300, morale: 80, discipline: 70, loyalty: 80, ambition: 35 }, .5);
  const crisis = calculateDesertion({ troops: 5000, requiredFood: 1300, availableFood: 0, morale: 25, discipline: 30, loyalty: 20, ambition: 90, defeated: true }, .5);
  assert.ok(crisis.deserters > stable.deserters * 20);
  assert.ok(crisis.rate <= .16);
});

test('quân y và dược liệu chuyển nhiều thương vong thành thương binh thay vì tử trận', () => {
  const noCare = splitCasualties(1000, { medicalLevel: 0, medicineCoverage: 0, morale: 55 });
  const strongCare = splitCasualties(1000, { medicalLevel: 20, medicineCoverage: 1, morale: 75, victory: true });
  assert.equal(noCare.dead + noCare.wounded, 1000);
  assert.equal(strongCare.dead + strongCare.wounded, 1000);
  assert.ok(strongCare.dead < noCare.dead);
});

test('điều trị không hồi sinh quá số thương binh và tiêu hao đúng quân nhu', () => {
  const plan = treatmentPlan({ wounded: 700, medicalLevel: 12, medicineAvailable: 100, foodAvailable: 10000, silverAvailable: 10000, urgent: true });
  assert.ok(plan.recovered > 0 && plan.recovered <= 700);
  assert.equal(plan.remaining, 700 - plan.recovered);
  assert.ok(plan.medicineUsed > 0 && plan.foodUsed > 0 && plan.silverUsed > 0);
});

test('tướng trung thành thấp, tham vọng và quân uy cao có rủi ro chính trị lớn hơn', () => {
  const loyal = politicalRisk({ trungThanh: 90, thamVong: 35, uyTinQuanDoi: 45 }, []);
  const dangerous = politicalRisk({ trungThanh: 18, thamVong: 92, uyTinQuanDoi: 88 }, [{ loai: 'KINH_DICH' }, { loai: 'THU_DICH' }]);
  assert.ok(dangerous.score > loyal.score + 45);
  assert.equal(dangerous.level, 'NGUY_HIEM');
});

test('quan hệ tin cậy tăng phối hợp và độ tin cậy chỉ huy', () => {
  const hostile = { tinCay: 15, thanThiet: -60, canhTranh: 85 };
  const trusted = { tinCay: 90, thanThiet: 75, canhTranh: 5 };
  assert.ok(relationCoordination([trusted]).factor > relationCoordination([hostile]).factor);
  assert.ok(commanderReliability({ trungThanh: 85, thamVong: 50 }, trusted).factor > commanderReliability({ trungThanh: 35, thamVong: 85 }, hostile).factor);
});
