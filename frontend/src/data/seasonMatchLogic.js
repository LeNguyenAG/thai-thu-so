/**
 * Logic Mùa Giải & Đế Chế Thống Nhất (dùng chung cho Chiến Thế Lực Local & Đấu Online):
 * 1. Nếu Đế chế A chiếm trọn vùng B -> mọi trận liên quan tới B đều quy về Đế chế A (mang theo cả A + B + thành chiếm lẻ!).
 * 2. Nếu Đế chế A chiếm 1 phần (VD: 3 thành của B) -> ghi nhớ đúng danh sách `ownedCityCodes` để trận sau 3 thành đó xuất hiện ngay trong bản đồ phe A!
 * 3. CẤM 2 vùng đều thuộc trọn vẹn CÙNG 1 Đế chế tự tuyên chiến với nhau trong 1 Mùa Giải!
 * 4. Gợi ý các vùng ĐỐI THỦ hợp lệ giáp biên giới thực tế của toàn Đế chế (VD: A chiếm B, D giáp B => gợi ý A đánh D!).
 */

export function resolveControllingEmpireClient(season, regionCode, fallbackLocalRecords = null) {
  const terr = season?.territories?.[regionCode];
  if (terr?.dominantEmpireCode) return terr.dominantEmpireCode;
  if (terr?.shares?.[0]?.empireCode) return terr.shares[0].empireCode;
  if (fallbackLocalRecords?.[regionCode]?.ownerCode) return fallbackLocalRecords[regionCode].ownerCode;
  return regionCode;
}

export function isRegionFullyOwnedClient(season, regionCode, empireCode, fallbackLocalRecords = null) {
  const terr = season?.territories?.[regionCode];
  if (terr?.shares?.length) {
    return !terr.isSplit && terr.shares.length === 1 && terr.shares[0].empireCode === empireCode;
  }
  const owner = fallbackLocalRecords?.[regionCode]?.ownerCode || regionCode;
  return owner === empireCode;
}

export function resolveEmpireBundleClient(season, regionCode, regionsByCode = {}, fallbackLocalRecords = null) {
  const empireCode = resolveControllingEmpireClient(season, regionCode, fallbackLocalRecords);
  const extraRegionShares = [];
  const seenExtra = new Set([regionCode]);
  const territories = season?.territories || {};

  // 1. Lấy tất cả các vùng (trọn vẹn HOẶC chiếm 1 phần với đúng danh sách cityOwners!) mà Đế chế này đang nắm giữ!
  for (const [rCode, t] of Object.entries(territories)) {
    const sh = t?.shares?.find((s) => s.empireCode === empireCode);
    const ownedCityCodes = [];
    if (t?.cityOwners && typeof t.cityOwners === 'object') {
      for (const [cCode, ownerEmp] of Object.entries(t.cityOwners)) {
        if (ownerEmp === empireCode) ownedCityCodes.push(cCode);
      }
    }
    if (rCode === regionCode) {
      // Nếu vùng chính đang bị chia 2 màu, vẫn gửi ownedCityCodes nếu có để engine chia thành chuẩn xác
      if (t?.isSplit && ownedCityCodes.length) {
        extraRegionShares.push({ regionCode: rCode, share: sh?.share || 50, ownedCityCodes });
      }
      continue;
    }
    if (seenExtra.has(rCode)) continue;
    if ((sh && sh.share >= 15) || ownedCityCodes.length > 0) {
      seenExtra.add(rCode);
      extraRegionShares.push({
        regionCode: rCode,
        share: sh?.share || Math.round((ownedCityCodes.length / Math.max(1, (regionsByCode[rCode]?.cities?.length || 4))) * 100),
        ownedCityCodes,
      });
    }
  }

  // 2. Fallback từ bản ghi Local nếu chưa có Season server
  if (fallbackLocalRecords && typeof fallbackLocalRecords === 'object') {
    for (const [rCode, rec] of Object.entries(fallbackLocalRecords)) {
      if (seenExtra.has(rCode)) continue;
      if (rec?.ownerCode === empireCode) {
        seenExtra.add(rCode);
        extraRegionShares.push({ regionCode: rCode, share: 100, ownedCityCodes: [] });
      }
    }
  }

  // 3. Nếu người chơi chọn vùng B (vốn bị A chiếm trọn) làm vùng đại diện,
  // vùng gốc A đương nhiên nằm trong extraRegionShares để cả A + B đều xuất hiện trên sa bàn!
  return {
    empireCode,
    empireName: regionsByCode[empireCode]?.name || empireCode,
    extraRegionShares,
  };
}

