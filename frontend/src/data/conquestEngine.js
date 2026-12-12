import { evaluateAiExperience } from './arenaEngine.js';

export const CONQUEST_CONSTANTS = Object.freeze({
  BASE_REGEN_PER_SEC: 1.0,
  UNLIMITED_TROOPS: true, // Giới hạn lính tối đa = VÔ HẠN!
  BANDIT_MAX_TROOPS: 65,
  BASE_MARCH_SPEED: 52, // Hành quân chậm rãi chiến thuật (~9-18s/tuyến) để kịp chặn đánh & nả đại bác dọc đường!
  WOUNDED_RECOVERY_SHARE: 0.25,
  PHO2_WOUNDED_SHARE: 0.38,
  SURPLUS_TRANSFER_RATE: 0.5,
  MAX_RESERVE_CARRYOVER: 80,
  RANSOM_COST: 5,
  SEND_RATIOS: [0.25, 0.5, 0.75, 1.0],
  BANDIT_FACTION_ID: 'BANDIT',
  ROADBLOCK_DURATION_SEC: 22,
  ROADBLOCK_HP: 40,
});

export const CITY_TIER_RULES = Object.freeze({
  DO_THANH: {
    tier: 'DO_THANH',
    name: 'Đô Thành (Thành Lớn)',
    icon: '🏛️',
    defaultTroops: 75,
    cap: Infinity,
    regenPerSec: 1.7,
    radius: 60,
    defenseBonus: 0.32,
    globalRegenPct: 0.15,
    globalAttackBonus: 0.1,
    globalDefenseBonus: 0.1,
    turret: { kind: 'CANNON', name: 'Đại Bác Thành Lớn', range: 355, interval: 1.55, baseDmg: 4, splashRadius: 85, minTroops: 10 },
    summary: '75 quân nền · +32% thủ · Trang bị 💣 Đại Bác bắn dọc đường (tầm 355px, nổ lan 85px) · +15% hồi & +10% công/thủ toàn phe!',
  },
  TRONG_TRAN: {
    tier: 'TRONG_TRAN',
    name: 'Trọng Trấn (Thành Vừa)',
    icon: '🏯',
    defaultTroops: 52,
    cap: Infinity,
    regenPerSec: 1.25,
    radius: 49,
    defenseBonus: 0.26,
    globalDefenseBonus: 0.08,
    turret: { kind: 'CROSSBOW', name: 'Nỏ Liên Châu', range: 260, interval: 1.25, baseDmg: 2, splashRadius: 0, minTroops: 8 },
    summary: '52 quân nền · +26% thủ tại chỗ · 🏹 Nỏ Liên Châu bắn chặn địch tầm 260px · +8% thủ toàn phe.',
  },
  HUYEN_THANH: {
    tier: 'HUYEN_THANH',
    name: 'Huyện Thành / Cửa Ải',
    icon: '🏘️',
    defaultTroops: 34,
    cap: Infinity,
    regenPerSec: 0.95,
    radius: 42,
    defenseBonus: 0.14,
    turret: { kind: 'ARCHER', name: 'Cung Thủ Thành Trì', range: 210, interval: 1.45, baseDmg: 1, splashRadius: 0, minTroops: 6 },
    summary: '34 quân nền · +14% thủ · 🏹 Cung thủ giữ tường bắn tỉa địch tiếp cận tầm 210px.',
  },
  TRAI_SON_TAC: {
    tier: 'TRAI_SON_TAC',
    name: 'Trại Sơn Tặc',
    icon: '🏴',
    defaultTroops: 22,
    cap: Infinity,
    regenPerSec: 0.7,
    banditRegenPerSec: 0.35,
    radius: 41,
    farmBonusTroops: 18,
    farmMilitaryScore: 35,
    summary: 'Sơn tặc AI tự phát (lúc đánh lúc không)! Dẹp trại thưởng +18 quân chiêu hàng, +35 điểm QĐ & rơi Vật phẩm chiến thuật!',
  },
  KHO_LUONG: {
    tier: 'KHO_LUONG',
    name: 'Kho Lương Dọc Đường',
    icon: '🌾',
    defaultTroops: 18,
    cap: Infinity,
    regenPerSec: 0.85,
    radius: 43,
    globalRegenPct: 0.25,
    globalAttackBonus: 0.1,
    captureBonusTroops: 15,
    captureReserveBonus: 10,
    summary: 'Chiếm được cộng ngay +15 lính & +10 dự bị; giữ kho tăng +25% hồi lính & +10% sức công toàn thế lực!',
  },
  DICH_TRAM: {
    tier: 'DICH_TRAM',
    name: 'Dịch Trạm Tiếp Tế',
    icon: '⛺',
    defaultTroops: 14,
    cap: Infinity,
    regenPerSec: 0.7,
    radius: 39,
    marchSpeedPct: 0.18,
    transitHealPct: 0.15,
    summary: '+18% tốc độ hành quân toàn phe · Đoàn quân đồng minh đi qua được tiếp tế thêm +15% lính!',
  },
  QUAN_AI_BIEN: {
    tier: 'QUAN_AI_BIEN',
    name: 'Quan Ải Biên Giới',
    icon: '🏰',
    defaultTroops: 44,
    cap: Infinity,
    regenPerSec: 1.05,
    radius: 48,
    defenseBonus: 0.38,
    globalDefenseBonus: 0.14,
    turret: { kind: 'CANNON', name: 'Pháo Thạch Quan Ải', range: 325, interval: 1.75, baseDmg: 3, splashRadius: 68, minTroops: 8 },
    summary: 'Chốt chặn siêu trâu (+38% thủ tại chỗ, +14% thủ toàn phe) · 💣 Pháo Thạch oanh tạc đường tiến quân tầm 325px!',
  },
  DOANH_TRAI_TAM: {
    tier: 'DOANH_TRAI_TAM',
    name: 'Doanh Trại Dã Chiến (Tạm)',
    icon: '🏕️',
    defaultTroops: 18,
    cap: Infinity,
    regenPerSec: 0.75,
    radius: 40,
    defenseBonus: 0.22,
    transitHealPct: 0.1,
    turret: { kind: 'ARCHER', name: 'Cung Thủ Doanh Trại', range: 195, interval: 1.35, baseDmg: 2, splashRadius: 0, minTroops: 5 },
    summary: 'Căn cứ dã chiến tự xây (95s): +22% thủ, 🏹 Cung thủ bắn địch tầm gần (195px — thấp hơn Pháo), +0.75/s, tiếp tế +10%; hết hạn tự rút quân an toàn!',
  },
});

