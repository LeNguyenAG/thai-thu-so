import crypto from 'node:crypto';

export const CLIMATE_PROFILES = {
  LUONG_CHAU: { name: 'Cao nguyên khô lạnh', temperature: -4, humidity: -18, wind: 14 },
  TINH_CHAU: { name: 'Ôn đới lục địa', temperature: -4, humidity: -8, wind: 10 },
  U_CHAU: { name: 'Phương bắc giá lạnh', temperature: -7, humidity: -4, wind: 13 },
  KY_CHAU: { name: 'Đồng bằng phương bắc', temperature: -3, humidity: 2, wind: 7 },
  THANH_CHAU: { name: 'Duyên hải phương bắc', temperature: -2, humidity: 12, wind: 11 },
  DUYEN_CHAU: { name: 'Đồng bằng ôn hòa', temperature: 0, humidity: 5, wind: 5 },
  TU_LE: { name: 'Lòng chảo trung nguyên', temperature: 0, humidity: 0, wind: 4 },
  DU_CHAU: { name: 'Trung nguyên ấm', temperature: 2, humidity: 4, wind: 4 },
  TU_CHAU: { name: 'Hạ lưu Hoài–Tứ', temperature: 3, humidity: 13, wind: 6 },
  KINH_CHAU: { name: 'Sông hồ cận nhiệt', temperature: 5, humidity: 18, wind: 3 },
  DUONG_CHAU: { name: 'Giang Nam ẩm ấm', temperature: 7, humidity: 23, wind: 5 },
  ICH_CHAU: { name: 'Bồn địa Tây Xuyên', temperature: 4, humidity: 17, wind: -4 },
  GIAO_CHAU: { name: 'Nhiệt đới gió mùa', temperature: 10, humidity: 31, wind: 4 },
  TAY_VUC: { name: 'Hoang mạc Tây Vực', temperature: 1, humidity: -34, wind: 16 },
  KHUONG: { name: 'Sơn nguyên Khương', temperature: -8, humidity: -12, wind: 16 },
  HUNG_NO: { name: 'Thảo nguyên phương bắc', temperature: -10, humidity: -20, wind: 20 },
  TIEN_TI: { name: 'Thảo nguyên giá rét', temperature: -12, humidity: -16, wind: 22 },
  O_HOAN: { name: 'Đông bắc lạnh khô', temperature: -11, humidity: -10, wind: 18 },
  CAO_CAU_LY: { name: 'Sơn địa đông bắc', temperature: -9, humidity: 8, wind: 12 },
  SON_VIET: { name: 'Sơn lâm cận nhiệt', temperature: 7, humidity: 25, wind: 1 },
  NAM_MAN: { name: 'Cao nguyên nhiệt đới', temperature: 8, humidity: 26, wind: 2 },
  LAM_AP: { name: 'Duyên hải nhiệt đới', temperature: 12, humidity: 34, wind: 9 },
};

export const SEASON_CLIMATE = {
  1: { name: 'Xuân', temperature: 3, humidity: 12 },
  2: { name: 'Hạ', temperature: 11, humidity: 6 },
  3: { name: 'Thu', temperature: 2, humidity: -2 },
  4: { name: 'Đông', temperature: -9, humidity: -8 },
};

const TERRAIN_CLIMATE = {
  DONG_BANG: { temperature: 0, humidity: 0 }, NUI: { temperature: -6, humidity: 5 },
  SONG: { temperature: -1, humidity: 14 }, RUNG: { temperature: -2, humidity: 13 },
  BIEN: { temperature: 1, humidity: 20 }, HO: { temperature: -1, humidity: 17 },
  SA_MAC: { temperature: 5, humidity: -30 }, DOI: { temperature: -3, humidity: 3 },
};

const WEATHER_LABELS = {
  QUANG_DANG: 'Quang đãng', MUA_LON: 'Mưa lớn', SUONG_MU: 'Sương mù',
  GIO_MANH: 'Gió mạnh', BAO_TUYET: 'Bão tuyết', NANG_GAT: 'Nắng gắt',
};

function seededUnit(seed) {
  const digest = crypto.createHash('sha256').update(seed).digest();
  return digest.readUInt32BE(0) / 0xffffffff;
}