/**
 * Tính danh sách GỢI Ý CÁC VÙNG CÓ THỂ TIẾN ĐÁNH giáp biên giới thực tế của Đế chế!
 */
export function computeEmpireAttackableTargets(season, attackerRegionCode, regionsByCode = {}, fallbackLocalRecords = null) {
  const empireCode = resolveControllingEmpireClient(season, attackerRegionCode, fallbackLocalRecords);
  const territories = season?.territories || {};
  const allCodes = Object.keys(regionsByCode);
  const controlled = [];

  for (const rCode of allCodes) {
    const t = territories[rCode];
    const hasShare = t?.shares?.some((s) => s.empireCode === empireCode && s.share > 0);
    const localOwn = !t && (fallbackLocalRecords?.[rCode]?.ownerCode || rCode) === empireCode;
    if (hasShare || localOwn) controlled.push(rCode);
  }
  if (!controlled.includes(attackerRegionCode)) controlled.push(attackerRegionCode);

  const targetsMap = new Map();
  for (const fromCode of controlled) {
    const reg = regionsByCode[fromCode];
    for (const nbCode of reg?.neighbors || []) {
      if (!regionsByCode[nbCode]) continue;
      if (isRegionFullyOwnedClient(season, nbCode, empireCode, fallbackLocalRecords)) continue;
      if (targetsMap.has(nbCode)) continue;
      const nbTerr = territories[nbCode];
      const defEmp = resolveControllingEmpireClient(season, nbCode, fallbackLocalRecords);
      targetsMap.set(nbCode, {
        regionCode: nbCode,
        regionName: regionsByCode[nbCode]?.name || nbCode,
        defenderEmpireCode: defEmp,
        defenderEmpireName: regionsByCode[defEmp]?.name || defEmp,
        isSplit: Boolean(nbTerr?.isSplit),
        viaRegionCode: fromCode,
        viaRegionName: reg?.name || fromCode,
      });
    }
  }

  // Cũng gợi ý các vùng đang chia 2 màu mà Đế chế này đang giữ 1 phần (có thể đánh tiếp để thống nhất!)
  for (const rCode of controlled) {
    const t = territories[rCode];
    if (t?.isSplit && !targetsMap.has(rCode)) {
      const other = t.shares?.find((s) => s.empireCode !== empireCode);
      const defEmp = other?.empireCode || resolveControllingEmpireClient(season, rCode, fallbackLocalRecords);
      targetsMap.set(rCode, {
        regionCode: rCode,
        regionName: regionsByCode[rCode]?.name || rCode,
        defenderEmpireCode: defEmp,
        defenderEmpireName: regionsByCode[defEmp]?.name || defEmp,
        isSplit: true,
        viaRegionCode: rCode,
        viaRegionName: regionsByCode[rCode]?.name || rCode,
      });
    }
  }

  return {
    empireCode,
    empireName: regionsByCode[empireCode]?.name || empireCode,
    controlledRegions: controlled,
    targets: Array.from(targetsMap.values()),
  };
}

/**
 * Kiểm tra hợp lệ: CẤM 2 vùng thuộc trọn vẹn CÙNG 1 Đế chế tuyên chiến đánh lẫn nhau trong cùng 1 Mùa!
 */
