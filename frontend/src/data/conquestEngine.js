import { evaluateAiExperience } from './arenaEngine.js';

export const CONQUEST_CONSTANTS = Object.freeze({
  BASE_REGEN_PER_SEC: 1.0,
  UNLIMITED_TROOPS: true, // Giới hạn lính tối đa = VÔ HẠN!
  BANDIT_MAX_TROOPS: 65,
  BASE_MARCH_SPEED: 38, // Hành quân chậm rãi chiến thuật (~12-24s/tuyến) để kịp chặn đánh, mai phục & bọc hậu!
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
    wallMaxHp: 120,
    wallRegenPerSec: 1.4,
    radius: 64,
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
    wallMaxHp: 80,
    wallRegenPerSec: 1.0,
    radius: 52,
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
    wallMaxHp: 55,
    wallRegenPerSec: 0.8,
    radius: 45,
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
    wallMaxHp: 40,
    wallRegenPerSec: 0.4,
    radius: 44,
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
    wallMaxHp: 40,
    wallRegenPerSec: 0.6,
    radius: 45,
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
    wallMaxHp: 35,
    wallRegenPerSec: 0.6,
    radius: 42,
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
    wallMaxHp: 105,
    wallRegenPerSec: 1.2,
    radius: 52,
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
    wallMaxHp: 45,
    wallRegenPerSec: 0.7,
    radius: 44,
    defenseBonus: 0.22,
    transitHealPct: 0.1,
    turret: { kind: 'ARCHER', name: 'Cung Thủ Doanh Trại', range: 195, interval: 1.35, baseDmg: 2, splashRadius: 0, minTroops: 5 },
    summary: 'Căn cứ dã chiến tự xây (95s): +22% thủ, 🏹 Cung thủ bắn địch tầm gần (195px — thấp hơn Pháo), +0.75/s, tiếp tế +10%; hết hạn tự rút quân an toàn!',
  },
  BEN_THUY_QUAN: {
    tier: 'BEN_THUY_QUAN',
    name: 'Bến Thủy Quân (Cảng Thuyền)',
    icon: '⚓',
    defaultTroops: 20,
    cap: Infinity,
    regenPerSec: 0.85,
    wallMaxHp: 50,
    wallRegenPerSec: 0.7,
    radius: 44,
    defenseBonus: 0.16,
    boatSpeedBonus: 0.35,
    turret: { kind: 'ARCHER', name: 'Thủy Cung Thủ', range: 215, interval: 1.4, baseDmg: 2, splashRadius: 0, minTroops: 6 },
    summary: 'Chiếm được tăng +35% tốc Chiến Thuyền vượt sông/biển & miễn phạt Lũ Dâng cho toàn phe!',
  },
  LO_REN: {
    tier: 'LO_REN',
    name: 'Lò Rèn Binh Khí',
    icon: '⚒️',
    defaultTroops: 22,
    cap: Infinity,
    regenPerSec: 0.8,
    wallMaxHp: 55,
    wallRegenPerSec: 0.7,
    radius: 44,
    defenseBonus: 0.15,
    globalAttackBonus: 0.16,
    summary: 'Rèn giáp sắt & đao sắc: tăng +16% sức công cho toàn bộ quân & tướng phe chiếm giữ!',
  },
  DAI_PHONG_HOA: {
    tier: 'DAI_PHONG_HOA',
    name: 'Đài Phong Hỏa (Trinh Sát)',
    icon: '🗼',
    defaultTroops: 16,
    cap: Infinity,
    regenPerSec: 0.7,
    wallMaxHp: 45,
    wallRegenPerSec: 0.6,
    radius: 42,
    defenseBonus: 0.18,
    scoutRangeBonus: 190,
    summary: 'Đốt khói báo hiệu: mở rộng tầm trinh sát xuyên Sương Mù +190px & tăng tốc phát hiện địch!',
  },
  Y_XA: {
    tier: 'Y_XA',
    name: 'Y Xá Dã Chiến',
    icon: '🏥',
    defaultTroops: 16,
    cap: Infinity,
    regenPerSec: 0.85,
    wallMaxHp: 40,
    wallRegenPerSec: 0.6,
    radius: 42,
    defenseBonus: 0.12,
    woundedRecoveryBonus: 0.18,
    generalHealMult: 2.0,
    summary: 'Cứu chữa thương binh +18% & giúp Tướng trọng thương hồi máu nhanh gấp đôi (×2)!',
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
  CHU_CONG: {
    maxHp: 140,
    healPerSec: 3.2,
    regenPerSec: 0.75,
    neighborRegenPct: 0.1,
    attackBonus: 0.1,
    defenseBonus: 0.12,
    speedBonus: 0.05,
    siegeWallBonus: 0.1,
    wallRegenBonusPct: 0.15,
    wallDamageReduction: 0.08,
    enemyAttackDebuff: 0.1,
    enemyDefenseDebuff: 0.05,
    woundedShare: 0.25,
    auraTag: '👑+Uy',
    animStyle: 'EMPEROR',
    allySummary: '+0.75 lính/s, +10% hồi thành kề, +10% công & +12% thủ toàn quân đi cùng',
    enemySummary: 'Uy Hiếp Đế Vương: giảm -10% sức công của quân địch tấn công vào thành/đoàn',
    summary: '+0.75 lính/s, +10% hồi thành kề · Giảm -10% công địch',
  },
  DAI_TUONG: {
    maxHp: 160,
    healPerSec: 3.5,
    regenPerSec: 0.3,
    neighborRegenPct: 0,
    attackBonus: 0.28,
    defenseBonus: 0.08,
    speedBonus: 0.06,
    siegeWallBonus: 0.35,
    wallRegenBonusPct: 0,
    wallDamageReduction: 0,
    enemyAttackDebuff: 0.06,
    enemyDefenseDebuff: 0.15,
    woundedShare: 0.25,
    auraTag: '⚔️+Phá',
    animStyle: 'WARLORD',
    allySummary: '+28% sức công khi xung phong & +35% sát thương phá vỡ tường thành',
    enemySummary: 'Phá Giáp Chấn Nhiếp: xuyên giảm -15% phòng thủ của thành/quân địch',
    summary: '+28% công · +35% phá tường · Xuyên -15% thủ địch',
  },
  TIEN_PHONG: {
    maxHp: 120,
    healPerSec: 3.0,
    regenPerSec: 0.25,
    neighborRegenPct: 0,
    attackBonus: 0.15,
    defenseBonus: 0,
    speedBonus: 0.38,
    siegeWallBonus: 0.15,
    wallRegenBonusPct: 0,
    wallDamageReduction: 0,
    enemyAttackDebuff: 0.05,
    enemyDefenseDebuff: 0.08,
    enemyRangeMitigation: 0.2,
    woundedShare: 0.25,
    auraTag: '🐎+Tốc',
    animStyle: 'VANGUARD',
    allySummary: '+38% tốc độ hành quân kỵ binh & +15% công đánh úp',
    enemySummary: 'Đột Kích Rối Loạn: né -20% sát thương cung/pháo bắn dọc đường & -8% thủ địch',
    summary: '+38% tốc độ kỵ binh · Né -20% hỏa lực dọc đường',
  },
  PHO_TUONG_1: {
    maxHp: 150,
    healPerSec: 3.4,
    regenPerSec: 0.25,
    neighborRegenPct: 0,
    attackBonus: 0.05,
    defenseBonus: 0.32,
    speedBonus: 0,
    siegeWallBonus: 0.05,
    wallRegenBonusPct: 0.35,
    wallDamageReduction: 0.18,
    enemyAttackDebuff: 0.12,
    enemyDefenseDebuff: 0,
    woundedShare: 0.25,
    auraTag: '🛡️+Tường',
    animStyle: 'BULWARK',
    allySummary: '+32% thủ thành, +35% tốc sửa máu tường & +1 sát thương hỏa lực thành',
    enemySummary: 'Kiên Bích Phản Chấn: giảm -18% sát thương phá tường & -12% công địch',
    summary: '+32% thủ · +35% hồi tường · Giảm -18% sát thương tường',
  },
  PHO_TUONG_2: {
    maxHp: 115,
    healPerSec: 4.6,
    regenPerSec: 0.4,
    neighborRegenPct: 0.06,
    attackBonus: 0.05,
    defenseBonus: 0.12,
    speedBonus: 0.05,
    siegeWallBonus: 0,
    wallRegenBonusPct: 0.15,
    wallDamageReduction: 0.05,
    enemyAttackDebuff: 0.08,
    enemyDefenseDebuff: 0.08,
    marchHealPerSec: 1.2,
    allyGeneralHealBonus: 2.2,
    woundedShare: 0.38,
    auraTag: '🩺+Y',
    animStyle: 'STRATEGIST',
    allySummary: '38% lính hóa thương binh hồi lại · Hồi +1.2 lính/s khi hành quân & +2.2 HP/s cho tướng cùng thành',
    enemySummary: 'Mưu Lược Tiêu Hao: giảm -8% công & -8% thủ quân địch đối đầu',
    summary: 'Quân Y hồi lính & tướng cực nhanh · -8% công/thủ địch',
  },
  HAU_UNG: {
    maxHp: 125,
    healPerSec: 3.2,
    regenPerSec: 0.55,
    neighborRegenPct: 0.08,
    attackBonus: 0.12,
    defenseBonus: 0.14,
    speedBonus: 0.12,
    siegeWallBonus: 0.12,
    wallRegenBonusPct: 0.1,
    wallDamageReduction: 0.05,
    enemyAttackDebuff: 0.08,
    enemyDefenseDebuff: 0.1,
    skirmishVolleyDmg: 3,
    woundedShare: 0.3,
    auraTag: '🏹+Tiễn',
    animStyle: 'ARCHER_LORD',
    allySummary: '+0.55 lính/s, +12% tốc & sơ tán 40% quân nếu thành thất thủ',
    enemySummary: 'Mưa Tiễn Yểm Trợ: bắn tỉa liên tục gây sát thương địch & xuyên -10% giáp địch',
    summary: 'Bắn tỉa yểm trợ · +0.55/s & sơ tán 40% quân khi thất thủ',
  },
});

