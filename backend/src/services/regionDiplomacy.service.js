import prisma from '../config/prisma.js';

export const REGION_CATALOG = {
  LUONG_CHAU: 'Lương Châu', TINH_CHAU: 'Tịnh Châu', U_CHAU: 'U Châu', KY_CHAU: 'Ký Châu',
  THANH_CHAU: 'Thanh Châu', DUYEN_CHAU: 'Duyện Châu', TU_LE: 'Tư Lệ', DU_CHAU: 'Dự Châu',
  TU_CHAU: 'Từ Châu', KINH_CHAU: 'Kinh Châu', DUONG_CHAU: 'Dương Châu', ICH_CHAU: 'Ích Châu',
  GIAO_CHAU: 'Giao Châu', TAY_VUC: 'Tây Vực', KHUONG: 'Khương', HUNG_NO: 'Hung Nô',
  TIEN_TI: 'Tiên Ti', O_HOAN: 'Ô Hoàn', CAO_CAU_LY: 'Cao Câu Ly', SON_VIET: 'Sơn Việt',
  NAM_MAN: 'Nam Man', LAM_AP: 'Lâm Ấp',
};

export const REGION_CODES = Object.keys(REGION_CATALOG);
export const controlledRegion = (city) => city?.vungKiemSoat || city?.chau || null;
export const regionPair = (a, b) => [String(a), String(b)].sort().join('::');

export function regionRelationsMap(rows = []) {
  return new Map(rows.map((row) => [regionPair(row.vungNguon, row.vungDich), row]));
}

export function regionRelation(a, b, relations = new Map()) {
  if (!a || !b) return null;
  if (a === b) return { quanHe: 'DONG_MINH', choMuonQuan: true, noiBoVung: true };
  return relations.get(regionPair(a, b)) || null;
}

export function areRegionAllies(cityA, cityB, relations = new Map(), requireArmyAccess = false) {
  const relation = regionRelation(controlledRegion(cityA), controlledRegion(cityB), relations);
  return relation?.quanHe === 'DONG_MINH' && (!requireArmyAccess || relation.choMuonQuan);
}

export function canAttackByRegion(attacker, target, relations = new Map()) {
  if (!attacker || !target || attacker.id === target.id) return false;
  const attackerRegion = controlledRegion(attacker);
  const targetRegion = controlledRegion(target);
  if (attackerRegion === targetRegion) return false;
  return regionRelation(attackerRegion, targetRegion, relations)?.quanHe !== 'DONG_MINH';
}

export async function loadRegionRelations(db = prisma) {
  return regionRelationsMap(await db.quanHeVung.findMany());
}

export async function canGovernRegionDiplomacy(user, regionCode, db = prisma) {
  if (['KING', 'ADMIN'].includes(user.systemRole)) return true;
  return Boolean(await db.tuocVi.findFirst({
    where: { userId: user.id, active: true, capBac: 'VUONG', phamViVung: regionCode },
    select: { id: true },
  }));
}

export function regionName(code) {
  return REGION_CATALOG[code] || String(code || 'Chưa xác định').replaceAll('_', ' ');
}
