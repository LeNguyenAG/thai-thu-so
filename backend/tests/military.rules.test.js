import test from 'node:test';
import assert from 'node:assert/strict';
import { battlefieldBlocks, calculateBattleOdds, calculateHourlyUpkeep, calculateMarch, campaignSupplyPlan, evaluateFormation, formationLayout, FORMATION_FACTORS, manpowerSummary, recommendFormation, recruitmentCost, resolveBattle, resolveBattleRound, suggestFormations, unitTierBenefits, unitTierRequirements } from '../src/services/military.rules.js';

function side(army, overrides = {}) {
  return { army, tier: 3, elite: 55, morale: 75, equipment: 68, commander: { leadership: 72, tactics: 65 }, food: 50000, ...overrides };
}

test('thương binh tạo lợi thế rõ ràng khi đối đầu kỵ binh cùng quân số', () => {
  const result = calculateBattleOdds({ terrain: 'DONG_BANG', weather: 'QUANG_DANG', attackerFormation: 'CAN_THAN', defenderFormation: 'CAN_THAN', attacker: side({ THUONG_BINH: 1000 }), defender: side({ KY_BINH: 1000 }) });
  assert.ok(result.attackerChance > 50);
  assert.ok(result.attacker.factors.counterScore > 0);
});

test('thành phòng và cố thủ nâng sức mạnh phe phòng thủ', () => {
  const plain = calculateBattleOdds({ terrain: 'DONG_BANG', weather: 'QUANG_DANG', attackerFormation: 'CAN_THAN', defenderFormation: 'CAN_THAN', attacker: side({ BO_BINH: 1000 }), defender: side({ BO_BINH: 1000 }, { fortification: 0 }) });
  const fortified = calculateBattleOdds({ terrain: 'DONG_BANG', weather: 'QUANG_DANG', attackerFormation: 'CAN_THAN', defenderFormation: 'CO_THU', attacker: side({ BO_BINH: 1000 }), defender: side({ BO_BINH: 1000 }, { fortification: 160 }) });
  assert.ok(fortified.attackerChance < plain.attackerChance);
});

test('xác suất luôn chừa cửa lật kèo từ 5 đến 95 phần trăm', () => {
  const result = calculateBattleOdds({ terrain: 'DONG_BANG', weather: 'QUANG_DANG', attackerFormation: 'XUNG_PHONG', defenderFormation: 'CAN_THAN', attacker: side({ HO_VE: 10000 }, { tier: 10, elite: 100, morale: 100, equipment: 100 }), defender: side({ BO_BINH: 10 }, { tier: 1, elite: 1, morale: 1, equipment: 1 }) });
  assert.equal(result.attackerChance, 95);
  const upset = resolveBattle({ terrain: 'DONG_BANG', weather: 'QUANG_DANG', attackerFormation: 'XUNG_PHONG', defenderFormation: 'CAN_THAN', attacker: side({ HO_VE: 10000 }, { tier: 10, elite: 100, morale: 100, equipment: 100 }), defender: side({ BO_BINH: 10 }, { tier: 1, elite: 1, morale: 1, equipment: 1 }) }, 'PHONG_THU', .99);
  assert.equal(upset.upset, true);
  assert.ok(upset.reason.length > 10);
});

test('kỵ binh rút ngắn hành quân còn công thành làm chậm đoàn quân', () => {
  const origin = { toaDoX: 10, toaDoY: 10 };
  const target = { toaDoX: 40, toaDoY: 35, loaiDiaHinh: 'DONG_BANG' };
  const cavalry = calculateMarch(origin, target, { KY_BINH: 800 }, 'DONG_BANG', true);
  const siege = calculateMarch(origin, target, { BO_BINH: 500, CONG_THANH: 300 }, 'DONG_BANG', false);
  assert.ok(cavalry.hours < siege.hours);
  assert.match(cavalry.route, /Kỵ/);
});

