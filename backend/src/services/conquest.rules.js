import { ARENA_GENERALS_CATALOG, ARENA_MATCHUPS, ARENA_REGIONS, evaluateAiExperience } from './arena.rules.js';

export const CONQUEST_CONSTANTS = Object.freeze({
  BASE_REGEN_PER_SEC: 1.0,
  UNLIMITED_TROOPS: true, // Mở giới hạn lính tối đa = VÔ HẠN để tích đại quân chiến tranh!
  BANDIT_MAX_TROOPS: 65, // Chỉ riêng Trại Sơn Tặc khi còn là sơn tặc có ngưỡng 65 để không quá vô lý
  BASE_MARCH_SPEED: 74, // Map rộng 2400×1350, di chuyển chiến thuật ~6-12s/tuyến để chặn đường & tiếp tế!
  STARTING_HOME_TROOPS: 35,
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
    defaultTroops: 60,
    cap: Infinity,
    regenPerSec: 1.65,
    radius: 44,
    globalRegenPct: 0.15,
    globalAttackBonus: 0.1,
    summary: '60 quân nền · +1.65/s · Không giới hạn quân · +15% hồi lính & +10% công toàn thế lực!',
  },
  TRONG_TRAN: {
    tier: 'TRONG_TRAN',
    name: 'Trọng Trấn (Thành Vừa)',
    icon: '🏯',
    defaultTroops: 42,
    cap: Infinity,
    regenPerSec: 1.2,
    radius: 35,
    defenseBonus: 0.18,
    globalDefenseBonus: 0.06,
    summary: '42 quân nền · +1.2/s · +18% thủ tại chỗ & +6% thủ toàn thế lực.',
  },
  HUYEN_THANH: {
    tier: 'HUYEN_THANH',
    name: 'Huyện Thành / Cửa Ải',
    icon: '🏘️',
    defaultTroops: 28,
    cap: Infinity,
    regenPerSec: 0.9,
    radius: 29,
    summary: '28 quân nền · +0.9/s · Tiền đồn mở hướng dương đông kích tây.',
  },
  TRAI_SON_TAC: {
    tier: 'TRAI_SON_TAC',
    name: 'Trại Sơn Tặc',
    icon: '🏴',
    defaultTroops: 22,
    cap: Infinity,
    regenPerSec: 0.7,
    banditRegenPerSec: 0.35,
    radius: 28,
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
    radius: 30,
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
    radius: 26,
    marchSpeedPct: 0.18,
    transitHealPct: 0.15,
    summary: '+18% tốc độ hành quân toàn phe · Đoàn quân đồng minh đi qua được tiếp tế thêm +15% lính!',
  },
  QUAN_AI_BIEN: {
    tier: 'QUAN_AI_BIEN',
    name: 'Quan Ải Biên Giới',
    icon: '🏰',
    defaultTroops: 34,
    cap: Infinity,
    regenPerSec: 1.0,
    radius: 34,
    defenseBonus: 0.3,
    globalDefenseBonus: 0.12,
    summary: 'Chốt chặn huyết mạch giữa chiến trường (+30% thủ tại chỗ & +12% thủ toàn phe).',
  },
  DOANH_TRAI_TAM: {
    tier: 'DOANH_TRAI_TAM',
    name: 'Doanh Trại Dã Chiến (Tạm)',
    icon: '🏕️',
    defaultTroops: 16,
    cap: Infinity,
    regenPerSec: 0.7,
    radius: 26,
    defenseBonus: 0.16,
    transitHealPct: 0.1,
    summary: 'Căn cứ dã chiến tự xây (tồn tại 95s): +0.7 lính/s, +16% thủ, tiếp tế +10% quân đi qua; hết hạn tự rút quân an toàn về thành kề!',
  },
});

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
  { minScore: 100, code: 'QUAN_UY_1', icon: '🏅', name: 'Quân Uy I', attackBonus: 0.06, regenBonus: 0, defenseBonus: 0, speedBonus: 0, desc: '+6% sức công toàn quân' },
  { minScore: 250, code: 'BACH_CHIEN', icon: '🎖️', name: 'Bách Chiến', attackBonus: 0, regenBonus: 0.2, defenseBonus: 0, speedBonus: 0, desc: '+0.2 lính/giây mọi thành' },
  { minScore: 450, code: 'THIET_BICH', icon: '🛡️', name: 'Thiết Bích', attackBonus: 0, regenBonus: 0, defenseBonus: 0.1, speedBonus: 0, desc: '+10% phòng thủ thành trì' },
  { minScore: 700, code: 'KY_DAO', icon: '🐎', name: 'Kỵ Đạo Thần Tốc', attackBonus: 0.08, regenBonus: 0, defenseBonus: 0, speedBonus: 0.12, desc: '+12% tốc hành quân & +8% công' },
]);

