export const BATTLEFIELD_BIOMES = Object.freeze({
  TRUNG_NGUYEN: {
    code: 'TRUNG_NGUYEN',
    name: 'Trung Nguyên Bình Nguyên',
    icon: '🌾',
    regions: ['TU_LE', 'DU_CHAU', 'DUYEN_CHAU', 'KY_CHAU', 'THANH_CHAU', 'TU_CHAU'],
    palette: {
      center: '#3c542f',
      mid: '#2d4123',
      edge: '#1d2b17',
      patches: ['rgba(94,130,60,0.22)', 'rgba(122,138,66,0.18)', 'rgba(70,96,46,0.24)', 'rgba(136,118,72,0.16)'],
      waterShore: 'rgba(154,136,92,0.45)',
      waterShallow: '#386f7c',
      waterDeep: '#224b59',
      mountainLit: '#6a725e',
      mountainDark: '#424b40',
      roadBorder: 'rgba(42,34,22,0.72)',
      roadFill: '#87704e',
      flowers: ['#f7df6d', '#fff6dc', '#f08c8c', '#8ecaf5'],
    },
    weather: 'CLEAR',
    treeMix: { pine: 0.25, broad: 0.55, autumn: 0.2 },
    modifiers: {
      marchSpeedPct: 0.1,
      buildCostMult: 0.85,
      defensePct: 0,
      attackPct: 0,
      regenPct: 0.05,
    },
    summary: 'Đồng bằng phì nhiêu: +10% tốc hành quân, +5% hồi quân, chi phí Mở Đường/Lập Trại giảm 15%!',
  },
  GIANG_NAM: {
    code: 'GIANG_NAM',
    name: 'Giang Nam Thủy Vực',
    icon: '🌊',
    regions: ['KINH_CHAU', 'DUONG_CHAU', 'GIAO_CHAU'],
    palette: {
      center: '#2f5241',
      mid: '#223e33',
      edge: '#152922',
      patches: ['rgba(58,122,94,0.24)', 'rgba(46,96,104,0.2)', 'rgba(78,132,76,0.18)', 'rgba(116,130,82,0.15)'],
      waterShore: 'rgba(146,138,100,0.48)',
      waterShallow: '#2f828f',
      waterDeep: '#1a5666',
      mountainLit: '#546b60',
      mountainDark: '#33463f',
      roadBorder: 'rgba(32,38,30,0.74)',
      roadFill: '#7d6f54',
      flowers: ['#f9a4b8', '#fff5e4', '#f7df79', '#7be3d2'],
    },
    weather: 'MIST',
    treeMix: { pine: 0.15, broad: 0.75, autumn: 0.1 },
    modifiers: {
      marchSpeedPct: -0.06,
      buildCostMult: 0.95,
      defensePct: 0.05,
      attackPct: 0,
      regenPct: 0.15,
    },
    summary: 'Sông hồ trù phú: +15% hồi quân/lương thủy vận, +5% thủ bờ sông; Bắc Cầu/Mở Đường tạo lợi thế bọc hậu!',
  },
  BA_THUC: {
    code: 'BA_THUC',
    name: 'Ba Thục Hiểm Sơn',
    icon: '⛰️',
    regions: ['ICH_CHAU', 'TINH_CHAU'],
    palette: {
      center: '#364a37',
      mid: '#28362a',
      edge: '#19231b',
      patches: ['rgba(74,98,74,0.24)', 'rgba(98,104,88,0.22)', 'rgba(54,78,56,0.24)', 'rgba(112,96,76,0.16)'],
      waterShore: 'rgba(128,124,110,0.45)',
      waterShallow: '#396b78',
      waterDeep: '#224754',
      mountainLit: '#71786b',
      mountainDark: '#414944',
      roadBorder: 'rgba(38,34,28,0.78)',
      roadFill: '#7c6e58',
      flowers: ['#f5e8a6', '#e8f5e9', '#f29cb0', '#a9d0f5'],
    },
    weather: 'MIST',
    treeMix: { pine: 0.72, broad: 0.2, autumn: 0.08 },
    modifiers: {
      marchSpeedPct: -0.05,
      buildCostMult: 1.0,
      defensePct: 0.15,
      attackPct: 0,
      regenPct: 0,
    },
    summary: 'Núi non hiểm trở: +15% phòng thủ thành trì & Doanh Trại Tạm; Mở Sạn Đạo xuyên núi đánh úp cực hiểm!',
  },
  THAO_NGUYEN: {
    code: 'THAO_NGUYEN',
    name: 'Tây Bắc Sa Mạc & Thảo Nguyên',
    icon: '🏜️',
    regions: ['LUONG_CHAU', 'TAY_VUC', 'KHUONG', 'HUNG_NO', 'TIEN_TI', 'O_HOAN'],
    palette: {
      center: '#6b5b39',
      mid: '#52442a',
      edge: '#342a1a',
      patches: ['rgba(166,136,78,0.25)', 'rgba(138,118,64,0.22)', 'rgba(104,112,56,0.2)', 'rgba(184,148,88,0.18)'],
      waterShore: 'rgba(176,154,104,0.52)',
      waterShallow: '#488188',
      waterDeep: '#2c5b63',
      mountainLit: '#997c52',
      mountainDark: '#634d33',
      roadBorder: 'rgba(54,42,24,0.72)',
      roadFill: '#a6895a',
      flowers: ['#f7cf60', '#f5a15b', '#fff0bf', '#d97855'],
    },
    weather: 'DUST',
    treeMix: { pine: 0.2, broad: 0.35, autumn: 0.45 },
    modifiers: {
      marchSpeedPct: 0.18,
      buildCostMult: 1.0,
      defensePct: -0.05,
      attackPct: 0.08,
      regenPct: 0,
    },
    summary: 'Đất Kỵ Mã thoáng rộng: +18% tốc hành quân & +8% sức công; lập Doanh Trại ốc đảo giữ tuyến tiếp tế!',
  },
  BAC_CUONG: {
    code: 'BAC_CUONG',
    name: 'Bắc Cương Tuyết Lĩnh',
    icon: '❄️',
    regions: ['U_CHAU', 'CAO_CAU_LY'],
    palette: {
      center: '#4a5a63',
      mid: '#38464f',
      edge: '#242f36',
      patches: ['rgba(208,224,235,0.22)', 'rgba(165,188,202,0.2)', 'rgba(92,114,124,0.22)', 'rgba(230,240,248,0.16)'],
      waterShore: 'rgba(196,216,228,0.55)',
      waterShallow: '#6ba0b8',
      waterDeep: '#3d6d85',
      mountainLit: '#b7c7d1',
      mountainDark: '#5b6c78',
      roadBorder: 'rgba(42,50,58,0.72)',
      roadFill: '#8d969c',
      flowers: ['#ffffff', '#cce8ff', '#a8d4f0', '#e3f2fd'],
    },
    weather: 'SNOW',
    treeMix: { pine: 0.88, broad: 0.12, autumn: 0 },
    modifiers: {
      marchSpeedPct: -0.08,
      buildCostMult: 1.0,
      defensePct: 0.12,
      attackPct: 0,
      regenPct: 0.04,
    },
    summary: 'Tuyết phủ hàn địa: +12% phòng thủ công sự, hành quân chậm -8%; Doanh Trại lửa trại giữ ấm hồi quân tiền tuyến!',
  },
  RUNG_RAM: {
    code: 'RUNG_RAM',
    name: 'Nam Man Rừng Rậm',
    icon: '🌿',
    regions: ['NAM_MAN', 'SON_VIET', 'LAM_AP'],
    palette: {
      center: '#254a2b',
      mid: '#1b3820',
      edge: '#112414',
      patches: ['rgba(46,118,58,0.26)', 'rgba(34,94,54,0.25)', 'rgba(72,128,48,0.22)', 'rgba(96,118,52,0.16)'],
      waterShore: 'rgba(104,116,74,0.48)',
      waterShallow: '#2f7a6e',
      waterDeep: '#1a4f48',
      mountainLit: '#4c6b4d',
      mountainDark: '#2c4230',
      roadBorder: 'rgba(28,36,22,0.78)',
      roadFill: '#6e5c3e',
      flowers: ['#ff6e7f', '#ffe066', '#ff9f43', '#d980fa'],
    },
    weather: 'FIREFLY',
    treeMix: { pine: 0.18, broad: 0.72, autumn: 0.1 },
    modifiers: {
      marchSpeedPct: -0.04,
      buildCostMult: 0.9,
      defensePct: 0.06,
      attackPct: 0.12,
      regenPct: 0,
    },
    summary: 'Rừng rậm nhiệt đới: +12% sức công phục kích, +6% thủ rừng sâu; Mở Mật Đạo xuyên rừng giảm 10% chi phí!',
  },
});

