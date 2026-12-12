import bcrypt from 'bcryptjs';
import { PrismaClient } from '@prisma/client';
import { normalizeDatabaseUrl } from '../src/config/databaseUrl.js';
import { INITIAL_RESOURCES, RESOURCE_TYPES, defaultBuildingsForTerrain } from '../src/services/resourceEconomy.rules.js';
import { ensureCityMilitary } from '../src/services/military.service.js';
import { ensureCityTalents } from '../src/services/talent.service.js';
import { ensureStrategicSites } from '../src/services/strategicSites.service.js';
import { processCourtWorld } from '../src/services/court.service.js';
import { synchronizeRegionColors } from '../src/services/regionGovernance.service.js';
import { ensureImperialTreasury } from '../src/services/imperialTreasury.service.js';

const normalizedDatabaseUrl = normalizeDatabaseUrl(process.env.DATABASE_URL, process.env.DB_SSL);
if (normalizedDatabaseUrl) {
  process.env.DATABASE_URL = normalizedDatabaseUrl;
}
const prisma = new PrismaClient(
  normalizedDatabaseUrl ? { datasources: { db: { url: normalizedDatabaseUrl } } } : undefined,
);

const cities = [
  { ten: 'Lạc Dương', slug: 'lac-duong', x: 55, y: 58, terrain: 'DONG_BANG', security: 'HOA_BINH', style: 'HOC_GIA', population: 42000, grain: 240000, treasury: 95000, morale: 76 },
  { ten: 'Trường An', slug: 'truong-an', x: 35, y: 60, terrain: 'DONG_BANG', security: 'CANH_BAO', style: 'DOC_DOAN', population: 38000, grain: 190000, treasury: 88000, morale: 62 },
  { ten: 'Hứa Đô', slug: 'hua-do', x: 59, y: 50, terrain: 'DONG_BANG', security: 'HOA_BINH', style: 'THUC_DUNG', population: 34000, grain: 175000, treasury: 82000, morale: 73 },
  { ten: 'Nghiệp Thành', slug: 'nghiep-thanh', x: 58, y: 72, terrain: 'DONG_BANG', security: 'CANH_BAO', style: 'THAM_VONG', population: 31000, grain: 160000, treasury: 78000, morale: 58 },
  { ten: 'Thành Đô', slug: 'thanh-do', x: 20, y: 35, terrain: 'DONG_BANG', security: 'HOA_BINH', style: 'NHAN_DUC', population: 36000, grain: 220000, treasury: 70000, morale: 84 },
  { ten: 'Giang Châu', slug: 'giang-chau', x: 28, y: 30, terrain: 'DOI', security: 'HOA_BINH', style: 'CAN_TRONG', population: 19000, grain: 96000, treasury: 52000, morale: 75 },
  { ten: 'Tương Dương', slug: 'tuong-duong', x: 49, y: 38, terrain: 'SONG', security: 'CANH_BAO', style: 'CHIEN_LUOC', population: 28000, grain: 145000, treasury: 63000, morale: 66 },
  { ten: 'Sơn Dương', slug: 'son-duong', x: 65, y: 45, terrain: 'DONG_BANG', security: 'CANH_BAO', style: 'THUC_DUNG', population: 25000, grain: 132000, treasury: 68000, morale: 70 },
  { ten: 'Kinh Châu', slug: 'kinh-chau', x: 54, y: 30, terrain: 'SONG', security: 'HOA_BINH', style: 'THUONG_GIA', population: 30000, grain: 170000, treasury: 61000, morale: 72 },
  { ten: 'Kiến Nghiệp', slug: 'kien-nghiep', x: 79, y: 29, terrain: 'BIEN', security: 'HOA_BINH', style: 'THUONG_GIA', population: 33000, grain: 180000, treasury: 86000, morale: 79 },
  { ten: 'Thọ Xuân', slug: 'tho-xuan', x: 71, y: 40, terrain: 'DONG_BANG', security: 'CANH_BAO', style: 'THAM_VONG', population: 24000, grain: 118000, treasury: 58000, morale: 57 },
  { ten: 'Hạ Bì', slug: 'ha-bi', x: 78, y: 51, terrain: 'SONG', security: 'CHIEN_TRANH', style: 'DOC_DOAN', population: 22000, grain: 92000, treasury: 47000, morale: 43 },
  { ten: 'Bắc Hải', slug: 'bac-hai', x: 84, y: 68, terrain: 'BIEN', security: 'HOA_BINH', style: 'NHAN_DUC', population: 18000, grain: 106000, treasury: 43000, morale: 81 },
  { ten: 'Uyển Thành', slug: 'uyen-thanh', x: 48, y: 52, terrain: 'DONG_BANG', security: 'CANH_BAO', style: 'CAN_TRONG', population: 21000, grain: 112000, treasury: 49000, morale: 61 },
  { ten: 'Trần Lưu', slug: 'tran-luu', x: 66, y: 57, terrain: 'DONG_BANG', security: 'HOA_BINH', style: 'THUC_DUNG', population: 26000, grain: 138000, treasury: 54000, morale: 70 },
  { ten: 'Thái Nguyên', slug: 'thai-nguyen', x: 48, y: 82, terrain: 'DOI', security: 'HOA_BINH', style: 'CHIEN_LUOC', population: 16000, grain: 82000, treasury: 60000, morale: 74 },
  { ten: 'Hán Trung', slug: 'han-trung', x: 35, y: 45, terrain: 'NUI', security: 'CANH_BAO', style: 'CAN_TRONG', population: 20000, grain: 102000, treasury: 51000, morale: 65 },
  { ten: 'Lư Giang', slug: 'lu-giang', x: 67, y: 30, terrain: 'HO', security: 'HOA_BINH', style: 'HOC_GIA', population: 23000, grain: 132000, treasury: 57000, morale: 80 },
  { ten: 'Hội Kê', slug: 'hoi-ke', x: 82, y: 18, terrain: 'RUNG', security: 'HOA_BINH', style: 'NHAN_DUC', population: 17000, grain: 89000, treasury: 46000, morale: 83 },
];

