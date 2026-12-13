import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ALL_REGION_CODES,
  applySeasonBattleResult,
  computeSeasonEmpires,
  createFreshSeason,
  getEmpireFrontierTargets,
  patchSeasonState,
  resetSeasonState,
  startNextSeasonState,
  validateSeasonMatchup,
} from '../src/services/season.rules.js';

test('Mùa 1 khởi tạo đủ 22 vùng độc lập nguyên bản', () => {
  const season = createFreshSeason(1);
  assert.equal(season.seasonNumber, 1);
  assert.equal(season.status, 'ACTIVE');
  assert.equal(Object.keys(season.territories).length, 22);
  const empires = computeSeasonEmpires(season);
  assert.equal(empires.length, 22);
});

test('Khương chiếm trọn Ký Châu -> Ký Châu đổi 100% sang màu Khương và gộp vào Đế chế Khương', () => {
  let season = createFreshSeason(1);
  const res = applySeasonBattleResult(season, {
    gameType: 'CONQUEST',
    mode: 'ONLINE',
    outcome: 'FULL_CONQUEST',
    winnerEmpireCode: 'KHUONG',
    participants: [
      { regionCode: 'KHUONG', empireCode: 'KHUONG', displayName: 'Khương', won: true, citiesHeld: 8 },
      { regionCode: 'KY_CHAU', empireCode: 'KY_CHAU', displayName: 'Ký Châu', won: false, citiesHeld: 0 },
    ],
  });
  season = res.season;
  const ky = season.territories.KY_CHAU;
  assert.equal(ky.isSplit, false);
  assert.equal(ky.dominantEmpireCode, 'KHUONG');
  assert.equal(ky.shares.length, 1);
  assert.equal(ky.shares[0].empireCode, 'KHUONG');
  assert.equal(ky.shares[0].share, 100);

  const khuongEmp = res.empires.find((e) => e.empireCode === 'KHUONG');
  assert.equal(khuongEmp.weightedRegions, 2);
  assert.deepEqual(khuongEmp.fullRegions.sort(), ['KHUONG', 'KY_CHAU']);
  assert.match(khuongEmp.displayTitle, /Ký Châu/);
});

test('Chiếm một phần thành Ký Châu / Đầu hàng / Hòa -> sơn chia 2 màu đúng tỷ lệ', () => {
  // 1. Chiếm 3/5 thành Ký Châu (60% / 40%)
  const s1 = createFreshSeason(1);
  const partial = applySeasonBattleResult(s1, {
    gameType: 'CONQUEST',
    mode: 'ONLINE',
    outcome: 'PARTIAL_CONQUEST',
    regionCityBreakdown: {
      KY_CHAU: { KHUONG: 3, KY_CHAU: 2 },
    },
    participants: [
      { regionCode: 'KHUONG', empireCode: 'KHUONG', won: false, citiesHeld: 5 },
      { regionCode: 'KY_CHAU', empireCode: 'KY_CHAU', won: false, citiesHeld: 2 },
    ],
  });
  const kyPartial = partial.season.territories.KY_CHAU;
  assert.equal(kyPartial.isSplit, true);
  assert.equal(kyPartial.shares.length, 2);
  assert.equal(kyPartial.shares[0].empireCode, 'KHUONG');
  assert.equal(kyPartial.shares[0].share, 60);
  assert.equal(kyPartial.shares[1].empireCode, 'KY_CHAU');
  assert.equal(kyPartial.shares[1].share, 40);

  // 2. Hòa nhau hoặc Đầu hàng -> chia đôi 50% / 50%
  const s2 = createFreshSeason(1);
  const drawRes = applySeasonBattleResult(s2, {
    gameType: 'ARENA',
    mode: 'ONLINE',
    outcome: 'DRAW',
    participants: [
      { regionCode: 'ICH_CHAU', empireCode: 'ICH_CHAU', won: false },
      { regionCode: 'KINH_CHAU', empireCode: 'KINH_CHAU', won: false },
    ],
  });
  const kinhDraw = drawRes.season.territories.KINH_CHAU;
  assert.equal(kinhDraw.isSplit, true);
  assert.equal(kinhDraw.shares[0].share, 50);
  assert.equal(kinhDraw.shares[1].share, 50);
});

