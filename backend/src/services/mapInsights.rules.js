import { REGION_RESOURCE_STRENGTHS } from './resourceEconomy.rules.js';

export const STRENGTH_LABELS = {
  KINH_TE: 'Kinh tế', QUAN_SU: 'Quân sự', DAN_SO: 'Dân số',
  LUONG_THAO: 'Lương thảo', TAI_NGUYEN: 'Tài nguyên', THUONG_MAI: 'Thương mại',
};

const RESOURCE_CODES = ['LUA_GAO', 'GO', 'DA', 'SAT', 'CA', 'VAI', 'MUOI', 'DUOC_LIEU', 'GIA_SUC', 'DO_GOM'];
const SPECIALIZATION_STRENGTH = {
  CANH_TAC: 'LUONG_THAO', KHAI_KHOANG: 'TAI_NGUYEN', THU_CONG: 'KINH_TE', QUAN_SU: 'QUAN_SU',
  THUONG_MAI: 'THUONG_MAI', HOC_THUAT: 'DAN_SO', HANG_HAI: 'THUONG_MAI',
};
const SPECIALIZATION_RESOURCES = {
  CANH_TAC: ['LUA_GAO', 'GIA_SUC'], KHAI_KHOANG: ['DA', 'SAT', 'MUOI'], THU_CONG: ['GO', 'VAI', 'DO_GOM'],
  QUAN_SU: ['SAT', 'GIA_SUC'], THUONG_MAI: ['VAI', 'DO_GOM', 'MUOI'], HOC_THUAT: ['DUOC_LIEU', 'VAI'], HANG_HAI: ['CA', 'MUOI'],
};

function stableNumber(value) {
  if (Number.isFinite(Number(value))) return Number(value);
  return [...String(value || '')].reduce((hash, character) => ((hash * 31) + character.charCodeAt(0)) >>> 0, 7);
}

function balancedAssignments(rows, categories, score) {
  const usage = Object.fromEntries(categories.map((category) => [category, 0]));
  const assigned = new Map();
  const ordered = [...rows].sort((a, b) => stableNumber(a.city?.id ?? a.code) - stableNumber(b.city?.id ?? b.code));
  for (const row of ordered) {
    const minimum = Math.min(...categories.map((category) => usage[category]));
    const available = categories.filter((category) => usage[category] === minimum);
    const selected = [...available].sort((a, b) => score(row, b) - score(row, a) || categories.indexOf(a) - categories.indexOf(b))[0];
    usage[selected] += 1;
    assigned.set(row, selected);
  }
  return assigned;
}

function rawMetrics(city) {
  const army = (city.daoQuan || []).reduce((sum, row) => sum + Number(row.soLuong || 0) * (1 + Number(row.capDo || 1) * .08 + Number(row.tinhNhue || 0) * .006), 0);
  const resources = (city.taiNguyen || []).reduce((sum, row) => sum + Number(row.soLuong || 0), 0);
  const resourceMap = Object.fromEntries((city.taiNguyen || []).map((row) => [row.loai, Number(row.soLuong || 0)]));
  const metrics = {
    KINH_TE: Number(city.nganKho || 0) + Number(city.vang || 0) * 120 + Number(city.sanLuongGio || 0) * 10 + Number(city.doPhonVinh || 0) * 900,
    QUAN_SU: army * 8 + Number(city.phongThu || 0) * 900 + Number(city.triAn || 0) * 250,
    DAN_SO: Number(city.danSo || 0),
    LUONG_THAO: Number(city.khoLuong || 0) + Number(resourceMap.LUA_GAO || 0),
    TAI_NGUYEN: resources + (city.taiNguyen || []).filter((row) => !['LUA_GAO', 'GO', 'DA', 'SAT', 'CA', 'VAI', 'MUOI', 'DUOC_LIEU', 'GIA_SUC', 'DO_GOM'].includes(row.loai)).reduce((sum, row) => sum + Number(row.soLuong || 0) * 120, 0),
    THUONG_MAI: Number(city.nganKho || 0) * .7 + Number(city.doPhonVinh || 0) * 1200 + (city.chuyenMon === 'THUONG_MAI' ? 100000 : 0) + (city.loaiDiaDiem === 'CANG_THI' ? 70000 : 0),
  };
  return { metrics, resourceMap };
}