export function resolveAmbushCannonClash(convoy, cannon) {
  const incoming = Math.max(1, Math.floor(convoy.troops || 0));
  const hp = Math.max(1, Math.floor(cannon.hp || 1));
  if (incoming <= hp) {
    return { destroyed: false, remainingHp: Math.max(0, hp - incoming), remainingTroops: 0 };
  }
  return { destroyed: true, remainingHp: 0, remainingTroops: Math.max(1, incoming - hp) };
}

export function computeCitadelTurretDamage(node, hasPho1 = false) {
  const turret = CITY_TIER_RULES[node?.tier]?.turret;
  if (!turret || !node?.ownerId || node.ownerId === CONQUEST_CONSTANTS.BANDIT_FACTION_ID) return 0;
  if (Math.floor(node.troops || 0) < turret.minTroops) return 0;
  const garrisonScale = Math.min(3, Math.floor((node.troops || 0) / 50));
  return turret.baseDmg + garrisonScale + (hasPho1 ? 1 : 0);
}

export const CONQUEST_TACTICAL_ITEMS = Object.freeze({
  CHAN_DUONG: {
    code: 'CHAN_DUONG',
    name: 'Cự Mã Chặn Đường',
    icon: '🚧',
    duration: CONQUEST_CONSTANTS.ROADBLOCK_DURATION_SEC,
    hp: CONQUEST_CONSTANTS.ROADBLOCK_HP,
    desc: 'Dựng rào Cự Mã chặn cứng 1 tuyến quan đạo trong 22s (địch không thể đi qua & chịu tổn thất nặng nếu lao vào; quân mình vẫn qua được)!',
  },
  HOA_CONG: {
    code: 'HOA_CONG',
    name: 'Hỏa Công Quan Đạo',
    icon: '🔥',
    radius: 290,
    damagePct: 0.32,
    desc: 'Phóng hỏa quanh thành đang chọn, thiêu rụi 32% quân số mọi đoàn quân địch trong bán kính 290px!',
  },
  THAN_TOC: {
    code: 'THAN_TOC',
    name: 'Quân Lệnh Thần Tốc',
    icon: '📯',
    duration: 12,
    speedBonus: 0.85,
    attackBonus: 0.2,
    desc: 'Kích hoạt 12s toàn quân +85% tốc độ hành quân & +20% sức công phá!',
  },
});

export const REGION_LEGACY_MILESTONES = Object.freeze([
  { minScore: 100, code: 'QUAN_UY_1', icon: '🏅', name: 'Quân Uy I', attackBonus: 0.06, regenBonus: 0, defenseBonus: 0, speedBonus: 0, desc: '+6% công toàn quân' },
  { minScore: 250, code: 'BACH_CHIEN', icon: '🎖️', name: 'Bách Chiến', attackBonus: 0, regenBonus: 0.2, defenseBonus: 0, speedBonus: 0, desc: '+0.2 lính/giây mọi thành' },
  { minScore: 450, code: 'THIET_BICH', icon: '🛡️', name: 'Thiết Bích', attackBonus: 0, regenBonus: 0, defenseBonus: 0.1, speedBonus: 0, desc: '+10% thủ thành trì' },
  { minScore: 700, code: 'KY_DAO', icon: '🐎', name: 'Kỵ Đạo Thần Tốc', attackBonus: 0.08, regenBonus: 0, defenseBonus: 0, speedBonus: 0.12, desc: '+12% tốc hành quân & +8% công' },
]);

export const CONQUEST_NODE_TRAITS = Object.freeze({
  TRONG_TRAN: { code: 'TRONG_TRAN', name: 'Trọng Trấn Kinh Đô', icon: '🏛️', color: '#f2c14e', localRegenBonus: 0.6, globalRegenPct: 0.15, summary: '+15% hồi lính toàn thế lực.' },
  VUA_LUONG: { code: 'VUA_LUONG', name: 'Vựa Lương Thảo', icon: '🌾', color: '#75c484', localRegenBonus: 0.4, globalRegenPct: 0.08, summary: '+8% hồi lính toàn thế lực.' },
  KY_MA: { code: 'KY_MA', name: 'Đất Kỵ Mã', icon: '🐎', color: '#e89543', localRegenBonus: 0.2, marchSpeedPct: 0.2, summary: '+20% tốc độ hành quân & viện binh.' },
  QUAN_AI: { code: 'QUAN_AI', name: 'Quan Ải Hiểm Yếu', icon: '🏯', color: '#6bb6ce', localRegenBonus: 0.15, defenseBonus: 0.25, summary: '+25% phòng thủ giữ thành.' },
  XUONG_BINH: { code: 'XUONG_BINH', name: 'Xưởng Rèn Binh Công', icon: '⚒️', color: '#e36455', localRegenBonus: 0.25, attackBonus: 0.18, summary: '+18% sức công kích.' },
});

export const CONQUEST_HUNT_BUFFS = Object.freeze([
  { code: 'AN_TIN_HOANG_DE', name: 'Ấn Tín Thiên Tử', icon: '👑', regenBonus: 0.45, attackBonus: 0, defenseBonus: 0, speedBonus: 0, desc: '+0.45 lính/s mọi thành!' },
  { code: 'KHO_LUONG_CO', name: 'Kho Lương Đại Hán', icon: '🌾', regenBonus: 0.3, attackBonus: 0, defenseBonus: 0.12, speedBonus: 0, desc: '+0.3 lính/s & +12% thủ!' },
  { code: 'BINH_PHAP_TON_TU', name: 'Binh Pháp Tôn Tử', icon: '📜', regenBonus: 0, attackBonus: 0.18, defenseBonus: 0, speedBonus: 0.12, desc: '+18% công & +12% tốc hành quân!' },
  { code: 'THIEN_MA_QUAN', name: 'Đàn Thiên Mã', icon: '🐎', regenBonus: 0.15, attackBonus: 0.1, defenseBonus: 0, speedBonus: 0.24, desc: '+24% tốc hành quân & +0.15/s!' },
]);

