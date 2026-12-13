import test from 'node:test';
import assert from 'node:assert/strict';
import {
  AMBUSH_RULES,
  BATTLE_CALENDAR_CONSTANTS,
  CITY_TIER_RULES,
  CONQUEST_CONSTANTS,
  CONQUEST_WEATHER_EVENTS,
  FOG_OF_WAR_RULES,
  GRAIN_LOGISTICS_RULES,
  TERRAIN_TACTICAL_RULES,
  buildCityTheaterGraph,
  buildCurvedRoadWaypoints,
  buildTacticalTerrainFeatures,
  canDeployAmbushSquad,
  computeBattleCalendar,
  computeFactionGrainBalance,
  computeFactionModifiers,
  computeNodeGrainPerSec,
  computePointTerrainEffect,
  computeShiftedRiverPoints,
  evaluateGrainStatus,
  evaluateNodeVisibility,
  findAlliedRoadPath,
  getTerrainTacticalInfo,
  isAtlasGeoPointInSea,
  isTrueSeaCity,
  rerouteRoadsAroundObstacles,
  resolveMaritimeProfile,
  resolveTheaterTerrainArchetype,
  rollNextWeather,
} from '../../frontend/src/data/conquestEngine.js';
import {
  autoBalanceTeams,
  buildPreBattleTerritoryReport,
  computeRegionPowerRating,
  evaluateTargetFairness,
  getAllowedRegionsForSlot,
  rollFairBorderMatchup,
  validateClientMatchup,
} from '../../frontend/src/data/seasonMatchLogic.js';

test('Sương Mù Chiến Tranh: ẩn quân số địch mặc định, lộ khi quân ta áp sát/mai phục và kích hoạt Thám Báo 7s khi địch áp đảo >= 1.5x', () => {
  const nodes = [
    { code: 'A', ownerId: 'F1', x: 400, y: 500, troops: 30 },
    { code: 'B', ownerId: 'F2', x: 900, y: 500, troops: 35 }, // Chưa gấp 1.5x (cần >= 45)
    { code: 'C', ownerId: 'F2', x: 1500, y: 500, troops: 80 }, // Không giáp biên F1
  ];
  const adjacency = new Map([
    ['A', new Set(['B'])],
    ['B', new Set(['A', 'C'])],
    ['C', new Set(['B'])],
  ]);
  const intelMemory = {};
  const factionById = { F1: { id: 'F1', teamId: 'FFA' }, F2: { id: 'F2', teamId: 'FFA' } };

  // Thành mình luôn thấy; thành địch B (35 < 45) và C bị ẩn!
  assert.equal(evaluateNodeVisibility({ node: nodes[0], viewerFactionId: 'F1', factionById, nodes, adjacency, intelMemory, elapsed: 10 }).visible, true);
  assert.equal(evaluateNodeVisibility({ node: nodes[1], viewerFactionId: 'F1', factionById, nodes, adjacency, intelMemory, elapsed: 10 }).visible, false);
  assert.equal(evaluateNodeVisibility({ node: nodes[2], viewerFactionId: 'F1', factionById, nodes, adjacency, intelMemory, elapsed: 10 }).visible, false);

  // Khi quân ta đi lại gần thành B trong tầm trinh sát -> lộ rõ + lưu ký ức 8s!
  const nearVis = evaluateNodeVisibility({
    node: nodes[1], viewerFactionId: 'F1', factionById, nodes, adjacency, intelMemory, elapsed: 12,
    convoys: [{ ownerId: 'F1', isBandit: false, x: 760, y: 500, toCode: 'A' }],
  });
  assert.equal(nearVis.visible, true);
  assert.equal(nearVis.reason, 'SCOUT');

  // Khi thành B địch tích lên 50 quân (>= 1.5 * 30 = 45) -> Thám báo khẩn cấp lộ đúng 7s rồi ẩn lại!
  nodes[1].troops = 50;
  const freshMem = {};
  const overwhelm = evaluateNodeVisibility({
    node: nodes[1], viewerFactionId: 'F1', factionById, nodes, adjacency, intelMemory: freshMem, elapsed: 30,
  });
  assert.equal(overwhelm.visible, true);
  assert.equal(overwhelm.reason, 'OVERWHELM_INTEL');
  assert.equal(overwhelm.remainingSec, FOG_OF_WAR_RULES.OVERWHELM_REVEAL_SEC);

  // Sau 8 giây (elapsed = 38 > 30 + 7), thành B phải tự ẨN LẠI về '?' trong lúc hồi chiêu 18s!
  const hiddenAgain = evaluateNodeVisibility({
    node: nodes[1], viewerFactionId: 'F1', factionById, nodes, adjacency, intelMemory: freshMem, elapsed: 38,
  });
  assert.equal(hiddenAgain.visible, false);
});

test('Địa hình Sông Chắn Ngang, Núi Hiểm Yếu & Thời Tiết Động ảnh hưởng chuẩn xác tốc độ hành quân', () => {
  assert.ok(CONQUEST_CONSTANTS.BASE_MARCH_SPEED <= 42);
  const tf = buildTacticalTerrainFeatures(3200, 1800, { id: 'GIANG_NAM' }, []);
  assert.ok(tf.river.points.length >= 10);
  assert.equal(tf.mountains.length, 3);

  const midRiver = tf.river.points[Math.floor(tf.river.points.length / 2)];
  const clearRiver = computePointTerrainEffect(midRiver.x, midRiver.y, 1, tf, CONQUEST_WEATHER_EVENTS.QUANG_DANG);
  const floodRiver = computePointTerrainEffect(midRiver.x, midRiver.y, 1, tf, CONQUEST_WEATHER_EVENTS.NUOC_LEN);
  assert.equal(clearRiver.onRiver, true);
  assert.equal(floodRiver.onRiver, true);
  assert.ok(floodRiver.speedMult < clearRiver.speedMult);

  const m0 = tf.mountains[0];
  const snowMtn = computePointTerrainEffect(m0.x, m0.y, 1, tf, CONQUEST_WEATHER_EVENTS.BAO_TUYET);
  assert.equal(snowMtn.onMountain, true);
  assert.ok(snowMtn.speedMult < 0.6);
});

test('Mai Phục Dọc Đường kiểm tra chặt thành nối liền, quân tối thiểu và giới hạn tối đa 3 đạo/phe', () => {
  const fromNode = { code: 'A', ownerId: 'F1', troops: 30 };
  const toNode = { code: 'B', ownerId: 'F2', troops: 20 };
  const adjacency = new Map([['A', new Set(['B'])], ['B', new Set(['A'])]]);

  const ok = canDeployAmbushSquad({ fromNode, toNode, factionId: 'F1', adjacency, existingAmbushes: 0, ratio: 0.5 });
  assert.equal(ok.ok, true);
  assert.equal(ok.sendCount, 15);

  const maxOut = canDeployAmbushSquad({ fromNode, toNode, factionId: 'F1', adjacency, existingAmbushes: AMBUSH_RULES.MAX_PER_FACTION, ratio: 0.5 });
  assert.equal(maxOut.ok, false);
});

