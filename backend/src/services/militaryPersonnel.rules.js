export const GENERAL_RELATION_TYPES = Object.freeze({
  HUYNH_DE: 'Huynh đệ', BANG_HUU: 'Bằng hữu', DONG_LIEU: 'Đồng liêu',
  SU_DO: 'Sư đồ', KINH_DICH: 'Kình địch', THU_DICH: 'Thù địch',
});

const clamp = (value, min, max) => Math.max(min, Math.min(max, Number(value) || 0));

export function commanderReliability(commander = {}, relationship = null) {
  const loyalty = clamp(commander.loyalty ?? commander.trungThanh ?? 70, 0, 100);
  const ambition = clamp(commander.ambition ?? commander.thamVong ?? 45, 0, 100);
  const trust = clamp(relationship?.tinCay ?? 50, 0, 100);
  const closeness = clamp(relationship?.thanThiet ?? 0, -100, 100);
  const rivalry = clamp(relationship?.canhTranh ?? 0, 0, 100);
  const ambitionEffect = loyalty >= 60 ? (ambition - 50) * .0008 : -Math.max(0, ambition - loyalty) * .0022;
  const relationEffect = (trust - 50) * .0007 + closeness * .00045 - rivalry * .00055;
  const factor = clamp(.86 + loyalty * .0026 + ambitionEffect + relationEffect, .68, 1.16);
  return { factor, loyalty, ambition, trust, closeness, rivalry };
}

export function politicalRisk(commander = {}, relations = []) {
  const loyalty = clamp(commander.trungThanh ?? commander.loyalty ?? 70, 0, 100);
  const ambition = clamp(commander.thamVong ?? commander.ambition ?? 45, 0, 100);
  const prestige = clamp(commander.uyTinQuanDoi ?? 40, 0, 100);
  const hostile = relations.filter((row) => ['KINH_DICH', 'THU_DICH'].includes(row.loai)).length;
  const trusted = relations.filter((row) => ['HUYNH_DE', 'BANG_HUU', 'SU_DO'].includes(row.loai) && Number(row.tinCay) >= 60).length;
  const score = Math.round(clamp((100 - loyalty) * .5 + ambition * .3 + prestige * .16 + hostile * 5 - trusted * 3, 0, 100));
  return { score, level: score >= 75 ? 'NGUY_HIEM' : score >= 55 ? 'CAO' : score >= 35 ? 'THEO_DOI' : 'ON_DINH' };
}

export function evaluateWarlordThreat(general = {}, { totalCityArmy = 0, commandedTroops = 0, isTopCommander = false, relations = [] } = {}) {
  const risk = politicalRisk(general, relations);
  const total = Math.max(0, Number(totalCityArmy || 0));
  const commanded = Math.max(0, Number(commandedTroops || 0));
  const effectiveTroops = commanded > 0 ? commanded : (isTopCommander && total >= 400 ? Math.round(total * 0.55) : 0);
  const troopShare = total > 0 ? Math.min(1, effectiveTroops / total) : 0;
  const troopSharePercent = Math.round(troopShare * 100);
  const isWarlordRisk = total >= 200 && ((risk.score >= 75 && troopShare >= 0.5) || (risk.score >= 82 && isTopCommander));
  const severeMutinyRisk = isWarlordRisk && risk.score >= 86;
  const demandSilver = Math.max(1200, Math.min(25000, Math.round(effectiveTroops * 1.4)));
  return {
    ...risk,
    commandedTroops: effectiveTroops,
    troopSharePercent,
    isWarlordRisk,
    severeMutinyRisk,
    demandSilver,
    warning: severeMutinyRisk
      ? `${general.ten || 'Chủ tướng'} nắm ${troopSharePercent}% binh quyền với nguy cơ bất tuân ${risk.score}/100 — nguy cơ kiêu binh đòi thưởng hoặc binh biến rất cao!`
      : isWarlordRisk
        ? `${general.ten || 'Chủ tướng'} nắm ${troopSharePercent}% binh quyền nhưng lòng trung thành thấp (${general.trungThanh ?? 0}/100). Hãy ban bạc phủ dụ hoặc thu bớt binh quyền.`
        : '',
  };
}