const mapMetadata = {
  'lac-duong': { chau: 'TU_LE', loaiDiaDiem: 'DO_THANH', hienNhan: true, mauDanhDau: '#f6c453' },
  'truong-an': { chau: 'TU_LE', loaiDiaDiem: 'DO_THANH', hienNhan: true, mauDanhDau: '#f6c453' },
  'hua-do': { chau: 'DU_CHAU', loaiDiaDiem: 'DO_THANH', hienNhan: true, mauDanhDau: '#f6c453' },
  'nghiep-thanh': { chau: 'KY_CHAU', loaiDiaDiem: 'THANH_TRI', hienNhan: true, mauDanhDau: '#c8dd5a' },
  'thanh-do': { chau: 'ICH_CHAU', loaiDiaDiem: 'DO_THANH', hienNhan: true, mauDanhDau: '#ff7b72' },
  'giang-chau': { chau: 'ICH_CHAU', loaiDiaDiem: 'CANG_THI', hienNhan: false, mauDanhDau: '#ff7b72' },
  'tuong-duong': { chau: 'KINH_CHAU', loaiDiaDiem: 'DO_THANH', hienNhan: true, mauDanhDau: '#e0b84f' },
  'son-duong': { chau: 'DU_CHAU', loaiDiaDiem: 'THANH_TRI', hienNhan: true, mauDanhDau: '#268f78' },
  'kinh-chau': { chau: 'KINH_CHAU', loaiDiaDiem: 'CANG_THI', hienNhan: true, mauDanhDau: '#b66de2' },
  'kien-nghiep': { chau: 'DUONG_CHAU', loaiDiaDiem: 'DO_THANH', hienNhan: true, mauDanhDau: '#ed65b6' },
  'tho-xuan': { chau: 'DUONG_CHAU', loaiDiaDiem: 'THANH_TRI', hienNhan: false, mauDanhDau: '#ed65b6' },
  'ha-bi': { chau: 'TU_CHAU', loaiDiaDiem: 'CANG_THI', hienNhan: true, mauDanhDau: '#7b72e9' },
  'bac-hai': { chau: 'THANH_CHAU', loaiDiaDiem: 'CANG_THI', hienNhan: true, mauDanhDau: '#65d47b' },
  'uyen-thanh': { chau: 'KINH_CHAU', loaiDiaDiem: 'THANH_TRI', hienNhan: false, mauDanhDau: '#b66de2' },
  'tran-luu': { chau: 'DUYEN_CHAU', loaiDiaDiem: 'THANH_TRI', hienNhan: false, mauDanhDau: '#39c6a3' },
  'thai-nguyen': { chau: 'TINH_CHAU', loaiDiaDiem: 'THANH_TRI', hienNhan: true, mauDanhDau: '#f59f45' },
  'han-trung': { chau: 'ICH_CHAU', loaiDiaDiem: 'THANH_TRI', hienNhan: true, mauDanhDau: '#ff7b72' },
  'lu-giang': { chau: 'DUONG_CHAU', loaiDiaDiem: 'THANH_TRI', hienNhan: false, mauDanhDau: '#ed65b6' },
  'hoi-ke': { chau: 'DUONG_CHAU', loaiDiaDiem: 'CANG_THI', hienNhan: true, mauDanhDau: '#ed65b6' },
};