test('Lịch Năm & 4 Mùa (Xuân/Hạ/Thu/Đông), 8 thời tiết, Sông đổi dòng, Biển Đảo thủy chiến & 4 Công Trình Phụ mới hoạt động chuẩn', () => {
  const s1 = computeBattleCalendar(10);
  assert.equal(s1.year, 1);
  assert.equal(s1.season.code, 'XUAN');

  const s2 = computeBattleCalendar(BATTLE_CALENDAR_CONSTANTS.SECONDS_PER_SEASON * 4 + 5);
  assert.equal(s2.year, 2);
  assert.equal(s2.season.code, 'XUAN');

  // Nước Ròng sông cạn nhanh hơn Nước Lớn!
  assert.ok(CONQUEST_WEATHER_EVENTS.NUOC_RONG.riverWidthScale < CONQUEST_WEATHER_EVENTS.NUOC_LEN.riverWidthScale);
  assert.ok(CONQUEST_WEATHER_EVENTS.SUONG_MU.scoutRadius < 160);

  // Vùng sát biển/ngoài đảo (Lâm Ấp / Giao Châu / Dương Châu) tạo Bờ Biển & Quần Đảo Thủy Chiến!
  const seaProf = resolveMaritimeProfile(['TU_LE', 'LAM_AP']);
  assert.equal(seaProf.coastal, true);
  assert.equal(seaProf.islandHeavy, true);
  const tf = buildTacticalTerrainFeatures(3200, 1800, { id: 'NAM_MAN' }, [{ code: 'IS1', tier: 'DO_THANH', x: 2850, y: 900 }], ['TU_LE', 'LAM_AP']);
  assert.ok(tf.sea);
  assert.ok(tf.sea.islands.length >= 1);

  // Sông đổi dòng chảy làm dịch chuyển tọa độ lòng sông
  const shifted = computeShiftedRiverPoints(tf.river, 3200, 1800, 1.2);
  assert.notEqual(shifted[5].x, tf.river.points[5].x);

  // 4 Công trình phụ mới (Bến Thủy Quân, Lò Rèn, Đài Phong Hỏa, Y Xá) cấp buff đúng!
  assert.ok(CITY_TIER_RULES.BEN_THUY_QUAN && CITY_TIER_RULES.LO_REN && CITY_TIER_RULES.DAI_PHONG_HOA && CITY_TIER_RULES.Y_XA);
  const mods = computeFactionModifiers(
    { id: 'F1', militaryScore: 0 },
    [
      { ownerId: 'F1', tier: 'BEN_THUY_QUAN' },
      { ownerId: 'F1', tier: 'LO_REN' },
      { ownerId: 'F1', tier: 'DAI_PHONG_HOA' },
      { ownerId: 'F1', tier: 'Y_XA' },
    ]
  );
  assert.equal(mods.boatSpeedBonus, 0.35);
  assert.equal(mods.scoutRangeBonus, 190);
  assert.equal(mods.generalHealMult, 2.0);
  assert.ok(mods.attackBonus >= 0.16);
});