export const GENERAL_GARRISON_BUFFS = Object.freeze({
  CHU_CONG: { regenPerSec: 0.75, neighborRegenPct: 0.1, attackBonus: 0.05, defenseBonus: 0.1, speedBonus: 0, woundedShare: 0.25, summary: '+0.75 lính/s & +10% hồi lính thành kề' },
  DAI_TUONG: { regenPerSec: 0.3, neighborRegenPct: 0, attackBonus: 0.25, defenseBonus: 0.05, speedBonus: 0.05, woundedShare: 0.25, summary: '+25% sức công khi xuất binh' },
  TIEN_PHONG: { regenPerSec: 0.25, neighborRegenPct: 0, attackBonus: 0.12, defenseBonus: 0, speedBonus: 0.32, woundedShare: 0.25, summary: '+32% tốc hành quân chớp nhoáng' },
  PHO_TUONG_1: { regenPerSec: 0.25, neighborRegenPct: 0, attackBonus: 0, defenseBonus: 0.3, speedBonus: 0, woundedShare: 0.25, summary: '+30% phòng thủ giữ vững thành trì' },
  PHO_TUONG_2: { regenPerSec: 0.35, neighborRegenPct: 0, attackBonus: 0, defenseBonus: 0.1, speedBonus: 0, woundedShare: 0.38, summary: '38% tổn thất hóa thương binh hồi lại' },
  HAU_UNG: { regenPerSec: 0.55, neighborRegenPct: 0.08, attackBonus: 0, defenseBonus: 0.12, speedBonus: 0.1, woundedShare: 0.3, summary: '+0.55 lính/s & sơ tán 40% quân nếu thất thủ' },
});

export function areAlliedFactions(factionA, factionB) {
  if (!factionA || !factionB) return false;
  if (factionA.id === factionB.id) return true;
  const tA = factionA.teamId && factionA.teamId !== 'FFA' ? factionA.teamId : null;
  const tB = factionB.teamId && factionB.teamId !== 'FFA' ? factionB.teamId : null;
  return Boolean(tA && tB && tA === tB);
}

export function classifyCityTier(city, indexInRegion = 0) {
  if (city?.isCapital || indexInRegion === 0 || Number(city?.capDoThanh || 1) >= 6 || Number(city?.danSo || 0) >= 18000) return CITY_TIER_RULES.DO_THANH;
  if (indexInRegion <= 2 || Number(city?.capDoThanh || 1) >= 3 || Number(city?.danSo || 0) >= 9500) return CITY_TIER_RULES.TRONG_TRAN;
  return CITY_TIER_RULES.HUYEN_THANH;
}

export function traitFromTerrain(terrain = 'DONG_BANG', tier = 'HUYEN_THANH') {
  if (tier === 'DO_THANH') return 'TRONG_TRAN';
  if (tier === 'KHO_LUONG') return 'VUA_LUONG';
  if (tier === 'DICH_TRAM') return 'KY_MA';
  if (tier === 'QUAN_AI_BIEN') return 'QUAN_AI';
  if (['NUI', 'RUNG', 'DOI'].includes(terrain)) return 'QUAN_AI';
  if (['SA_MAC'].includes(terrain)) return 'KY_MA';
  if (['SONG', 'HO', 'BIEN'].includes(terrain)) return 'VUA_LUONG';
  return 'XUONG_BINH';
}

export function evaluateRegionLegacyBuffs(militaryScore = 0) {
  const score = Math.max(0, Math.floor(Number(militaryScore || 0)));
  const active = REGION_LEGACY_MILESTONES.filter((m) => score >= m.minScore);
  return {
    score,
    active,
    attackBonus: active.reduce((s, m) => s + m.attackBonus, 0),
    regenBonus: active.reduce((s, m) => s + m.regenBonus, 0),
    defenseBonus: active.reduce((s, m) => s + m.defenseBonus, 0),
    speedBonus: active.reduce((s, m) => s + m.speedBonus, 0),
  };
}

export function calculateMilitaryScoreGain({ won = false, citiesCaptured = 0, enemyTroopsDefeated = 0, bigCitiesHeld = 0, banditsCleared = 0 } = {}) {
  return Math.max(15, (won ? 120 : 25) + citiesCaptured * 25 + bigCitiesHeld * 20 + banditsCleared * 35 + Math.floor(enemyTroopsDefeated / 6));
}

export function resolveMidRoadClash(convoyA, convoyB) {
  const powerA = Number(convoyA.troops || 0) * (1 + Number(convoyA.attackBonus || 0));
  const powerB = Number(convoyB.troops || 0) * (1 + Number(convoyB.attackBonus || 0));
  if (Math.abs(powerA - powerB) < 0.5) return { winner: null, remainingA: 0, remainingB: 0, casualties: Number(convoyA.troops || 0) + Number(convoyB.troops || 0) };
  if (powerA > powerB) {
    const remainingA = Math.max(1, Math.round((powerA - powerB) / (1 + Number(convoyA.attackBonus || 0))));
    return { winner: convoyA.ownerId, remainingA, remainingB: 0, casualties: (Number(convoyA.troops) - remainingA) + Number(convoyB.troops) };
  }
  const remainingB = Math.max(1, Math.round((powerB - powerA) / (1 + Number(convoyB.attackBonus || 0))));
  return { winner: convoyB.ownerId, remainingA: 0, remainingB, casualties: Number(convoyA.troops) + (Number(convoyB.troops) - remainingB) };
}

export function resolveBarricadeImpact(convoy, barricade) {
  const troops = Math.max(0, Number(convoy.troops || 0));
  const hp = Math.max(0, Number(barricade.hp || 0));
  if (troops <= hp) {
    return { destroyed: hp - troops <= 0, remainingHp: Math.max(0, hp - troops), remainingTroops: 0, blocked: true };
  }
  return { destroyed: true, remainingHp: 0, remainingTroops: Math.max(1, troops - hp), blocked: false };
}

export function chooseBanditRaidMove(banditNodes = [], allNodes = [], adjacency = new Map(), rng = Math.random) {
  const byCode = new Map(allNodes.map((n) => [n.code, n]));
  const raiders = banditNodes.filter((n) => n.ownerId === CONQUEST_CONSTANTS.BANDIT_FACTION_ID && n.troops >= 18);
  if (!raiders.length || rng() > 0.45) return null;

  const picked = raiders[Math.floor(rng() * raiders.length)];
  const neighbors = Array.from(adjacency.get(picked.code) || [])
    .map((c) => byCode.get(c))
    .filter((n) => n && n.ownerId !== CONQUEST_CONSTANTS.BANDIT_FACTION_ID);
  if (!neighbors.length) return null;

  neighbors.sort((a, b) => a.troops - b.troops);
  return { fromCode: picked.code, toCode: neighbors[0].code, ratio: 0.55 };
}