export const CONQUEST_NODE_TRAITS = Object.freeze({
  TRONG_TRAN: {
    code: 'TRONG_TRAN',
    name: 'Trọng Trấn Kinh Đô',
    icon: '🏛️',
    color: '#f2c14e',
    localRegenBonus: 0.6,
    globalRegenPct: 0.15,
    summary: '+0.6 lính/giây tại thành & +15% tốc độ hồi lính toàn thế lực.',
  },
  VUA_LUONG: {
    code: 'VUA_LUONG',
    name: 'Vựa Lương Thảo',
    icon: '🌾',
    color: '#75c484',
    localRegenBonus: 0.4,
    globalRegenPct: 0.08,
    summary: '+0.4 lính/giây tại thành & +8% hồi lính toàn phe.',
  },
  KY_MA: {
    code: 'KY_MA',
    name: 'Đất Kỵ Mã',
    icon: '🐎',
    color: '#e89543',
    localRegenBonus: 0.2,
    marchSpeedPct: 0.2,
    summary: '+20% tốc độ hành quân & điều viện toàn thế lực.',
  },
  QUAN_AI: {
    code: 'QUAN_AI',
    name: 'Quan Ải Hiểm Yếu',
    icon: '🏯',
    color: '#6bb6ce',
    localRegenBonus: 0.15,
    defenseBonus: 0.25,
    summary: '+25% sức phòng thủ tại thành.',
  },
  XUONG_BINH: {
    code: 'XUONG_BINH',
    name: 'Xưởng Rèn Binh Công',
    icon: '⚒️',
    color: '#e36455',
    localRegenBonus: 0.25,
    attackBonus: 0.18,
    summary: '+18% sức công kích khi xuất quân đánh thành địch.',
  },
});

export const CONQUEST_HUNT_BUFFS = Object.freeze([
  { code: 'AN_TIN_HOANG_DE', name: 'Ấn Tín Thiên Tử', icon: '👑', regenBonus: 0.45, attackBonus: 0, defenseBonus: 0, speedBonus: 0, desc: '+0.45 lính/giây cho mọi thành thuộc thế lực!' },
  { code: 'KHO_LUONG_CO', name: 'Kho Lương Đại Hán', icon: '🌾', regenBonus: 0.3, attackBonus: 0, defenseBonus: 0.12, speedBonus: 0, desc: '+0.3 lính/giây & +12% phòng thủ toàn bản đồ!' },
  { code: 'BINH_PHAP_TON_TU', name: 'Binh Pháp Tôn Tử', icon: '📜', regenBonus: 0, attackBonus: 0.18, defenseBonus: 0, speedBonus: 0.12, desc: '+18% sức công & +12% tốc độ hành quân!' },
  { code: 'THIEN_MA_QUAN', name: 'Đàn Thiên Mã Tây Vực', icon: '🐎', regenBonus: 0.15, attackBonus: 0.1, defenseBonus: 0, speedBonus: 0.24, desc: '+24% tốc độ hành quân & +0.15 lính/giây!' },
]);

export const GENERAL_GARRISON_BUFFS = Object.freeze({
  CHU_CONG: { regenPerSec: 0.75, neighborRegenPct: 0.1, attackBonus: 0.05, defenseBonus: 0.1, speedBonus: 0, woundedShare: 0.25, summary: '+0.75 lính/s tại thành & +10% hồi lính thành kề' },
  DAI_TUONG: { regenPerSec: 0.3, neighborRegenPct: 0, attackBonus: 0.25, defenseBonus: 0.05, speedBonus: 0.05, woundedShare: 0.25, summary: '+25% sức công khi xuất binh từ thành này' },
  TIEN_PHONG: { regenPerSec: 0.25, neighborRegenPct: 0, attackBonus: 0.12, defenseBonus: 0, speedBonus: 0.32, woundedShare: 0.25, summary: '+32% tốc độ hành quân & đánh úp chớp nhoáng' },
  PHO_TUONG_1: { regenPerSec: 0.25, neighborRegenPct: 0, attackBonus: 0, defenseBonus: 0.3, speedBonus: 0, woundedShare: 0.25, summary: '+30% phòng thủ giữ vững thành trì' },
  PHO_TUONG_2: { regenPerSec: 0.35, neighborRegenPct: 0, attackBonus: 0, defenseBonus: 0.1, speedBonus: 0, woundedShare: 0.38, summary: 'Quân y chiến trường: 38% tổn thất hóa thương binh hồi lại' },
  HAU_UNG: { regenPerSec: 0.55, neighborRegenPct: 0.08, attackBonus: 0, defenseBonus: 0.12, speedBonus: 0.1, woundedShare: 0.3, summary: '+0.55 lính/s & sơ tán 40% quân dư nếu thành thất thủ' },
});

