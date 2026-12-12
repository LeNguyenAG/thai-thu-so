const SURNAMES = ['Lưu', 'Tào', 'Tôn', 'Trần', 'Triệu', 'Đặng', 'Vương', 'Lý', 'Phạm', 'Hoàng', 'Ngô', 'Đỗ'];
const MALE_NAMES = ['An', 'Bình', 'Dũng', 'Hùng', 'Kiên', 'Lâm', 'Minh', 'Nghĩa', 'Phong', 'Quân', 'Sơn', 'Trung'];
const FEMALE_NAMES = ['Anh', 'Châu', 'Dung', 'Hạnh', 'Lan', 'Mai', 'Nguyệt', 'Phương', 'Thảo', 'Vân', 'Yến', 'Hương'];

function seeded(seed) {
  let value = Math.abs(Number(seed) || 1) % 2147483647;
  return () => { value = value * 48271 % 2147483647; return (value - 1) / 2147483646; };
}

function allocate(total, weights) {
  const entries = Object.entries(weights); const sum = entries.reduce((value, [, weight]) => value + weight, 0);
  const result = {}; let used = 0;
  entries.forEach(([key, weight], index) => { const amount = index === entries.length - 1 ? total - used : Math.floor(total * weight / sum); result[key] = amount; used += amount; });
  return result;
}

export function populationStructure(city, buildings = []) {
  const population = Math.max(100, Number(city.danSo || 0));
  const war = city.trangThaiAnNinh === 'CHIEN_TRANH'; const unrest = Number(city.danY || 70) < 45;
  const highTax = Number(city.thueSuat || 0) > .25;
  const lowGrain = Number(city.khoLuong || 0) < population * .35;
  const refugeeRate = Math.min(.18, (war ? .055 : .012) + (unrest ? .035 : 0) + (highTax ? .025 : 0) + (lowGrain ? .025 : 0));
  const childrenRate = Math.max(.19, Math.min(.29, .245 + (Number(city.danY || 70) - 65) / 1200));
  const elderlyRate = .07;
  const dependents = allocate(population, { treEm: childrenRate, nguoiGia: elderlyRate, danLuuTan: refugeeRate, laoDong: Math.max(.3, 1 - childrenRate - elderlyRate - refugeeRate) });
  const levels = Object.fromEntries(buildings.map((row) => [row.loai, Number(row.capDo || 0)]));
  const specialty = city.chuyenMon;
  const weights = {
    nongDan: .5 + (specialty === 'CANH_TAC' ? .16 : 0) + (levels.NONG_TRAI || 0) * .006,
    thoThuCong: .21 + (['THU_CONG', 'KHAI_KHOANG'].includes(specialty) ? .13 : 0) + ((levels.XUONG_REN || 0) + (levels.PHUONG_DET || 0)) * .005,
    thuongNhan: .14 + (['THUONG_MAI', 'HANG_HAI'].includes(specialty) ? .14 : 0) + ((levels.CHO || 0) + (levels.CANG_THI || 0)) * .006,
    quanLai: .04 + (specialty === 'HOC_THUAT' ? .05 : 0) + ((levels.HOC_PHU || 0) + (levels.PHU_THAI_THU || 0)) * .003,
  };
  const workers = allocate(dependents.laoDong, weights);
  const morale = Math.max(.72, Math.min(1.08, Number(city.danY || 70) / 70));
  const security = city.trangThaiAnNinh === 'CHIEN_TRANH' ? .78 : city.trangThaiAnNinh === 'CANH_BAO' ? .9 : 1;
  const eligibleBase = Math.floor((workers.nongDan + workers.thoThuCong + workers.thuongNhan) * .265 * morale * security);
  const onlyChildRate = Math.max(.08, Math.min(.32, .2 - (Number(city.doPhonVinh || 55) - 55) / 900 + (war ? .04 : 0)));
  return { ...workers, treEm: dependents.treEm, nguoiGia: dependents.nguoiGia, danLuuTan: dependents.danLuuTan, dinhTrang: eligibleBase, tyLeConMot: onlyChildRate, total: population, source: { householdPopulation: population, workingAge: dependents.laoDong, eligibleMaleRate: .265, morale, security } };
}

export function volunteerPool(demographics, totalArmy = 0) {
  const gross = Math.max(0, Number(demographics?.dinhTrang || 0));
  const pay = Math.max(2, Number(demographics?.luongNhapNguCoBan || 8));
  const payFactor = Math.max(.5, Math.min(1, .45 + pay / 24));
  const willing = Math.floor(gross * payFactor);
  const recruitedThisYear = Math.max(0, Number(demographics?.dinhDaTuyenNam || 0));
  return { gross, pay, payFactor, willing, recruitedThisYear, totalArmy: Math.max(0, Number(totalArmy || 0)), available: Math.max(0, willing - recruitedThisYear) };
}