test('Địa hình cố định đồng bộ bản đồ chính, tên thành nguyên bản DB, vùng trực thuộc đi kèm & Góc nhìn Người Quan Sát thấy 100%', () => {
  const regionsByCode = {
    KY_CHAU: {
      code: 'KY_CHAU',
      name: 'Ký Châu',
      short: 'KÝ',
      cities: [
        { id: 1, code: 'NGHIEP', ten: 'Nghiệp Thành', toaDoX: 66, toaDoY: 57, capDoThanh: 6, danSo: 22000, loaiDiaHinh: 'DONG_BANG', isCapital: true },
        { id: 2, code: 'CU_LOC', ten: 'Cự Lộc', toaDoX: 70, toaDoY: 63, capDoThanh: 4, danSo: 14000, loaiDiaHinh: 'DONG_BANG', isCapital: false },
        { id: 3, code: 'NAM_BI', ten: 'Nam Bì', toaDoX: 74, toaDoY: 66, capDoThanh: 4, danSo: 13000, loaiDiaHinh: 'SONG', isCapital: false },
      ],
    },
    TU_LE: {
      code: 'TU_LE',
      name: 'Tư Lệ',
      short: 'TƯ LỆ',
      cities: [
        { id: 4, code: 'LAC_DUONG', ten: 'Lạc Dương', toaDoX: 55, toaDoY: 54, capDoThanh: 7, danSo: 28000, loaiDiaHinh: 'DONG_BANG', isCapital: true },
        { id: 5, code: 'TRUONG_AN', ten: 'Trường An', toaDoX: 43, toaDoY: 54, capDoThanh: 6, danSo: 24000, loaiDiaHinh: 'NUI', isCapital: false },
      ],
    },
    U_CHAU: {
      code: 'U_CHAU',
      name: 'U Châu',
      short: 'U',
      cities: [
        { id: 6, code: 'KE_THANH', ten: 'Kế Thành', toaDoX: 84, toaDoY: 74, capDoThanh: 5, danSo: 16000, loaiDiaHinh: 'DONG_BANG', isCapital: true },
      ],
    },
    KHUONG: {
      code: 'KHUONG',
      name: 'Khương',
      short: 'KHƯƠNG',
      cities: [
        { id: 7, code: 'TAY_KHUONG', ten: 'Tây Khương Doanh', toaDoX: 40, toaDoY: 6, capDoThanh: 5, danSo: 15000, loaiDiaHinh: 'NUI', isCapital: true },
      ],
    },
  };

  // 1. Ký Châu đánh Tư Lệ vs Ký Châu đánh U Châu -> tương quan Đông-Tây / Nam-Bắc của Nghiệp Thành < Cự Lộc < Nam Bì LUÔN CỐ ĐỊNH!
  const vsTuLe = buildCityTheaterGraph(
    [
      { id: 'F1', regionCode: 'KY_CHAU', regionName: 'Ký Châu', name: 'Ký Châu', color: '#864fc4' },
      { id: 'F2', regionCode: 'TU_LE', regionName: 'Tư Lệ', name: 'Tư Lệ', color: '#b23f83' },
    ],
    regionsByCode
  );
  const vsUChau = buildCityTheaterGraph(
    [
      { id: 'F1', regionCode: 'KY_CHAU', regionName: 'Ký Châu', name: 'Ký Châu', color: '#864fc4' },
      { id: 'F2', regionCode: 'U_CHAU', regionName: 'U Châu', name: 'U Châu', color: '#258aa5' },
    ],
    regionsByCode
  );

  for (const g of [vsTuLe, vsUChau]) {
    const nghiep = g.nodes.find((n) => n.name === 'Nghiệp Thành');
    const cuLoc = g.nodes.find((n) => n.name === 'Cự Lộc');
    const namBi = g.nodes.find((n) => n.name === 'Nam Bì');
    assert.ok(nghiep && cuLoc && namBi, 'Phải giữ nguyên 100% tên thành thật trong DB');
    // Trong map chính: toaDoX tăng dần (Tây -> Đông), toaDoY tăng dần (Nam -> Bắc, tức canvas Y giảm dần)
    assert.ok(nghiep.x < cuLoc.x && cuLoc.x < namBi.x);
    assert.ok(nghiep.y > cuLoc.y && cuLoc.y > namBi.y);
  }

  // Địa hình thật từ bản đồ chính phải hiện Hoàng Hà & Thái Hành Sơn tại vùng Ký Châu - Tư Lệ!
  const tfReal = buildTacticalTerrainFeatures(3200, 1800, { id: 'TRUNG_NGUYEN' }, vsTuLe.nodes, ['KY_CHAU', 'TU_LE'], vsTuLe.geoProjection, vsTuLe.territoryPolygons);
  assert.ok(tfReal.rivers.some((r) => r.name === 'Hoàng Hà'));
  assert.ok(tfReal.mountains.some((m) => m.name === 'Thái Hành Sơn'));
  assert.equal(tfReal.territoryPolygons.length, 2);

  // 2. Vùng trực thuộc đi kèm: Khương đã chiếm Ký Châu (share 100%) -> khi đánh Tư Lệ tự động mang theo đất & thành thật Ký Châu!
  const annexGraph = buildCityTheaterGraph(
    [
      {
        id: 'F1',
        regionCode: 'KHUONG',
        regionName: 'Khương',
        name: 'Khương',
        color: '#4f64b8',
        extraRegionShares: [{ regionCode: 'KY_CHAU', share: 100 }],
      },
      { id: 'F2', regionCode: 'TU_LE', regionName: 'Tư Lệ', name: 'Tư Lệ', color: '#b23f83' },
    ],
    regionsByCode
  );
  const subPoly = annexGraph.territoryPolygons.find((p) => p.regionCode === 'KY_CHAU');
  assert.ok(subPoly && subPoly.isSubordinate === true);
  assert.ok(subPoly.bannerText.includes('TRỰC THUỘC'));
  // Thành trực thuộc giữ NGUYÊN tên thật DB (Nghiệp Thành, không thêm ngoặc giả!) và thuộc phe Khương (F1)
  const subCity = annexGraph.nodes.find((n) => n.name === 'Nghiệp Thành');
  assert.ok(subCity && subCity.ownerId === 'F1' && subCity.isSubordinateCity === true);

  // 3. Góc nhìn Người Quan Sát (viewerFactionId: null) thấy 100% mọi thành không bị sương mù che!
  const obsVis = evaluateNodeVisibility({
    node: annexGraph.nodes.find((n) => n.ownerId === 'F2'),
    viewerFactionId: null,
    factionById: { F1: { id: 'F1' }, F2: { id: 'F2' } },
    nodes: annexGraph.nodes,
    adjacency: annexGraph.adjacency,
    elapsed: 10,
  });
  assert.equal(obsVis.visible, true);
  assert.equal(obsVis.reason, 'SPECTATOR');

  // 4. Cắt map thông minh, giãn khoảng cách rộng rãi giữa các thành & tốc độ hành quân chậm chiến thuật:
  assert.ok(CONQUEST_CONSTANTS.BASE_MARCH_SPEED <= 26, 'Hành quân phải chậm rãi chiến thuật (<= 26px/s)');
  const dbCitiesVsTuLe = vsTuLe.nodes.filter((n) => n.isDbCity);
  for (let i = 0; i < dbCitiesVsTuLe.length; i += 1) {
    for (let j = i + 1; j < dbCitiesVsTuLe.length; j += 1) {
      const a = dbCitiesVsTuLe[i];
      const b = dbCitiesVsTuLe[j];
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      const minExpected = a.ownerId === b.ownerId ? 520 : 850;
      assert.ok(d >= minExpected, `Khoảng cách ${a.name} ↔ ${b.name} (${Math.round(d)}px) phải >= ${minExpected}px để thoáng & hành quân lâu!`);
    }
  }
  assert.ok(vsTuLe.theaterContext.hasWater === true, 'Ký Châu - Tư Lệ có Hoàng Hà -> hasWater=true');
  assert.ok(vsTuLe.nodes.some((n) => n.tier === 'BEN_THUY_QUAN'), 'Chiến trường có sông thật mới dựng Bến Thủy Quân');

  // Sa mạc khô ráo Tây Vực vs Khương (không có sông/hồ/biển): KHÔNG dựng Bến Thủy Quân & KHÔNG ra thời tiết Lũ Dâng!
  const dryRegions = {
    TAY_VUC: {
      code: 'TAY_VUC',
      name: 'Tây Vực',
      short: 'TÂY VỰC',
      cities: [{ id: 10, code: 'DON_HOANG', ten: 'Đôn Hoàng', toaDoX: 60, toaDoY: 2, capDoThanh: 5, danSo: 14000, loaiDiaHinh: 'SA_MAC', isCapital: true }],
    },
    KHUONG: regionsByCode.KHUONG,
  };
  const dryGraph = buildCityTheaterGraph(
    [
      { id: 'F1', regionCode: 'TAY_VUC', regionName: 'Tây Vực', name: 'Tây Vực', color: '#a33f55' },
      { id: 'F2', regionCode: 'KHUONG', regionName: 'Khương', name: 'Khương', color: '#4f64b8' },
    ],
    dryRegions
  );
  assert.equal(dryGraph.theaterContext.hasWater, false);
  assert.equal(dryGraph.theaterContext.hasDesert, true);
  assert.equal(dryGraph.nodes.some((n) => n.tier === 'BEN_THUY_QUAN'), false);
  for (let i = 0; i < 20; i += 1) {
    const w = rollNextWeather('QUANG_DANG', 'TAY_BAC', 'HA', dryGraph.theaterContext);
    assert.notEqual(w.code, 'NUOC_LEN');
    assert.notEqual(w.code, 'NUOC_RONG');
  }
});

