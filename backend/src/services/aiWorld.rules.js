// Xác suất được xét trên từng thành đủ quân, lương, tướng và có quan đạo hợp pháp.
// Mức nền đủ cao để thế giới có chiến sự thường xuyên, nhưng vẫn giữ khác biệt tính cách AI.
const WAR_CHANCE = { CAN_TRONG: .28, NHAN_DUC: .2, THAM_VONG: .74, THUC_DUNG: .48, CHIEN_LUOC: .64, THUONG_GIA: .28, HOC_GIA: .24, DOC_DOAN: .7 };
const EXPEDITION_RATIO = { CAN_TRONG: .28, NHAN_DUC: .24, THAM_VONG: .48, THUC_DUNG: .38, CHIEN_LUOC: .43, THUONG_GIA: .28, HOC_GIA: .27, DOC_DOAN: .46 };

export function regionPair(a, b) { return [String(a), String(b)].sort().join('::'); }
// Giữ export cũ để các gói tích hợp chưa nâng cấp không vỡ import; giá trị nay là cặp mã vùng.
export const factionPair = regionPair;

export function alliancePairs(relations = []) {
  return new Set(relations.filter((row) => row.quanHe === 'DONG_MINH').map((row) => regionPair(row.vungNguon, row.vungDich)));
}

export function isExplicitAlly(a, b, alliances) {
  return Boolean(a && b && alliances.has(regionPair(a, b)));
}

export function canAttackTarget(attacker, target, { alliances = new Set(), occupied = new Map() } = {}) {
  if (!attacker || !target || attacker.id === target.id) return false;
  const attackerRegion = attacker.vungKiemSoat || attacker.chau;
  const targetRegion = target.vungKiemSoat || target.chau;
  if (attackerRegion === targetRegion) {
    if (!attacker.vungKiemSoat && !target.vungKiemSoat && occupied.has(target.id)) return true;
    return false;
  }
  if (isExplicitAlly(attackerRegion, targetRegion, alliances)) return false;
  // Tương thích dữ liệu occupation cũ trước v1.9.0; dữ liệu mới dùng vungKiemSoat.
  return true;
}

export function warChance(city, { hasGrudge = false, hasOccupiedHomeland = false, hostile = false } = {}) {
  const base = WAR_CHANCE[city.phongCachAI] ?? 0.06;
  return Math.min(0.9, base + (hostile ? 0.16 : 0) + (hasGrudge ? 0.16 : 0) + (hasOccupiedHomeland ? 0.5 : 0));
}

export function targetScore(attacker, target, { hostile = false, grudge = 0, recapture = false, random = Math.random() } = {}) {
  const distance = Math.hypot(Number(target.toaDoX) - Number(attacker.toaDoX), Number(target.toaDoY) - Number(attacker.toaDoY));
  const weakness = Math.max(-25, Math.min(35, (Number(attacker.phongThu || 100) - Number(target.phongThu || 100)) * 0.22));
  const territorialValue = Math.min(58, Number(target.capDoThanh || 1) * 2.6 + Number(target.danSo || 0) / 9000 + Number(target.nganKho || 0) / 30000 + Number(target.vang || 0) / 180);
  const expansionAdvantage = Math.max(-20, Math.min(38, (Number(attacker.danSo || 0) - Number(target.danSo || 0)) / 3500 + (Number(attacker.nganKho || 0) - Number(target.nganKho || 0)) / 12000));
  const strategicSite = ['DO_THANH', 'CANG_THI', 'THANH_TRI'].includes(target.loaiDiaDiem) ? 14 : 0;
  return 120 / Math.max(4, distance) + weakness + territorialValue + expansionAdvantage + strategicSite + (hostile ? 34 : 0) + Math.min(70, grudge * 18) + (recapture ? 125 : 0) + random * 12;
}

export function expeditionUnits(armies = [], style = 'CAN_TRONG') {
  const ratio = EXPEDITION_RATIO[style] ?? 0.26;
  const selected = {};
  for (const row of armies) {
    const available = Math.max(0, Number(row.soLuong) - Number(row.dangThuThanh));
    const amount = Math.floor(available * ratio / 10) * 10;
    if (amount >= 10) selected[armyRowKey(row)] = amount;
  }
  return selected;
}

export function planArmyLifecycle(city, armies = [], barracksLevel = 0, random = Math.random()) {
  const total = armies.reduce((sum, row) => sum + Number(row.soLuong || 0), 0);
  const populationCapacity = Math.max(0, Math.floor(Number(city.danSo || 0) * 0.22));
  const enlistmentPayPerSoldier = Math.max(2, Number(city.danCu?.luongNhapNguCoBan || 8));
  const annualAvailable = city.danCu
    ? Math.max(0, Math.floor(Number(city.danCu.dinhTrang || 0) * Math.max(.5, Math.min(1, .45 + enlistmentPayPerSoldier / 24))) - Number(city.danCu.dinhDaTuyenNam || 0))
    : populationCapacity;
  const capacity = Math.min(populationCapacity, total + annualAvailable);
  const deaths = Object.fromEntries(armies.map((row) => {
    const rate = 0.00012 + random * 0.00013 + (Number(row.tinhNhue || 0) < 25 ? 0.00004 : 0);
    return [armyRowKey(row), Math.min(Number(row.soLuong || 0), Math.floor(Number(row.soLuong || 0) * rate))];
  }));
  const totalDeaths = Object.values(deaths).reduce((sum, value) => sum + value, 0);
  const silverPerRecruit = 3 + enlistmentPayPerSoldier;
  const affordable = Math.min(Math.floor(Number(city.nganKho || 0) / silverPerRecruit), Math.floor(Number(city.khoLuong || 0) / 4));
  const trainingCapacity = Math.max(0, barracksLevel * 35 + Math.floor(Number(city.danSo || 0) / 10000) * 8);
  const recruits = Math.max(0, Math.min(capacity - total + totalDeaths, affordable, trainingCapacity));
  return { total, capacity, deaths, totalDeaths, recruits, enlistmentPayPerSoldier, enlistmentPay: recruits * enlistmentPayPerSoldier, silverCost: recruits * silverPerRecruit, foodCost: recruits * 4 };
}

export const aiWorldConstants = { WAR_CHANCE, EXPEDITION_RATIO };
import { armyRowKey } from './armyStack.rules.js';
