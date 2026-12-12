export const SPECIALTY_TAX_RESOURCES = {
  CANH_TAC: ['LUA_GAO', 'GIA_SUC', 'DUOC_LIEU'],
  KHAI_KHOANG: ['DA', 'SAT', 'BAC_THO', 'SA_KHOANG_VANG'],
  THU_CONG: ['VAI', 'DO_GOM', 'GO'],
  QUAN_SU: ['SAT', 'GO', 'GIA_SUC', 'LUA_GAO'],
  THUONG_MAI: ['VAI', 'MUOI', 'DO_GOM', 'LUA_GAO'],
  HOC_THUAT: ['DUOC_LIEU', 'VAI', 'GO', 'DO_GOM'],
  HANG_HAI: ['CA', 'MUOI', 'NGOC_TRAI', 'HAI_SAN_QUY'],
};

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

export function chooseSpecialtyTaxResource(specialization, production = {}) {
  const preferred = SPECIALTY_TAX_RESOURCES[specialization] || [];
  const availablePreferred = preferred
    .map((type) => [type, Math.max(0, Number(production[type] || 0))])
    .filter(([, amount]) => amount > 0)
    .sort((a, b) => b[1] - a[1]);
  if (availablePreferred.length) return { type: availablePreferred[0][0], production: availablePreferred[0][1], matchedSpecialization: true };

  const fallback = Object.entries(production)
    .map(([type, amount]) => [type, Math.max(0, Number(amount || 0))])
    .filter(([, amount]) => amount > 0)
    .sort((a, b) => b[1] - a[1])[0];
  return fallback ? { type: fallback[0], production: fallback[1], matchedSpecialization: false } : null;
}

export function calculateAnnualRoyalTax({ annualIncome = 0, citySilver = 0, inventory = {}, production = {}, specialization = 'CANH_TAC', revenueRate = .18, resourceRate = .08 }) {
  const normalizedRevenueRate = clamp(Number(revenueRate || 0), .01, .5);
  const normalizedResourceRate = clamp(Number(resourceRate || 0), .01, .3);
  const silverDue = Math.max(0, Math.floor(Number(annualIncome || 0) * normalizedRevenueRate));
  const silverPaid = Math.min(Math.max(0, Number(citySilver || 0)), silverDue);
  const specialty = chooseSpecialtyTaxResource(specialization, production);
  if (!specialty) return { silverDue, silverPaid, resource: null, revenueRate: normalizedRevenueRate, resourceRate: normalizedResourceRate };
  const resourceDue = Math.max(0, Math.floor(specialty.production * normalizedResourceRate));
  const resourcePaid = Math.min(Math.max(0, Number(inventory[specialty.type] || 0)), resourceDue);
  return {
    silverDue,
    silverPaid,
    resource: { ...specialty, due: resourceDue, paid: resourcePaid, debt: Math.max(0, resourceDue - resourcePaid) },
    revenueRate: normalizedRevenueRate,
    resourceRate: normalizedResourceRate,
  };
}

export function chooseAiRoyalTaxRates({ cityCount = 1, treasurySilver = 0, treasuryGold = 0, treasuryResourceTotal = 0 }) {
  const cities = Math.max(1, Number(cityCount || 1));
  const moneyReservePerCity = (Number(treasurySilver || 0) + Number(treasuryGold || 0) * 120) / cities;
  const resourceReservePerCity = Number(treasuryResourceTotal || 0) / cities;
  const revenueRate = moneyReservePerCity < 8_000 ? .22 : moneyReservePerCity < 20_000 ? .19 : moneyReservePerCity > 55_000 ? .12 : .16;
  const resourceRate = resourceReservePerCity < 350 ? .12 : resourceReservePerCity < 1_200 ? .09 : resourceReservePerCity > 4_000 ? .04 : .07;
  return {
    revenueRate,
    resourceRate,
    reason: `AI cân đối theo dự trữ bình quân ${Math.round(moneyReservePerCity).toLocaleString('vi-VN')} bạc quy đổi và ${Math.round(resourceReservePerCity).toLocaleString('vi-VN')} tài nguyên mỗi thành.`,
  };
}