function clamp(value, min, max) { return Math.max(min, Math.min(max, value)); }

function weightedWeather(weights, roll) {
  const entries = Object.entries(weights).filter(([, weight]) => weight > 0);
  const total = entries.reduce((sum, [, weight]) => sum + weight, 0);
  let cursor = roll * total;
  for (const [weather, weight] of entries) {
    cursor -= weight;
    if (cursor <= 0) return weather;
  }
  return 'QUANG_DANG';
}

export function climateAt(city, period, slot = new Date()) {
  const region = CLIMATE_PROFILES[city?.chau] || { name: 'Khí hậu trung tính', temperature: 0, humidity: 0, wind: 0 };
  const season = SEASON_CLIMATE[period?.season] || SEASON_CLIMATE[1];
  const terrain = TERRAIN_CLIMATE[city?.loaiDiaHinh] || TERRAIN_CLIMATE.DONG_BANG;
  const latitudePenalty = (Number(city?.toaDoY || 50) - 50) * 0.13;
  const hourSeed = `${city?.id || city?.slug}:${period?.year}:${period?.season}:${slot.toISOString().slice(0, 13)}`;
  const dailyWave = Math.sin(((slot.getUTCHours() + 7 - 8) / 24) * Math.PI * 2) * 3;
  const variation = (seededUnit(`${hourSeed}:temperature`) - .5) * 8;
  const temperature = Math.round((18 + region.temperature + season.temperature + terrain.temperature - latitudePenalty + dailyWave + variation) * 10) / 10;
  const humidity = clamp(Math.round(52 + region.humidity + season.humidity + terrain.humidity + (seededUnit(`${hourSeed}:humidity`) - .5) * 18), 8, 98);
  const wind = clamp(Math.round(7 + region.wind + seededUnit(`${hourSeed}:wind`) * 20), 2, 52);
  const weights = {
    QUANG_DANG: 32 + Math.max(0, 62 - humidity) * .22,
    MUA_LON: Math.max(0, humidity - 55) * .9 + (period?.season === 2 && region.temperature >= 5 ? 13 : 0),
    SUONG_MU: Math.max(0, humidity - 60) * .42 + (wind < 13 ? 8 : 0),
    GIO_MANH: Math.max(0, wind - 18) * 1.15 + (region.wind >= 10 ? 7 : 0),
    BAO_TUYET: temperature <= 3 ? Math.max(0, 6 - temperature) * 2.7 + humidity * .1 + (period?.season === 4 ? 16 : 0) : 0,
    NANG_GAT: temperature >= 29 ? Math.max(0, temperature - 27) * 2.5 + Math.max(0, 58 - humidity) * .25 + (period?.season === 2 ? 10 : 0) : 0,
  };
  const weather = weightedWeather(weights, seededUnit(`${hourSeed}:weather`));
  const intensity = 1 + Math.floor(seededUnit(`${hourSeed}:intensity`) * 3);
  const weatherPenalty = {
    QUANG_DANG: 1.04, MUA_LON: [1, .99, .94, .88][intensity], SUONG_MU: [1, .99, .97, .95][intensity],
    GIO_MANH: [1, .97, .93, .89][intensity], BAO_TUYET: [1, .92, .86, .8][intensity], NANG_GAT: [1, .95, .9, .85][intensity],
  }[weather];
  const moistureBenefit = ['QUANG_DANG', 'SUONG_MU'].includes(weather) ? clamp((humidity - 45) / 700, -.035, .045) : 0;
  const productionFactor = weatherPenalty + moistureBenefit;
  return {
    profile: region.name,
    season: period?.season || 1,
    temperature,
    humidity,
    wind,
    weather,
    weatherLabel: WEATHER_LABELS[weather],
    intensity,
    animationSeed: Math.floor(seededUnit(`${hourSeed}:animation`) * 10000),
    productionFactor: Math.round(clamp(productionFactor, .8, 1.08) * 100) / 100,
    severe: intensity >= 2 && ['BAO_TUYET', 'MUA_LON', 'NANG_GAT', 'GIO_MANH'].includes(weather),
  };
}

export function climateSummary(city, period, slot = new Date()) {
  const climate = climateAt(city, period, slot);
  return `${climate.profile} · ${climate.temperature}°C · ${climate.weatherLabel}`;
}
