export const SILVER_PER_GOLD = 120;
export const CURRENCY_EXCHANGE = {
  buyGoldSilverRate: 126,
  sellGoldSilverRate: 114,
  spreadPercent: 5,
};

const levelOf = (buildings, type) => Number((buildings || []).find((row) => row.loai === type)?.capDo || 0);
const stockOf = (inventory, type) => Number(inventory?.[type] || 0);

export function currencyWorkshopForecast(city, buildings = [], inventory = {}, hourlyOutput = {}) {
  const specialized = city?.chuyenMon === 'KHAI_KHOANG';
  const silverLevel = levelOf(buildings, 'XUONG_DUC_BAC');
  const goldLevel = levelOf(buildings, 'LO_LUYEN_VANG');
  const availableSilverOre = stockOf(inventory, 'BAC_THO') + stockOf(hourlyOutput, 'BAC_THO');
  const availableGoldOre = stockOf(inventory, 'SA_KHOANG_VANG') + stockOf(hourlyOutput, 'SA_KHOANG_VANG');
  const availableWood = stockOf(inventory, 'GO') + stockOf(hourlyOutput, 'GO');

  if (!specialized) return {
    specialized: false, silverMinted: 0, goldSmelted: 0, consumes: {},
    reason: 'Chỉ thành chuyên môn Khai khoáng mới được luyện kim và đúc tiền; thành khác mua vàng tại Kim ngân cục.',
  };

  const silverOre = Math.min(availableSilverOre, silverLevel * 8);
  const silverWood = Math.min(Math.floor(availableWood / 2), Math.ceil(silverOre / 2));
  const effectiveSilverOre = Math.min(silverOre, silverWood * 2);
  const woodAfterSilver = Math.max(0, availableWood - Math.ceil(effectiveSilverOre / 2));
  const goldOre = Math.min(availableGoldOre, goldLevel * 2, Math.floor(woodAfterSilver / 2));
  const consumes = {};
  if (effectiveSilverOre) { consumes.BAC_THO = effectiveSilverOre; consumes.GO = Math.ceil(effectiveSilverOre / 2); }
  if (goldOre) { consumes.SA_KHOANG_VANG = goldOre; consumes.GO = (consumes.GO || 0) + goldOre * 2; }
  return {
    specialized: true,
    silverMinted: effectiveSilverOre * (22 + silverLevel * 2),
    goldSmelted: goldOre * (1 + Math.floor(goldLevel / 5)),
    consumes,
    reason: silverLevel || goldLevel ? 'Sản lượng phụ thuộc cấp xưởng, quặng và củi thực có trong kho.' : 'Chưa có xưởng đúc bạc hoặc lò luyện vàng.',
  };
}

export function currencyExchangeQuote(direction, goldAmount) {
  const amount = Math.max(1, Math.floor(Number(goldAmount) || 0));
  if (direction === 'BUY_GOLD') return { direction, gold: amount, silver: amount * CURRENCY_EXCHANGE.buyGoldSilverRate, rate: CURRENCY_EXCHANGE.buyGoldSilverRate };
  if (direction === 'SELL_GOLD') return { direction, gold: amount, silver: amount * CURRENCY_EXCHANGE.sellGoldSilverRate, rate: CURRENCY_EXCHANGE.sellGoldSilverRate };
  throw new Error('Hướng đổi tiền không hợp lệ.');
}

export function normalizedLegacyGold(value, city = null) {
  if (Number(value) !== 10000) return Number(value || 0);
  if (!city) return 2500;
  return Math.max(120, Math.min(1500, Math.round(120 + Number(city.capDoThanh || 1) * 35 + Number(city.doPhonVinh || 55) * 3)));
}