export const ENGINEERING_RULES = Object.freeze({
  CONQUEST: {
    ROAD_TROOP_COST: 20,
    ROAD_BUILD_TIME: 3.5,
    ROAD_MAX_DISTANCE: 820, // Tối đa nối 2 thành cách nhau <= 820px trên sa bàn 3200×1800
    MAX_CUSTOM_ROADS_PER_FACTION: 4,
    CAMP_TROOP_COST: 28,
    CAMP_MIN_SOURCE_TROOPS: 34,
    CAMP_INITIAL_TROOPS: 16,
    CAMP_REGEN_PER_SEC: 0.7,
    CAMP_DEFENSE_BONUS: 0.16,
    CAMP_DURATION_SEC: 95, // Căn cứ tạm tồn tại 95s rồi tự rút toàn bộ quân an toàn về thành kề!
    MAX_TEMP_CAMPS_PER_FACTION: 2,
  },
  ARENA: {
    ROAD_GRAIN_COST: 180,
    ROAD_DURATION_SEC: 22,
    ROAD_COOLDOWN_SEC: 14,
    ROAD_SPEED_BOOST: 0.38, // Đạn & tướng lướt qua đường đá tăng +38% tốc!
    CAMP_GRAIN_COST: 260,
    CAMP_DURATION_SEC: 28,
    CAMP_COOLDOWN_SEC: 18,
    CAMP_HP: 3,
    CAMP_GRAIN_REGEN_PER_SEC: 35,
  },
});