test('tuyển quân và nuôi quân dùng đúng quân nhu theo binh chủng', () => {
  const cavalry = recruitmentCost('KY_BINH', 100, 3);
  assert.ok(cavalry.resources.GIA_SUC > 0);
  assert.ok(cavalry.resources.SAT > 0);
  assert.ok(cavalry.enlistmentPay > 0 && cavalry.gold > cavalry.equipmentSilver);
  const upkeep = calculateHourlyUpkeep([{ binhChung: 'KY_BINH', soLuong: 100, capDo: 3 }]);
  assert.ok(upkeep.resources.LUA_GAO > 0);
  assert.ok(upkeep.resources.GIA_SUC > 0);
  assert.ok(upkeep.gold > 0);
});

test('đinh tráng có trần động viên và quân cấp cao mạnh nhưng đắt hơn', () => {
  const manpower = manpowerSummary({ danSo: 20000 }, [{ soLuong: 2500 }], [{ loai: 'NHA_DAN', capDo: 3 }, { loai: 'DOANH_TRAI', capDo: 4 }]);
  assert.ok(manpower.available > 0 && manpower.civilianProtected > manpower.mobilizationLimit);
  assert.equal(unitTierRequirements('KY_BINH', 8).buildingLevel, 4);
  assert.equal(unitTierRequirements('KY_BINH', 8).cityLevel, 15);
  assert.ok(unitTierBenefits('KY_BINH', 8).combat > unitTierBenefits('KY_BINH', 1).combat);
  assert.ok(unitTierBenefits('KY_BINH', 8).upkeep > unitTierBenefits('KY_BINH', 1).upkeep);
});

test('trận pháp báo đúng quân còn thiếu và chỉ mở khi đủ biên chế', () => {
  assert.equal(evaluateFormation('NHAN_TU', { THUONG_BINH: 80, CUNG_THU: 20 }).eligible, false);
  assert.equal(evaluateFormation('NHAN_TU', { THUONG_BINH: 80, CUNG_THU: 50 }).eligible, true);
  assert.equal(suggestFormations({ BO_BINH: 100, CUNG_THU: 30 })[0].eligible, true);
});

test('kế hoạch 24 giờ tương ứng một năm game và mang dài ngày nặng hơn', () => {
  const oneYear = campaignSupplyPlan({ BO_BINH: 1000, KY_BINH: 100 }, 24);
  const twoYears = campaignSupplyPlan({ BO_BINH: 1000, KY_BINH: 100 }, 48);
  assert.equal(oneYear.gameYears, 1);
  assert.ok(twoYears.grain > oneYear.grain);
  assert.ok(twoYears.speedPenalty > oneYear.speedPenalty);
});

test('ảnh khối quân luôn giới hạn phần tử để chiến trường không lag', () => {
  const blocks = battlefieldBlocks({ BO_BINH: 100000, CUNG_THU: 50000, KY_BINH: 20000 });
  assert.ok(blocks.length <= 48);
  assert.ok(blocks.some((item) => item.multiplier > 1));
});

test('mỗi hiệp tiêu lương gây tổn thất và phá tường nhưng chưa luôn kết thúc ngay', () => {
  const round = resolveBattleRound({ terrain: 'DONG_BANG', weather: 'QUANG_DANG', attackerFormation: 'VAY_HAM', defenderFormation: 'CO_THU', attacker: { army: { BO_BINH: 500, CONG_THANH: 80 }, food: 50000, morale: 75 }, defender: { army: { BO_BINH: 500, CUNG_THU: 100 }, food: 50000, morale: 75, fortification: 120 } }, { round: 0, maxRounds: 24, wallIntegrity: 100, gateIntegrity: 100, attackerFood: 50000, defenderFood: 50000 }, { attacker: { formation: 'VAY_HAM', tactic: 'PHA_THANH' }, defender: { formation: 'CO_THU', tactic: 'GIU_TRAN' } }, .5);
  assert.equal(round.round, 1);
  assert.ok(round.wallDamage > 0);
  assert.ok(round.foodUsed.attacker > 0 && round.casualties.defender > 0);
});

test('viên trận đặt bộ binh ngoài vòng và cung nỏ trong tâm', () => {
  const blocks = battlefieldBlocks({ BO_BINH: 600, CUNG_THU: 300, NO_BINH: 200 });
  const layout = formationLayout('VIEN_TRAN', blocks, 'defender');
  const melee = layout.filter((item) => item.type === 'BO_BINH');
  const ranged = layout.filter((item) => ['CUNG_THU', 'NO_BINH'].includes(item.type));
  const radius = (item) => Math.hypot(item.x - 50, item.y - 52);
  assert.ok(melee.length && ranged.length);
  assert.ok(Math.max(...ranged.map(radius)) < Math.max(...melee.map(radius)));
});

