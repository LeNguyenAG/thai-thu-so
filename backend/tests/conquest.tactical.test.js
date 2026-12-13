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
  getTerrainTacticalInfo,
  resolveMaritimeProfile,
  rollNextWeather,
} from '../../frontend/src/data/conquestEngine.js';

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