export function calculateDesertion({ troops = 0, requiredFood = 0, availableFood = 0, morale = 70, discipline = 55, loyalty = 70, ambition = 45, defeated = false, hours = 4 } = {}, randomValue = .5) {
  const total = Math.max(0, Math.floor(troops));
  if (!total) return { deserters: 0, rate: 0, supplyRatio: 1 };
  const supplyRatio = requiredFood > 0 ? clamp(availableFood / requiredFood, 0, 1) : 1;
  const shortage = 1 - supplyRatio;
  const base = .0004 * Math.max(1, hours / 4);
  const foodRisk = shortage * shortage * .085;
  const moraleRisk = Math.max(0, 55 - morale) * .0011;
  const disciplineRisk = Math.max(0, 50 - discipline) * .00055;
  const commandRisk = Math.max(0, ambition - loyalty) * .00045;
  const defeatRisk = defeated ? .018 : 0;
  const jitter = .75 + clamp(randomValue, 0, 1) * .5;
  const rate = clamp((base + foodRisk + moraleRisk + disciplineRisk + commandRisk + defeatRisk) * jitter, 0, .16);
  return { deserters: Math.min(total, Math.floor(total * rate)), rate, supplyRatio };
}

export function splitCasualties(totalCasualties, { medicalLevel = 0, medicineCoverage = 0, morale = 70, victory = false } = {}) {
  const casualties = Math.max(0, Math.floor(totalCasualties));
  if (!casualties) return { dead: 0, wounded: 0 };
  const care = clamp(medicalLevel, 0, 50) * .012 + clamp(medicineCoverage, 0, 1) * .18;
  const moraleCare = clamp((morale - 50) / 500, -.05, .08);
  const woundedShare = clamp(.48 + care + moraleCare + (victory ? .035 : 0), .35, .82);
  const wounded = Math.min(casualties, Math.round(casualties * woundedShare));
  return { dead: casualties - wounded, wounded };
}

export function treatmentPlan({ wounded = 0, medicalLevel = 0, medicineAvailable = 0, foodAvailable = 0, silverAvailable = 0, urgent = false, passive = false } = {}) {
  const pool = Math.max(0, Math.floor(wounded));
  if (!pool) return { treated: 0, recovered: 0, died: 0, remaining: 0, medicineUsed: 0, foodUsed: 0, silverUsed: 0 };
  const capacity = Math.max(4, 8 + Math.floor(clamp(medicalLevel, 0, 50) * (urgent ? 22 : 14)));
  const medicineCap = Math.floor(Math.max(0, medicineAvailable) * 12);
  const foodCap = Math.floor(Math.max(0, foodAvailable) / 2);
  const silverCap = Math.floor(Math.max(0, silverAvailable) / (urgent ? 3 : 2));
  const treated = Math.min(pool, capacity, medicineCap, foodCap, silverCap);
  const recoveryRate = clamp(.58 + medicalLevel * .009 + (urgent ? .08 : 0), .58, .94);
  const recovered = Math.floor(treated * recoveryRate);
  const criticalUntreated = Math.max(0, pool - treated);
  const died = passive ? Math.min(pool - recovered, Math.floor(criticalUntreated * clamp(.012 - medicalLevel * .00015, .002, .012))) : 0;
  return {
    treated, recovered, died, remaining: Math.max(0, pool - recovered - died),
    medicineUsed: treated ? Math.ceil(treated / 12) : 0,
    foodUsed: treated * 2,
    silverUsed: treated * (urgent ? 3 : 2),
  };
}

export function relationCoordination(relations = []) {
  if (!relations.length) return { factor: 1, score: 50 };
  const score = relations.reduce((sum, row) => sum + clamp(row.tinCay ?? 50, 0, 100) + clamp(row.thanThiet ?? 0, -100, 100) * .35 - clamp(row.canhTranh ?? 0, 0, 100) * .45, 0) / relations.length;
  return { score: Math.round(clamp(score, 0, 100)), factor: clamp(.9 + score / 500, .86, 1.1) };
}

export function classifyRelation({ closeness = 0, trust = 50, rivalry = 0 } = {}) {
  if (closeness <= -55 || (trust < 25 && rivalry >= 65)) return 'THU_DICH';
  if (rivalry >= 55) return 'KINH_DICH';
  if (closeness >= 70 && trust >= 75) return 'HUYNH_DE';
  if (closeness >= 35 && trust >= 60) return 'BANG_HUU';
  return 'DONG_LIEU';
}