export function rollTacticalItemReward(rng = Math.random) {
  const roll = rng();
  if (roll < 0.52) return CONQUEST_TACTICAL_ITEMS.CHAN_DUONG; // Ưu tiên cao nhất: Vật phẩm Chặn Đường!
  if (roll < 0.78) return CONQUEST_TACTICAL_ITEMS.HOA_CONG;
  return CONQUEST_TACTICAL_ITEMS.THAN_TOC;
}

/**
 * Xây dựng đại chiến trường rộng 2800×1575 (tỉ lệ 16:9 cực rộng rãi cho thiên nhiên núi rừng sông suối):
 * - Thành thật từ MySQL của 2–4 vùng tham chiến (mỗi phe nắm 100% thành vùng mình từ đầu)
 * - Dải chiến địa trung tâm rộng lớn có: Trại Sơn Tặc (AI tự phát farm được), Kho Lương Dọc Đường, Dịch Trạm Tiếp Tế & Quan Ải Biên Giới!
 */
export function buildCityTheaterGraph(selectedFactions, regionsByCode, W = 3200, H = 1800) {
  const nodes = [];
  const factionCount = selectedFactions.length;

  const sectorCenters = factionCount === 2
    ? [[W * 0.145, H * 0.52], [W * 0.855, H * 0.52]]
    : factionCount === 3
      ? [[W * 0.145, H * 0.27], [W * 0.855, H * 0.27], [W * 0.5, H * 0.85]]
      : factionCount === 4
        ? [[W * 0.145, H * 0.25], [W * 0.855, H * 0.25], [W * 0.145, H * 0.8], [W * 0.855, H * 0.8]]
        : factionCount === 5
          ? [[W * 0.14, H * 0.24], [W * 0.5, H * 0.16], [W * 0.86, H * 0.24], [W * 0.2, H * 0.82], [W * 0.8, H * 0.82]]
          : [[W * 0.13, H * 0.23], [W * 0.5, H * 0.15], [W * 0.87, H * 0.23], [W * 0.13, H * 0.8], [W * 0.5, H * 0.87], [W * 0.87, H * 0.8]];

  const fallbackSuffixes = ['Tiền Đồn Đông', 'Ải Tây', 'Thành Nam', 'Đồn Bắc'];

  selectedFactions.forEach((faction, fIdx) => {
    const reg = regionsByCode[faction.regionCode];
    let rawCities = Array.isArray(reg?.cities) && reg.cities.length
      ? reg.cities.map((c) => ({ ...c, originRegionCode: faction.regionCode, originRegionShort: reg?.short || faction.regionCode }))
      : [];
    const targetCityCount = factionCount >= 5 ? 3 : factionCount >= 4 ? 4 : 5;
    rawCities = rawCities.slice(0, targetCityCount);
    while (rawCities.length < Math.min(4, targetCityCount)) {
      const n = rawCities.length;
      rawCities.push({
        id: `${faction.regionCode}_F${n}`,
        code: `${faction.regionCode}_OUTPOST_${n}`,
        ten: n === 0 ? (reg?.capitalName || reg?.name || faction.name) : `${reg?.short || faction.name} · ${fallbackSuffixes[(n - 1) % fallbackSuffixes.length]}`,
        chau: faction.regionCode,
        originRegionCode: faction.regionCode,
        originRegionShort: reg?.short || faction.regionCode,
        toaDoX: 40 + (n * 11) % 30,
        toaDoY: 40 + (n * 17) % 30,
        capDoThanh: n === 0 ? 6 : n <= 2 ? 3 : 1,
        danSo: n === 0 ? 18000 : n <= 2 ? 10000 : 5000,
        phongThu: n === 0 ? 90 : 55,
        loaiDiaHinh: 'DONG_BANG',
        isCapital: n === 0,
      });
    }

    // MỞ RỘNG ĐẾ CHẾ MÙA GIẢI: Nếu phe này đã chiếm thêm vùng khác trong Mùa (VD: Khương chiếm Ký Châu),
    // tự động gộp các thành thực tế của vùng đã chiếm vào bản đồ xuất quân của Đế chế này!
    const extraShares = Array.isArray(faction.extraRegionShares) ? faction.extraRegionShares : [];
    const maxTotalEmpireCities = factionCount >= 5 ? 5 : factionCount >= 4 ? 6 : 8;
    for (const extra of extraShares) {
      if (rawCities.length >= maxTotalEmpireCities) break;
      const exReg = regionsByCode[extra.regionCode];
      if (!exReg || extra.regionCode === faction.regionCode) continue;
      const shareCount = extra.share >= 80 ? 2 : 1;
      const exCities = (Array.isArray(exReg.cities) && exReg.cities.length ? exReg.cities : [{
        id: `${extra.regionCode}_CAP`,
        code: `${extra.regionCode}_CAP`,
        ten: exReg.capitalName || exReg.name,
        toaDoX: 50,
        toaDoY: 50,
        capDoThanh: 5,
        danSo: 15000,
        loaiDiaHinh: 'DONG_BANG',
        isCapital: false,
      }]).slice(0, shareCount);

      for (const ec of exCities) {
        if (rawCities.length >= maxTotalEmpireCities) break;
        const uniqueCode = `${faction.id}_${ec.code || `CITY_${ec.id}`}`;
        rawCities.push({
          ...ec,
          code: uniqueCode,
          ten: `${ec.ten} (${exReg.short || exReg.name})`,
          originRegionCode: extra.regionCode,
          originRegionShort: exReg.short || exReg.name,
          isCapital: false,
        });
      }
    }

    const [sx, sy] = sectorCenters[fIdx] || [W / 2, H / 2];
    const spreadX = factionCount === 2 ? W * 0.115 : W * 0.1;
    const spreadY = factionCount === 2 ? H * 0.37 : H * 0.18;

    const xs = rawCities.map((c) => Number(c.toaDoX ?? 50));
    const ys = rawCities.map((c) => Number(c.toaDoY ?? 50));
    const minX = Math.min(...xs); const maxX = Math.max(...xs);
    const minY = Math.min(...ys); const maxY = Math.max(...ys);

    rawCities.forEach((city, idx) => {
      const tierInfo = classifyCityTier(city, idx);
      const angle = (idx / rawCities.length) * Math.PI * 2 + fIdx * 0.7;
      const nx = maxX > minX + 1 ? ((Number(city.toaDoX) - minX) / (maxX - minX) - 0.5) * 2 : Math.cos(angle) * 0.85;
      const ny = maxY > minY + 1 ? ((Number(city.toaDoY) - minY) / (maxY - minY) - 0.5) * 2 : Math.sin(angle) * 0.85;
      const x = Math.max(145, Math.min(W - 145, sx + nx * spreadX + (idx === 0 ? 0 : Math.cos(angle) * 35)));
      const y = Math.max(145, Math.min(H - 115, sy - ny * spreadY + (idx === 0 ? 0 : Math.sin(angle) * 30)));
      const carryoverPerCapital = idx === 0 ? Math.min(CONQUEST_CONSTANTS.MAX_RESERVE_CARRYOVER, Number(faction.carryoverReserve || 0)) : 0;

      nodes.push({
        code: city.code || `${faction.id}_CITY_${city.id}`,
        name: city.ten,
        short: city.ten,
        regionCode: city.originRegionCode || faction.regionCode,
        originRegionCode: city.originRegionCode || faction.regionCode,
        regionName: reg?.name || faction.name,
        tier: tierInfo.tier,
        trait: traitFromTerrain(city.loaiDiaHinh, tierInfo.tier),
        terrain: city.loaiDiaHinh || 'DONG_BANG',
        x,
        y,
        ownerId: faction.id,
        troops: tierInfo.defaultTroops + carryoverPerCapital,
        troopFrac: 0,
        wounded: 0,
        woundedFrac: 0,
        cachedRegen: tierInfo.regenPerSec,
        huntBuff: null,
        farmedOnce: false,
        pulse: 0,
        flash: 0,
        siegeShake: 0,
      });
    });
  });

  // Bổ sung dải địa điểm chiến lược DỌC ĐƯỜNG rộng lớn: Dịch Trạm, Kho Lương, Trại Sơn Tặc & Quan Ải!
  const neutralTemplates = factionCount === 2
    ? [
      { code: 'RELAY_NW', name: 'Dịch Trạm Bắc Tây', short: 'Trạm Bắc Tây', tier: 'DICH_TRAM', x: W * 0.34, y: H * 0.22, ownerId: null },
      { code: 'RELAY_NE', name: 'Dịch Trạm Bắc Đông', short: 'Trạm Bắc Đông', tier: 'DICH_TRAM', x: W * 0.66, y: H * 0.22, ownerId: null },
      { code: 'RELAY_SW', name: 'Dịch Trạm Nam Tây', short: 'Trạm Nam Tây', tier: 'DICH_TRAM', x: W * 0.34, y: H * 0.80, ownerId: null },
      { code: 'RELAY_SE', name: 'Dịch Trạm Nam Đông', short: 'Trạm Nam Đông', tier: 'DICH_TRAM', x: W * 0.66, y: H * 0.80, ownerId: null },
      { code: 'DEPOT_NORTH', name: 'Kho Lương Bắc Đạo', short: 'Kho Lương Bắc', tier: 'KHO_LUONG', x: W * 0.50, y: H * 0.14, ownerId: null },
      { code: 'DEPOT_MID', name: 'Kho Lương Thung Lũng', short: 'Kho Thung Lũng', tier: 'KHO_LUONG', x: W * 0.50, y: H * 0.51, ownerId: null },
      { code: 'DEPOT_SOUTH', name: 'Kho Lương Nam Đạo', short: 'Kho Lương Nam', tier: 'KHO_LUONG', x: W * 0.50, y: H * 0.88, ownerId: null },
      { code: 'PASS_NORTH', name: 'Quan Ải Bắc Kiều', short: 'Quan Ải Bắc', tier: 'QUAN_AI_BIEN', x: W * 0.48, y: H * 0.33, ownerId: null },
      { code: 'PASS_SOUTH', name: 'Quan Ải Nam Kiều', short: 'Quan Ải Nam', tier: 'QUAN_AI_BIEN', x: W * 0.52, y: H * 0.69, ownerId: null },
      { code: 'BANDIT_1', name: 'Trại Sơn Tặc Hắc Sơn', short: 'Sơn Tặc Hắc Sơn', tier: 'TRAI_SON_TAC', x: W * 0.38, y: H * 0.43, ownerId: CONQUEST_CONSTANTS.BANDIT_FACTION_ID },
      { code: 'BANDIT_2', name: 'Trại Sơn Tặc Thanh Phong', short: 'Sơn Tặc Thanh Phong', tier: 'TRAI_SON_TAC', x: W * 0.62, y: H * 0.40, ownerId: CONQUEST_CONSTANTS.BANDIT_FACTION_ID },
      { code: 'BANDIT_3', name: 'Trại Sơn Tặc Lục Lâm', short: 'Sơn Tặc Lục Lâm', tier: 'TRAI_SON_TAC', x: W * 0.39, y: H * 0.62, ownerId: CONQUEST_CONSTANTS.BANDIT_FACTION_ID },
      { code: 'BANDIT_4', name: 'Trại Sơn Tặc Bạch Ba', short: 'Sơn Tặc Bạch Ba', tier: 'TRAI_SON_TAC', x: W * 0.61, y: H * 0.63, ownerId: CONQUEST_CONSTANTS.BANDIT_FACTION_ID },
    ]
    : [
      { code: 'RELAY_WEST', name: 'Dịch Trạm Tây Đạo', short: 'Trạm Tây Đạo', tier: 'DICH_TRAM', x: W * 0.33, y: H * 0.52, ownerId: null },
      { code: 'RELAY_EAST', name: 'Dịch Trạm Đông Đạo', short: 'Trạm Đông Đạo', tier: 'DICH_TRAM', x: W * 0.67, y: H * 0.52, ownerId: null },
      { code: 'RELAY_NORTH', name: 'Dịch Trạm Bắc Đạo', short: 'Trạm Bắc Đạo', tier: 'DICH_TRAM', x: W * 0.50, y: H * 0.27, ownerId: null },
      { code: 'RELAY_SOUTH', name: 'Dịch Trạm Nam Đạo', short: 'Trạm Nam Đạo', tier: 'DICH_TRAM', x: W * 0.50, y: H * 0.72, ownerId: null },
      { code: 'DEPOT_NORTH', name: 'Kho Lương Bắc', short: 'Kho Lương Bắc', tier: 'KHO_LUONG', x: W * 0.50, y: H * 0.13, ownerId: null },
      { code: 'DEPOT_WEST', name: 'Kho Lương Tây', short: 'Kho Lương Tây', tier: 'KHO_LUONG', x: W * 0.32, y: H * 0.68, ownerId: null },
      { code: 'DEPOT_EAST', name: 'Kho Lương Đông', short: 'Kho Lương Đông', tier: 'KHO_LUONG', x: W * 0.68, y: H * 0.68, ownerId: null },
      { code: 'PASS_CENTER', name: 'Quan Ải Trung Nguyên', short: 'Quan Ải Trung', tier: 'QUAN_AI_BIEN', x: W * 0.50, y: H * 0.49, ownerId: null },
      { code: 'BANDIT_1', name: 'Trại Sơn Tặc Hắc Sơn', short: 'Sơn Tặc Hắc Sơn', tier: 'TRAI_SON_TAC', x: W * 0.37, y: H * 0.34, ownerId: CONQUEST_CONSTANTS.BANDIT_FACTION_ID },
      { code: 'BANDIT_2', name: 'Trại Sơn Tặc Lục Lâm', short: 'Sơn Tặc Lục Lâm', tier: 'TRAI_SON_TAC', x: W * 0.63, y: H * 0.34, ownerId: CONQUEST_CONSTANTS.BANDIT_FACTION_ID },
      { code: 'BANDIT_3', name: 'Trại Sơn Tặc Thanh Phong', short: 'Sơn Tặc Thanh Phong', tier: 'TRAI_SON_TAC', x: W * 0.40, y: H * 0.64, ownerId: CONQUEST_CONSTANTS.BANDIT_FACTION_ID },
      { code: 'BANDIT_4', name: 'Trại Sơn Tặc Bạch Ba', short: 'Sơn Tặc Bạch Ba', tier: 'TRAI_SON_TAC', x: W * 0.60, y: H * 0.64, ownerId: CONQUEST_CONSTANTS.BANDIT_FACTION_ID },
    ];

  for (const nt of neutralTemplates) {
    const tierInfo = CITY_TIER_RULES[nt.tier];
    nodes.push({
      code: nt.code,
      name: nt.name,
      short: nt.short,
      regionCode: 'NEUTRAL',
      regionName: nt.ownerId === CONQUEST_CONSTANTS.BANDIT_FACTION_ID ? 'Sơn Tặc' : 'Biên Giới',
      tier: nt.tier,
      trait: traitFromTerrain('DONG_BANG', nt.tier),
      terrain: nt.tier === 'TRAI_SON_TAC' ? 'RUNG' : 'DONG_BANG',
      x: nt.x,
      y: nt.y,
      ownerId: nt.ownerId,
      troops: tierInfo.defaultTroops,
      troopFrac: 0,
      wounded: 0,
      woundedFrac: 0,
      cachedRegen: nt.ownerId === CONQUEST_CONSTANTS.BANDIT_FACTION_ID ? tierInfo.banditRegenPerSec : 0,
      huntBuff: null,
      farmedOnce: false,
      pulse: 0,
      flash: 0,
      siegeShake: 0,
    });
  }

  // Giãn vị trí rộng thoáng trên đại bản đồ 3200×1800 để thoải mái Mở Đường mới & Lập Doanh Trại Tạm!
  const minDist = factionCount >= 5 ? 225 : factionCount >= 4 ? 260 : 295;
  for (let iter = 0; iter < 65; iter += 1) {
    for (let i = 0; i < nodes.length; i += 1) {
      for (let j = i + 1; j < nodes.length; j += 1) {
        const a = nodes[i];
        const b = nodes[j];
        let dx = b.x - a.x;
        let dy = b.y - a.y;
        let d = Math.hypot(dx, dy);
        if (d < 1) { dx = 1; dy = 0.5; d = 1.1; }
        if (d < minDist) {
          const push = (minDist - d) * 0.45;
          const ux = dx / d; const uy = dy / d;
          a.x = Math.max(150, Math.min(W - 150, a.x - ux * push));
          a.y = Math.max(145, Math.min(H - 115, a.y - uy * push));
          b.x = Math.max(150, Math.min(W - 150, b.x + ux * push));
          b.y = Math.max(145, Math.min(H - 115, b.y + uy * push));
        }
      }
    }
  }

  // Tạo mạng lưới quan đạo logic:
  const adjacency = new Map(nodes.map((n) => [n.code, new Set()]));
  const edges = [];
  const addEdge = (a, b) => {
    if (a === b || adjacency.get(a)?.has(b)) return;
    adjacency.get(a).add(b);
    adjacency.get(b).add(a);
    edges.push([a, b]);
  };

  // 1. Nối nội vùng mỗi thế lực
  for (const faction of selectedFactions) {
    const group = nodes.filter((n) => n.ownerId === faction.id);
    for (const a of group) {
      const nearest = group.filter((b) => b.code !== a.code).sort((u, v) => Math.hypot(u.x - a.x, u.y - a.y) - Math.hypot(v.x - a.x, v.y - a.y));
      if (nearest[0]) addEdge(a.code, nearest[0].code);
      if (nearest[1]) addEdge(a.code, nearest[1].code);
    }
  }

  // 2. Nối mạng lưới hành lang trung tâm (Dịch Trạm, Kho Lương, Sơn Tặc, Quan Ải) với 2-3 điểm kề gần nhất!
  const midNodes = nodes.filter((n) => n.regionCode === 'NEUTRAL');
  for (const m of midNodes) {
    const nearestAll = nodes
      .filter((b) => b.code !== m.code)
      .sort((u, v) => Math.hypot(u.x - m.x, u.y - m.y) - Math.hypot(v.x - m.x, v.y - m.y));
    const links = m.tier === 'QUAN_AI_BIEN' ? 4 : 3;
    for (let k = 0; k < Math.min(links, nearestAll.length); k += 1) {
      addEdge(m.code, nearestAll[k].code);
    }
  }

  // 3. Đảm bảo mỗi thế lực đều có ít nhất 3 tuyến xuất binh nối vào hành lang trung tâm (Dịch Trạm / Kho Lương / Quan Ải / Sơn Tặc)
  for (const faction of selectedFactions) {
    const fNodes = nodes.filter((n) => n.ownerId === faction.id);
    const pairs = [];
    for (const a of fNodes) {
      for (const m of midNodes) pairs.push({ a, m, dist: Math.hypot(a.x - m.x, a.y - m.y) });
    }
    pairs.sort((u, v) => u.dist - v.dist);
    let added = 0;
    for (const p of pairs) {
      if (added >= 4) break;
      if (!adjacency.get(p.a.code)?.has(p.m.code)) {
        addEdge(p.a.code, p.m.code);
        added += 1;
      }
    }
  }

  return { nodes, adjacency, edges };
}