test('Thống nhất đủ 22 vùng -> Vô địch Mùa 1, ghi Bảng Vàng và mở Mùa 2 mới hoàn toàn', () => {
  let season = createFreshSeason(1);
  // Giả lập Khương lần lượt thu phục toàn bộ 21 vùng còn lại
  for (const code of ALL_REGION_CODES) {
    if (code === 'KHUONG') continue;
    const step = applySeasonBattleResult(season, {
      gameType: 'CONQUEST',
      mode: 'ONLINE',
      outcome: 'FULL_CONQUEST',
      winnerEmpireCode: 'KHUONG',
      participants: [
        { regionCode: 'KHUONG', empireCode: 'KHUONG', displayName: 'Thái Thú Khương', won: true, citiesHeld: 6 },
        { regionCode: code, empireCode: code, displayName: code, won: false, citiesHeld: 0 },
      ],
    });
    season = step.season;
  }

  assert.equal(season.status, 'UNIFIED');
  assert.equal(season.champion.empireCode, 'KHUONG');
  assert.equal(season.champion.seasonNumber, 1);
  assert.equal(season.hallOfFame.length, 1);

  const season2 = startNextSeasonState(season);
  assert.equal(season2.seasonNumber, 2);
  assert.equal(season2.status, 'ACTIVE');
  assert.equal(season2.hallOfFame.length, 1);
  assert.equal(season2.hallOfFame[0].empireCode, 'KHUONG');
  assert.equal(computeSeasonEmpires(season2).length, 22);
});