test('Ưu/Nhược 7 Địa Hình (Núi, Đồng Bằng, Rừng, Sông, Đồi, Sa Mạc, Biển) & Kinh Tế Lương Thực Trường Kỳ (Cánh Đồng, Trại Chăn, Bãi Cá, Rừng Săn)', () => {
  // 1. Ưu/nhược điểm rõ rệt giữa Núi, Đồng Bằng và Rừng
  const nui = getTerrainTacticalInfo('NUI');
  const dongBang = getTerrainTacticalInfo('DONG_BANG');
  const rung = getTerrainTacticalInfo('RUNG');
  assert.ok(Object.keys(TERRAIN_TACTICAL_RULES).length >= 7);
  assert.ok(nui.defenseBonus > dongBang.defenseBonus, 'Núi phải thủ cao hơn Đồng Bằng');
  assert.ok(nui.marchSpeedMult < dongBang.marchSpeedMult, 'Núi hành quân chậm hơn Đồng Bằng');
  assert.ok(dongBang.grainYieldMult > nui.grainYieldMult, 'Đồng Bằng sản xuất lương nhiều hơn Núi');
  assert.ok(rung.ambushBonus >= 0.2, 'Rừng phải tăng mạnh sát thương Mai Phục');

  // 2. Kinh tế lương thực & 4 ngưỡng trạng thái
  const surplus = evaluateGrainStatus(260);
  const low = evaluateGrainStatus(30);
  const starve = evaluateGrainStatus(0);
  assert.equal(surplus.code, 'DU_LUONG');
  assert.ok(surplus.regenMult > 1 && surplus.attackMult > 1 && surplus.speedMult > 1);
  assert.equal(low.code, 'THIEU_LUONG');
  assert.ok(low.regenMult < 1 && low.attackMult < 1);
  assert.equal(starve.code, 'CAN_KIET');
  assert.ok(starve.regenMult < low.regenMult && starve.speedMult < 0.85);

  // 3. Bãi Đánh Cá miễn nhiễm mùa Đông, còn Cánh Đồng giảm sản lượng mùa Đông
  const fieldNode = { code: 'F1', ownerId: 'F1', tier: 'CANH_DONG', terrain: 'DONG_BANG', troops: 20 };
  const fishNode = { code: 'F2', ownerId: 'F1', tier: 'BAI_CA', terrain: 'SONG', troops: 20 };
  const summerSeason = { code: 'HA', grainMult: 1.0, upkeepMult: 1.0 };
  const winterSeason = { code: 'DONG', grainMult: 0.65, upkeepMult: 1.3 };
  assert.ok(computeNodeGrainPerSec(fieldNode, winterSeason) < computeNodeGrainPerSec(fieldNode, summerSeason));
  assert.equal(computeNodeGrainPerSec(fishNode, winterSeason), computeNodeGrainPerSec(fishNode, summerSeason), 'Bãi Đánh Cá phải bất chấp mùa Đông!');

  // 4. Cán cân lương thực: Đại quân không có vùng lương sẽ âm lương; chiếm đủ Cánh Đồng/Trại Chăn/Bãi Cá sẽ dương lương!
  const faction = { id: 'F1', grain: GRAIN_LOGISTICS_RULES.INITIAL_GRAIN };
  const hungryNodes = [{ code: 'C1', ownerId: 'F1', tier: 'DO_THANH', terrain: 'NUI', troops: 180 }];
  const richNodes = [
    ...hungryNodes,
    { code: 'P1', ownerId: 'F1', tier: 'CANH_DONG', terrain: 'DONG_BANG', troops: 25 },
    { code: 'P2', ownerId: 'F1', tier: 'TRAI_CHAN_NUOI', terrain: 'DONG_BANG', troops: 20 },
    { code: 'P3', ownerId: 'F1', tier: 'BAI_CA', terrain: 'SONG', troops: 20 },
    { code: 'P4', ownerId: 'F1', tier: 'RUNG_SAN', terrain: 'RUNG', troops: 20 },
  ];
  const balHungry = computeFactionGrainBalance(faction, hungryNodes, [], winterSeason);
  const balRich = computeFactionGrainBalance(faction, richNodes, [], winterSeason);
  assert.ok(balHungry.netPerSec < 0, 'Đại quân 180 lính không chiếm vùng lương phải bị hao hụt lương mùa Đông');
  assert.ok(balRich.netPerSec > balHungry.netPerSec + 8, 'Chiếm đủ 4 điểm lương thực phải tăng mạnh sản lượng lương/s');

  // 5. Bản đồ tự sinh các điểm tài nguyên chiến lược theo ngữ cảnh (Cánh Đồng, Trại Chăn, Rừng Săn & Bãi Cá ở vùng có sông)
  const testRegions = {
    KY_CHAU: {
      code: 'KY_CHAU', name: 'Ký Châu', short: 'KÝ',
      cities: [
        { id: 1, code: 'NGHIEP', ten: 'Nghiệp Thành', toaDoX: 66, toaDoY: 57, capDoThanh: 6, danSo: 22000, loaiDiaHinh: 'DONG_BANG', isCapital: true },
        { id: 2, code: 'NAM_BI', ten: 'Nam Bì', toaDoX: 74, toaDoY: 66, capDoThanh: 4, danSo: 13000, loaiDiaHinh: 'SONG', isCapital: false },
      ],
    },
    TU_LE: {
      code: 'TU_LE', name: 'Tư Lệ', short: 'TƯ LỆ',
      cities: [
        { id: 4, code: 'LAC_DUONG', ten: 'Lạc Dương', toaDoX: 55, toaDoY: 54, capDoThanh: 7, danSo: 28000, loaiDiaHinh: 'DONG_BANG', isCapital: true },
      ],
    },
  };
  const g = buildCityTheaterGraph(
    [
      { id: 'F1', regionCode: 'KY_CHAU', regionName: 'Ký Châu', name: 'Ký Châu', color: '#864fc4' },
      { id: 'F2', regionCode: 'TU_LE', regionName: 'Tư Lệ', name: 'Tư Lệ', color: '#b23f83' },
    ],
    testRegions
  );
  assert.ok(g.nodes.some((n) => n.tier === 'CANH_DONG'), 'Phải có Cánh Đồng Lúa để chiếm lương');
  assert.ok(g.nodes.some((n) => n.tier === 'TRAI_CHAN_NUOI'), 'Phải có Trại Chăn Nuôi');
  assert.ok(g.nodes.some((n) => n.tier === 'BAI_CA'), 'Chiến trường có Hoàng Hà phải có Bãi Đánh Cá');
  assert.ok(g.nodes.some((n) => n.tier === 'RUNG_SAN'), 'Phải có Rừng Săn Bắn');
  assert.ok(g.nodes.every((n) => Number.isFinite(n.grainStore) && n.grainStore > 0), 'Mọi thành & điểm tài nguyên phải có kho lương dự trữ để chiếm/cướp');
});