function normalizeRows(rows) {
  const ranges = Object.fromEntries(Object.keys(STRENGTH_LABELS).map((code) => {
    const values = rows.map((row) => row.metrics[code]);
    return [code, { min: Math.min(...values), max: Math.max(...values) }];
  }));
  return rows.map((row) => {
    const ratings = Object.fromEntries(Object.keys(STRENGTH_LABELS).map((code) => {
      const { min, max } = ranges[code];
      return [code, Math.round(max === min ? 60 : 20 + ((row.metrics[code] - min) / (max - min)) * 80)];
    }));
    return { ...row, ratings };
  });
}

export function buildMapInsights(cities = []) {
  if (!cities.length) return { cities: [], regions: [] };
  const prepared = cities.map((city) => ({ city, ...rawMetrics(city) }));
  const normalizedCities = normalizeRows(prepared);
  const cityStrengths = balancedAssignments(normalizedCities, Object.keys(STRENGTH_LABELS), (row, code) => row.ratings[code] + (SPECIALIZATION_STRENGTH[row.city.chuyenMon] === code ? 28 : 0));
  const cityResources = balancedAssignments(normalizedCities, RESOURCE_CODES, (row, resource) => {
    const specialty = SPECIALIZATION_RESOURCES[row.city.chuyenMon] || [];
    const regional = REGION_RESOURCE_STRENGTHS[row.city.chau] || [];
    return Math.log10(1 + Number(row.resourceMap[resource] || 0)) * 10 + (specialty.includes(resource) ? 24 : 0) + (regional.includes(resource) ? 18 : 0);
  });
  const cityRows = normalizedCities.map((row) => {
    const primary = cityStrengths.get(row);
    const topRating = Math.max(...Object.values(row.ratings));
    return { ...row, ratings: { ...row.ratings, [primary]: Math.max(row.ratings[primary], topRating) }, primary, primaryLabel: STRENGTH_LABELS[primary], dominantResource: cityResources.get(row) };
  });
  const byRegion = new Map();
  for (const row of prepared) {
    const code = row.city.chau;
    const current = byRegion.get(code) || { code, count: 0, metrics: Object.fromEntries(Object.keys(STRENGTH_LABELS).map((key) => [key, 0])), resources: {} };
    current.count += 1;
    for (const [key, value] of Object.entries(row.metrics)) current.metrics[key] += value;
    for (const [key, value] of Object.entries(row.resourceMap)) current.resources[key] = (current.resources[key] || 0) + value;
    byRegion.set(code, current);
  }
  const normalizedRegions = normalizeRows([...byRegion.values()]);
  const regionStrengths = balancedAssignments(normalizedRegions, Object.keys(STRENGTH_LABELS), (row, code) => row.ratings[code]);
  const regionResources = balancedAssignments(normalizedRegions, RESOURCE_CODES, (row, resource) => Math.log10(1 + Number(row.resources[resource] || 0)) * 10 + ((REGION_RESOURCE_STRENGTHS[row.code] || []).includes(resource) ? 22 : 0));
  const regionRows = normalizedRegions.map((row) => {
    const primary = regionStrengths.get(row);
    const topRating = Math.max(...Object.values(row.ratings));
    return {
      code: row.code, cityCount: row.count, ratings: { ...row.ratings, [primary]: Math.max(row.ratings[primary], topRating) }, primary, primaryLabel: STRENGTH_LABELS[primary],
      dominantResource: regionResources.get(row),
    };
  });
  return {
    cities: cityRows.map((row) => ({ id: row.city.id, ratings: row.ratings, primary: row.primary, primaryLabel: row.primaryLabel, dominantResource: row.dominantResource })),
    regions: regionRows.sort((a, b) => b.ratings[b.primary] - a.ratings[a.primary]),
  };
}