export function initGeneralCombatState(general) {
  const prof = GENERAL_GARRISON_BUFFS[general?.role] || GENERAL_GARRISON_BUFFS.DAI_TUONG;
  const maxHp = Number(general?.maxHp || prof.maxHp || 120);
  const hp = general?.hp !== undefined ? Math.max(0, Math.min(maxHp, Number(general.hp))) : maxHp;
  return {
    ...general,
    hp,
    maxHp,
    healPerSec: prof.healPerSec || 3.0,
    recovering: Boolean(general?.recovering || hp <= 0),
    marchingConvoyId: general?.marchingConvoyId || null,
  };
}

export function tickCityWallRegen(node, defenderFaction, dt) {
  if (!node || !node.wallMaxHp) return;
  if (node.wallRegenDelay > 0) {
    node.wallRegenDelay = Math.max(0, node.wallRegenDelay - dt);
    return;
  }
  if (!node.ownerId || node.wallHp >= node.wallMaxHp) return;
  const tier = CITY_TIER_RULES[node.tier];
  let rate = tier?.wallRegenPerSec || 0.7;
  if (node.ownerId === CONQUEST_CONSTANTS.BANDIT_FACTION_ID) rate *= 0.6;
  if (defenderFaction) {
    const stationed = (defenderFaction.generals || []).filter(
      (g) => g.stationedCode === node.code && g.status === 'SAN_SANG' && !g.marchingConvoyId && Number(g.hp ?? 1) > 0
    );
    let bonusPct = 0;
    for (const g of stationed) bonusPct += Number(GENERAL_GARRISON_BUFFS[g.role]?.wallRegenBonusPct || 0);
    rate *= (1 + bonusPct);
  }
  node.wallHp = Math.min(node.wallMaxHp, node.wallHp + rate * dt);
}