test('Bản đồ gốc Đại Hán: Tương Dương 100% đất liền, tàu lên bờ lập tức đi bộ, đường cong & hành quân xuyên thành đồng minh chuẩn xác', () => {
  // 1. Tương Dương (45, 55), Lạc Dương (55, 46), Thành Đô (31, 69) phải nằm 100% TRONG ĐẤT LIỀN; biển Đông (92, 55) mới là biển!
  assert.equal(isAtlasGeoPointInSea(45, 55), false, 'Tương Dương nằm sâu trong đất liền, tuyệt đối không ở ngoài biển!');
  assert.equal(isAtlasGeoPointInSea(55, 46), false, 'Lạc Dương nằm trong đất liền!');
  assert.equal(isAtlasGeoPointInSea(31, 69), false, 'Thành Đô nằm trong đất liền!');
  assert.equal(isAtlasGeoPointInSea(92, 55), true, 'Đông Hải ngoài khơi phải là mặt biển!');
  assert.equal(isAtlasGeoPointInSea(91, 84), false, 'Đảo Đài Loan là đất đảo, không ngập nước!');

  // 2. Tàu từ biển vào tới đất liền/thành phải lập tức onWater = false (xuống đi bộ!)
  const fakeNodes = [{ code: 'PORT', x: 1000, y: 1000, tier: 'DO_THANH' }];
  const fakeTf = {
    rivers: [],
    lakes: [],
    mountains: [],
    ambushBushes: [],
    waterMask: {
      cols: 10, rows: 10, W: 2000, H: 2000,
      data: new Uint8Array(100).map((_, idx) => ((idx % 10) >= 6 ? 1 : 0)), // Bên phải x >= 1200 là biển, x < 1200 là đất liền!
    },
    sea: { useAtlasSea: true, islands: [] },
  };
  const atSea = computePointTerrainEffect(1500, 1000, -1, fakeTf, CONQUEST_WEATHER_EVENTS.QUANG_DANG, { nodes: fakeNodes });
  const onShore = computePointTerrainEffect(800, 1000, -1, fakeTf, CONQUEST_WEATHER_EVENTS.QUANG_DANG, { nodes: fakeNodes });
  const inCity = computePointTerrainEffect(1010, 1000, -1, fakeTf, CONQUEST_WEATHER_EVENTS.QUANG_DANG, { nodes: fakeNodes });
  assert.equal(atSea.onWater, true, 'Ngoài mặt biển phải dùng Chiến Thuyền (onWater=true)');
  assert.equal(onShore.onWater, false, 'Vừa bước vào đất liền phải đi bộ ngay (onWater=false)!');
  assert.equal(inCity.onWater, false, 'Trong phạm vi thành trì luôn là đất liền!');

  // 3. Đường hành quân uốn lượn (không thẳng đơ) & Tìm đường xuyên thành đồng minh (CẤM bay thẳng khi không có đường!)
  const pts = buildCurvedRoadWaypoints({ x: 100, y: 500 }, { x: 900, y: 500 }, [{ x: 500, y: 500, r: 120 }], 7);
  assert.ok(pts.length >= 5);
  const midPt = pts[Math.floor(pts.length / 2)];
  assert.ok(Math.abs(midPt.y - 500) >= 40, 'Đường đi phải cong vòng qua chướng ngại vật, không thẳng tắp!');

  const nodeByCode = {
    A: { code: 'A', ownerId: 'F1', x: 0, y: 0 },
    B: { code: 'B', ownerId: 'F3', x: 300, y: 0 }, // Đồng minh của F1!
    C: { code: 'C', ownerId: 'F1', x: 600, y: 0 },
    E: { code: 'E', ownerId: 'F2', x: 900, y: 0 }, // Địch!
    Z: { code: 'Z', ownerId: 'F1', x: 1200, y: 0 }, // Thành ta nằm sau thành địch E!
  };
  const adj = new Map([
    ['A', new Set(['B'])],
    ['B', new Set(['A', 'C'])],
    ['C', new Set(['B', 'E'])],
    ['E', new Set(['C', 'Z'])],
    ['Z', new Set(['E'])],
  ]);
  const isAlly = (o1, o2) => o1 === o2 || (o1 === 'F1' && o2 === 'F3') || (o1 === 'F3' && o2 === 'F1');
  assert.deepEqual(findAlliedRoadPath('A', 'C', 'F1', nodeByCode, adj, isAlly), ['A', 'B', 'C'], 'Cho phép đi dọc quan đạo xuyên qua thành đồng minh B!');
  assert.deepEqual(findAlliedRoadPath('A', 'E', 'F1', nodeByCode, adj, isAlly), ['A', 'B', 'C', 'E'], 'Cho phép xuất binh dọc đường đồng minh tới đánh thành địch E!');
  assert.equal(findAlliedRoadPath('A', 'Z', 'F1', nodeByCode, adj, isAlly), null, 'CẤM bay thẳng cắt ngang qua thành địch E không có đường đồng minh!');

  // 4. Chiếm 1 phần (VD: 3 thành cụ thể của Ký Châu) -> trận sau ĐÚNG 3 thành đó xuất hiện trong bản đồ phe chiếm được!
  const mockRegions = {
    KHUONG: {
      code: 'KHUONG', name: 'Khương', short: 'Khương',
      cities: [{ id: 1, code: 'KH_1', ten: 'Tây Khương', toaDoX: 40, toaDoY: 10, capDoThanh: 5, danSo: 14000, loaiDiaHinh: 'NUI', isCapital: true }],
    },
    KY_CHAU: {
      code: 'KY_CHAU', name: 'Ký Châu', short: 'Ký',
      cities: [
        { id: 11, code: 'KY_NGHIEP', ten: 'Nghiệp Thành', toaDoX: 66, toaDoY: 57, capDoThanh: 6, danSo: 22000, loaiDiaHinh: 'DONG_BANG', isCapital: true },
        { id: 12, code: 'KY_CULOC', ten: 'Cự Lộc', toaDoX: 70, toaDoY: 63, capDoThanh: 4, danSo: 14000, loaiDiaHinh: 'DONG_BANG' },
        { id: 13, code: 'KY_NAMBI', ten: 'Nam Bì', toaDoX: 74, toaDoY: 66, capDoThanh: 4, danSo: 13000, loaiDiaHinh: 'SONG' },
        { id: 14, code: 'KY_TRUNGSON', ten: 'Trung Sơn', toaDoX: 64, toaDoY: 68, capDoThanh: 3, danSo: 11000, loaiDiaHinh: 'NUI' },
      ],
    },
    U_CHAU: {
      code: 'U_CHAU', name: 'U Châu', short: 'U',
      cities: [{ id: 20, code: 'U_KE', ten: 'Kế Thành', toaDoX: 84, toaDoY: 74, capDoThanh: 5, danSo: 16000, loaiDiaHinh: 'DONG_BANG', isCapital: true }],
    },
  };
  const partialGraph = buildCityTheaterGraph(
    [
      {
        id: 'F1', regionCode: 'KHUONG', regionName: 'Khương', name: 'Khương', color: '#4f64b8',
        extraRegionShares: [{ regionCode: 'KY_CHAU', share: 75, ownedCityCodes: ['KY_NGHIEP', 'KY_CULOC', 'KY_NAMBI'] }],
      },
      { id: 'F2', regionCode: 'U_CHAU', regionName: 'U Châu', name: 'U Châu', color: '#258aa5' },
    ],
    mockRegions
  );
  const f1KyCities = partialGraph.nodes.filter((n) => n.ownerId === 'F1' && n.originRegionCode === 'KY_CHAU').map((n) => n.code).sort();
  assert.deepEqual(f1KyCities, ['KY_CULOC', 'KY_NAMBI', 'KY_NGHIEP'], 'Đúng 3 thành đã chiếm của Ký Châu phải xuất hiện trong phe Khương ở trận sau!');
});