test('phong thỉ đặt kỵ binh làm mũi nhọn phía trước', () => {
  const layout = formationLayout('PHONG_THI', battlefieldBlocks({ KY_BINH: 400, THUONG_BINH: 400, CUNG_THU: 200 }), 'attacker');
  const cavalryFront = Math.max(...layout.filter((item) => item.type === 'KY_BINH').map((item) => item.x));
  const supportFront = Math.max(...layout.filter((item) => item.type !== 'KY_BINH').map((item) => item.x));
  assert.ok(cavalryFront > supportFront);
});

test('quân canh có thể phát hiện phục kích trại và giảm thương vong', () => {
  const input = { terrain: 'DONG_BANG', weather: 'QUANG_DANG', attackerFormation: 'CAN_THAN', defenderFormation: 'PHUC_KICH', attacker: side({ BO_BINH: 1000 }), defender: side({ BO_BINH: 800 }) };
  const orders = { attacker: { action: 'DONG_TRAI' }, defender: { action: 'TAP_KICH_TRAI' } };
  const detected = resolveBattleRound(input, { round: 1, maxRounds: 24, wallIntegrity: 100, gateIntegrity: 100, attackerFood: 50000, defenderFood: 50000, campActive: true, campGuard: 400 }, orders, .3);
  const surprised = resolveBattleRound(input, { round: 1, maxRounds: 24, wallIntegrity: 100, gateIntegrity: 100, attackerFood: 50000, defenderFood: 50000, campActive: true, campGuard: 50 }, orders, .3);
  assert.equal(detected.ambushDetected, true);
  assert.equal(surprised.ambushDetected, false);
  assert.ok(detected.casualties.attacker < surprised.casualties.attacker);
});

test('binh thư có 30 trận pháp (gồm Bát Quái Trận), mô tả riêng và mọi mã khắc chế đều tồn tại', () => {
  const entries = Object.entries(FORMATION_FACTORS);
  assert.equal(entries.length, 30);
  assert.ok(FORMATION_FACTORS.BAT_QUAI);
  assert.equal(new Set(entries.map(([, rule]) => rule.doctrine)).size, entries.length);
  for (const [code, rule] of entries) {
    assert.ok(rule.doctrine.length > 20, `${code} thiếu học thuyết`);
    assert.ok(Object.keys(rule.requires).length > 0, `${code} thiếu biên chế`);
    for (const target of [...rule.counters, ...rule.weakTo]) assert.ok(FORMATION_FACTORS[target], `${code} tham chiếu trận không tồn tại: ${target}`);
  }
});

test('30 trận pháp tạo 30 dấu hình không gian khác nhau', () => {
  const army = Object.fromEntries(['BO_BINH', 'THUONG_BINH', 'CUNG_THU', 'NO_BINH', 'KY_BINH', 'KY_XA', 'THUY_BINH', 'CONG_THANH', 'HO_VE'].map((type) => [type, 1000]));
  const blocks = battlefieldBlocks(army, 24);
  const signatures = Object.keys(FORMATION_FACTORS).map((code) => formationLayout(code, blocks, 'attacker').map((item) => `${Math.round(item.x)},${Math.round(item.y)}`).join('|'));
  assert.equal(new Set(signatures).size, Object.keys(FORMATION_FACTORS).length);
});

test('trận chuyên địa hình chịu đúng hệ số bối cảnh', () => {
  const river = calculateBattleOdds({ terrain: 'SONG', weather: 'QUANG_DANG', attackerFormation: 'LIEN_HOAN', defenderFormation: 'CAN_THAN', attacker: side({ THUY_BINH: 500, CUNG_THU: 100, NO_BINH: 100 }), defender: side({ BO_BINH: 700 }) });
  const mountain = calculateBattleOdds({ terrain: 'NUI', weather: 'QUANG_DANG', attackerFormation: 'LIEN_HOAN', defenderFormation: 'CAN_THAN', attacker: side({ THUY_BINH: 500, CUNG_THU: 100, NO_BINH: 100 }), defender: side({ BO_BINH: 700 }) });
  assert.ok(river.attacker.factors.formationContext > mountain.attacker.factors.formationContext);
});