export function computeFactionModifiers(faction, allNodes = []) {
  const owned = allNodes.filter((n) => n.ownerId === faction.id);
  const legacy = evaluateRegionLegacyBuffs(faction.militaryScore || 0);
  let globalRegenPct = 0;
  let marchSpeedPct = legacy.speedBonus;
  let attackBonus = legacy.attackBonus;
  let defenseBonus = legacy.defenseBonus;
  let flatRegenBonus = legacy.regenBonus;

  for (const node of owned) {
    const tier = CITY_TIER_RULES[node.tier];
    if (tier?.globalRegenPct) globalRegenPct += tier.globalRegenPct;
    if (tier?.globalAttackBonus) attackBonus += tier.globalAttackBonus;
    if (tier?.globalDefenseBonus) defenseBonus += tier.globalDefenseBonus;
    if (tier?.marchSpeedPct) marchSpeedPct += tier.marchSpeedPct;
    const trait = CONQUEST_NODE_TRAITS[node.trait];
    if (trait?.globalRegenPct && !tier?.globalRegenPct) globalRegenPct += trait.globalRegenPct;
    if (trait?.marchSpeedPct && !tier?.marchSpeedPct) marchSpeedPct += trait.marchSpeedPct * 0.4;
    if (trait?.attackBonus && !tier?.globalAttackBonus) attackBonus += trait.attackBonus * 0.35;
  }

  for (const buff of faction.huntedBuffs || []) {
    flatRegenBonus += Number(buff.regenBonus || 0);
    attackBonus += Number(buff.attackBonus || 0);
    defenseBonus += Number(buff.defenseBonus || 0);
    marchSpeedPct += Number(buff.speedBonus || 0);
  }

  if (Number(faction.speedBoostTimer || 0) > 0) {
    marchSpeedPct += CONQUEST_TACTICAL_ITEMS.THAN_TOC.speedBonus;
    attackBonus += CONQUEST_TACTICAL_ITEMS.THAN_TOC.attackBonus;
  }

  return {
    ownedCount: owned.length,
    bigCitiesCount: owned.filter((n) => n.tier === 'DO_THANH').length,
    depotsCount: owned.filter((n) => n.tier === 'KHO_LUONG').length,
    relaysCount: owned.filter((n) => n.tier === 'DICH_TRAM').length,
    legacy,
    globalRegenPct: Math.min(1.4, globalRegenPct),
    marchSpeedPct: Math.min(1.35, marchSpeedPct),
    attackBonus: Math.min(0.75, attackBonus),
    defenseBonus: Math.min(0.55, defenseBonus),
    flatRegenBonus: Math.min(2.6, flatRegenBonus),
  };
}