test('Trận nội địa TUYỆT ĐỐI KHÔNG CÓ BIỂN; Nam Man sinh Núi Khổng Lồ chắn đường (-52% tốc), Đầm Lầy & Rừng Rậm; Sa Mạc sinh Cồn Cát', () => {
  // 1. Nam Man vs Ích Châu (2 vùng nội địa) -> KHÔNG CÓ BIỂN (sea = null), CÓ NÚI KHỔNG LỒ (r >= 245px) & ĐẦM LẦY & RỪNG RẬM!
  const nmRegions = {
    NAM_MAN: {
      code: 'NAM_MAN', name: 'Nam Man', short: 'Nam Man',
      cities: [
        { id: 1, code: 'NM_1', ten: 'Ngân Khang Động', toaDoX: 12, toaDoY: 16, capDoThanh: 5, danSo: 12000, loaiDiaHinh: 'NUI', isCapital: true },
        { id: 2, code: 'NM_2', ten: 'Đào Hoa Độ', toaDoX: 18, toaDoY: 20, capDoThanh: 4, danSo: 9000, loaiDiaHinh: 'RUNG' },
      ],
    },
    ICH_CHAU: {
      code: 'ICH_CHAU', name: 'Ích Châu', short: 'Ích',
      cities: [
        { id: 3, code: 'IC_1', ten: 'Thành Đô', toaDoX: 31, toaDoY: 28, capDoThanh: 7, danSo: 24000, loaiDiaHinh: 'DONG_BANG', isCapital: true },
        { id: 4, code: 'IC_2', ten: 'Kiến Ninh', toaDoX: 25, toaDoY: 19, capDoThanh: 4, danSo: 11000, loaiDiaHinh: 'NUI' },
      ],
    },
  };
  const gNm = buildCityTheaterGraph(
    [
      { id: 'F1', regionCode: 'NAM_MAN', regionName: 'Nam Man', name: 'Nam Man', color: '#a13f78' },
      { id: 'F2', regionCode: 'ICH_CHAU', regionName: 'Ích Châu', name: 'Ích Châu', color: '#a84464' },
    ],
    nmRegions
  );
  const tfNm = buildTacticalTerrainFeatures(5400, 3040, { id: 'BA_THUC' }, gNm.nodes, ['NAM_MAN', 'ICH_CHAU'], gNm.geoProjection, gNm.territoryPolygons, gNm.edgeWaypoints);
  assert.equal(tfNm.sea, null, 'Nam Man vs Ích Châu là chiến trường NỘI ĐỊA -> tuyệt đối KHÔNG có biển!');
  assert.equal(tfNm.archetype.code, 'DAI_SON_NAM_MAN');
  assert.ok(tfNm.mountains.some((m) => m.tier === 'GIANT' && m.r >= 245), 'Nam Man phải có Núi Khổng Lồ r >= 245px chắn đường!');
  assert.ok(tfNm.jungles.length >= 1, 'Nam Man phải có Rừng Rậm Nguyên Sinh!');
  assert.ok(Object.values(gNm.edgeSeaFlags).every((v) => v === false), 'Trận nội địa không được có Thủy Lộ biển!');

  // Kiểm tra leo qua đỉnh Núi Khổng Lồ bị giảm tốc cực mạnh (<= 0.52)
  const giantMtn = tfNm.mountains.find((m) => m.tier === 'GIANT');
  const climbFx = computePointTerrainEffect(giantMtn.x, giantMtn.y, 1, tfNm, CONQUEST_WEATHER_EVENTS.QUANG_DANG, { nodes: gNm.nodes });
  assert.equal(climbFx.onMountain, true);
  assert.ok(climbFx.speedMult <= 0.52, `Leo qua đỉnh Núi Khổng Lồ phải giảm tốc mạnh (nhận ${climbFx.speedMult})`);

  // Kiểm tra uốn đường vòng qua Núi Khổng Lồ hoạt động không lỗi
  const emList = gNm.edges.map(([a, b]) => ({ a, b, key: a < b ? `${a}::${b}` : `${b}::${a}` }));
  rerouteRoadsAroundObstacles(gNm.edgeWaypoints, emList, Object.fromEntries(gNm.nodes.map((n) => [n.code, n])), tfNm);

  // 2. Tư Lệ vs Kinh Châu (cả Tương Dương!) -> 100% đất liền + sông hồ, KHÔNG có biển!
  assert.equal(isTrueSeaCity({ originRegionCode: 'KINH_CHAU', terrain: 'DONG_BANG', geoX: 45, geoY: 45 }), false);
  assert.equal(isTrueSeaCity({ originRegionCode: 'LAM_AP', terrain: 'BIEN', geoX: -4.8, geoY: 58.2 }), true);

  // 3. Tây Vực vs Khương -> Sa Mạc Cồn Cát (hasDunes = true), sea = null!
  const archDesert = resolveTheaterTerrainArchetype(['TAY_VUC', 'KHUONG'], []);
  assert.equal(archDesert.code, 'SA_MAC_OC_DAO');
  assert.equal(archDesert.hasDunes, true);
});