test('AI chỉ chọn trận đủ quân và đổi lựa chọn theo đối thủ, địa hình', () => {
  const riverArmy = { THUY_BINH: 500, CUNG_THU: 150, NO_BINH: 100, BO_BINH: 250 };
  assert.equal(recommendFormation(riverArmy, { opponentFormation: 'PHONG_THI', terrain: 'SONG', weather: 'QUANG_DANG', side: 'defender' }), 'LIEN_HOAN');
  const cavalryArmy = { KY_BINH: 500, KY_XA: 200, THUONG_BINH: 100 };
  const selected = recommendFormation(cavalryArmy, { opponentFormation: 'HAC_DUC', terrain: 'DONG_BANG', weather: 'QUANG_DANG', side: 'attacker' });
  assert.ok(evaluateFormation(selected, cavalryArmy).eligible);
  assert.notEqual(selected, 'LIEN_HOAN');
});

test('trận không tự kết thúc vì chênh lệch lực lượng ngay sau ba hiệp', () => {
  const input = { terrain: 'DONG_BANG', weather: 'QUANG_DANG', attackerFormation: 'CAN_THAN', defenderFormation: 'CO_THU', attacker: side({ BO_BINH: 300 }), defender: side({ BO_BINH: 5000, CUNG_THU: 1000 }, { fortification: 180 }) };
  const early = resolveBattleRound(input, { round: 2, maxRounds: 24, wallIntegrity: 100, gateIntegrity: 100, attackerFood: 50000, defenderFood: 50000 }, {}, .99);
  const later = resolveBattleRound(input, { round: 5, maxRounds: 24, wallIntegrity: 100, gateIntegrity: 100, attackerFood: 50000, defenderFood: 50000 }, {}, .99);
  assert.equal(early.round, 3);
  assert.equal(early.decisive, false);
  assert.equal(later.decisive, true);
});

test('công thành binh dạng stack nhiều cấp (CONG_THANH@capDo) gây sát thương phá tường đúng theo cấp', () => {
  const baseState = { round: 0, maxRounds: 24, wallIntegrity: 100, gateIntegrity: 100, attackerFood: 50000, defenderFood: 50000 };
  const orders = { attacker: { formation: 'VAY_HAM', tactic: 'PHA_THANH' }, defender: { formation: 'CO_THU', tactic: 'GIU_TRAN' } };
  const tier1 = resolveBattleRound({ terrain: 'DONG_BANG', weather: 'QUANG_DANG', attackerFormation: 'VAY_HAM', defenderFormation: 'CO_THU', attacker: side({ 'BO_BINH@1': 500, 'CONG_THANH@1': 120 }), defender: side({ 'BO_BINH@1': 500, 'CUNG_THU@1': 100 }, { fortification: 120 }) }, baseState, orders, .5);
  const tier8 = resolveBattleRound({ terrain: 'DONG_BANG', weather: 'QUANG_DANG', attackerFormation: 'VAY_HAM', defenderFormation: 'CO_THU', attacker: side({ 'BO_BINH@1': 500, 'CONG_THANH@8': 120 }), defender: side({ 'BO_BINH@1': 500, 'CUNG_THU@1': 100 }, { fortification: 120 }) }, baseState, orders, .5);
  const noSiege = resolveBattleRound({ terrain: 'DONG_BANG', weather: 'QUANG_DANG', attackerFormation: 'CAN_THAN', defenderFormation: 'CO_THU', attacker: side({ 'BO_BINH@1': 620 }), defender: side({ 'BO_BINH@1': 500, 'CUNG_THU@1': 100 }, { fortification: 120 }) }, baseState, { attacker: { formation: 'CAN_THAN', tactic: 'PHA_THANH' }, defender: { formation: 'CO_THU', tactic: 'GIU_TRAN' } }, .5);
  assert.ok(tier1.wallDamage > noSiege.wallDamage);
  assert.ok(tier8.wallDamage > tier1.wallDamage);
});

