export const FIELD_SUPPLY_KEYS = ['LUA_GAO', 'MUOI', 'GIA_SUC', 'DUOC_LIEU', 'DUNG_CU', 'LEU_BAT'];

export function supplyTotal(stock = {}) {
  return FIELD_SUPPLY_KEYS.reduce((sum, key) => sum + Math.max(0, Number(stock[key] || 0)), 0);
}

export function depotSnapshot(camp) {
  const capacity = Math.max(1, Number(camp?.metadata?.capacity || 1));
  const stock = Object.fromEntries(FIELD_SUPPLY_KEYS.map((key) => [key, Math.max(0, Number(camp?.quanNhu?.[key] || 0))]));
  const used = supplyTotal(stock);
  return { capacity, stock, used, free: Math.max(0, capacity - used), fillPercent: Math.min(100, Math.round(used / capacity * 100)) };
}

export function mergeDepotCargo(camp, cargo = {}) {
  const snapshot = depotSnapshot(camp);
  const accepted = {}; const overflow = {}; let free = snapshot.free;
  for (const key of FIELD_SUPPLY_KEYS) {
    const wanted = Math.max(0, Math.floor(Number(cargo[key] || 0)));
    accepted[key] = Math.min(wanted, free); overflow[key] = wanted - accepted[key]; free -= accepted[key];
  }
  const stock = Object.fromEntries(FIELD_SUPPLY_KEYS.map((key) => [key, snapshot.stock[key] + accepted[key]]));
  return { stock, accepted, overflow, used: supplyTotal(stock), free };
}

export function scoutValidityHours(accuracy = 50, detected = false) {
  return Math.max(12, Math.min(72, Math.round(12 + Number(accuracy) * .55 - (detected ? 10 : 0))));
}

export function scoutFreshness(report, now = new Date()) {
  const readyAt = new Date(report.sanSangAt); const expiresAt = new Date(report.hetHanAt); const current = new Date(now);
  if (current < readyAt) return { code: 'DANG_CHO', label: 'Đang truyền về', visible: false, confidence: 0 };
  const total = Math.max(1, expiresAt - readyAt); const remaining = expiresAt - current;
  if (remaining <= 0) return { code: 'HET_HAN', label: 'Đã lỗi thời', visible: false, confidence: 0 };
  const ratio = Math.max(0, Math.min(1, remaining / total));
  return { code: ratio < .35 ? 'SAP_HET_HAN' : 'CON_HIEU_LUC', label: ratio < .35 ? 'Sắp lỗi thời' : 'Còn hiệu lực', visible: true, confidence: Math.round(Number(report.doChinhXac || 0) * (.55 + ratio * .45)) };
}

export function makeScoutEstimate({ armyRows = [], fortification = 0, prosperity = 0, commander = 'Chưa rõ', faction = 'Độc lập', accuracy = 50, counterIntel = 0, random = Math.random }) {
  const deceptionChance = Math.max(0, Math.min(.62, Number(counterIntel || 0) / 100 * (1 - Number(accuracy || 0) / 180)));
  const deceptive = random() < deceptionChance;
  const variance = Math.max(.02, (100 - Number(accuracy || 0)) / 100);
  const direction = random() < .5 ? -1 : 1;
  const deceptionFactor = deceptive ? 1 + direction * (.28 + random() * .42) : 1;
  const army = Object.fromEntries(armyRows.map((row) => {
    const noise = 1 + (random() * 2 - 1) * variance;
    return [`${row.binhChung}@${row.capDo || 1}`, Math.max(0, Math.round(Number(row.dangThuThanh || 0) * noise * deceptionFactor))];
  }));
  return {
    army,
    fortification: Math.max(0, Math.round(Number(fortification || 0) * (deceptive ? 1 + direction * .25 : 1))),
    prosperity: Math.max(0, Math.round(Number(prosperity || 0) * (deceptive ? 1 - direction * .18 : 1))),
    commander: accuracy >= 75 && !deceptive ? commander : 'Chưa xác minh',
    faction,
    intelligence: { source: 'TRINH_SAT_THUC_DIA', mayBeDeception: deceptive || counterIntel >= 35, counterIntel, confidence: accuracy },
  };
}

