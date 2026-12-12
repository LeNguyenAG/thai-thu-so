import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { LoaiDiaHinh, Prisma } = require('@prisma/client');
const requiredTerrains = ['SONG', 'DONG_BANG', 'NUI', 'RUNG', 'BIEN', 'HO', 'SA_MAC', 'DOI'];
const availableTerrains = new Set(Object.values(LoaiDiaHinh || {}));
const missing = requiredTerrains.filter((terrain) => !availableTerrains.has(terrain));

if (missing.length) {
  console.error(`[PRISMA KHONG DONG BO] Thieu enum dia hinh: ${missing.join(', ')}`);
  console.error('Hay dong moi cua so dang chay, sau do chay lai bo cap nhat v1.5.1.');
  process.exit(1);
}

const worldState = Prisma.dmmf.datamodel.models.find((model) => model.name === 'WorldState');
if (!worldState?.fields.some((field) => field.name === 'mauSacChau')) {
  console.error('[PRISMA KHONG DONG BO] WorldState thieu truong mauSacChau.');
  process.exit(1);
}
if (!worldState?.fields.some((field) => field.name === 'timeSkipRunning')) {
  console.error('[PRISMA KHONG DONG BO] WorldState thieu truong timeSkipRunning.');
  process.exit(1);
}
const battle = Prisma.dmmf.datamodel.models.find((model) => model.name === 'TranDanh');
if (!battle?.fields.some((field) => field.name === 'thoiGianHanhQuanGio')) {
  console.error('[PRISMA KHONG DONG BO] TranDanh thieu truong thoiGianHanhQuanGio.');
  process.exit(1);
}
const road = Prisma.dmmf.datamodel.models.find((model) => model.name === 'TuyenDuong');
const scout = Prisma.dmmf.datamodel.models.find((model) => model.name === 'BaoCaoDoTham');
if (!road || !scout?.fields.some((field) => field.name === 'sanSangAt')) {
  console.error('[PRISMA KHONG DONG BO] Thieu quan lo hoac thoi gian trinh sat v1.7.0.');
  process.exit(1);
}

const requiredTreasuryModels = ['ChinhSachThueHoangGia', 'QuocKhoTaiNguyen', 'ThueTaiNguyenNam', 'LichSuQuocKho'];
const availableModels = new Set(Prisma.dmmf.datamodel.models.map((model) => model.name));
const missingTreasuryModels = requiredTreasuryModels.filter((model) => !availableModels.has(model));
if (missingTreasuryModels.length) {
  console.error(`[PRISMA KHONG DONG BO] Thieu model quoc kho v1.28.0: ${missingTreasuryModels.join(', ')}`);
  console.error('Hay chay lai bo cap nhat v1.28.0 de tao lai Prisma Client.');
  process.exit(1);
}

const requiredPopulationModels = ['DanCuThanh', 'HoDanMau', 'NhatKyDanCu'];
const missingPopulationModels = requiredPopulationModels.filter((model) => !availableModels.has(model));
const userModel = Prisma.dmmf.datamodel.models.find((model) => model.name === 'User');
const cityModel = Prisma.dmmf.datamodel.models.find((model) => model.name === 'Thanh');
if (missingPopulationModels.length || !userModel?.fields.some((field) => field.name === 'lastActiveAt') || !cityModel?.fields.some((field) => field.name === 'aiHoTroKhiVang')) {
  console.error(`[PRISMA KHONG DONG BO] Thieu ho tich/diem danh v1.30.0: ${missingPopulationModels.join(', ') || 'truong User/Thanh'}`);
  console.error('Hay chay lai bo cap nhat v1.30.0 de tao lai Prisma Client.');
  process.exit(1);
}

const requiredCivilModels = ['TuyenDinhHoDan', 'TinhTrangDanChung'];
const missingCivilModels = requiredCivilModels.filter((model) => !availableModels.has(model));
const populationModel = Prisma.dmmf.datamodel.models.find((model) => model.name === 'DanCuThanh');
if (missingCivilModels.length || !populationModel?.fields.some((field) => field.name === 'dinhDaTuyenNam')) {
  console.error(`[PRISMA KHONG DONG BO] Thieu ho dan day du/phan loan v1.31.0: ${missingCivilModels.join(', ') || 'dinhDaTuyenNam'}`);
  console.error('Hay chay lai bo cap nhat v1.31.0 de tao lai Prisma Client.');
  process.exit(1);
}

console.log(`Prisma Client hop le: ${requiredTerrains.join(', ')}; co ho tich day du, tuyen dinh theo ho va phan loan v1.31.0.`);