const KEY_HUB_CODES = new Set(['TU_LE', 'ICH_CHAU', 'KINH_CHAU', 'DUONG_CHAU']);
const QUAN_AI_CODES = new Set(['TINH_CHAU', 'SON_VIET', 'NAM_MAN']);
const KY_MA_CODES = new Set(['LUONG_CHAU', 'TAY_VUC', 'KHUONG', 'HUNG_NO', 'TIEN_TI', 'O_HOAN']);
const VUA_LUONG_CODES = new Set(['DU_CHAU', 'GIAO_CHAU']);

export function nodeTraitForRegion(code) {
  if (KEY_HUB_CODES.has(code)) return 'TRONG_TRAN';
  if (VUA_LUONG_CODES.has(code)) return 'VUA_LUONG';
  if (KY_MA_CODES.has(code)) return 'KY_MA';
  if (QUAN_AI_CODES.has(code)) return 'QUAN_AI';
  return 'XUONG_BINH';
}

export function classifyCityTier(city, indexInRegion = 0) {
  if (city?.isCapital || indexInRegion === 0 || Number(city?.capDoThanh || 1) >= 6 || Number(city?.danSo || 0) >= 18000) {
    return CITY_TIER_RULES.DO_THANH;
  }
  if (indexInRegion <= 2 || Number(city?.capDoThanh || 1) >= 3 || Number(city?.danSo || 0) >= 9500) {
    return CITY_TIER_RULES.TRONG_TRAN;
  }
  return CITY_TIER_RULES.HUYEN_THANH;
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
  if (Math.abs(powerA - powerB) < 0.5) {
    return { winner: null, remainingA: 0, remainingB: 0, casualties: Number(convoyA.troops || 0) + Number(convoyB.troops || 0) };
  }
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
    return {
      destroyed: hp - troops <= 0,
      remainingHp: Math.max(0, hp - troops),
      remainingTroops: 0,
      blocked: true,
    };
  }
  return {
    destroyed: true,
    remainingHp: 0,
    remainingTroops: Math.max(1, troops - hp),
    blocked: false,
  };
}

export function chooseBanditRaidMove(banditNodes = [], allNodes = [], adjacency = new Map(), rng = Math.random) {
  const byCode = new Map(allNodes.map((n) => [n.code, n]));
  const raiders = banditNodes.filter((n) => n.ownerId === CONQUEST_CONSTANTS.BANDIT_FACTION_ID && n.troops >= 18);
  if (!raiders.length) return null;

  // Sơn tặc hành động tự phát: ~45% cơ hội ra tay mỗi chu kỳ (lúc đánh lúc không!)
  if (rng() > 0.45) return null;

  const picked = raiders[Math.floor(rng() * raiders.length)];
  const neighbors = Array.from(adjacency.get(picked.code) || [])
    .map((c) => byCode.get(c))
    .filter((n) => n && n.ownerId !== CONQUEST_CONSTANTS.BANDIT_FACTION_ID);
  if (!neighbors.length) return null;

  // Ưu tiên đánh thành/dịch trạm gần nhất đang sơ hở (ít quân nhất)
  neighbors.sort((a, b) => a.troops - b.troops);
  const target = neighbors[0];
  return { fromCode: picked.code, toCode: target.code, ratio: 0.55 };
}

