import crypto from 'node:crypto';

export const SITE_RULES = {
  MO_SAT: { label: 'Mỏ sắt', resource: 'SAT', terrains: ['NUI', 'DOI'], symbol: '⛏', base: 95 },
  MO_DA: { label: 'Mỏ đá', resource: 'DA', terrains: ['NUI', 'DOI'], symbol: '◆', base: 130 },
  MO_MUOI: { label: 'Mỏ muối', resource: 'MUOI', terrains: ['BIEN', 'SA_MAC'], symbol: '◇', base: 75 },
  MO_QUY: { label: 'Mỏ quý', resource: 'DA_QUY', terrains: ['NUI'], symbol: '✦', base: 4 },
  RUNG_GO: { label: 'Rừng khai mộc', resource: 'GO', terrains: ['RUNG', 'DOI'], symbol: '♣', base: 150 },
  NGU_TRUONG: { label: 'Ngư trường', resource: 'CA', terrains: ['BIEN', 'SONG', 'HO'], symbol: '≈', base: 145 },
  DONG_CO: { label: 'Đồng cỏ chăn thả', resource: 'GIA_SUC', terrains: ['DONG_BANG', 'DOI', 'SA_MAC'], symbol: '♞', base: 64 },
  DUOC_LIEU: { label: 'Dược cốc', resource: 'DUOC_LIEU', terrains: ['RUNG', 'NUI', 'HO'], symbol: '✿', base: 52 },
  RUONG_MAU: { label: 'Vùng đất màu mỡ', resource: 'LUA_GAO', terrains: ['DONG_BANG', 'SONG', 'HO'], symbol: '田', base: 180 },
};

export function seededNumber(seed) {
  return crypto.createHash('sha256').update(String(seed)).digest().readUInt32BE(0) / 0xffffffff;
}

export function chooseSiteType(city, index = 0) {
  const suitable = Object.entries(SITE_RULES).filter(([, rule]) => rule.terrains.includes(city.loaiDiaHinh)).map(([type]) => type);
  const all = Object.keys(SITE_RULES);
  const pool = suitable.length ? suitable : all;
  return pool[Math.floor(seededNumber(`${city.slug}:${index}:type`) * pool.length) % pool.length];
}

export function siteSeed(city, index = 0) {
  const type = chooseSiteType(city, index);
  const rule = SITE_RULES[type];
  const angle = seededNumber(`${city.slug}:${index}:angle`) * Math.PI * 2;
  const radius = 3.4 + seededNumber(`${city.slug}:${index}:radius`) * 6.2;
  const rarity = type === 'MO_QUY' ? 5 : 1 + Math.floor(seededNumber(`${city.slug}:${index}:rarity`) * 4);
  return {
    slug: `diem-${city.slug}-${index + 1}`,
    ten: `${rule.label} ${city.khuVuc || city.ten} ${index + 1}`,
    loai: type,
    chau: city.chau,
    toaDoX: Math.max(-7, Math.min(107, Number(city.toaDoX) + Math.cos(angle) * radius)),
    toaDoY: Math.max(-7, Math.min(107, Number(city.toaDoY) + Math.sin(angle) * radius)),
    sanLuongCoBan: Math.max(1, Math.round(rule.base * (0.82 + rarity * .12))),
    truLuong: Math.round((type === 'MO_QUY' ? 8500 : 85000) * (1 + rarity * .28)),
    doHiem: rarity,
    metadata: { resource: rule.resource, symbol: rule.symbol, generatedBy: 'v1.13.0', seedCity: city.slug },
  };
}

export function canShareSite(siteRegion, cityRegion, allied = false) {
  return Boolean(siteRegion && cityRegion && (siteRegion === cityRegion || allied));
}

export function capturePower({ troops = 0, commander = 0, distance = 0, defense = 0, style = 'CAN_TRONG' } = {}) {
  const styleBonus = { THAM_VONG: 1.16, DOC_DOAN: 1.13, CHIEN_LUOC: 1.12, CAN_TRONG: .96 }[style] || 1;
  return Math.max(0, Math.round((Number(troops) + Number(commander) * 8) * styleBonus - Number(distance) * 18 - Number(defense) * 1.2));
}

export function extractionPlan(site, participants = []) {
  const active = participants.filter((row) => row.dangKhaiThac && Number(row.tyLeChia) > 0);
  const weight = active.reduce((sum, row) => sum + Number(row.tyLeChia), 0) || 1;
  const available = Math.max(0, Math.min(Number(site.truLuong), Number(site.sanLuongCoBan)));
  return active.map((row) => ({
    thanhId: row.thanhId,
    resource: SITE_RULES[site.loai]?.resource,
    amount: Math.max(0, Math.floor(available * Number(row.tyLeChia) / weight)),
  }));
}