export function tickGeneralHealing(faction, nodeByCode, dt) {
  if (!faction || faction.eliminated) return;
  const gens = faction.generals || [];
  for (let i = 0; i < gens.length; i += 1) {
    const g = gens[i];
    if (g.status !== 'SAN_SANG' || g.marchingConvoyId) continue;
    const prof = GENERAL_GARRISON_BUFFS[g.role] || GENERAL_GARRISON_BUFFS.DAI_TUONG;
    if (!g.maxHp) g.maxHp = prof.maxHp;
    if (g.hp === undefined) g.hp = g.maxHp;
    const node = g.stationedCode ? nodeByCode[g.stationedCode] : null;
    if (!node || node.ownerId !== faction.id) continue;
    if (g.hp < g.maxHp) {
      const hasMedic = gens.some(
        (other) => other !== g && other.role === 'PHO_TUONG_2' && other.stationedCode === node.code && !other.marchingConvoyId && other.status === 'SAN_SANG' && (other.hp ?? 0) > 0
      );
      const rate = (prof.healPerSec || 3.0) + (hasMedic ? (GENERAL_GARRISON_BUFFS.PHO_TUONG_2.allyGeneralHealBonus || 2.2) : 0);
      g.hp = Math.min(g.maxHp, g.hp + rate * dt);
      if (g.recovering && g.hp >= g.maxHp * 0.4) {
        g.recovering = false;
      }
    }
  }
}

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
        wallHp: tierInfo.wallMaxHp || 55,
        wallMaxHp: tierInfo.wallMaxHp || 55,
        wallRegenDelay: 0,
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
      { code: 'DOCK_MID', name: 'Bến Thủy Quân Trung Giang', short: 'Bến Thủy Quân', tier: 'BEN_THUY_QUAN', x: W * 0.49, y: H * 0.43, ownerId: null },
      { code: 'FORGE_WEST', name: 'Lò Rèn Thiết Sơn', short: 'Lò Rèn Binh Khí', tier: 'LO_REN', x: W * 0.31, y: H * 0.31, ownerId: null },
      { code: 'BEACON_EAST', name: 'Đài Phong Hỏa Đông Lĩnh', short: 'Đài Phong Hỏa', tier: 'DAI_PHONG_HOA', x: W * 0.69, y: H * 0.69, ownerId: null },
      { code: 'MEDIC_SOUTH', name: 'Y Xá Hoa Đà', short: 'Y Xá Dã Chiến', tier: 'Y_XA', x: W * 0.50, y: H * 0.78, ownerId: null },
      { code: 'BANDIT_1', name: 'Trại Sơn Tặc Hắc Sơn', short: 'Sơn Tặc Hắc Sơn', tier: 'TRAI_SON_TAC', x: W * 0.38, y: H * 0.48, ownerId: CONQUEST_CONSTANTS.BANDIT_FACTION_ID },
      { code: 'BANDIT_2', name: 'Trại Sơn Tặc Thanh Phong', short: 'Sơn Tặc Thanh Phong', tier: 'TRAI_SON_TAC', x: W * 0.62, y: H * 0.37, ownerId: CONQUEST_CONSTANTS.BANDIT_FACTION_ID },
      { code: 'BANDIT_3', name: 'Trại Sơn Tặc Lục Lâm', short: 'Sơn Tặc Lục Lâm', tier: 'TRAI_SON_TAC', x: W * 0.38, y: H * 0.67, ownerId: CONQUEST_CONSTANTS.BANDIT_FACTION_ID },
      { code: 'BANDIT_4', name: 'Trại Sơn Tặc Bạch Ba', short: 'Sơn Tặc Bạch Ba', tier: 'TRAI_SON_TAC', x: W * 0.62, y: H * 0.56, ownerId: CONQUEST_CONSTANTS.BANDIT_FACTION_ID },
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
      { code: 'DOCK_MID', name: 'Bến Thủy Quân Giang Tân', short: 'Bến Thủy Quân', tier: 'BEN_THUY_QUAN', x: W * 0.49, y: H * 0.38, ownerId: null },
      { code: 'FORGE_MID', name: 'Lò Rèn Binh Khí', short: 'Lò Rèn', tier: 'LO_REN', x: W * 0.34, y: H * 0.34, ownerId: null },
      { code: 'BEACON_MID', name: 'Đài Phong Hỏa', short: 'Đài Phong Hỏa', tier: 'DAI_PHONG_HOA', x: W * 0.66, y: H * 0.34, ownerId: null },
      { code: 'MEDIC_MID', name: 'Y Xá Dã Chiến', short: 'Y Xá', tier: 'Y_XA', x: W * 0.50, y: H * 0.61, ownerId: null },
      { code: 'BANDIT_1', name: 'Trại Sơn Tặc Hắc Sơn', short: 'Sơn Tặc Hắc Sơn', tier: 'TRAI_SON_TAC', x: W * 0.39, y: H * 0.42, ownerId: CONQUEST_CONSTANTS.BANDIT_FACTION_ID },
      { code: 'BANDIT_2', name: 'Trại Sơn Tặc Lục Lâm', short: 'Sơn Tặc Lục Lâm', tier: 'TRAI_SON_TAC', x: W * 0.61, y: H * 0.42, ownerId: CONQUEST_CONSTANTS.BANDIT_FACTION_ID },
      { code: 'BANDIT_3', name: 'Trại Sơn Tặc Thanh Phong', short: 'Sơn Tặc Thanh Phong', tier: 'TRAI_SON_TAC', x: W * 0.40, y: H * 0.68, ownerId: CONQUEST_CONSTANTS.BANDIT_FACTION_ID },
      { code: 'BANDIT_4', name: 'Trại Sơn Tặc Bạch Ba', short: 'Sơn Tặc Bạch Ba', tier: 'TRAI_SON_TAC', x: W * 0.60, y: H * 0.68, ownerId: CONQUEST_CONSTANTS.BANDIT_FACTION_ID },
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
      wallHp: tierInfo.wallMaxHp || 40,
      wallMaxHp: tierInfo.wallMaxHp || 40,
      wallRegenDelay: 0,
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
    navalDocksCount: owned.filter((n) => n.tier === 'BEN_THUY_QUAN').length,
    forgesCount: owned.filter((n) => n.tier === 'LO_REN').length,
    beaconsCount: owned.filter((n) => n.tier === 'DAI_PHONG_HOA').length,
    medicsCount: owned.filter((n) => n.tier === 'Y_XA').length,
    scoutRangeBonus: owned.some((n) => n.tier === 'DAI_PHONG_HOA') ? 190 : 0,
    boatSpeedBonus: owned.some((n) => n.tier === 'BEN_THUY_QUAN') ? 0.35 : 0,
    woundedRecoveryBonus: owned.some((n) => n.tier === 'Y_XA') ? 0.18 : 0,
    generalHealMult: owned.some((n) => n.tier === 'Y_XA') ? 2.0 : 1.0,
    legacy,
    globalRegenPct: Math.min(1.4, globalRegenPct),
    marchSpeedPct: Math.min(1.35, marchSpeedPct),
    attackBonus: Math.min(0.85, attackBonus),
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
      wallBroken: false,
      nextWallHp: targetNode.wallHp ?? targetNode.wallMaxHp ?? 0,
      wallDamageDealt: 0,
      nextOwnerId: targetNode.ownerId,
      nextTroops,
      reserveAdded: logisticsReserve,
      woundedAdded: 0,
      attackerLosses: 0,
      defenderLosses: 0,
      generalHit: null,
      attGeneralDmg: 0,
      defGeneralDmg: 0,
      evacuated: 0,
    };
  }

  const attMods = attackerFaction ? computeFactionModifiers(attackerFaction, allNodes) : { attackBonus: 0 };
  const defMods = defenderFaction ? computeFactionModifiers(defenderFaction, allNodes) : { defenseBonus: 0 };
  const trait = CONQUEST_NODE_TRAITS[targetNode.trait];
  const tier = CITY_TIER_RULES[targetNode.tier];
  const defStationed = defenderFaction
    ? (defenderFaction.generals || []).filter((g) => g.stationedCode === targetNode.code && g.status === 'SAN_SANG' && !g.marchingConvoyId && !g.recovering && (g.hp ?? 1) > 0)
    : [];
  const attGenProf = convoy.general?.role ? GENERAL_GARRISON_BUFFS[convoy.general.role] : null;

  let defGenBonus = 0;
  let wallDamageReduction = 0;
  let defEnemyAtkDebuff = 0;
  let woundedShare = CONQUEST_CONSTANTS.WOUNDED_RECOVERY_SHARE;
  let hasHauUng = false;
  for (const g of defStationed) {
    const gb = GENERAL_GARRISON_BUFFS[g.role];
    if (gb) {
      defGenBonus += gb.defenseBonus;
      wallDamageReduction += Number(gb.wallDamageReduction || 0);
      defEnemyAtkDebuff += Number(gb.enemyAttackDebuff || 0);
      woundedShare = Math.max(woundedShare, gb.woundedShare);
    }
    if (g.role === 'HAU_UNG') hasHauUng = true;
  }

  const attWallSiegeBonus = Number(attGenProf?.siegeWallBonus || 0);
  const attPenetration = Number(attGenProf?.enemyDefenseDebuff || 0);
  const attackMult = Math.max(0.55, (1 + Number(attMods.attackBonus || 0) + Number(convoy.attackBonus || 0)) * (1 - Math.min(0.32, defEnemyAtkDebuff)));
  const defenseMult = Math.max(0.75, (1 + Number(defMods.defenseBonus || 0) + Number(trait?.defenseBonus || 0) + Number(tier?.defenseBonus || 0) + defGenBonus) * (1 - Math.min(0.28, attPenetration)));

  const effAttack = incoming * attackMult;
  const curWallHp = Math.max(0, Number(targetNode.wallHp || 0));
  const maxWallHp = Math.max(1, Number(targetNode.wallMaxHp || tier?.wallMaxHp || 55));

  // TẦNG 1: PHÁ MÁU TƯỜNG THÀNH TRƯỚC! Chưa vỡ tường thì quân thủ bên trong được bảo vệ!
  let nextWallHp = curWallHp;
  let wallBroken = false;
  let wallDamageDealt = 0;
  let effAttackAfterWall = effAttack;

  if (curWallHp > 0) {
    const wallPower = effAttack * (1 + attWallSiegeBonus) * (1 - Math.min(0.35, wallDamageReduction));
    if (wallPower < curWallHp) {
      nextWallHp = Math.max(0, Math.round(curWallHp - wallPower));
      wallDamageDealt = Math.round(wallPower);
      const attGeneralDmg = attGenProf ? Math.max(14, Math.round(28 * (1 - (wallPower / Math.max(1, curWallHp)) * 0.35))) : 0;
      const defGeneralDmg = defStationed.length ? Math.max(4, Math.round(wallDamageDealt * 0.12)) : 0;
      return {
        action: 'WALL_HELD',
        captured: false,
        wallBroken: false,
        nextWallHp,
        wallDamageDealt,
        nextOwnerId: targetNode.ownerId,
        nextTroops: Math.round(targetNode.troops),
        reserveAdded: 0,
        woundedAdded: 0,
        attackerLosses: incoming,
        defenderLosses: 0,
        generalHit: null,
        attGeneralDmg,
        defGeneralDmg,
        evacuated: 0,
      };
    }
    // TƯỜNG VỠ! Phần lực công còn dư lao vào giao chiến trực diện với quân thủ!
    wallBroken = true;
    wallDamageDealt = Math.round(curWallHp);
    nextWallHp = 0;
    const leftoverRatio = Math.max(0.1, (wallPower - curWallHp) / Math.max(1, wallPower));
    effAttackAfterWall = effAttack * leftoverRatio;
  }

  // TẦNG 2: GIAO CHIẾN TRỰC DIỆN VỚI QUÂN THỦ TRONG THÀNH (KHI TƯỜNG ĐÃ VỠ!)
  const effDefense = Math.max(0, Number(targetNode.troops || 0)) * defenseMult;

  if (effAttackAfterWall > effDefense) {
    const remainingAttack = Math.max(1, Math.round((effAttackAfterWall - effDefense) / attackMult));
    const defenderLosses = Math.round(targetNode.troops);
    const attackerLosses = Math.max(0, incoming - remainingAttack);
    // Thành chiếm được bắt đầu ở trạng thái tường vỡ 15% rồi từ từ hồi phục lên maxWallHp!
    const capturedWallHp = Math.max(5, Math.round(maxWallHp * 0.15));
    const attGeneralDmg = attGenProf ? Math.max(10, Math.round(16 + (defenderLosses / Math.max(1, incoming)) * 22)) : 0;
    const defGeneralDmg = defStationed.length ? Math.max(38, Math.round(52 + Math.min(40, effAttackAfterWall * 0.35))) : 0;
    return {
      action: 'CAPTURE',
      captured: true,
      wallBroken,
      nextWallHp: capturedWallHp,
      wallDamageDealt,
      nextOwnerId: convoy.ownerId,
      nextTroops: remainingAttack,
      reserveAdded: 0,
      woundedAdded: Math.round(attackerLosses * CONQUEST_CONSTANTS.WOUNDED_RECOVERY_SHARE),
      attackerLosses,
      defenderLosses,
      generalHit: defStationed[0]?.role || null,
      attGeneralDmg,
      defGeneralDmg,
      evacuated: hasHauUng ? Math.floor(defenderLosses * 0.4) : 0,
    };
  }

  const remainingDef = Math.max(0, Math.round((effDefense - effAttackAfterWall) / defenseMult));
  const defenderLosses = Math.max(0, Math.round(targetNode.troops) - remainingDef);
  const attGeneralDmg = attGenProf ? Math.max(26, Math.round(40 + Math.min(35, effDefense * 0.28))) : 0;
  const defGeneralDmg = defStationed.length ? Math.max(10, Math.round(14 + (defenderLosses / Math.max(1, targetNode.troops || 1)) * 30)) : 0;
  return {
    action: 'REPELLED',
    captured: false,
    wallBroken,
    nextWallHp,
    wallDamageDealt,
    nextOwnerId: targetNode.ownerId,
    nextTroops: remainingDef,
    reserveAdded: 0,
    woundedAdded: Math.round(defenderLosses * woundedShare),
    attackerLosses: incoming,
    defenderLosses,
    generalHit: null,
    attGeneralDmg,
    defGeneralDmg,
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

      const sendRatio = src.troops > (dst.troops + (dst.wallHp || 0) * 0.65) * 1.6 ? 0.6 : 0.8;
      const troopsToSend = Math.floor(src.troops * sendRatio);
      const effectiveTarget = dst.troops + (dst.wallHp || 0) * 0.65;
      if (troopsToSend <= effectiveTarget * (dst.ownerId && dst.ownerId !== CONQUEST_CONSTANTS.BANDIT_FACTION_ID ? 1.08 : 0.95)) continue;

      let score = (troopsToSend - effectiveTarget) * 1.05;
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

// ============================================================================
// HỆ THỐNG LỊCH 4 MÙA (NĂM 1, 2, 3...), 8 THỜI TIẾT ĐA DẠNG, SÔNG ĐỔI DÒNG & BIỂN ĐẢO THỦY CHIẾN!
// ============================================================================

export const BATTLE_CALENDAR_CONSTANTS = Object.freeze({
  SECONDS_PER_SEASON: 35, // 1 Mùa = 35s · 1 Năm (4 Mùa) = 140s · Chạy liên tiếp Năm 1 -> Năm 2 -> Năm 3...
  SEASONS_PER_YEAR: 4,
});

export const BATTLE_SEASONS = Object.freeze([
  {
    idx: 0,
    code: 'XUAN',
    name: 'Mùa Xuân',
    short: 'Xuân',
    icon: '🌸',
    color: '#ffb7d5',
    regenMult: 1.15,
    attackMult: 1.0,
    defenseMult: 1.0,
    marchSpeedMult: 1.04,
    summary: 'Vạn vật sinh sôi: hồi quân +15%, hành quân +4%, dễ có Mưa Phùn & Sương Mù.',
    weatherPool: ['QUANG_DANG', 'MUA_PHUN', 'SUONG_MU', 'NUOC_RONG'],
  },
  {
    idx: 1,
    code: 'HA',
    name: 'Mùa Hạ',
    short: 'Hạ',
    icon: '☀️',
    color: '#ffcf66',
    regenMult: 1.02,
    attackMult: 1.12,
    defenseMult: 0.96,
    marchSpeedMult: 1.0,
    summary: 'Hè rực lửa & mưa lũ: sức công +12%, dễ gặp Nước Lớn / Lũ Dâng & Gió Đông Hỏa Phong!',
    weatherPool: ['QUANG_DANG', 'NUOC_LEN', 'GIO_DONG', 'MUA_PHUN', 'BAO_CAT'],
  },
  {
    idx: 2,
    code: 'THU',
    name: 'Mùa Thu',
    short: 'Thu',
    icon: '🍂',
    color: '#f2a452',
    regenMult: 1.12,
    attackMult: 1.05,
    defenseMult: 1.0,
    marchSpeedMult: 1.12,
    summary: 'Thu cao khí sảng, mùa gặt no đủ: hành quân +12%, hồi quân +12%, dễ gặp Gió Đông & Bão Cát!',
    weatherPool: ['QUANG_DANG', 'GIO_DONG', 'NUOC_RONG', 'BAO_CAT', 'SUONG_MU'],
  },
  {
    idx: 3,
    code: 'DONG',
    name: 'Mùa Đông',
    short: 'Đông',
    icon: '❄️',
    color: '#a8dcff',
    regenMult: 0.84,
    attackMult: 0.96,
    defenseMult: 1.12,
    marchSpeedMult: 0.9,
    summary: 'Hàn khí buốt giá: thủ thành +12%, hồi quân -16%, hành quân -10%, hay có Bão Tuyết & Sương Mù!',
    weatherPool: ['BAO_TUYET', 'SUONG_MU', 'NUOC_RONG', 'QUANG_DANG'],
  },
]);

export function computeBattleCalendar(elapsedSeconds = 0) {
  const sec = Math.max(0, Number(elapsedSeconds || 0));
  const totalSeasons = Math.floor(sec / BATTLE_CALENDAR_CONSTANTS.SECONDS_PER_SEASON);
  const year = Math.floor(totalSeasons / 4) + 1;
  const seasonIdx = totalSeasons % 4;
  const season = BATTLE_SEASONS[seasonIdx];
  const seasonProgress = (sec % BATTLE_CALENDAR_CONSTANTS.SECONDS_PER_SEASON) / BATTLE_CALENDAR_CONSTANTS.SECONDS_PER_SEASON;
  const monthInSeason = Math.min(3, Math.floor(seasonProgress * 3) + 1);
  const monthOfYear = seasonIdx * 3 + monthInSeason;
  const seasonSecondsLeft = Math.ceil(BATTLE_CALENDAR_CONSTANTS.SECONDS_PER_SEASON - (sec % BATTLE_CALENDAR_CONSTANTS.SECONDS_PER_SEASON));
  return {
    year,
    seasonIdx,
    season,
    monthInSeason,
    monthOfYear,
    seasonSecondsLeft,
    label: `Năm ${year} · ${season.icon} ${season.short} (Th.${monthOfYear})`,
    shortLabel: `N${year}·${season.icon}${season.short}`,
  };
}

// 8 Loại Thời Tiết Đa Dạng Tam Quốc (kết hợp thủy triều Nước Lớn / Nước Ròng, Sương Mù, Mưa Phùn, Bão Tuyết, Bão Cát, Gió Đông!)
export const CONQUEST_WEATHER_EVENTS = Object.freeze({
  QUANG_DANG: {
    code: 'QUANG_DANG',
    name: 'Quang Đãng',
    icon: '☀️',
    color: '#ffe699',
    durationSec: 20,
    marchSpeedMult: 1.0,
    riverSpeedMult: 0.78,
    mountainSpeedMult: 0.85,
    regenMult: 1.0,
    scoutRadius: 275,
    cannonDmgMult: 1.0,
    riverWidthScale: 1.0,
    windX: 0,
    summary: 'Trời quang mây tạnh · Hành quân & trinh sát ổn định (thuyền qua sông chậm 22%).',
  },
  NUOC_LEN: {
    code: 'NUOC_LEN',
    name: 'Nước Lớn · Lũ Dâng',
    icon: '🌊',
    color: '#5ed6ff',
    durationSec: 17,
    marchSpeedMult: 0.94,
    riverSpeedMult: 0.56,
    mountainSpeedMult: 0.84,
    regenMult: 0.95,
    scoutRadius: 245,
    cannonDmgMult: 0.9,
    riverWidthScale: 1.52, // Sông phình rộng to!
    windX: 0,
    summary: 'Triều cường & lũ lớn: sông mở rộng +52%, chảy xiết (-44% tốc vượt sông) — dễ bị phục kích bên bờ kia!',
  },
  NUOC_RONG: {
    code: 'NUOC_RONG',
    name: 'Nước Ròng · Sông Cạn',
    icon: '🏖️',
    color: '#f2d085',
    durationSec: 16,
    marchSpeedMult: 1.02,
    riverSpeedMult: 1.06, // Sông cạn lộ bãi bồi -> vượt sông nhanh hơn!
    mountainSpeedMult: 0.86,
    regenMult: 1.0,
    scoutRadius: 285,
    cannonDmgMult: 1.0,
    riverWidthScale: 0.58, // Sông thu nhỏ cạn dòng!
    windX: 0,
    summary: 'Nước ròng lộ bãi cát nông: sông thu hẹp còn 58%, quân vượt sông nhanh +6% — thời cơ vượt giang tổng công!',
  },
  MUA_PHUN: {
    code: 'MUA_PHUN',
    name: 'Mưa Phùn · Đường Lầy',
    icon: '🌧️',
    color: '#88c9f2',
    durationSec: 16,
    marchSpeedMult: 0.84,
    riverSpeedMult: 0.74,
    mountainSpeedMult: 0.74,
    regenMult: 1.04,
    scoutRadius: 220,
    cannonDmgMult: 0.82,
    riverWidthScale: 1.15,
    windX: -0.2,
    summary: 'Mưa dầm đường trơn lầy (-16% tốc bộ binh), thuốc súng ẩm (-18% sát thương pháo).',
  },
  SUONG_MU: {
    code: 'SUONG_MU',
    name: 'Sương Mù Dày Đặc',
    icon: '🌫️',
    color: '#d4e2ed',
    durationSec: 16,
    marchSpeedMult: 0.92,
    riverSpeedMult: 0.72,
    mountainSpeedMult: 0.8,
    regenMult: 1.0,
    scoutRadius: 145, // Giảm mạnh tầm trinh sát!
    cannonDmgMult: 0.86,
    riverWidthScale: 1.0,
    windX: 0,
    summary: 'Sương mù phủ kín chiến trường (tầm nhìn chỉ còn 145px) — thiên đường giấu Phục Binh & đánh úp!',
  },
  BAO_TUYET: {
    code: 'BAO_TUYET',
    name: 'Bão Tuyết',
    icon: '❄️',
    color: '#c9ecff',
    durationSec: 16,
    marchSpeedMult: 0.72,
    riverSpeedMult: 0.86,
    mountainSpeedMult: 0.68,
    regenMult: 0.85,
    scoutRadius: 210,
    cannonDmgMult: 0.88,
    riverWidthScale: 0.92,
    windX: -0.6,
    summary: 'Bão tuyết phủ kín: hành quân chậm -28%, đèo núi đóng băng -32%, hồi lính -15% — ưu thế phòng thủ!',
  },
  BAO_CAT: {
    code: 'BAO_CAT',
    name: 'Bão Cát Mù Mịt',
    icon: '🏜️',
    color: '#f5c26b',
    durationSec: 15,
    marchSpeedMult: 0.84,
    riverSpeedMult: 0.76,
    mountainSpeedMult: 0.8,
    regenMult: 0.92,
    scoutRadius: 165,
    cannonDmgMult: 0.78,
    riverWidthScale: 0.88,
    windX: 1.0,
    summary: 'Bão cát giảm mạnh tầm trinh sát (165px) & giảm -22% sát thương pháo — dễ giấu quân Mai Phục!',
  },
  GIO_DONG: {
    code: 'GIO_DONG',
    name: 'Gió Đông · Hỏa Phong',
    icon: '🔥',
    color: '#9ef5c8',
    durationSec: 15,
    marchSpeedMult: 1.05,
    riverSpeedMult: 0.88,
    mountainSpeedMult: 0.86,
    regenMult: 1.04,
    scoutRadius: 285,
    cannonDmgMult: 1.2,
    riverWidthScale: 1.04,
    windX: 1.15,
    summary: 'Gió Đông Xích Bích: đi xuôi Tây→Đông +22% tốc, ngược gió -14%, pháo & hỏa công +20% uy lực!',
  },
  // Giữ alias tương thích cũ cho THUAN_PHONG nếu còn snapshot cũ
  THUAN_PHONG: {
    code: 'GIO_DONG',
    name: 'Gió Đông · Hỏa Phong',
    icon: '🔥',
    color: '#9ef5c8',
    durationSec: 15,
    marchSpeedMult: 1.05,
    riverSpeedMult: 0.88,
    mountainSpeedMult: 0.86,
    regenMult: 1.04,
    scoutRadius: 285,
    cannonDmgMult: 1.2,
    riverWidthScale: 1.04,
    windX: 1.15,
    summary: 'Gió Đông Xích Bích: đi xuôi Tây→Đông +22% tốc, ngược gió -14%, pháo & hỏa công +20% uy lực!',
  },
});

export function rollNextWeather(prevCode = 'QUANG_DANG', biomeId = '', seasonCode = 'XUAN') {
  const seasonObj = BATTLE_SEASONS.find((s) => s.code === seasonCode) || BATTLE_SEASONS[0];
  const basePool = [...(seasonObj.weatherPool || ['QUANG_DANG', 'NUOC_LEN', 'SUONG_MU'])];
  if (biomeId === 'GIANG_NAM' || biomeId === 'NAM_MAN') basePool.push('NUOC_LEN', 'MUA_PHUN', 'GIO_DONG');
  else if (biomeId === 'TAY_BAC' || biomeId === 'BAC_CUONG') basePool.push('BAO_TUYET', 'BAO_CAT');
  else if (biomeId === 'TAY_THUC') basePool.push('SUONG_MU', 'NUOC_LEN');

  const candidates = basePool.filter((c) => c !== prevCode);
  const picked = candidates[Math.floor(Math.random() * candidates.length)] || 'QUANG_DANG';
  return CONQUEST_WEATHER_EVENTS[picked] || CONQUEST_WEATHER_EVENTS.QUANG_DANG;
}

// Hồ sơ địa lý Bờ Biển & Hải Đảo theo đúng bản đồ Tam Quốc thực tế!
export const COASTAL_REGION_PROFILES = Object.freeze({
  GIAO_CHAU: { coastal: true, islandHeavy: true, seaName: 'Biển Đông · Vịnh Giao Chỉ', seaRatio: 0.36 },
  LAM_AP: { coastal: true, islandHeavy: true, seaName: 'Biển Nam Hải · Đảo Lâm Ấp', seaRatio: 0.38 },
  DUONG_CHAU: { coastal: true, islandHeavy: true, seaName: 'Đông Hải · Giang Đông', seaRatio: 0.34 },
  THANH_CHAU: { coastal: true, islandHeavy: true, seaName: 'Vịnh Bột Hải · Bán Đảo Sơn Đông', seaRatio: 0.32 },
  TU_CHAU: { coastal: true, islandHeavy: false, seaName: 'Hoàng Hải · Bờ Đông Từ Châu', seaRatio: 0.24 },
  U_CHAU: { coastal: true, islandHeavy: false, seaName: 'Vịnh Liêu Đông', seaRatio: 0.22 },
  KY_CHAU: { coastal: true, islandHeavy: false, seaName: 'Bờ Biển Bột Hải', seaRatio: 0.2 },
});

export function resolveMaritimeProfile(regionCodes = []) {
  let coastal = false;
  let islandHeavy = false;
  let seaRatio = 0;
  let seaName = '';
  for (const code of regionCodes || []) {
    const p = COASTAL_REGION_PROFILES[code];
    if (!p) continue;
    coastal = true;
    if (p.islandHeavy) islandHeavy = true;
    if (p.seaRatio > seaRatio) {
      seaRatio = p.seaRatio;
      seaName = p.seaName;
    }
  }
  return { coastal, islandHeavy, seaRatio, seaName };
}

/**
 * Sinh Sông Đổi Dòng Chảy + Bờ Biển & Hải Đảo (nếu có vùng sát biển/đảo!) + Dãy Núi Hiểm Yếu!
 */
export function buildTacticalTerrainFeatures(W, H, biome, nodes = [], regionCodes = []) {
  const seed = String(biome?.id || 'TRUNG_NGUYEN').split('').reduce((s, ch) => s + ch.charCodeAt(0) * 19, 101);
  const maritime = resolveMaritimeProfile(regionCodes);

  // 1. Sông chắn ngang chia cắt trung tuyến (lưu cấu trúc gốc để ĐỔI DÒNG CHẢY theo riverShiftPhase!)
  const riverBaseX = W * (maritime.islandHeavy ? 0.44 : 0.48 + ((seed % 7) - 3) * 0.014);
  const amp = 145 + (seed % 4) * 24;
  const riverWidth = biome?.id === 'GIANG_NAM' || maritime.islandHeavy ? 96 : biome?.id === 'TAY_BAC' ? 70 : 82;
  const river = {
    baseX: Math.round(riverBaseX),
    amp,
    seedPhase: seed % 5,
    baseWidth: riverWidth,
    name: biome?.id === 'GIANG_NAM' ? 'Trường Giang' : maritime.coastal ? 'Cửa Biển Đại Giang' : 'Hoàng Hà Chi Lưu',
    points: [],
  };
  river.points = computeShiftedRiverPoints(river, W, H, 0);

  // 2. Bờ Biển & Quần Đảo Thủy Chiến nếu có vùng sát biển/ngoài đảo!
  let sea = null;
  if (maritime.coastal) {
    const coastStartX = Math.round(W * (1 - maritime.seaRatio));
    const coastPoints = [];
    for (let i = 0; i <= 12; i += 1) {
      const t = i / 12;
      const y = -30 + t * (H + 60);
      const x = coastStartX + Math.sin(t * Math.PI * 2.4 + seed) * 95 - (t > 0.72 ? (t - 0.72) * 420 : 0);
      coastPoints.push({ x: Math.round(x), y: Math.round(y) });
    }
    // Các thành nằm trong vùng biển tự động được dựng thành 🏝️ ĐẢO GIỮA BIỂN (đánh với chúng = 100% THỦY CHIẾN!)
    const islands = [];
    for (const n of nodes || []) {
      const coastXAtY = coastStartX + Math.sin((n.y / H) * Math.PI * 2.4 + seed) * 95 - (n.y / H > 0.72 ? (n.y / H - 0.72) * 420 : 0);
      if (n.x >= coastXAtY - 40 || (maritime.islandHeavy && n.y >= H * 0.74 && n.x >= W * 0.56)) {
        islands.push({ code: n.code, x: Math.round(n.x), y: Math.round(n.y), r: (CITY_TIER_RULES[n.tier]?.radius || 46) + 52 });
      }
    }
    sea = {
      name: maritime.seaName,
      islandHeavy: maritime.islandHeavy,
      coastStartX,
      coastPoints,
      islands,
    };
  }

  // 3. 3 Cụm Núi Hiểm Yếu / Đèo Cao
  const candidateCenters = [
    { x: W * 0.30, y: H * 0.25, r: 120 },
    { x: W * 0.68, y: H * 0.74, r: 122 },
    { x: W * 0.49, y: H * 0.18, r: 106 },
    { x: W * 0.49, y: H * 0.83, r: 110 },
  ];
  const mountains = [];
  for (let i = 0; i < candidateCenters.length && mountains.length < (maritime.islandHeavy ? 2 : 3); i += 1) {
    const c = candidateCenters[(i + seed) % candidateCenters.length];
    let mx = c.x;
    let my = c.y;
    for (let tries = 0; tries < 5; tries += 1) {
      const clash = nodes.find((n) => Math.hypot(n.x - mx, n.y - my) < 122);
      if (!clash) break;
      mx += (mx < W * 0.5 ? -55 : 55);
      my += (my < H * 0.5 ? 45 : -45);
    }
    mountains.push({
      x: Math.round(Math.max(180, Math.min(W - 180, mx))),
      y: Math.round(Math.max(150, Math.min(H - 150, my))),
      r: c.r,
      name: i === 0 ? 'Đèo Hổ Cứ' : i === 1 ? 'Núi Kỳ Sơn' : 'Ải Kiếm Các',
    });
  }

  return { river, sea, mountains, maritime };
}

/**
 * Tính tọa độ dòng sông theo pha Đổi Dòng Chảy (`shiftPhase`) — mỗi khi đổi dòng, lòng sông uốn lượn dịch chuyển mềm mại!
 */
export function computeShiftedRiverPoints(river, W = 3200, H = 1800, shiftPhase = 0) {
  const pts = [];
  const baseX = river.baseX ?? W * 0.48;
  const amp = river.amp ?? 150;
  const seedPhase = river.seedPhase ?? 0;
  const lateralShift = Math.sin(shiftPhase * 1.15) * 115;
  for (let i = 0; i <= 14; i += 1) {
    const t = i / 14;
    const y = -40 + t * (H + 80);
    const x = baseX + lateralShift + Math.sin(t * Math.PI * 2.1 + seedPhase + shiftPhase) * amp;
    pts.push({ x: Math.round(x), y: Math.round(y) });
  }
  return pts;
}

export function isPointInSea(x, y, sea) {
  if (!sea || !sea.coastPoints?.length) return false;
  // Nếu nằm trên đất đảo quanh thành -> không tính là đang dưới nước
  for (let i = 0; i < (sea.islands || []).length; i += 1) {
    const isl = sea.islands[i];
    if (Math.hypot(x - isl.x, y - isl.y) <= isl.r * 0.72) return false;
  }
  // Nội suy đường bờ biển tại tọa độ y
  const pts = sea.coastPoints;
  for (let i = 0; i < pts.length - 1; i += 1) {
    const a = pts[i];
    const b = pts[i + 1];
    if ((y >= a.y && y <= b.y) || i === pts.length - 2) {
      const t = Math.max(0, Math.min(1, (y - a.y) / Math.max(1, b.y - a.y)));
      const coastX = a.x + (b.x - a.x) * t;
      return x >= coastX;
    }
  }
  return false;
}

export function distancePointToPolyline(px, py, pts) {
  let minDist = Infinity;
  for (let i = 0; i < pts.length - 1; i += 1) {
    const a = pts[i];
    const b = pts[i + 1];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len2 = dx * dx + dy * dy || 1;
    const t = Math.max(0, Math.min(1, ((px - a.x) * dx + (py - a.y) * dy) / len2));
    const d = Math.hypot(px - (a.x + dx * t), py - (a.y + dy * t));
    if (d < minDist) minDist = d;
  }
  return minDist;
}

/**
 * Tính hiệu ứng địa hình + Thủy Triều Nước Lớn/Ròng + Bờ Biển/Thủy Chiến + Mùa + Thời Tiết Động tại (x, y)!
 */
export function computePointTerrainEffect(
  x,
  y,
  dirX,
  terrainFeatures,
  weather = CONQUEST_WEATHER_EVENTS.QUANG_DANG,
  { elapsed = 0, season = null, hasNavalDock = false } = {}
) {
  const w = weather || CONQUEST_WEATHER_EVENTS.QUANG_DANG;
  const seasonSpeed = season?.marchSpeedMult ?? 1.0;
  let speedMult = (w.marchSpeedMult ?? 1.0) * seasonSpeed;
  let onRiver = false;
  let onSea = false;
  let onMountain = false;

  // Thủy triều tự nhiên Nước Lớn ↔ Nước Ròng (chu kỳ 48s) kết hợp thời tiết!
  const naturalTide = 1 + Math.sin(elapsed * 0.13) * 0.22;
  const tideWidthScale = Math.max(0.52, Math.min(1.65, (w.riverWidthScale || 1) * naturalTide));

  if (terrainFeatures?.river?.points?.length) {
    const effHalfW = ((terrainFeatures.river.baseWidth || 82) * tideWidthScale) * 0.56;
    if (distancePointToPolyline(x, y, terrainFeatures.river.points) <= effHalfW) {
      onRiver = true;
      const riverMult = hasNavalDock ? Math.max(0.95, (w.riverSpeedMult ?? 0.78) + 0.35) : (w.riverSpeedMult ?? 0.78);
      speedMult *= riverMult;
    }
  }
  if (terrainFeatures?.sea && isPointInSea(x, y, terrainFeatures.sea)) {
    onSea = true;
    const seaMult = hasNavalDock ? 1.18 : (w.code === 'NUOC_LEN' ? 0.66 : 0.84);
    speedMult *= seaMult;
  }
  if (!onSea && terrainFeatures?.mountains?.length) {
    for (let i = 0; i < terrainFeatures.mountains.length; i += 1) {
      const m = terrainFeatures.mountains[i];
      if (Math.hypot(x - m.x, y - m.y) <= m.r * 1.05) {
        onMountain = true;
        speedMult *= (w.mountainSpeedMult ?? 0.85);
        break;
      }
    }
  }
  if ((w.code === 'GIO_DONG' || w.code === 'THUAN_PHONG') && Math.abs(dirX) > 0.15) {
    speedMult *= dirX > 0 ? 1.22 : 0.86;
  }
  const onWater = onRiver || onSea;
  return {
    speedMult: Math.max(0.32, Math.min(1.6, speedMult)),
    onRiver,
    onSea,
    onWater,
    onMountain,
    tideWidthScale,
  };
}

// === SƯƠNG MÙ CHIẾN TRANH (FOG OF WAR) & QUY LUẬT THÁM BÁO CÔNG BẰNG ===
export const FOG_OF_WAR_RULES = Object.freeze({
  BASE_SCOUT_RADIUS: 275,
  SCOUT_MEMORY_SEC: 8, // Giữ thông tin thành địch 8s sau khi quân trinh sát đi qua hoặc công thành
  OVERWHELM_RATIO: 1.5, // Nếu quân địch > 1.5x quân ta kề cạnh (cao hơn ta 1 nửa!) -> Thám báo khẩn cấp lộ tin!
  OVERWHELM_MIN_TROOPS: 24,
  OVERWHELM_REVEAL_SEC: 7, // Lộ rõ trong 7 giây vàng để người chơi ghi nhớ & điều binh
  OVERWHELM_COOLDOWN_SEC: 18, // Sau khi ẩn đi phải chờ 18s mới kích hoạt thám báo áp đảo lại
});

export function evaluateNodeVisibility({
  node,
  viewerFactionId,
  factionById = {},
  nodes = [],
  convoys = [],
  ambushes = [],
  adjacency = new Map(),
  intelMemory = {},
  elapsed = 0,
  weather = CONQUEST_WEATHER_EVENTS.QUANG_DANG,
}) {
  if (!node) return { visible: false, reason: 'NONE', remainingSec: 0 };
  if (!viewerFactionId) return { visible: true, reason: 'SPECTATOR', remainingSec: 0 };

  const viewerF = factionById[viewerFactionId];
  const isAlly = (oid) => {
    if (!oid) return false;
    if (oid === viewerFactionId) return true;
    return Boolean(viewerF && factionById[oid] && areAlliedFactions(viewerF, factionById[oid]));
  };

  if (isAlly(node.ownerId)) {
    return { visible: true, reason: 'ALLY', remainingSec: 0 };
  }

  const scoutR = weather?.scoutRadius || FOG_OF_WAR_RULES.BASE_SCOUT_RADIUS;
  const memKey = `${viewerFactionId}::${node.code}`;
  let mem = intelMemory[memKey];
  if (!mem) {
    mem = { revealUntil: 0, reason: '', overwhelmCdUntil: 0 };
    intelMemory[memKey] = mem;
  }

  // 1. Đoàn quân phe ta/đồng minh đi gần thành hoặc đang công thành -> soi rõ & gia hạn bộ nhớ tình báo 8s!
  const nearbyFriendly = convoys.some(
    (c) => !c.isBandit && isAlly(c.ownerId) && (c.toCode === node.code || Math.hypot(c.x - node.x, c.y - node.y) <= scoutR)
  );
  if (nearbyFriendly) {
    mem.revealUntil = Math.max(mem.revealUntil, elapsed + FOG_OF_WAR_RULES.SCOUT_MEMORY_SEC);
    mem.reason = 'SCOUT';
    return { visible: true, reason: 'SCOUT', remainingSec: Math.ceil(mem.revealUntil - elapsed) };
  }

  // 2. Đạo quân Mai Phục phe ta ẩn trên tuyến đường nối trực tiếp thành này -> tiền trạm trinh sát!
  const ambushScout = ambushes.some(
    (am) => isAlly(am.ownerId) && am.status === 'HIDDEN' && (am.aCode === node.code || am.bCode === node.code)
  );
  if (ambushScout) {
    mem.revealUntil = Math.max(mem.revealUntil, elapsed + 4);
    mem.reason = 'AMBUSH_SCOUT';
    return { visible: true, reason: 'AMBUSH_SCOUT', remainingSec: 0 };
  }

  // 3. Ký ức tình báo đang còn hiệu lực (từ công thành / đi ngang / thám báo khẩn cấp)
  if (mem.revealUntil > elapsed) {
    return { visible: true, reason: mem.reason || 'INTEL', remainingSec: Math.ceil(mem.revealUntil - elapsed) };
  }

  // 4. Quy luật Thám Báo Khẩn Cấp: Thành địch giáp biên có quân số CAO HƠN TA ÍT NHẤT 1 NỬA (>= 1.5x) & >= 24 quân!
  if (elapsed >= (mem.overwhelmCdUntil || 0) && Math.floor(node.troops || 0) >= FOG_OF_WAR_RULES.OVERWHELM_MIN_TROOPS) {
    const neighborCodes = Array.from(adjacency.get(node.code) || []);
    const myBorderCities = neighborCodes
      .map((c) => nodes.find((n) => n.code === c))
      .filter((n) => n && isAlly(n.ownerId));
    if (myBorderCities.length > 0) {
      const weakestAllyTroops = Math.max(1, Math.min(...myBorderCities.map((n) => Math.floor(n.troops || 1))));
      if (Math.floor(node.troops) >= weakestAllyTroops * FOG_OF_WAR_RULES.OVERWHELM_RATIO) {
        mem.revealUntil = elapsed + FOG_OF_WAR_RULES.OVERWHELM_REVEAL_SEC;
        mem.overwhelmCdUntil = elapsed + FOG_OF_WAR_RULES.OVERWHELM_REVEAL_SEC + FOG_OF_WAR_RULES.OVERWHELM_COOLDOWN_SEC;
        mem.reason = 'OVERWHELM_INTEL';
        return {
          visible: true,
          reason: 'OVERWHELM_INTEL',
          remainingSec: FOG_OF_WAR_RULES.OVERWHELM_REVEAL_SEC,
          justTriggered: true,
        };
      }
    }
  }

  return { visible: false, reason: 'FOG', remainingSec: 0 };
}

// === TÍNH NĂNG MAI PHỤC DỌC ĐƯỜNG (ROADSIDE AMBUSH SQUAD) ===
export const AMBUSH_RULES = Object.freeze({
  MAX_PER_FACTION: 3,
  MIN_TROOPS: 10,
  STRIKE_RANGE: 265, // Tầm phát hiện & tập kích đoàn địch đi ngang
  STRIKE_ATTACK_BONUS: 0.35, // +35% sát thương Tập Kích bất ngờ!
  SORTIE_SPEED_MULT: 1.28, // +28% tốc độ xung phong khi xuất kích đánh úp thành rỗng / chặn đường lui!
  DURATION_SEC: 120,
});

export function canDeployAmbushSquad({ fromNode, toNode, factionId, adjacency, existingAmbushes = 0, ratio = 0.5 }) {
  if (!fromNode || fromNode.ownerId !== factionId) {
    return { ok: false, reason: 'Hãy chọn thành phe mình trước để cử quân mai phục!' };
  }
  if (!toNode || fromNode.code === toNode.code) {
    return { ok: false, reason: 'Hãy chọn 1 tuyến đường / thành nối liền để đặt điểm mai phục!' };
  }
  if (!adjacency?.get(fromNode.code)?.has(toNode.code)) {
    return { ok: false, reason: 'Chỉ đặt quân mai phục trên tuyến quan đạo nối liền!' };
  }
  if (existingAmbushes >= AMBUSH_RULES.MAX_PER_FACTION) {
    return { ok: false, reason: `Tối đa ${AMBUSH_RULES.MAX_PER_FACTION} đạo quân mai phục cùng lúc!` };
  }
  const available = Math.floor(fromNode.troops || 0);
  const sendCount = Math.min(available - 1, Math.max(AMBUSH_RULES.MIN_TROOPS, Math.floor(available * ratio)));
  if (available < AMBUSH_RULES.MIN_TROOPS + 1 || sendCount < AMBUSH_RULES.MIN_TROOPS) {
    return { ok: false, reason: `Cần ít nhất ${AMBUSH_RULES.MIN_TROOPS + 1} quân tại thành để cử đội mai phục!` };
  }
  return { ok: true, sendCount };
}