export function buildAdjacencyMap() {
  const map = new Map();
  for (const r of ARENA_REGIONS) map.set(r.code, new Set(r.neighbors));
  for (const m of ARENA_MATCHUPS) {
    if (!map.has(m.a)) map.set(m.a, new Set());
    if (!map.has(m.b)) map.set(m.b, new Set());
    map.get(m.a).add(m.b);
    map.get(m.b).add(m.a);
  }
  return map;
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

export function computeNodeRegenPerSec(node, faction, allNodes = [], adjacency = null) {
  if (!node.ownerId) return 0;
  if (node.ownerId === CONQUEST_CONSTANTS.BANDIT_FACTION_ID) {
    return node.troops < CONQUEST_CONSTANTS.BANDIT_MAX_TROOPS ? (CITY_TIER_RULES.TRAI_SON_TAC.banditRegenPerSec || 0.35) : 0;
  }
  if (!faction) return 0;

  const tier = CITY_TIER_RULES[node.tier];
  const trait = CONQUEST_NODE_TRAITS[node.trait] || CONQUEST_NODE_TRAITS.XUONG_BINH;
  const mods = computeFactionModifiers(faction, allNodes);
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

  const baseRegen = tier ? tier.regenPerSec : (CONQUEST_CONSTANTS.BASE_REGEN_PER_SEC + Number(trait.localRegenBonus || 0));
  const total = (baseRegen + generalRegen + mods.flatRegenBonus) * (1 + mods.globalRegenPct + neighborBonusPct);
  return Math.round(total * 100) / 100;
}

export function computeNodeCap(node) {
  if (node?.ownerId === CONQUEST_CONSTANTS.BANDIT_FACTION_ID) return CONQUEST_CONSTANTS.BANDIT_MAX_TROOPS;
  return Infinity; // Giới hạn lính tối đa = VÔ HẠN!
}

export function resolveConquestArrival({ targetNode, convoy, attackerFaction, defenderFaction, allNodes = [] }) {
  const incoming = Math.max(1, Number(convoy.troops || 0));

  // Viện quân đồng minh: tích lính VÔ HẠN (không còn bị chặn trần!)
  if (targetNode.ownerId === convoy.ownerId) {
    const nextTroops = targetNode.troops + incoming;
    // Viện quân qua Kho Lương hoặc Dịch Trạm tạo thêm điểm hậu cần dự bị nhẹ (+10% tối đa 8/đợt)
    const logisticsReserve = ['KHO_LUONG', 'DICH_TRAM'].includes(targetNode.tier) ? Math.min(8, Math.floor(incoming * 0.1)) : 0;
    return {
      action: 'REINFORCE',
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

export function chooseAiConquestMove(faction, allNodes, adjacency, activeConvoys = [], blockedEdges = new Set()) {
  const aiTier = evaluateAiExperience(faction.aiExp || 0);
  const owned = allNodes.filter((n) => n.ownerId === faction.id && n.troops >= 18);
  if (!owned.length) return null;

  const byCode = new Map(allNodes.map((n) => [n.code, n]));
  const edgeKey = (a, b) => [a, b].sort().join('::');

  // 1. Chặn đánh dọc đường nếu địch đang tiến vào thành mình
  for (const threat of activeConvoys) {
    if (threat.ownerId === faction.id) continue;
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
    const hasEnemyNeighbor = neighbors.some((n) => n.ownerId !== faction.id);

    for (const dst of neighbors) {
      if (blockedEdges.has(edgeKey(src.code, dst.code))) continue;

      if (dst.ownerId === faction.id) {
        if (!hasEnemyNeighbor && src.troops >= 32) {
          const dstFront = Array.from(adjacency.get(dst.code) || []).some((c) => byCode.get(c)?.ownerId !== faction.id);
          if (dstFront) {
            const score = 22 + (src.troops - dst.troops) * 0.4 + aiTier.level * 4;
            if (score > bestScore) { bestScore = score; bestMove = { fromCode: src.code, toCode: dst.code, ratio: 0.6 }; }
          }
        }
        continue;
      }

      const sendRatio = src.troops > dst.troops * 2.0 ? 0.55 : 0.75;
      const troopsToSend = Math.floor(src.troops * sendRatio);
      if (troopsToSend <= dst.troops * (dst.ownerId && dst.ownerId !== CONQUEST_CONSTANTS.BANDIT_FACTION_ID ? 1.15 : 1.08)) continue;

      let score = (troopsToSend - dst.troops) * 1.05;
      if (dst.tier === 'KHO_LUONG') score += 34; // Ưu tiên chiếm Kho Lương dọc đường!
      if (dst.tier === 'DICH_TRAM') score += 26; // Chiếm Dịch Trạm tiếp tế!
      if (dst.tier === 'TRAI_SON_TAC') score += 28; // Farm Trại Sơn Tặc lấy vật phẩm!
      if (dst.tier === 'DO_THANH' || dst.trait === 'TRONG_TRAN') score += 36;
      if (dst.tier === 'QUAN_AI_BIEN') score += 24;
      if (dst.huntBuff) score += 42 + aiTier.level * 5;
      if (score > bestScore) { bestScore = score; bestMove = { fromCode: src.code, toCode: dst.code, ratio: sendRatio }; }
    }
  }
  return bestMove;
}

export function createConquestGeneralsCatalog() {
  return Object.fromEntries(
    Object.entries(ARENA_GENERALS_CATALOG).map(([role, info]) => [
      role,
      { ...info, garrison: GENERAL_GARRISON_BUFFS[role] },
    ])
  );
}