test('Chia Team Cân Bằng tự động (Greedy LPT) & Fair-Start Equalizer khi hai bên lệch số thành quá lớn', () => {
  const mockRegions = {
    TU_LE: {
      code: 'TU_LE', name: 'Tư Lệ', short: 'Tư Lệ',
      cities: [
        { id: 1, code: 'TL_1', ten: 'Lạc Dương', toaDoX: 54, toaDoY: 46, capDoThanh: 9, danSo: 40000, loaiDiaHinh: 'DONG_BANG', isCapital: true },
        { id: 2, code: 'TL_2', ten: 'Trường An', toaDoX: 44, toaDoY: 45, capDoThanh: 8, danSo: 32000, loaiDiaHinh: 'DONG_BANG' },
        { id: 3, code: 'TL_3', ten: 'Hồng Nông', toaDoX: 49, toaDoY: 46, capDoThanh: 6, danSo: 18000, loaiDiaHinh: 'NUI' },
      ],
    },
    KY_CHAU: {
      code: 'KY_CHAU', name: 'Ký Châu', short: 'Ký',
      cities: [
        { id: 4, code: 'KY_1', ten: 'Nghiệp Thành', toaDoX: 66, toaDoY: 57, capDoThanh: 8, danSo: 28000, loaiDiaHinh: 'DONG_BANG', isCapital: true },
        { id: 5, code: 'KY_2', ten: 'Nam Bì', toaDoX: 74, toaDoY: 66, capDoThanh: 5, danSo: 16000, loaiDiaHinh: 'SONG' },
      ],
    },
    DU_CHAU: {
      code: 'DU_CHAU', name: 'Dự Châu', short: 'Dự',
      cities: [
        { id: 6, code: 'DU_1', ten: 'Hứa Xương', toaDoX: 60, toaDoY: 41, capDoThanh: 6, danSo: 20000, loaiDiaHinh: 'DONG_BANG', isCapital: true },
      ],
    },
    KHUONG: {
      code: 'KHUONG', name: 'Khương', short: 'Khương',
      cities: [
        { id: 7, code: 'KH_1', ten: 'Tây Khương', toaDoX: 30, toaDoY: 44, capDoThanh: 4, danSo: 10000, loaiDiaHinh: 'NUI', isCapital: true },
      ],
    },
  };

  // 1. Auto-balance 4 thế lực lệch sức mạnh thành 2 Team -> phải ghép Tư Lệ (mạnh nhất) với Khương (yếu nhất) đấu Ký Châu + Dự Châu!
  const pTuLe = computeRegionPowerRating(null, 'TU_LE', mockRegions);
  const pKhuong = computeRegionPowerRating(null, 'KHUONG', mockRegions);
  assert.ok(pTuLe > pKhuong, 'Tư Lệ nhiều thành & cấp cao phải có điểm sức mạnh lớn hơn Khương');

  const balanced2 = autoBalanceTeams(['TU_LE', 'KY_CHAU', 'DU_CHAU', 'KHUONG'], 2, null, mockRegions);
  assert.equal(balanced2.teamTotals.length, 2);
  assert.equal(balanced2.teamTotals[0].names.length, 2);
  assert.equal(balanced2.teamTotals[1].names.length, 2);
  assert.equal(balanced2.teamAssignments[0], balanced2.teamAssignments[3], 'Thế lực mạnh nhất (idx 0) phải bắt cặp với thế lực yếu nhất (idx 3) để cân bằng');
  assert.ok(balanced2.balanceScore >= 75, `Độ cân bằng 2 team phải >= 75% (nhận ${balanced2.balanceScore}%)`);

  // 2. Fair-Start Equalizer trong buildCityTheaterGraph: Tư Lệ (3 thành) vs Khương (1 thành) -> quân khởi điểm của Khương được bù công bằng!
  const graph = buildCityTheaterGraph(
    [
      { id: 'F1', teamId: 1, regionCode: 'TU_LE', regionName: 'Tư Lệ', name: 'Tư Lệ', color: '#e5484d' },
      { id: 'F2', teamId: 2, regionCode: 'KHUONG', regionName: 'Khương', name: 'Khương', color: '#3b82f6' },
    ],
    mockRegions
  );
  const f1Start = graph.nodes.filter((n) => n.ownerId === 'F1').reduce((s, n) => s + n.troops, 0);
  const f2Start = graph.nodes.filter((n) => n.ownerId === 'F2').reduce((s, n) => s + n.troops, 0);
  const ratio = Math.max(f1Start, f2Start) / Math.max(1, Math.min(f1Start, f2Start));
  assert.ok(f2Start >= 38, `Khương (1 thành đấu 3 thành) phải được Fair-Start Equalizer bù quân khởi điểm >= 38 (nhận ${f2Start})`);
  assert.ok(ratio < 1.9, `Sau cân bằng khởi điểm, tỉ lệ tổng quân 2 bên không được quá lệch (F1=${f1Start}, F2=${f2Start}, ratio=${ratio.toFixed(2)})`);
});

