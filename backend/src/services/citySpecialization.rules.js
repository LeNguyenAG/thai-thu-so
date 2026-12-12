export const CITY_SPECIALIZATIONS = ['CANH_TAC', 'KHAI_KHOANG', 'THU_CONG', 'QUAN_SU', 'THUONG_MAI', 'HOC_THUAT', 'HANG_HAI'];

const TERRAIN_AFFINITY = {
  DONG_BANG: ['CANH_TAC', 'THUONG_MAI', 'HOC_THUAT'], NUI: ['KHAI_KHOANG', 'QUAN_SU', 'HOC_THUAT'],
  SONG: ['THUONG_MAI', 'CANH_TAC', 'HANG_HAI'], RUNG: ['THU_CONG', 'KHAI_KHOANG', 'QUAN_SU'],
  BIEN: ['HANG_HAI', 'THUONG_MAI', 'THU_CONG'], HO: ['CANH_TAC', 'HANG_HAI', 'HOC_THUAT'],
  SA_MAC: ['KHAI_KHOANG', 'QUAN_SU', 'THUONG_MAI'], DOI: ['CANH_TAC', 'QUAN_SU', 'THU_CONG'],
};

function hashText(value = '') {
  return [...String(value)].reduce((hash, character) => ((hash * 31) + character.charCodeAt(0)) >>> 0, 7);
}

export function chooseBalancedSpecialization(counts = {}, terrain = 'DONG_BANG', seed = '') {
  const minimum = Math.min(...CITY_SPECIALIZATIONS.map((code) => Number(counts[code] || 0)));
  const leastUsed = CITY_SPECIALIZATIONS.filter((code) => Number(counts[code] || 0) === minimum);
  const affinity = TERRAIN_AFFINITY[terrain] || TERRAIN_AFFINITY.DONG_BANG;
  const suitable = affinity.filter((code) => leastUsed.includes(code));
  const choices = suitable.length ? suitable : leastUsed;
  return choices[hashText(seed) % choices.length];
}

const REGIONAL_ROLE_PRIORITY = ['CANH_TAC', 'KHAI_KHOANG', 'QUAN_SU', 'THUONG_MAI', 'THU_CONG', 'HOC_THUAT', 'HANG_HAI'];

export function planRegionalSpecializations(cities = []) {
  const unassigned = [...cities];
  const plan = [];
  const roles = REGIONAL_ROLE_PRIORITY.slice(0, Math.min(REGIONAL_ROLE_PRIORITY.length, cities.length));
  for (const role of roles) {
    const best = unassigned.map((city) => {
      const affinity = (TERRAIN_AFFINITY[city.loaiDiaHinh] || []).indexOf(role);
      const terrainScore = affinity < 0 ? 0 : 30 - affinity * 8;
      const currentScore = city.chuyenMon === role ? 12 : 0;
      const militaryScore = role === 'QUAN_SU' ? Number(city.phongThu || 0) / 15 : 0;
      const commerceScore = role === 'THUONG_MAI' ? Number(city.doPhonVinh || 0) / 18 : 0;
      return { city, score: terrainScore + currentScore + militaryScore + commerceScore };
    }).sort((a, b) => b.score - a.score || Number(b.city.capDoThanh || 1) - Number(a.city.capDoThanh || 1))[0];
    if (!best) break;
    plan.push({ cityId: best.city.id, current: best.city.chuyenMon, target: role, score: Math.round(best.score) });
    unassigned.splice(unassigned.findIndex((city) => city.id === best.city.id), 1);
  }
  for (const city of unassigned) plan.push({ cityId: city.id, current: city.chuyenMon, target: city.chuyenMon, score: 0 });
  return plan;
}