test('Logic Đế chế Mùa Giải: A chiếm trọn B & C thì CẤM B đánh C, gợi ý đúng vùng giáp B, và lưu chính xác danh sách thành chiếm 1 phần', () => {
  let season = createFreshSeason(1);
  // 1. Tư Lệ (A) chiếm trọn Kinh Châu (B) và Dự Châu (C)
  season = applySeasonBattleResult(season, {
    gameType: 'CONQUEST', mode: 'ONLINE', outcome: 'FULL_CONQUEST', winnerEmpireCode: 'TU_LE',
    participants: [
      { regionCode: 'TU_LE', empireCode: 'TU_LE', won: true, citiesHeld: 6 },
      { regionCode: 'KINH_CHAU', empireCode: 'KINH_CHAU', won: false, citiesHeld: 0 },
    ],
  }).season;
  season = applySeasonBattleResult(season, {
    gameType: 'CONQUEST', mode: 'ONLINE', outcome: 'FULL_CONQUEST', winnerEmpireCode: 'TU_LE',
    participants: [
      { regionCode: 'TU_LE', empireCode: 'TU_LE', won: true, citiesHeld: 8 },
      { regionCode: 'DU_CHAU', empireCode: 'DU_CHAU', won: false, citiesHeld: 0 },
    ],
  }).season;

  // CẤM Kinh Châu (B) tự tuyên chiến với Dự Châu (C) vì cả 2 đều thuộc Đế chế Tư Lệ (A)!
  const civilWar = validateSeasonMatchup(season, ['KINH_CHAU', 'DU_CHAU']);
  assert.equal(civilWar.ok, false, 'Không được cho 2 vùng cùng chung 1 Đế chế đánh nhau trong cùng Mùa!');

  // CHO PHÉP Ích Châu (D, giáp Kinh Châu) đánh Kinh Châu (tự quy về Ích Châu vs Đế chế Tư Lệ)!
  const validAttack = validateSeasonMatchup(season, ['ICH_CHAU', 'KINH_CHAU']);
  assert.equal(validAttack.ok, true);

  // Gợi ý biên giới của Đế chế Tư Lệ PHẢI bao gồm Ích Châu / Giao Châu / Dương Châu (giáp Kinh Châu!) nhưng KHÔNG bao gồm Kinh Châu hay Dự Châu!
  const frontier = getEmpireFrontierTargets(season, 'TU_LE');
  const targetCodes = frontier.targets.map((t) => t.regionCode);
  assert.ok(targetCodes.includes('ICH_CHAU'), 'Phải gợi ý đánh Ích Châu (giáp vùng Kinh Châu vừa chiếm!)');
  assert.ok(targetCodes.includes('DUONG_CHAU'), 'Phải gợi ý đánh Dương Châu!');
  assert.equal(targetCodes.includes('KINH_CHAU'), false, 'Không gợi ý đánh vùng đã chiếm trọn của mình!');
  assert.equal(targetCodes.includes('DU_CHAU'), false, 'Không gợi ý đánh vùng đã chiếm trọn của mình!');

  // 2. Chiếm 1 phần (3 thành cụ thể của Ích Châu) -> lưu chính xác cityOwners để trận sau xuất hiện đúng 3 thành đó!
  const partialRes = applySeasonBattleResult(season, {
    gameType: 'CONQUEST', mode: 'ONLINE', outcome: 'PARTIAL_CONQUEST',
    regionCityBreakdown: { ICH_CHAU: { TU_LE: 3, ICH_CHAU: 2 } },
    regionCityOwners: {
      ICH_CHAU: {
        ICH_HAN_TRUNG: 'TU_LE',
        ICH_TU_DONG: 'TU_LE',
        ICH_BA_QUAN: 'TU_LE',
        ICH_THANH_DO: 'ICH_CHAU',
        ICH_KIEN_NINH: 'ICH_CHAU',
      },
    },
    participants: [
      { regionCode: 'TU_LE', empireCode: 'TU_LE', won: false, citiesHeld: 11 },
      { regionCode: 'ICH_CHAU', empireCode: 'ICH_CHAU', won: false, citiesHeld: 2 },
    ],
  });
  const ichTerr = partialRes.season.territories.ICH_CHAU;
  assert.equal(ichTerr.isSplit, true);
  assert.equal(ichTerr.cityOwners.ICH_HAN_TRUNG, 'TU_LE');
  assert.equal(ichTerr.cityOwners.ICH_THANH_DO, 'ICH_CHAU');
});