test('Gợi ý kèo Công Bằng / Khuyên 1 cân 2 / 1 cân 3 & Bảng Thống Kê Lãnh Thổ Đối Đầu Trước Trận', () => {
  const mockRegions = {
    TU_LE: {
      code: 'TU_LE', name: 'Tư Lệ', short: 'Tư Lệ', neighbors: ['KY_CHAU', 'DU_CHAU', 'KINH_CHAU', 'LUONG_CHAU'],
      cities: [
        { id: 1, code: 'TL_1', ten: 'Lạc Dương', capDoThanh: 9 },
        { id: 2, code: 'TL_2', ten: 'Trường An', capDoThanh: 8 },
        { id: 3, code: 'TL_3', ten: 'Hồng Nông', capDoThanh: 6 },
      ],
    },
    KY_CHAU: {
      code: 'KY_CHAU', name: 'Ký Châu', short: 'Ký', neighbors: ['TU_LE', 'DU_CHAU'],
      cities: [
        { id: 4, code: 'KY_1', ten: 'Nghiệp Thành', capDoThanh: 8 },
        { id: 5, code: 'KY_2', ten: 'Nam Bì', capDoThanh: 5 },
      ],
    },
    DU_CHAU: {
      code: 'DU_CHAU', name: 'Dự Châu', short: 'Dự', neighbors: ['TU_LE', 'KY_CHAU', 'KINH_CHAU'],
      cities: [
        { id: 6, code: 'DU_1', ten: 'Hứa Xương', capDoThanh: 7 },
        { id: 7, code: 'DU_2', ten: 'Tiểu Bái', capDoThanh: 5 },
      ],
    },
    KINH_CHAU: {
      code: 'KINH_CHAU', name: 'Kinh Châu', short: 'Kinh', neighbors: ['TU_LE', 'DU_CHAU', 'ICH_CHAU'],
      cities: [
        { id: 8, code: 'KC_1', ten: 'Tương Dương', capDoThanh: 7 },
        { id: 9, code: 'KC_2', ten: 'Giang Lăng', capDoThanh: 6 },
      ],
    },
    LUONG_CHAU: {
      code: 'LUONG_CHAU', name: 'Lương Châu', short: 'Lương', neighbors: ['TU_LE'],
      cities: [
        { id: 10, code: 'LC_1', ten: 'Kim Thành', capDoThanh: 5 },
        { id: 11, code: 'LC_2', ten: 'Vũ Uy', capDoThanh: 4 },
      ],
    },
    ICH_CHAU: {
      code: 'ICH_CHAU', name: 'Ích Châu', short: 'Ích', neighbors: ['KINH_CHAU'],
      cities: [
        { id: 12, code: 'IC_1', ten: 'Thành Đô', capDoThanh: 7 },
        { id: 13, code: 'IC_2', ten: 'Hán Trung', capDoThanh: 6 },
      ],
    },
  };

  // 1. Kèo ngang cơ: Kinh Châu (2 thành) vs Ích Châu (2 thành) -> phải báo "⚖️ Công bằng"!
  const fairCheck = evaluateTargetFairness(null, 'KINH_CHAU', 'ICH_CHAU', mockRegions);
  assert.equal(fairCheck.tier, 'FAIR');
  assert.match(fairCheck.shortBadge, /Công bằng/);

  // 2. Kèo chênh lệch Bá Chủ: Tư Lệ đã chiếm thêm Ký Châu + Dự Châu + Lương Châu (4 vùng!) vs Kinh Châu (1 vùng)
  const bossSeason = {
    seasonNumber: 1,
    territories: {
      TU_LE: { dominantEmpireCode: 'TU_LE', shares: [{ empireCode: 'TU_LE', share: 100 }] },
      KY_CHAU: { dominantEmpireCode: 'TU_LE', shares: [{ empireCode: 'TU_LE', share: 100 }] },
      DU_CHAU: { dominantEmpireCode: 'TU_LE', shares: [{ empireCode: 'TU_LE', share: 100 }] },
      LUONG_CHAU: { dominantEmpireCode: 'TU_LE', shares: [{ empireCode: 'TU_LE', share: 100 }] },
      KINH_CHAU: { dominantEmpireCode: 'KINH_CHAU', shares: [{ empireCode: 'KINH_CHAU', share: 100 }] },
      ICH_CHAU: { dominantEmpireCode: 'ICH_CHAU', shares: [{ empireCode: 'ICH_CHAU', share: 100 }] },
    },
  };
  const bossCheck = evaluateTargetFairness(bossSeason, 'KINH_CHAU', 'TU_LE', mockRegions);
  assert.equal(bossCheck.tier, 'BOSS_1V3', 'Tư Lệ nắm 4 vùng vs Kinh Châu 1 vùng phải khuyên 1 cân 3!');
  assert.match(bossCheck.shortBadge, /1 cân 3/);

  // 3. Bảng Thống Kê Lãnh Thổ Trước Trận phải đếm đủ 4 vùng & 9 thành thật của Đế chế Tư Lệ và đề xuất nút Liên Minh!
  const report = buildPreBattleTerritoryReport(
    bossSeason,
    [
      { regionCode: 'KINH_CHAU', displayName: 'Kinh Châu', teamId: 'FFA', color: '#e5484d' },
      { regionCode: 'TU_LE', displayName: 'Tư Lệ', teamId: 'FFA', color: '#3b82f6' },
    ],
    mockRegions
  );
  assert.ok(report);
  const tuLeSide = report.sides.find((s) => s.members[0].regionCode === 'TU_LE');
  assert.equal(tuLeSide.totalRegions, 4);
  assert.equal(tuLeSide.totalCities, 9);
  assert.equal(report.verdict.status, 'BOSS_1V3');
  assert.ok(report.verdict.coalitionSuggestion?.buttonLabel.includes('1 cân 3'));

  // 4. Mạng lưới Quan Đạo gọn gàng (MST + tối đa 7 tuyến chiến thuật), liên thông 100%, không rối tơ vò!
  const cleanGraph = buildCityTheaterGraph(
    [
      { id: 'F1', regionCode: 'TU_LE', regionName: 'Tư Lệ', name: 'Tư Lệ', color: '#e5484d' },
      { id: 'F2', regionCode: 'KINH_CHAU', regionName: 'Kinh Châu', name: 'Kinh Châu', color: '#3b82f6' },
    ],
    mockRegions
  );
  assert.ok(
    cleanGraph.edges.length <= cleanGraph.nodes.length + 7,
    `Số tuyến đường (${cleanGraph.edges.length}) phải gọn gàng <= nodes + 7 (${cleanGraph.nodes.length + 7}) để không rối như tơ vò!`
  );
  // Kiểm tra liên thông 100%
  const visited = new Set();
  const q = [cleanGraph.nodes[0].code];
  visited.add(q[0]);
  while (q.length) {
    const cur = q.shift();
    for (const nb of cleanGraph.adjacency.get(cur) || []) {
      if (!visited.has(nb)) { visited.add(nb); q.push(nb); }
    }
  }
  assert.equal(visited.size, cleanGraph.nodes.length, 'Mọi thành & điểm chiến lược phải liên thông 100%!');

  // 5. Có nút giao Ngã Ba / Ngã Tư (GIAO_LO) với >= 3 nhánh rẽ tới nhiều thành khác nhau!
  const junctions = cleanGraph.nodes.filter((n) => n.tier === 'GIAO_LO');
  assert.ok(junctions.length >= 1, 'Chiến trường phải sinh ít nhất 1 nút giao Ngã 3 / Ngã 4 (GIAO_LO)');
  assert.ok((cleanGraph.adjacency.get(junctions[0].code)?.size || 0) >= 3, 'Nút giao Ngã 3/4 phải có ít nhất 3 ngả rẽ!');

  // 6. Ràng buộc CHẶT giáp ranh phía Client & Random Trận Công Bằng (100% giáp biên!)
  assert.equal(validateClientMatchup(null, ['LUONG_CHAU', 'ICH_CHAU'], mockRegions).ok, false, 'Lương Châu không giáp Ích Châu -> phải chặn!');
  assert.equal(validateClientMatchup(null, ['TU_LE', 'LUONG_CHAU'], mockRegions).ok, true, 'Tư Lệ giáp Lương Châu -> hợp lệ!');

  const allowedForSlot2 = getAllowedRegionsForSlot(null, ['ICH_CHAU'], 1, mockRegions);
  assert.equal(allowedForSlot2.has('KINH_CHAU'), true, 'Kinh Châu giáp Ích Châu -> được phép chọn');
  assert.equal(allowedForSlot2.has('LUONG_CHAU'), false, 'Lương Châu không giáp Ích Châu -> bị khóa không cho chọn!');

  const fair2P = rollFairBorderMatchup(null, 2, mockRegions);
  assert.ok(fair2P && fair2P.regionCodes.length === 2);
  assert.equal(validateClientMatchup(null, fair2P.regionCodes, mockRegions).ok, true, 'Trận Random 2P phải 100% giáp ranh!');
  assert.ok(fair2P.balanceScore >= 70, `Trận Random 2P phải cân bằng (nhận ${fair2P.balanceScore}%)`);

  const fair4P = rollFairBorderMatchup(null, 4, mockRegions);
  assert.ok(fair4P && fair4P.regionCodes.length === 4);
  assert.equal(validateClientMatchup(null, fair4P.regionCodes, mockRegions).ok, true, 'Trận Random 4P phải 100% liền kề giáp ranh!');
});