export function householdAt(city, year = 1, householdIndex = 0) {
  const worldYear = Math.max(1, Number(year || 1));
  const generation = Math.floor((worldYear - 1) / 18); const generationAge = (worldYear - 1) % 18;
  const random = seeded(Number(city.id || 1) * 1000003 + (Number(householdIndex) + 1) * 7919 + generation * 104729);
  const jobs = city.chuyenMon === 'CANH_TAC' ? ['NONG_DAN', 'NONG_DAN', 'NONG_DAN', 'THO_THU_CONG', 'THUONG_NHAN', 'QUAN_LAI'] : city.chuyenMon === 'KHAI_KHOANG' ? ['THO_MO', 'THO_MO', 'NONG_DAN', 'THO_THU_CONG', 'THUONG_NHAN', 'QUAN_LAI'] : ['NONG_DAN', 'THO_THU_CONG', 'THUONG_NHAN', 'THUONG_NHAN', 'QUAN_LAI'];
  const surname = SURNAMES[Math.floor(random() * SURNAMES.length)]; const head = MALE_NAMES[Math.floor(random() * MALE_NAMES.length)];
  const elderlyHead = random() < .09; const baseHeadAge = elderlyHead ? 55 : 23 + Math.floor(random() * 33); const headAge = baseHeadAge + generationAge;
  const oneChild = random() < .18; const children = oneChild ? 1 : Math.floor(random() * 6); const hasElder = random() < .34; const members = 2 + children + (hasElder ? 1 : 0);
  const maxChildBaseAge = Math.max(0, Math.min(24, baseHeadAge - 17));
  const childRows = Array.from({ length: children }, (_, childIndex) => { const male = random() < .52; const age = (maxChildBaseAge ? Math.floor(random() * (maxChildBaseAge + 1)) : 0) + generationAge; return { id: `CON_${childIndex + 1}_G${generation}`, ten: `${surname} ${male ? MALE_NAMES[Math.floor(random() * MALE_NAMES.length)] : FEMALE_NAMES[Math.floor(random() * FEMALE_NAMES.length)]}`, gioiTinh: male ? 'NAM' : 'NU', tuoi: age, duTuoiNhapNgu: male && age >= 18 && age <= 35 }; });
  const sons = childRows.filter((row) => row.gioiTinh === 'NAM'); const job = jobs[Math.floor(random() * jobs.length)]; const headEligible = headAge >= 18 && headAge <= 45 && random() < .72;
  const headSourceId = `CHU_HO_G${generation}`;
  const nguonDinh = [...(headEligible ? [{ id: headSourceId, ten: `${surname} ${head}`, tuoi: headAge, vaiTro: 'Chủ hộ' }] : []), ...childRows.filter((row) => row.duTuoiNhapNgu).map((row) => ({ id: row.id, ten: row.ten, tuoi: row.tuoi, vaiTro: 'Con trai' }))];
  const taiSan = Math.floor(120 + random() * (job === 'THUONG_NHAN' ? 12000 : job === 'QUAN_LAI' ? 8500 : job === 'THO_MO' ? 3200 : 2400));
  const wealth = taiSan < 600 ? ['BAN_HO', 'Bần hộ'] : taiSan < 2200 ? ['THUONG_HO', 'Thường hộ'] : taiSan < 6000 ? ['PHU_HO', 'Phú hộ'] : taiSan < 9500 ? ['HAO_PHU', 'Hào phú'] : ['THE_GIA', 'Thế gia'];
  const education = Math.max(0, Math.min(100, Math.round((job === 'QUAN_LAI' ? 55 : job === 'THUONG_NHAN' ? 30 : 10) + random() * 34)));
  const baseContribution = Math.round((taiSan / 120) + education * .8 + random() * 80);
  return { thanhId: city.id, householdIndex, maHo: `H${String(householdIndex + 1).padStart(7, '0')}`, tenChuHo: `${surname} ${head}`, tuoiChuHo: headAge, theHe: generation + 1, ngheNghiep: job, soThanhVien: members, soCon: children, soConTrai: sons.length, soConGai: children - sons.length, coNguoiGia: hasElder, conMot: children === 1, conMotLaNam: children === 1 && sons.length === 1, dinhTrang: nguonDinh.length, taiSan, hangGiaCanh: wealth[0], tenGiaCanh: wealth[1], hocVan: education, congHien: baseContribution, trungThanh: Math.floor(48 + random() * 49), conCai: childRows, nguonDinh };
}

