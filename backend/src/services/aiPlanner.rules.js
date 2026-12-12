export const AI_PERSONALITIES = {
  CAN_TRONG: { label: 'Cẩn trọng', economy: .9, military: .72, diplomacy: 1.1, deception: .18, reserve: .42 },
  NHAN_DUC: { label: 'Nhân đức', economy: 1.05, military: .55, diplomacy: 1.3, deception: .06, reserve: .35 },
  THAM_VONG: { label: 'Tham vọng', economy: .82, military: 1.35, diplomacy: .7, deception: .42, reserve: .22 },
  THUC_DUNG: { label: 'Thực dụng', economy: 1.12, military: .95, diplomacy: .94, deception: .28, reserve: .28 },
  CHIEN_LUOC: { label: 'Chiến lược gia', economy: 1.02, military: 1.18, diplomacy: 1.08, deception: .46, reserve: .34 },
  THUONG_GIA: { label: 'Trọng thương', economy: 1.38, military: .62, diplomacy: 1.12, deception: .32, reserve: .24 },
  HOC_GIA: { label: 'Học trị', economy: 1.2, military: .68, diplomacy: 1.18, deception: .12, reserve: .36 },
  DOC_DOAN: { label: 'Độc đoán', economy: .86, military: 1.28, diplomacy: .58, deception: .52, reserve: .2 },
};

export function aiPriorities(city, context = {}) {
  const profile = AI_PERSONALITIES[city.phongCachAI] || AI_PERSONALITIES.CAN_TRONG;
  const shortage = Math.max(0, 1 - Number(city.khoLuong || 0) / Math.max(1200, Number(city.danSo || 1) * 2.5));
  const insecurity = Math.max(0, (70 - Number(city.triAn ?? city.danY ?? 70)) / 70);
  const militaryPressure = Math.min(1, Number(context.enemyPower || 0) / Math.max(1, Number(context.ownPower || 1)));
  const siteOpportunity = Math.min(1, Number(context.bestSiteValue || 0) / 250);
  return [
    { action: 'ON_DINH', score: (shortage * 80 + insecurity * 65) * (2 - profile.military) },
    { action: 'PHAT_TRIEN', score: (35 + shortage * 22) * profile.economy },
    { action: 'QUAN_SU', score: (28 + militaryPressure * 55) * profile.military },
    { action: 'NGOAI_GIAO', score: (24 + militaryPressure * 25) * profile.diplomacy },
    { action: 'CHIEM_DIEM', score: (18 + siteOpportunity * 68) * (profile.economy * .55 + profile.military * .45) },
    { action: 'TINH_BAO', score: (15 + militaryPressure * 38) * (1 + profile.deception) },
  ].sort((a, b) => b.score - a.score);
}

export function declaredRatio(style, seed = 0.5) {
  const profile = AI_PERSONALITIES[style] || AI_PERSONALITIES.CAN_TRONG;
  return Math.max(.28, Math.min(1, 1 - profile.deception * (.45 + Number(seed) * .5)));
}
