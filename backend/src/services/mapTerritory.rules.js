export const TERRITORY_SITES = {
  LUONG_CHAU: [69, 22], TINH_CHAU: [79, 43], U_CHAU: [88, 72], KY_CHAU: [72, 61],
  THANH_CHAU: [66, 82], DUYEN_CHAU: [58, 66], TU_LE: [58, 46], DU_CHAU: [47, 60],
  TU_CHAU: [49, 80], KINH_CHAU: [34, 52], DUONG_CHAU: [29, 75], ICH_CHAU: [31, 24],
  GIAO_CHAU: [9, 56], TAY_VUC: [60, 1], KHUONG: [42, 4], HUNG_NO: [96, 43],
  TIEN_TI: [103, 68], O_HOAN: [99, 93], CAO_CAU_LY: [81, 104], SON_VIET: [27, 101],
  NAM_MAN: [5, 18], LAM_AP: [-5, 58],
};

export function territoryAt(x, y) {
  return Object.entries(TERRITORY_SITES).reduce((best, [code, point]) => {
    const distance = (Number(x) - point[0]) ** 2 + (Number(y) - point[1]) ** 2;
    return !best || distance < best.distance ? { code, distance } : best;
  }, null).code;
}

export function isPointInTerritory(code, x, y) {
  return territoryAt(x, y) === code;
}

export function fitPointToTerritory(code, x, y) {
  if (!TERRITORY_SITES[code] || isPointInTerritory(code, x, y)) return { x: Number(x), y: Number(y), changed: false };
  const target = TERRITORY_SITES[code];
  let nextX = Number(x); let nextY = Number(y);
  for (let step = 0; step < 12 && !isPointInTerritory(code, nextX, nextY); step += 1) {
    nextX = nextX * .68 + target[0] * .32;
    nextY = nextY * .68 + target[1] * .32;
  }
  return { x: Math.round(nextX * 10) / 10, y: Math.round(nextY * 10) / 10, changed: true };
}