export function computeNodeRegenPerSec(node, faction, allNodes = [], adjacency = null, precomputedMods = null) {
  if (!node.ownerId) return 0;
  if (node.ownerId === CONQUEST_CONSTANTS.BANDIT_FACTION_ID) {
    return node.troops < CONQUEST_CONSTANTS.BANDIT_MAX_TROOPS ? (CITY_TIER_RULES.TRAI_SON_TAC.banditRegenPerSec || 0.35) : 0;
  }
  if (!faction) return 0;

  const tier = CITY_TIER_RULES[node.tier];
  const mods = precomputedMods || computeFactionModifiers(faction, allNodes);
  const stationed = (faction.generals || []).filter((g) => g.stationedCode === node.code && g.status === 'SAN_SANG');
  let generalRegen = 0;
  for (const g of stationed) generalRegen += Number(GENERAL_GARRISON_BUFFS[g.role]?.regenPerSec || 0);

  let neighborBonusPct = 0;
  if (adjacency) {
    const neighbors = adjacency.get(node.code) || new Set();
    for (const g of faction.generals || []) {
      if (g.status === 'SAN_SANG' && g.stationedCode && neighbors.has(g.stationedCode)) {
        neighborBonusPct += Number(GENERAL_GARRISON_BUFFS[g.role]?.neighborRegenPct || 0);
      }
    }
  }
  const base = tier ? tier.regenPerSec : CONQUEST_CONSTANTS.BASE_REGEN_PER_SEC;
  return Math.round((base + generalRegen + mods.flatRegenBonus) * (1 + mods.globalRegenPct + neighborBonusPct) * 100) / 100;
}