test('tương khắc trận pháp hoạt động hai chiều ngay cả khi sĩ khí đã chạm 100', () => {
  const countered = calculateBattleOdds({ terrain: 'DONG_BANG', weather: 'QUANG_DANG', attackerFormation: 'PHONG_THI', defenderFormation: 'PHUONG_TRAN', attacker: side({ KY_BINH: 400, KY_XA: 100, THUONG_BINH: 100 }, { morale: 100 }), defender: side({ THUONG_BINH: 300, BO_BINH: 200, NO_BINH: 100 }, { morale: 100 }) });
  const neutral = calculateBattleOdds({ terrain: 'DONG_BANG', weather: 'QUANG_DANG', attackerFormation: 'PHONG_THI', defenderFormation: 'CAN_THAN', attacker: side({ KY_BINH: 400, KY_XA: 100, THUONG_BINH: 100 }, { morale: 100 }), defender: side({ THUONG_BINH: 300, BO_BINH: 200, NO_BINH: 100 }, { morale: 100 }) });
  assert.ok(countered.attacker.factors.formationMatchup < 1);
  assert.ok(countered.defender.factors.formationMatchup > 1);
  assert.ok(countered.attackerChance < neutral.attackerChance);
});

test('hỏa công gặp gió mạnh tăng uy lực còn gặp mưa lớn suy yếu', () => {
  const calm = calculateBattleOdds({ terrain: 'DONG_BANG', weather: 'QUANG_DANG', attackerFormation: 'HOA_CONG', defenderFormation: 'CO_THU', attacker: side({ CUNG_THU: 300, CONG_THANH: 40, BO_BINH: 200 }), defender: side({ BO_BINH: 500, CUNG_THU: 100 }) });
  const wind = calculateBattleOdds({ terrain: 'DONG_BANG', weather: 'GIO_MANH', attackerFormation: 'HOA_CONG', defenderFormation: 'CO_THU', attacker: side({ CUNG_THU: 300, CONG_THANH: 40, BO_BINH: 200 }), defender: side({ BO_BINH: 500, CUNG_THU: 100 }) });
  const rain = calculateBattleOdds({ terrain: 'DONG_BANG', weather: 'MUA_LON', attackerFormation: 'HOA_CONG', defenderFormation: 'CO_THU', attacker: side({ CUNG_THU: 300, CONG_THANH: 40, BO_BINH: 200 }), defender: side({ BO_BINH: 500, CUNG_THU: 100 }) });
  assert.ok(wind.attacker.factors.formationContext > calm.attacker.factors.formationContext);
  assert.ok(rain.attacker.factors.formationContext < calm.attacker.factors.formationContext);
});

test('trận pháp tự nghiên cứu được giữ nguyên trong hiệp chiến thay vì giáng về Cẩn trận', () => {
  const custom = { TP_HO_BIEN: { ma: 'TP_HO_BIEN', ten: 'Hổ biến trận', maCoSo: 'PHONG_THI', capDo: 3, yeuCau: { KY_BINH: 80, BO_BINH: 100 } } };
  const check = evaluateFormation('TP_HO_BIEN', { 'KY_BINH@2': 100, 'BO_BINH@2': 120 }, custom);
  assert.equal(check.eligible, true);
  assert.equal(check.baseCode, 'PHONG_THI');
  const round = resolveBattleRound({ terrain: 'DONG_BANG', weather: 'QUANG_DANG', attackerFormation: 'TP_HO_BIEN', defenderFormation: 'CO_THU', attacker: side({ 'KY_BINH@2': 100, 'BO_BINH@2': 120 }, { customFormations: custom }), defender: side({ 'BO_BINH@1': 200, 'CUNG_THU@1': 60 }) }, { round: 0, maxRounds: 24, wallIntegrity: 100, gateIntegrity: 100, attackerFood: 50000, defenderFood: 50000 }, { attacker: { formation: 'TP_HO_BIEN', tactic: 'DOT_KICH' }, defender: { formation: 'CO_THU', tactic: 'GIU_TRAN' } }, .5);
  assert.equal(round.attackerFormation, 'TP_HO_BIEN');
});