export function validateClientMatchup(season, regionCodes = [], regionsByCode = {}, fallbackLocalRecords = null) {
  const seenFullByEmpire = new Map();
  for (const rCode of regionCodes) {
    if (!rCode) continue;
    const t = season?.territories?.[rCode];
    const empCode = resolveControllingEmpireClient(season, rCode, fallbackLocalRecords);
    const isFull = !t?.isSplit;
    if (isFull) {
      if (seenFullByEmpire.has(empCode)) {
        const prevCode = seenFullByEmpire.get(empCode);
        const empName = regionsByCode[empCode]?.name || empCode;
        const n1 = regionsByCode[prevCode]?.name || prevCode;
        const n2 = regionsByCode[rCode]?.name || rCode;
        return {
          ok: false,
          reason: `⚠ Không hợp lệ: ${n1} và ${n2} đều thuộc Đế chế ${empName} trong Mùa này — không thể tự đánh nhau! Hãy chọn đối thủ thuộc đế chế khác.`,
        };
      }
      seenFullByEmpire.set(empCode, rCode);
    }
  }
  return { ok: true };
}

/**
 * Tính điểm thực lực tương đối của 1 vùng / Đế chế (cộng cả vùng trực thuộc & số thành thật)
 * để chia cặp / chia tổ đội (2 Team hoặc 3 Team) ĐỀU SỨC NHẤT!
 */
export function computeRegionPowerRating(season, regionCode, regionsByCode = {}, fallbackLocalRecords = null) {
  const bundle = resolveEmpireBundleClient(season, regionCode, regionsByCode, fallbackLocalRecords);
  const reg = regionsByCode[regionCode];
  const baseCities = Array.isArray(reg?.cities) ? reg.cities.length : 4;
  const avgLv = reg?.cities?.length
    ? reg.cities.reduce((s, c) => s + Number(c.capDoThanh || 3), 0) / reg.cities.length
    : 4;
  let extraWeight = 0;
  for (const ex of bundle.extraRegionShares || []) {
    extraWeight += Math.max(0.25, Number(ex.share || 50) / 100);
  }
  const milScore = Number(fallbackLocalRecords?.[regionCode]?.militaryScore || 0);
  return Math.round(60 + baseCities * 14 + avgLv * 6 + extraWeight * 65 + Math.min(80, milScore * 0.15));
}

/**
 * Thuật toán chia Team cân bằng thực lực (Greedy LPT):
 * Xếp các thế lực từ mạnh nhất -> yếu nhất, luôn gán vào đội đang có tổng thực lực thấp nhất (và còn chỗ)
 * => Đội 1 / Đội 2 (/ Đội 3) cân kèo sát nút (~48%–52%), không bị lệch 1 bên toàn đế chế lớn!
 */
export function autoBalanceTeams(regionCodes = [], teamCount = 2, season = null, regionsByCode = {}, fallbackLocalRecords = null) {
  const n = regionCodes.length;
  const k = Math.max(2, Math.min(3, Math.floor(teamCount) || 2));
  const maxPerTeam = Math.ceil(n / k);
  const items = regionCodes.map((code, idx) => ({
    idx,
    code,
    name: regionsByCode[code]?.name || code,
    power: computeRegionPowerRating(season, code, regionsByCode, fallbackLocalRecords),
  })).sort((a, b) => b.power - a.power);

  const buckets = Array.from({ length: k }, (_, ti) => ({
    teamId: `TEAM_${ti + 1}`,
    totalPower: 0,
    members: [],
  }));

  for (const item of items) {
    const eligible = buckets
      .filter((b) => b.members.length < maxPerTeam)
      .sort((a, b) => a.totalPower - b.totalPower || a.members.length - b.members.length);
    const pick = eligible[0] || buckets[0];
    pick.members.push(item);
    pick.totalPower += item.power;
  }

  const teamAssignments = new Array(n).fill('TEAM_1');
  const sumPower = Math.max(1, buckets.reduce((s, b) => s + b.totalPower, 0));
  const teamTotals = buckets.map((b) => {
    for (const m of b.members) teamAssignments[m.idx] = b.teamId;
    return {
      teamId: b.teamId,
      totalPower: b.totalPower,
      pct: Math.round((b.totalPower / sumPower) * 100),
      names: b.members.map((m) => m.name),
    };
  });
  const powers = teamTotals.map((t) => t.totalPower);
  const maxP = Math.max(...powers, 1);
  const minP = powers.length ? Math.min(...powers) : 0;
  const balanceScore = Math.round((minP / maxP) * 100);
  return {
    teamAssignments,
    teamTotals,
    balanceScore,
    isBalanced: balanceScore >= 82,
  };
}