export function computeNodeCap(node) {
  if (node?.ownerId === CONQUEST_CONSTANTS.BANDIT_FACTION_ID) return CONQUEST_CONSTANTS.BANDIT_MAX_TROOPS;
  return Infinity;
}

export function resolveConquestArrival({ targetNode, convoy, attackerFaction, defenderFaction, allNodes = [] }) {
  const incoming = Math.max(1, Number(convoy.troops || 0));
  const isAlliedReinforce = targetNode.ownerId === convoy.ownerId
    || (attackerFaction && defenderFaction && areAlliedFactions(attackerFaction, defenderFaction));

  if (isAlliedReinforce) {
    const nextTroops = targetNode.troops + incoming;
    const logisticsReserve = ['KHO_LUONG', 'DICH_TRAM'].includes(targetNode.tier) ? Math.min(8, Math.floor(incoming * 0.1)) : 0;
    return {
      action: 'REINFORCE',
      alliedReinforce: targetNode.ownerId !== convoy.ownerId,
      captured: false,
      nextOwnerId: targetNode.ownerId,
      nextTroops,
      reserveAdded: logisticsReserve,
      woundedAdded: 0,
      attackerLosses: 0,
      defenderLosses: 0,
      generalHit: null,
      evacuated: 0,
    };
  }

  const attMods = attackerFaction ? computeFactionModifiers(attackerFaction, allNodes) : { attackBonus: 0 };
  const defMods = defenderFaction ? computeFactionModifiers(defenderFaction, allNodes) : { defenseBonus: 0 };
  const trait = CONQUEST_NODE_TRAITS[targetNode.trait];
  const tier = CITY_TIER_RULES[targetNode.tier];
  const defStationed = defenderFaction
    ? (defenderFaction.generals || []).filter((g) => g.stationedCode === targetNode.code && g.status === 'SAN_SANG')
    : [];

  let defGenBonus = 0;
  let woundedShare = CONQUEST_CONSTANTS.WOUNDED_RECOVERY_SHARE;
  let hasHauUng = false;
  for (const g of defStationed) {
    const gb = GENERAL_GARRISON_BUFFS[g.role];
    if (gb) {
      defGenBonus += gb.defenseBonus;
      woundedShare = Math.max(woundedShare, gb.woundedShare);
    }
    if (g.role === 'HAU_UNG') hasHauUng = true;
  }

  const attackMult = 1 + Number(attMods.attackBonus || 0) + Number(convoy.attackBonus || 0);
  const defenseMult = 1 + Number(defMods.defenseBonus || 0) + Number(trait?.defenseBonus || 0) + Number(tier?.defenseBonus || 0) + defGenBonus;

  const effAttack = incoming * attackMult;
  const effDefense = Math.max(0, Number(targetNode.troops || 0)) * defenseMult;

  if (effAttack > effDefense) {
    const remainingAttack = Math.max(1, Math.round((effAttack - effDefense) / attackMult));
    const defenderLosses = Math.round(targetNode.troops);
    const attackerLosses = Math.max(0, incoming - remainingAttack);
    return {
      action: 'CAPTURE',
      captured: true,
      nextOwnerId: convoy.ownerId,
      nextTroops: remainingAttack,
      reserveAdded: 0,
      woundedAdded: Math.round(attackerLosses * CONQUEST_CONSTANTS.WOUNDED_RECOVERY_SHARE),
      attackerLosses,
      defenderLosses,
      generalHit: defStationed[0]?.role || null,
      evacuated: hasHauUng ? Math.floor(defenderLosses * 0.4) : 0,
    };
  }

  const remainingDef = Math.max(0, Math.round((effDefense - effAttack) / defenseMult));
  const defenderLosses = Math.max(0, Math.round(targetNode.troops) - remainingDef);
  return {
    action: 'REPELLED',
    captured: false,
    nextOwnerId: targetNode.ownerId,
    nextTroops: remainingDef,
    reserveAdded: 0,
    woundedAdded: Math.round(defenderLosses * woundedShare),
    attackerLosses: incoming,
    defenderLosses,
    generalHit: null,
    evacuated: 0,
  };
}