export function representativeHouseholds(city, year = 1, count = 12, offset = 0) {
  return Array.from({ length: count }, (_, index) => householdAt(city, year, offset + index));
}

export function isPlayerAway(assignments = [], now = new Date(), minutes = 15) {
  const active = assignments.filter((row) => row.active && row.role === 'GOVERNOR' && row.user?.isActive !== false);
  if (!active.length) return true;
  const cutoff = new Date(now.getTime() - minutes * 60_000);
  return active.every((row) => !row.user?.lastActiveAt || new Date(row.user.lastActiveAt) < cutoff);
}

export function migrationAttractiveness(city, buildings = []) {
  const population = Math.max(100, Number(city?.danSo || 0));
  const tax = Number(city?.thueSuat ?? 0.12);
  const danY = Number(city?.danY ?? 70);
  const grain = Number(city?.khoLuong || 0);
  const war = city?.trangThaiAnNinh === 'CHIEN_TRANH';
  const alert = city?.trangThaiAnNinh === 'CANH_BAO';
  const levels = Object.fromEntries((buildings || city?.congTrinh || []).map((row) => [row.loai, Number(row.capDo || 0)]));
  const reliefBonus = Math.min(18, (levels.KHO_CUU_TE || 0) * 5);
  const schoolBonus = Math.min(14, (levels.TRUONG_LANG || 0) * 4);
  let score = 0;
  const reasons = [];

  if (tax <= 0.12) { score += 28; reasons.push(`Thuế nhẹ (${Math.round(tax * 100)}%)`); }
  else if (tax > 0.25) { score -= 32; reasons.push(`Thuế nặng (${Math.round(tax * 100)}%)`); }

  if (danY >= 75) { score += 24; reasons.push(`Dân ý cao (${danY})`); }
  else if (danY < 30) { score -= 42; reasons.push(`Dân ý kiệt quệ (${danY})`); }
  else if (danY < 45) { score -= 24; reasons.push(`Dân ý thấp (${danY})`); }

  if (grain >= population * 0.6) { score += 14; reasons.push('Kho lương dồi dào'); }
  else if (grain < population * 0.35) { score -= 24; reasons.push('Thiếu lương thực'); }

  if (war) { score -= 26; reasons.push('Chiến tranh'); }
  else if (alert) { score -= 8; reasons.push('Bất ổn trị an'); }
  else { score += 10; }

  if (reliefBonus > 0) { score += reliefBonus; reasons.push(`Kho cứu tế (+${reliefBonus})`); }
  if (schoolBonus > 0) { score += schoolBonus; reasons.push(`Trường làng (+${schoolBonus})`); }

  const clamped = Math.max(-100, Math.min(100, Math.round(score)));
  const status = clamped >= 35 ? 'THU_HUT' : clamped <= -20 ? 'LUU_TAN' : 'ON_DINH';
  return {
    score: clamped,
    status,
    label: status === 'THU_HUT' ? 'Nhân trị hút dân' : status === 'LUU_TAN' ? 'Dân bỏ đi lưu tán' : 'Dân cư ổn định',
    reasons,
  };
}

export function planRegionalMigration(citiesInRegion = []) {
  if (citiesInRegion.length < 2) return [];
  const scored = citiesInRegion.map((city) => ({ city, profile: migrationAttractiveness(city, city.congTrinh) }));
  const senders = scored.filter((item) => item.profile.status === 'LUU_TAN' && Number(item.city.danSo || 0) > 650);
  const receivers = scored.filter((item) => item.profile.status === 'THU_HUT').sort((a, b) => b.profile.score - a.profile.score);
  if (!senders.length || !receivers.length) return [];

  const transfers = [];
  for (const sender of senders) {
    const severity = Math.min(1, Math.abs(sender.profile.score) / 100);
    const rate = 0.0025 + severity * 0.0085;
    const rawMigrants = Math.min(450, Math.max(15, Math.floor(Number(sender.city.danSo || 0) * rate)));
    const safeMigrants = Math.min(rawMigrants, Math.max(0, Number(sender.city.danSo || 0) - 500));
    if (safeMigrants < 10) continue;
    const target = receivers.find((r) => r.city.id !== sender.city.id);
    if (!target) continue;
    transfers.push({
      fromId: sender.city.id,
      fromName: sender.city.ten,
      toId: target.city.id,
      toName: target.city.ten,
      migrants: safeMigrants,
      households: Math.max(2, Math.floor(safeMigrants / 5)),
      fromReasons: sender.profile.reasons,
      toReasons: target.profile.reasons,
    });
  }
  return transfers;
}