const administrationMetadata = {
  'lac-duong': ['Hà Nam doãn', 'Tư lệ Hiệu úy'],
  'truong-an': ['Kinh Triệu doãn', 'Kinh Triệu doãn'],
  'hua-do': ['Dĩnh Xuyên', 'Trần Thái Thú'],
  'nghiep-thanh': ['Ngụy Quận', 'Win'],
  'thanh-do': ['Thục Quận', 'Vương Doãn'],
  'giang-chau': ['Ba Quận', 'Nghiêm Nhan'],
  'tuong-duong': ['Nam Quận', 'Hán Đế'],
  'son-duong': ['Sơn Dương Quận', 'Ma'],
  'kinh-chau': ['Giang Lăng', 'Hàn Tung'],
  'kien-nghiep': ['Đan Dương', 'Trương Chiêu'],
  'tho-xuan': ['Cửu Giang', 'Kiều Nhuy'],
  'ha-bi': ['Hạ Bì Quốc', 'Trần Khuê'],
  'bac-hai': ['Bắc Hải Quốc', 'Khổng Dung'],
  'uyen-thanh': ['Nam Dương', 'Trương Tú'],
  'tran-luu': ['Trần Lưu Quận', 'Trương Mạc'],
  'thai-nguyen': ['Thái Nguyên Quận', 'Vương Lăng'],
  'han-trung': ['Hán Trung Quận', 'Trương Lỗ'],
  'lu-giang': ['Lư Giang Quận', 'Lưu Huân'],
  'hoi-ke': ['Hội Kê Quận', 'Vương Lãng'],
};

const factionSeeds = [
  { slug: 'trieu-dinh-dai-han', ten: 'Triều đình Đại Hán', tenChuCong: 'Hán Đế', mauChinh: '#c9a43b', mauPhu: '#7b1e24', bieuTuong: '漢', moTa: 'Cờ vàng son của triều đình và các thành trực thuộc.' },
  { slug: 'tao-nguy', ten: 'Win Vương phủ', tenChuCong: 'Win Vương', mauChinh: '#3b67a8', mauPhu: '#d8dde8', bieuTuong: '勝', moTa: 'Cờ hiệu của Win Vương phủ tại Nghiệp Thành; không phải một khối liên minh địa lý.' },
  { slug: 'thuc-han', ten: 'Ngưu Vương phủ', tenChuCong: 'Ngưu Vương', mauChinh: '#b43b32', mauPhu: '#e6c56d', bieuTuong: '牛', moTa: 'Cờ hiệu của Ngưu Vương phủ tại Thành Đô; không phải một khối liên minh địa lý.' },
  { slug: 'dong-ngo', ten: 'Ma Vương phủ', tenChuCong: 'Ma Vương', mauChinh: '#268f78', mauPhu: '#bfe5d7', bieuTuong: '魔', moTa: 'Cờ hiệu của Ma Vương phủ tại Sơn Dương; không phải một khối liên minh địa lý.' },
];

const factionByCity = {
  'lac-duong': 'trieu-dinh-dai-han', 'truong-an': 'trieu-dinh-dai-han',
  'hua-do': 'tao-nguy', 'nghiep-thanh': 'tao-nguy', 'uyen-thanh': 'tao-nguy', 'tran-luu': 'tao-nguy', 'thai-nguyen': 'tao-nguy', 'ha-bi': 'tao-nguy', 'bac-hai': 'tao-nguy',
  'tuong-duong': 'trieu-dinh-dai-han', 'thanh-do': 'thuc-han', 'giang-chau': 'thuc-han', 'han-trung': 'thuc-han', 'son-duong': 'dong-ngo',
  'kien-nghiep': 'dong-ngo', 'kinh-chau': 'dong-ngo', 'tho-xuan': 'dong-ngo', 'lu-giang': 'dong-ngo', 'hoi-ke': 'dong-ngo',
};

