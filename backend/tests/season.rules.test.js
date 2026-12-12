import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ALL_REGION_CODES,
  applySeasonBattleResult,
  computeSeasonEmpires,
  createFreshSeason,
  startNextSeasonState,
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
