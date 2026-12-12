export const OCCUPATION_POLICIES = {
  AN_DAN: { name: 'An dân', description: 'Phát lương và giảm sưu để kéo dân về phía chính quyền mới.', loyalty: 3, unrest: -4, suppression: 4, silverPerThousand: 16, foodPerThousand: 28 },
  DUNG_NGUOI_CU: { name: 'Dùng người cũ', description: 'Giữ lại hào trưởng và quan lại bản địa để ổn định hộ tịch.', loyalty: 2, unrest: -2, suppression: 2, silverPerThousand: 7, foodPerThousand: 8 },
  CUONG_CHE: { name: 'Cưỡng chế', description: 'Dùng quân áp chế nhanh, ít tốn tiền nhưng tích tụ oán hận.', loyalty: -2, unrest: 3, suppression: 18, silverPerThousand: 1, foodPerThousand: 2 },
};

const clamp = (value, min = 0, max = 100) => Math.max(min, Math.min(max, Math.round(value)));

export function occupationDailyPlan(city, state, garrison = 0) {
  const occupied = (city.vungKiemSoat || city.chau) !== city.chau; const policy = OCCUPATION_POLICIES[state?.chinhSachCaiTri] || OCCUPATION_POLICIES.AN_DAN;
  const highTax = Number(city.thueSuat || 0) > .25;
  const lowGrain = Number(city.khoLuong || 0) < Number(city.danSo || 0) * .35;
  const danY = Number(city.danY ?? 70);
  const garrisonRatio = Number(garrison || 0) / Math.max(1, Number(city.danSo || 0));
  const garrisonSuppression = Math.min(24, garrisonRatio * 520);

  if (!occupied) {
    const factors = [];
    if (highTax) factors.push('Thuế cao');
    if (lowGrain) factors.push('Thiếu lương');
    if (danY < 30) factors.push('Dân ý kiệt quệ');
    else if (danY < 45) factors.push('Dân ý thấp');

    const crisis = danY < 30 || (highTax && lowGrain) || (highTax && danY < 40);
    const targetLoyalty = clamp(danY);
    const currentLoyalty = Number(state?.trungThanh ?? targetLoyalty);
    const currentUnrest = Number(state?.batMan ?? 10);

    if (crisis) {
      const unrestDelta = (highTax ? 5 : 0) + (lowGrain ? 6 : 0) + (danY < 30 ? 7 : 3);
      const loyalty = clamp(currentLoyalty - (danY < 30 ? 3 : 2));
      const unrest = clamp(currentUnrest + unrestDelta);
      const risk = clamp(unrest * .68 + Math.max(0, 35 - danY) * 1.15 - garrisonSuppression * .8);
      return {
        occupied: false,
        isPeasantRevolt: true,
        loyalty,
        unrest,
        risk,
        silverCost: 0,
        foodCost: 0,
        policy: state?.chinhSachCaiTri || 'AN_DAN',
        factors,
        garrisonSuppression,
      };
    }

    const loyalty = clamp(currentLoyalty + Math.sign(targetLoyalty - currentLoyalty));
    const targetUnrest = Math.max(5, (100 - targetLoyalty) * .35 + (highTax ? 8 : 0) + (lowGrain ? 10 : 0));
    const unrest = clamp(currentUnrest + Math.sign(targetUnrest - currentUnrest) * 2);
    return {
      occupied: false,
      isPeasantRevolt: false,
      loyalty,
      unrest,
      risk: clamp(unrest * .32),
      silverCost: 0,
      foodCost: 0,
      policy: state?.chinhSachCaiTri || 'AN_DAN',
      factors,
      garrisonSuppression,
    };
  }
  const thousands = Math.max(1, Number(city.danSo || 0) / 1000); const silverCost = Math.ceil(thousands * policy.silverPerThousand); const foodCost = Math.ceil(thousands * policy.foodPerThousand);
  const canFund = Number(city.nganKho || 0) >= silverCost && Number(city.khoLuong || 0) >= foodCost; const factors = [];
  let loyaltyDelta = canFund ? policy.loyalty : Math.min(0, policy.loyalty) - 2; let unrestDelta = canFund ? policy.unrest : Math.max(2, policy.unrest + 3);
  if (highTax) { unrestDelta += 3; loyaltyDelta -= 1; factors.push('Thuế cao'); }
  if (lowGrain) { unrestDelta += 4; loyaltyDelta -= 2; factors.push('Thiếu lương'); }
  if (danY < 45) { unrestDelta += 2; factors.push('Dân ý thấp'); }
  const loyalty = clamp(Number(state?.trungThanh || 35) + loyaltyDelta); const unrest = clamp(Number(state?.batMan || 55) + unrestDelta);
  const risk = clamp(unrest * .62 + (100 - loyalty) * .38 - garrisonSuppression - policy.suppression);
  return { occupied: true, isPeasantRevolt: false, loyalty, unrest, risk, silverCost: canFund ? silverCost : 0, foodCost: canFund ? foodCost : 0, policy: state?.chinhSachCaiTri || 'AN_DAN', factors, garrisonSuppression, funded: canFund };
}

export function rebellionOutcome(city, state, garrison = 0, random = Math.random()) {
  const risk = Number(state?.nguyCoPhanLoan || 0); const shouldRise = risk >= 92 || risk >= 65 && random < Math.min(.78, (risk - 55) / 50);
  if (!shouldRise) return { shouldRise: false, risk };
  const rebels = Math.max(30, Math.floor(Number(city.danSo || 0) * (.0025 + Number(state.batMan || 0) / 7000)));
  const rebelPower = rebels * (.75 + Number(state.batMan || 0) / 100); const garrisonPower = Number(garrison || 0) * (1.05 + Number(city.phongThu || 0) / 350);
  const rebelVictory = rebelPower > garrisonPower * (.82 + random * .46);
  return { shouldRise: true, rebelVictory, rebels, rebelPower: Math.round(rebelPower), garrisonPower: Math.round(garrisonPower), garrisonLoss: Math.min(Number(garrison || 0), Math.ceil(rebels * (rebelVictory ? .28 : .12))) };
}

export function chooseAiOccupationPolicy(city, state) {
  if (Number(state.nguyCoPhanLoan || 0) >= 68 && city.nganKho > city.danSo * .08 && city.khoLuong > city.danSo * .5) return 'AN_DAN';
  if (Number(state.batMan || 0) >= 72 && city.nganKho < city.danSo * .04) return 'CUONG_CHE';
  return 'DUNG_NGUOI_CU';
}