export function presentScoutReport(report, now = new Date()) {
  const freshness = scoutFreshness(report, now);
  return { ...report, freshness, noiDung: freshness.visible ? report.noiDung : { intelligence: { hiddenBecause: freshness.code, source: report.noiDung?.intelligence?.source || 'TRINH_SAT_THUC_DIA' } } };
}

export function calculateMarchFatigue({ hoursElapsed = 0, hasResupplied = false, currentFatigue = 0, terrain = 'DONG_BANG', hasCampSupport = false } = {}) {
  const base = Math.max(0, Math.min(100, Number(currentFatigue || 0)));
  if (hasResupplied || hasCampSupport) {
    const recovered = Math.max(0, Math.round(base - 35));
    return {
      fatigue: recovered,
      moraleDelta: hasResupplied ? 6 : 3,
      speedPenalty: Math.round(Math.min(0.25, recovered * 0.0025) * 1000) / 1000,
      note: hasResupplied ? 'Đã tiếp tế tại kho tiền tuyến, sĩ khí hồi phục và giảm mệt mỏi viễn chinh.' : 'Nghỉ chân gần tuyến hậu cần, giảm mệt mỏi hành quân.',
    };
  }
  if (Number(hoursElapsed || 0) <= 12) {
    return { fatigue: base, moraleDelta: 0, speedPenalty: Math.round(Math.min(0.25, base * 0.0025) * 1000) / 1000, note: '' };
  }
  const terrainRate = ({ SA_MAC: 1.4, NUI: 1.35, RUNG: 1.25, SONG: 1.15, HO: 1.15, BIEN: 1.2, DOI: 1.1, DONG_BANG: 1 }[terrain] || 1);
  const gain = Math.round(8 * terrainRate);
  const next = Math.min(100, Math.round(base + gain));
  const moraleDelta = next >= 60 ? -5 : next >= 30 ? -3 : -1;
  const speedPenalty = Math.round(Math.min(0.25, Math.max(0, next - 15) * 0.0028) * 1000) / 1000;
  return {
    fatigue: next,
    moraleDelta,
    speedPenalty,
    note: next >= 60 ? 'Đại quân hành quân đường dài kiệt sức, cần tiếp tế tại kho tiền tuyến.' : 'Hành quân quá 12 giờ bắt đầu tích lũy mệt mỏi viễn chinh.',
  };
}

export function resupplyMarchFromDepot({ marchFood = 0, marchCargo = {}, recommended = {}, depot, maxFoodNeed = 0 } = {}) {
  const snapshot = depotSnapshot(depot);
  const targetFood = Math.max(Number(maxFoodNeed || 0), Number(recommended.LUA_GAO || 0));
  const foodGap = Math.max(0, Math.floor(targetFood - Number(marchFood || 0)));
  const pulled = {};
  const nextDepotStock = { ...snapshot.stock };
  const nextMarchCargo = { ...(marchCargo || {}) };
  let nextMarchFood = Number(marchFood || 0);

  if (foodGap > 0 && nextDepotStock.LUA_GAO > 0) {
    const takeFood = Math.min(foodGap, nextDepotStock.LUA_GAO);
    nextDepotStock.LUA_GAO -= takeFood;
    nextMarchFood += takeFood;
    pulled.LUA_GAO = takeFood;
  }

  for (const key of ['MUOI', 'DUOC_LIEU', 'GIA_SUC']) {
    const wanted = Math.max(0, Math.floor(Number(recommended[key] || 0) - Number(nextMarchCargo[key] || 0)));
    if (wanted > 0 && Number(nextDepotStock[key] || 0) > 0) {
      const take = Math.min(wanted, Number(nextDepotStock[key] || 0));
      nextDepotStock[key] -= take;
      nextMarchCargo[key] = Number(nextMarchCargo[key] || 0) + take;
      pulled[key] = take;
    }
  }

  const totalPulled = Object.values(pulled).reduce((sum, v) => sum + Number(v || 0), 0);
  return {
    resupplied: totalPulled > 0,
    pulled,
    totalPulled,
    nextDepotStock,
    nextDepotUsed: supplyTotal(nextDepotStock),
    nextMarchFood,
    nextMarchCargo,
  };
}