export function getBiomeForRegion(regionCode) {
  for (const biome of Object.values(BATTLEFIELD_BIOMES)) {
    if (biome.regions.includes(regionCode)) return biome;
  }
  return BATTLEFIELD_BIOMES.TRUNG_NGUYEN;
}

export function resolveTheaterBiome(regionCodes = []) {
  const valid = (regionCodes || []).filter(Boolean);
  if (!valid.length) return BATTLEFIELD_BIOMES.TRUNG_NGUYEN;
  // Ưu tiên sinh cảnh đặc trưng nhất trong nhóm vùng giao chiến (không phải Trung Nguyên nếu có vùng núi/sông/sa mạc/tuyết/rừng tham chiến!)
  const mapped = valid.map((c) => getBiomeForRegion(c));
  const distinct = mapped.find((b) => b.code !== 'TRUNG_NGUYEN');
  return distinct || mapped[0];
}

export function computeRoadBuildCost(biome, baseCost = ENGINEERING_RULES.CONQUEST.ROAD_TROOP_COST) {
  const mult = Number(biome?.modifiers?.buildCostMult || 1);
  return Math.max(8, Math.round(baseCost * mult));
}

export function computeCampBuildCost(biome, baseCost = ENGINEERING_RULES.CONQUEST.CAMP_TROOP_COST) {
  const mult = Number(biome?.modifiers?.buildCostMult || 1);
  return Math.max(12, Math.round(baseCost * mult));
}

export function canBuildCustomRoad({ fromNode, toNode, factionId, adjacency, existingCustomRoads = 0, biome }) {
  if (!fromNode || !toNode || fromNode.code === toNode.code) return { ok: false, reason: 'Chọn 2 địa điểm khác nhau để mở đường!' };
  if (fromNode.ownerId !== factionId) return { ok: false, reason: 'Thành xuất phát công binh phải thuộc thế lực mình!' };
  if (adjacency?.get(fromNode.code)?.has(toNode.code)) return { ok: false, reason: 'Hai điểm này đã có quan đạo nối liền!' };
  if (existingCustomRoads >= ENGINEERING_RULES.CONQUEST.MAX_CUSTOM_ROADS_PER_FACTION) {
    return { ok: false, reason: `Tối đa ${ENGINEERING_RULES.CONQUEST.MAX_CUSTOM_ROADS_PER_FACTION} tuyến đường tự mở mỗi thế lực!` };
  }
  const dist = Math.hypot(toNode.x - fromNode.x, toNode.y - fromNode.y);
  if (dist > ENGINEERING_RULES.CONQUEST.ROAD_MAX_DISTANCE) {
    return { ok: false, reason: 'Khoảng cách quá xa để công binh mở đường trực tiếp!' };
  }
  const cost = computeRoadBuildCost(biome);
  if (Math.floor(fromNode.troops) <= cost + 2) {
    return { ok: false, reason: `Cần hơn ${cost + 2} lính tại thành nguồn để cử ${cost} công binh mở đường!` };
  }
  return { ok: true, cost, dist, buildTime: ENGINEERING_RULES.CONQUEST.ROAD_BUILD_TIME };
}

export function canBuildTempCamp({ sourceNode, factionId, existingTempCamps = 0, biome }) {
  if (!sourceNode || sourceNode.ownerId !== factionId) return { ok: false, reason: 'Hãy chọn thành thuộc phe mình để lập Doanh Trại Tạm!' };
  if (existingTempCamps >= ENGINEERING_RULES.CONQUEST.MAX_TEMP_CAMPS_PER_FACTION) {
    return { ok: false, reason: `Mỗi thế lực tối đa ${ENGINEERING_RULES.CONQUEST.MAX_TEMP_CAMPS_PER_FACTION} Doanh Trại Tạm cùng lúc!` };
  }
  const cost = computeCampBuildCost(biome);
  if (Math.floor(sourceNode.troops) < Math.max(cost + 6, ENGINEERING_RULES.CONQUEST.CAMP_MIN_SOURCE_TROOPS)) {
    return { ok: false, reason: `Cần ít nhất ${Math.max(cost + 6, ENGINEERING_RULES.CONQUEST.CAMP_MIN_SOURCE_TROOPS)} lính tại thành để lập Doanh Trại Tạm (tốn ${cost} lính)!` };
  }
  return { ok: true, cost, initialTroops: ENGINEERING_RULES.CONQUEST.CAMP_INITIAL_TROOPS, duration: ENGINEERING_RULES.CONQUEST.CAMP_DURATION_SEC };
}
