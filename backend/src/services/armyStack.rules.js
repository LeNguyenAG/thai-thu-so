export const ARMY_STACK_SEPARATOR = '@';

export function normalizeArmyTier(value = 1) {
  return Math.max(1, Math.min(10, Math.floor(Number(value) || 1)));
}

export function armyStackKey(type, tier = 1) {
  return `${type}${ARMY_STACK_SEPARATOR}${normalizeArmyTier(tier)}`;
}

export function parseArmyStackKey(value, fallbackTier = 1) {
  const [binhChung, rawTier] = String(value || '').split(ARMY_STACK_SEPARATOR);
  return { binhChung, capDo: normalizeArmyTier(rawTier || fallbackTier) };
}

export function armyRowKey(row) {
  return armyStackKey(row?.binhChung, row?.capDo);
}

export function armyRowsToObject(rows = [], field = 'soLuong') {
  return rows.reduce((result, row) => {
    const key = armyRowKey(row);
    result[key] = Number(result[key] || 0) + Math.max(0, Number(row?.[field] || 0));
    return result;
  }, {});
}

export function aggregateArmyByType(army = {}) {
  return Object.entries(army || {}).reduce((result, [key, value]) => {
    const { binhChung } = parseArmyStackKey(key);
    result[binhChung] = Number(result[binhChung] || 0) + Math.max(0, Number(value) || 0);
    return result;
  }, {});
}

export function armyAvailability(rows = []) {
  return rows.reduce((result, row) => {
    result[armyRowKey(row)] = Math.max(0, Number(row.soLuong || 0) - Number(row.dangThuThanh || 0));
    return result;
  }, {});
}

export function armyStackWhere(thanhId, key, fallbackTier = 1) {
  const { binhChung, capDo } = parseArmyStackKey(key, fallbackTier);
  return { thanhId_binhChung_capDo: { thanhId: Number(thanhId), binhChung, capDo } };
}