export function chooseAiConquestMove(faction, allNodes, adjacency, activeConvoys = [], blockedEdges = new Set(), factionById = null) {
  const aiTier = evaluateAiExperience(faction.aiExp || 0);
  const owned = allNodes.filter((n) => n.ownerId === faction.id && n.troops >= 18);
  if (!owned.length) return null;

  const byCode = new Map(allNodes.map((n) => [n.code, n]));
  const edgeKey = (a, b) => [a, b].sort().join('::');
  const isAllyOwner = (ownerId) => {
    if (!ownerId) return false;
    if (ownerId === faction.id) return true;
    return Boolean(factionById && areAlliedFactions(faction, factionById[ownerId]));
  };

  for (const threat of activeConvoys) {
    if (isAllyOwner(threat.ownerId)) continue;
    const dst = byCode.get(threat.toCode);
    const src = byCode.get(threat.fromCode);
    if (dst && src && dst.ownerId === faction.id && !blockedEdges.has(edgeKey(dst.code, src.code)) && dst.troops >= threat.troops * 1.15 && Math.random() < 0.42 + aiTier.level * 0.1) {
      return { fromCode: dst.code, toCode: src.code, ratio: 0.6 };
    }
  }

  let bestMove = null;
  let bestScore = -999;

  for (const src of owned) {
    const neighbors = Array.from(adjacency.get(src.code) || []).map((c) => byCode.get(c)).filter(Boolean);
    const hasEnemyNeighbor = neighbors.some((n) => !isAllyOwner(n.ownerId));

    for (const dst of neighbors) {
      if (blockedEdges.has(edgeKey(src.code, dst.code))) continue;

      if (isAllyOwner(dst.ownerId)) {
        if (!hasEnemyNeighbor && src.troops >= 32) {
          const dstFront = Array.from(adjacency.get(dst.code) || []).some((c) => !isAllyOwner(byCode.get(c)?.ownerId));
          if (dstFront) {
            const allyBonus = dst.ownerId !== faction.id && dst.troops < 28 ? 14 : 0;
            const score = 22 + allyBonus + (src.troops - dst.troops) * 0.4 + aiTier.level * 4;
            if (score > bestScore) { bestScore = score; bestMove = { fromCode: src.code, toCode: dst.code, ratio: 0.6 }; }
          }
        }
        continue;
      }

      const sendRatio = src.troops > dst.troops * 1.85 ? 0.55 : 0.75;
      const troopsToSend = Math.floor(src.troops * sendRatio);
      if (troopsToSend <= dst.troops * (dst.ownerId && dst.ownerId !== CONQUEST_CONSTANTS.BANDIT_FACTION_ID ? 1.15 : 1.08)) continue;

      let score = (troopsToSend - dst.troops) * 1.05;
      if (dst.tier === 'KHO_LUONG') score += 34;
      if (dst.tier === 'DICH_TRAM') score += 26;
      if (dst.tier === 'TRAI_SON_TAC') score += 28;
      if (dst.tier === 'DO_THANH') score += 36;
      if (dst.tier === 'QUAN_AI_BIEN') score += 24;
      if (dst.huntBuff) score += 42 + aiTier.level * 5;
      if (score > bestScore) { bestScore = score; bestMove = { fromCode: src.code, toCode: dst.code, ratio: sendRatio }; }
    }
  }
  return bestMove;
}