test('Quản trị Mùa Giải (Reset / Sửa / Xóa trận test) & Xếp Hạng Mùa (wins/losses/winRate/seasonPoints)', () => {
  let season = createFreshSeason(1);
  // 1. Tạo 2 trận test: Tư Lệ thắng Kinh Châu, rồi hòa với Ích Châu
  season = applySeasonBattleResult(season, {
    gameType: 'CONQUEST',
    mode: 'ONLINE',
    outcome: 'FULL_CONQUEST',
    winnerEmpireCode: 'TU_LE',
    participants: [
      { regionCode: 'TU_LE', empireCode: 'TU_LE', won: true, citiesHeld: 8 },
      { regionCode: 'KINH_CHAU', empireCode: 'KINH_CHAU', won: false, citiesHeld: 0 },
    ],
  }).season;
  season = applySeasonBattleResult(season, {
    gameType: 'ARENA',
    mode: 'ONLINE',
    outcome: 'DRAW',
    participants: [
      { regionCode: 'TU_LE', empireCode: 'TU_LE', won: false, citiesHeld: 4 },
      { regionCode: 'ICH_CHAU', empireCode: 'ICH_CHAU', won: false, citiesHeld: 4 },
    ],
  }).season;

  // Kiểm tra Xếp hạng Mùa có đủ chỉ số wins/losses/draws/winRate/seasonPoints
  const ranked = computeSeasonEmpires(season);
  assert.equal(ranked[0].empireCode, 'TU_LE', 'Tư Lệ phải đứng Top 1 Xếp hạng Mùa');
  assert.equal(ranked[0].wins, 1);
  assert.equal(ranked[0].draws, 1);
  assert.equal(ranked[0].battles, 2);
  assert.ok(ranked[0].seasonPoints > ranked[1].seasonPoints, 'Điểm mùa Top 1 phải cao hơn Top 2');

  // 2. Sửa tên mùa, đổi chủ 1 vùng, xóa 1 trận test cụ thể
  const battleToDelete = season.battles[0].id;
  const { season: patched } = patchSeasonState(season, {
    seasonName: 'Mùa 1 - Đại Chiến Thử Nghiệm',
    deleteBattleId: battleToDelete,
    regionOwnerUpdates: [{ regionCode: 'KINH_CHAU', ownerEmpireCode: 'KINH_CHAU' }],
  });
  assert.equal(patched.seasonName, 'Mùa 1 - Đại Chiến Thử Nghiệm');
  assert.equal(patched.battles.length, 1);
  assert.equal(patched.territories.KINH_CHAU.dominantEmpireCode, 'KINH_CHAU');
  assert.equal(patched.territories.KINH_CHAU.isSplit, false);

  // 3. Reset mùa (giữ nguyên Bảng Vàng mặc định, rồi thử xóa sạch Bảng Vàng về Mùa 1)
  patched.hallOfFame = [{ seasonNumber: 1, empireCode: 'TU_LE', empireName: 'Tư Lệ' }];
  const resetKeepHof = resetSeasonState(patched, { seasonNumber: 1, seasonName: 'Mùa 1 - Khai Nguyên', clearHallOfFame: false });
  assert.equal(resetKeepHof.seasonNumber, 1);
  assert.equal(resetKeepHof.seasonName, 'Mùa 1 - Khai Nguyên');
  assert.equal(resetKeepHof.battles.length, 0);
  assert.equal(resetKeepHof.hallOfFame.length, 1, 'Reset mùa bình thường phải giữ Bảng Vàng');
  assert.equal(computeSeasonEmpires(resetKeepHof).length, 22);

  const wipeAll = resetSeasonState(patched, { seasonNumber: 1, clearHallOfFame: true });
  assert.equal(wipeAll.hallOfFame.length, 0, 'Xóa dữ liệu test (clearHallOfFame=true) phải xóa sạch Bảng Vàng');
  assert.equal(wipeAll.status, 'ACTIVE');

  // 4. Ràng buộc CHẶT giáp ranh: CẤM vùng rìa Tây (Tây Vực) đánh vượt biên sang rìa Đông (Dương Châu / U Châu)!
  const farAttack = validateSeasonMatchup(wipeAll, ['TAY_VUC', 'DUONG_CHAU']);
  assert.equal(farAttack.ok, false, 'Tây Vực không giáp Dương Châu -> bắt buộc chặn!');
  assert.match(farAttack.reason, /Không giáp ranh/i);

  // Nhưng 2 vùng giáp ranh thật (Tư Lệ vs Kinh Châu) hoặc 3 vùng liền kề (Tư Lệ + Kinh Châu + Dự Châu) phải HỢP LỆ!
  assert.equal(validateSeasonMatchup(wipeAll, ['TU_LE', 'KINH_CHAU']).ok, true);
  assert.equal(validateSeasonMatchup(wipeAll, ['TU_LE', 'KINH_CHAU', 'DU_CHAU']).ok, true);
  // 3 vùng mà có 1 vùng cô lập xa tít (Tư Lệ + Kinh Châu + Tây Vực) -> PHẢI CHẶN!
  assert.equal(validateSeasonMatchup(wipeAll, ['TU_LE', 'KINH_CHAU', 'TAY_VUC']).ok, false);
});