const specializationByCity = {
  'lac-duong': 'HOC_THUAT', 'truong-an': 'THUONG_MAI', 'hua-do': 'QUAN_SU', 'nghiep-thanh': 'CANH_TAC',
  'thanh-do': 'THU_CONG', 'giang-chau': 'KHAI_KHOANG', 'tuong-duong': 'QUAN_SU', 'son-duong': 'THUONG_MAI', 'kinh-chau': 'THUONG_MAI',
  'kien-nghiep': 'HANG_HAI', 'tho-xuan': 'CANH_TAC', 'ha-bi': 'HANG_HAI', 'bac-hai': 'HOC_THUAT',
  'uyen-thanh': 'QUAN_SU', 'tran-luu': 'THUONG_MAI', 'thai-nguyen': 'KHAI_KHOANG', 'han-trung': 'KHAI_KHOANG',
  'lu-giang': 'THU_CONG', 'hoi-ke': 'HOC_THUAT',
};

function currentGameYearAnchor(now = new Date()) {
  const anchor = new Date(now);
  anchor.setHours(6, 0, 0, 0);
  if (now.getHours() < 6) anchor.setDate(anchor.getDate() - 1);
  return anchor;
}

async function main() {
  const passwordHash = await bcrypt.hash('TamQuoc@2026', 12);
  const [king, governor, admin] = await Promise.all([
    prisma.user.upsert({
      where: { email: 'hoangde@thaithuso.local' },
      update: { displayName: 'Cá Mập', passwordHash, systemRole: 'KING', isActive: true },
      create: { email: 'hoangde@thaithuso.local', displayName: 'Cá Mập', passwordHash, systemRole: 'KING' },
    }),
    prisma.user.upsert({
      where: { email: 'thaithu@thaithuso.local' },
      update: { displayName: 'Trần Thái Thú', passwordHash, systemRole: 'GOVERNOR', isActive: true },
      create: { email: 'thaithu@thaithuso.local', displayName: 'Trần Thái Thú', passwordHash, systemRole: 'GOVERNOR' },
    }),
    prisma.user.upsert({
      where: { email: 'admin@thaithuso.local' },
      update: { displayName: 'Đại Quản Trò', passwordHash, systemRole: 'ADMIN', isActive: true },
      create: { email: 'admin@thaithuso.local', displayName: 'Đại Quản Trò', passwordHash, systemRole: 'ADMIN' },
    }),
  ]);

  const factions = {};
  for (const faction of factionSeeds) factions[faction.slug] = await prisma.phe.upsert({ where: { slug: faction.slug }, update: faction, create: faction });
  // QuanHeNgoaiGiao theo phe chỉ còn là dữ liệu tương thích cũ. Bang giao gameplay dùng QuanHeVung.

  const seededCities = {};
  for (const item of cities) {
    const map = mapMetadata[item.slug];
    const [khuVuc, tenThaiThu] = administrationMetadata[item.slug];
    const seededCity = await prisma.thanh.upsert({
      where: { slug: item.slug },
      update: { ...map, khuVuc, tenThaiThu, loaiDiaHinh: item.terrain, phongCachAI: item.style, chuyenMon: specializationByCity[item.slug], pheId: factions[factionByCity[item.slug]].id, mauDanhDau: factions[factionByCity[item.slug]].mauChinh },
      create: {
        ten: item.ten,
        slug: item.slug,
        moTa: `${item.ten} giữ vị trí chiến lược trong cục diện thiên hạ.`,
        danSo: item.population,
        soHo: Math.floor(item.population / 4),
        khoLuong: item.grain,
        nganKho: item.treasury,
        danY: item.morale,
        uyTin: Math.min(88, Math.round(item.morale * 0.8)),
        thueSuat: item.style === 'NHAN_DUC' ? 0.1 : item.style === 'THAM_VONG' ? 0.2 : 0.14,
        loaiDiaHinh: item.terrain,
        trangThaiAnNinh: item.security,
        toaDoX: item.x,
        toaDoY: item.y,
        phongCachAI: item.style,
        aiTuTri: item.slug !== 'hua-do',
        capDoThanh: item.slug === 'tuong-duong' ? 12 : 1,
        khuVuc,
        tenThaiThu,
        ...map,
        vungKiemSoat: map.chau,
        pheId: factions[factionByCity[item.slug]].id,
        mauDanhDau: factions[factionByCity[item.slug]].mauChinh,
        chuyenMon: specializationByCity[item.slug],
      },
    });
    seededCities[item.slug] = seededCity;
    if (item.slug === 'tuong-duong' && seededCity.capDoThanh < 12) {
      seededCities[item.slug] = await prisma.thanh.update({ where: { id: seededCity.id }, data: { capDoThanh: 12 } });
    }
    await prisma.thanhTaiNguyen.createMany({
      data: RESOURCE_TYPES.map((loai) => ({ thanhId: seededCity.id, loai, soLuong: INITIAL_RESOURCES[loai] || 0 })),
      skipDuplicates: true,
    });
    await prisma.congTrinh.createMany({
      data: defaultBuildingsForTerrain(seededCity.loaiDiaHinh).map((loai) => ({ thanhId: seededCity.id, loai, capDo: 1 })),
      skipDuplicates: true,
    });
    await ensureCityMilitary(seededCity);
    await ensureCityTalents(seededCity);
    const cityGovernor = item.slug === 'tuong-duong' ? king : item.slug === 'hua-do' ? governor : await prisma.user.upsert({
      where: { email: `thaithu.${item.slug}@thaithuso.local` },
      update: { displayName: tenThaiThu, passwordHash, systemRole: 'GOVERNOR', isActive: true },
      create: { email: `thaithu.${item.slug}@thaithuso.local`, displayName: tenThaiThu, passwordHash, systemRole: 'GOVERNOR' },
    });
    await prisma.thanhAssignment.upsert({
      where: { userId_thanhId_role: { userId: cityGovernor.id, thanhId: seededCity.id, role: 'GOVERNOR' } },
      update: { active: true },
      create: { userId: cityGovernor.id, thanhId: seededCity.id, role: 'GOVERNOR' },
    });
  }

  const huaDo = await prisma.thanh.findUnique({ where: { slug: 'hua-do' } });
  await prisma.thanhAssignment.upsert({
    where: { userId_thanhId_role: { userId: governor.id, thanhId: huaDo.id, role: 'GOVERNOR' } },
    update: { active: true },
    create: { userId: governor.id, thanhId: huaDo.id, role: 'GOVERNOR' },
  });

  const imperialCapital = seededCities['tuong-duong'] || await prisma.thanh.findUnique({ where: { slug: 'tuong-duong' } });
  await prisma.thanhAssignment.updateMany({
    where: { userId: king.id, thanhId: { not: imperialCapital.id }, active: true },
    data: { active: false },
  });
  await prisma.thanhAssignment.updateMany({ where: { thanhId: imperialCapital.id, role: 'GOVERNOR', userId: { not: king.id }, active: true }, data: { active: false } });
  await prisma.thanh.update({ where: { id: imperialCapital.id }, data: { tenThaiThu: king.displayName, aiTuTri: false } });
  await prisma.thanhAssignment.upsert({
    where: { userId_thanhId_role: { userId: king.id, thanhId: imperialCapital.id, role: 'GOVERNOR' } },
    update: { active: true },
    create: { userId: king.id, thanhId: imperialCapital.id, role: 'GOVERNOR' },
  });

  const ensureInitialTitle = async ({ userId, city, capBac, danhXung, thucAp, phamViVung, congLaoLucPhong, nguoiPhongId = king.id, ghiChu }) => {
    const current = await prisma.tuocVi.findFirst({ where: { userId, active: true } });
    if (current) return current;
    return prisma.tuocVi.create({ data: { userId, thanhTrungTamId: city?.id, capBac, danhXung, thucAp, phamViVung, congLaoLucPhong, nguoiPhongId: capBac === 'THIEN_TU' ? null : nguoiPhongId, ghiChu } });
  };
  await ensureInitialTitle({ userId: king.id, city: imperialCapital, capBac: 'THIEN_TU', danhXung: 'Cá Mập Thiên tử', thucAp: 'Tương Dương', phamViVung: `REALM:${king.id}`, congLaoLucPhong: 100000, ghiChu: 'Cá Mập là Vua và người đứng đầu Hoàng đô Tương Dương.' });
  const initialKings = [
    { city: seededCities['thanh-do'], capBac: 'VUONG', danhXung: 'Ngưu Vương', thucAp: 'Thành Đô', phamViVung: 'ICH_CHAU' },
    { city: seededCities['nghiep-thanh'], capBac: 'VUONG', danhXung: 'Win Vương', thucAp: 'Nghiệp Thành', phamViVung: 'KY_CHAU' },
    { city: seededCities['son-duong'], capBac: 'VUONG', danhXung: 'Ma Vương', thucAp: 'Sơn Dương', phamViVung: 'DU_CHAU' },
  ];
  for (const item of initialKings) {
    const holder = item.city ? await prisma.thanhAssignment.findFirst({ where: { thanhId: item.city.id, role: 'GOVERNOR', active: true }, select: { userId: true } }) : null;
    if (holder) await ensureInitialTitle({ ...item, userId: holder.userId, nguoiPhongId: null, congLaoLucPhong: 5000, ghiChu: 'Vương tước khai quốc do hệ thống thiết lập; cờ hiệu vương phủ không thay thế liên minh vùng.' });
  }

  const world = await prisma.worldState.upsert({
    where: { id: 1 },
    update: {},
    create: { id: 1, ngayHienTai: 1, kinhTeBatDauAt: currentGameYearAnchor(), nextTickAt: new Date(Date.now() + 5 * 60_000), quocKho: 140000, quocKhoVang: 2500 },
  });
  await prisma.worldState.update({ where: { id: 1 }, data: { namThueHoangGia: world.namKinhTe, muaThueHoangGia: world.muaKinhTe, ...(world.vatPhamHoangGia ? {} : { vatPhamHoangGia: { VAI: 20000, TO_LUA_QUY: 2500, NGOC_TRAI: 800, DA_QUY: 500, NGOC_BICH: 500 } }) } });
  await ensureImperialTreasury(prisma);
  const initialRoyalResources = { VAI: 20000, TO_LUA_QUY: 2500, NGOC_TRAI: 800, DA_QUY: 500, NGOC_BICH: 500 };
  for (const [loai, soLuong] of Object.entries(initialRoyalResources)) {
    const row = await prisma.quocKhoTaiNguyen.findUnique({ where: { loai } });
    if (row && row.soLuong === 0 && row.tongDaThu === 0 && row.tongDaChi === 0) await prisma.quocKhoTaiNguyen.update({ where: { loai }, data: { soLuong } });
  }

  if (await prisma.eventLog.count() === 0) {
    await prisma.eventLog.createMany({
      data: [
        {
          thanhId: huaDo.id,
          loai: 'BO_NHIEM',
          tieuDe: 'Ấn tín đã trao',
          noiDung: 'Trần Thái Thú chính thức tiếp quản Hứa Đô. Bách tính đang dõi theo những quyết định đầu tiên.',
          mucDo: 'success',
          ngayTheGioi: 1,
        },
        {
          thanhId: null,
          loai: 'TRIEU_DINH',
          tieuDe: 'Triều đình ban chiếu an dân',
          noiDung: 'Các châu quận được lệnh kiểm kê kho lương và báo cáo tình hình trước kỳ triều hội tới.',
          mucDo: 'info',
          ngayTheGioi: 1,
        },
      ],
    });
  }

  if (await prisma.tauChuong.count() === 0) {
    await prisma.tauChuong.create({
      data: {
        thanhId: huaDo.id,
        authorId: governor.id,
        tieuDe: 'Xin tu sửa đê phía đông',
        noiDung: 'Mưa lớn làm đê phía đông xuất hiện nhiều vết nứt. Thần xin cấp ngân khoản và huy động dân phu tu sửa trước mùa lũ.',
        mucDo: 'QUAN_TRONG',
        duKienXuLy: new Date(Date.now() + 10 * 60_000),
      },
    });
  }

  await ensureStrategicSites(prisma);
  await processCourtWorld(world.ngayHienTai, prisma);
  await synchronizeRegionColors(prisma);

  console.log('Seed hoàn tất.');
  console.log('Vua:     hoangde@thaithuso.local / TamQuoc@2026');
  console.log('Thái thú: thaithu@thaithuso.local / TamQuoc@2026');
  console.log('Admin:   admin@thaithuso.local / TamQuoc@2026');
  console.log(`Đã chuẩn bị ${cities.length} thành và ${king.displayName}.`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
