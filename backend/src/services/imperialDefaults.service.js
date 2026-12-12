import prisma from '../config/prisma.js';
import { hashPassword } from './auth.service.js';
import { INITIAL_RESOURCES, RESOURCE_TYPES, defaultBuildingsForTerrain } from './resourceEconomy.rules.js';
import { ensureCityMilitary } from './military.service.js';
import { ensureCityTalents } from './talent.service.js';

const ROYAL_SEATS = [
  { slug: 'thanh-do', title: 'Ngưu Vương', region: 'ICH_CHAU', persona: 'Ngưu' },
  { slug: 'nghiep-thanh', title: 'Win Vương', region: 'KY_CHAU', persona: 'Win' },
  { slug: 'son-duong', title: 'Ma Vương', region: 'DU_CHAU', persona: 'Ma' },
];
const CANONICAL_KING_EMAIL = 'hoangde@thaithuso.local';
const DEFAULT_DEMO_PASSWORD = 'TamQuoc@2026';

async function ensureSonDuong(db) {
  const faction = await db.phe.findUnique({ where: { slug: 'dong-ngo' } });
  const city = await db.thanh.upsert({
    where: { slug: 'son-duong' },
    update: { ten: 'Sơn Dương', khuVuc: 'Sơn Dương Quận', chau: 'DU_CHAU', vungKiemSoat: 'DU_CHAU', hienNhan: true, pheId: faction?.id || undefined },
    create: {
      slug: 'son-duong', ten: 'Sơn Dương', khuVuc: 'Sơn Dương Quận', tenThaiThu: 'Ma',
      danSo: 25000, khoLuong: 132000, nganKho: 68000, vang: 520, danY: 70, uyTin: 68,
      loaiDiaHinh: 'DONG_BANG', trangThaiAnNinh: 'CANH_BAO', chau: 'DU_CHAU', vungKiemSoat: 'DU_CHAU',
      loaiDiaDiem: 'THANH_TRI', hienNhan: true, mauDanhDau: '#268f78', toaDoX: 65, toaDoY: 45,
      aiTuTri: true, phongCachAI: 'THUC_DUNG', doPhonVinh: 63, triAn: 70, chuyenMon: 'THUONG_MAI', pheId: faction?.id || null,
    },
  });
  await db.thanhTaiNguyen.createMany({ data: RESOURCE_TYPES.map((loai) => ({ thanhId: city.id, loai, soLuong: INITIAL_RESOURCES[loai] || 0 })), skipDuplicates: true });
  await db.congTrinh.createMany({ data: defaultBuildingsForTerrain(city.loaiDiaHinh).map((loai) => ({ thanhId: city.id, loai, capDo: 1 })), skipDuplicates: true });
  await ensureCityMilitary(city, db);
  await ensureCityTalents(city, db);
  return city;
}

async function ensureRoyalSeatHolder(city, seat, db) {
  const current = await db.thanhAssignment.findFirst({
    where: { thanhId: city.id, role: 'GOVERNOR', active: true, user: { isActive: true } },
    include: { user: { select: { email: true, displayName: true, systemRole: true } } },
    orderBy: { claimedAt: 'asc' },
  });
  if (current) return current;

  const email = `thaithu.${seat.slug}@thaithuso.local`;
  let user = await db.user.findUnique({ where: { email } });
  if (user) {
    user = await db.user.update({ where: { id: user.id }, data: { displayName: seat.persona, systemRole: 'GOVERNOR', isActive: true } });
  } else {
    user = await db.user.create({ data: { email, displayName: seat.persona, passwordHash: await hashPassword(DEFAULT_DEMO_PASSWORD), systemRole: 'GOVERNOR', isActive: true } });
  }
  const assignment = await db.thanhAssignment.upsert({
    where: { userId_thanhId_role: { userId: user.id, thanhId: city.id, role: 'GOVERNOR' } },
    update: { active: true },
    create: { userId: user.id, thanhId: city.id, role: 'GOVERNOR' },
    include: { user: { select: { email: true, displayName: true, systemRole: true } } },
  });
  await db.thanh.update({ where: { id: city.id }, data: { tenThaiThu: seat.persona, aiTuTri: true } });
  return assignment;
}

export async function ensureImperialDefaults(db = prisma) {
  // Phe.ten là khóa duy nhất. Khi hoán đổi Ma/Win giữa hai phe legacy phải đưa
  // cả hai về tên tạm trước, nếu cập nhật song song sẽ phát sinh Prisma P2002.
  await db.phe.updateMany({ where: { slug: 'tao-nguy' }, data: { ten: '__TTS_SWAP_TAO_NGUY__' } });
  await db.phe.updateMany({ where: { slug: 'dong-ngo' }, data: { ten: '__TTS_SWAP_DONG_NGO__' } });
  await Promise.all([
    db.phe.updateMany({ where: { slug: 'thuc-han' }, data: { ten: 'Ngưu Vương phủ', tenChuCong: 'Ngưu Vương', bieuTuong: '牛', moTa: 'Cờ hiệu của Ngưu Vương phủ tại Thành Đô; không quyết định liên minh địa lý.' } }),
    db.phe.updateMany({ where: { slug: 'tao-nguy' }, data: { ten: 'Win Vương phủ', tenChuCong: 'Win Vương', bieuTuong: '勝', moTa: 'Cờ hiệu của Win Vương phủ tại Nghiệp Thành; không quyết định liên minh địa lý.' } }),
    db.phe.updateMany({ where: { slug: 'dong-ngo' }, data: { ten: 'Ma Vương phủ', tenChuCong: 'Ma Vương', bieuTuong: '魔', moTa: 'Cờ hiệu của Ma Vương phủ tại Sơn Dương; không quyết định liên minh địa lý.' } }),
  ]);
  const sonDuong = await ensureSonDuong(db);
  const capital = await db.thanh.findUnique({ where: { slug: 'tuong-duong' } });
  const canonicalSovereign = await db.user.findUnique({ where: { email: CANONICAL_KING_EMAIL } });
  const namedSovereign = await db.user.findFirst({ where: { isActive: true, displayName: { contains: 'Cá Mập' } }, orderBy: { createdAt: 'asc' } });
  const sovereign = canonicalSovereign || namedSovereign;
  if (sovereign && (sovereign.systemRole !== 'KING' || !sovereign.isActive || sovereign.displayName !== 'Cá Mập')) {
    await db.user.update({ where: { id: sovereign.id }, data: { displayName: 'Cá Mập', systemRole: 'KING', isActive: true } });
  }
  const capitalRuler = capital ? await db.thanhAssignment.findFirst({ where: { thanhId: capital.id, role: 'GOVERNOR', active: true, user: { isActive: true, systemRole: 'KING' } }, include: { user: true }, orderBy: { claimedAt: 'asc' } }) : null;
  const king = sovereign ? { ...sovereign, displayName: 'Cá Mập', systemRole: 'KING', isActive: true } : capitalRuler?.user || await db.user.findFirst({ where: { isActive: true, systemRole: 'KING' }, orderBy: { createdAt: 'asc' } });
  if (king && capital) {
    const legacyImperialTitles = await db.tuocVi.findMany({
      where: { active: true, capBac: 'THIEN_TU', userId: { not: king.id }, OR: [{ thanhTrungTamId: capital.id }, { danhXung: { in: ['Đại Hán Thiên tử', 'Hán Đế', 'Hán Mập Đế', 'Hán Mập Thiên tử', 'Cá Mập Thiên tử'] } }] },
      select: { id: true, userId: true },
    });
    if (legacyImperialTitles.length) {
      const legacyTitleIds = legacyImperialTitles.map((row) => row.id);
      const legacyUserIds = [...new Set(legacyImperialTitles.map((row) => row.userId))];
      await db.$transaction([
        db.tuocVi.updateMany({ where: { id: { in: legacyTitleIds } }, data: { active: false, thuHoiAt: new Date(), ghiChu: 'Hợp nhất danh tính Vua legacy vào Cá Mập; đây không phải một Thiên tử riêng.' } }),
        db.thanhAssignment.updateMany({ where: { userId: { in: legacyUserIds }, thanhId: capital.id, active: true }, data: { active: false } }),
        db.user.updateMany({ where: { id: { in: legacyUserIds }, systemRole: 'KING' }, data: { systemRole: 'GOVERNOR' } }),
      ]);
    }
    await db.$transaction([
      db.thanhAssignment.updateMany({ where: { thanhId: capital.id, role: 'GOVERNOR', userId: { not: king.id }, active: true }, data: { active: false } }),
      db.thanhAssignment.upsert({ where: { userId_thanhId_role: { userId: king.id, thanhId: capital.id, role: 'GOVERNOR' } }, update: { active: true }, create: { userId: king.id, thanhId: capital.id, role: 'GOVERNOR' } }),
      db.thanh.update({ where: { id: capital.id }, data: { tenThaiThu: king.displayName, aiTuTri: false } }),
    ]);
    const imperialTitle = await db.tuocVi.findFirst({ where: { userId: king.id, active: true, capBac: 'THIEN_TU' }, orderBy: { phongAt: 'desc' } });
    await db.tuocVi.updateMany({ where: { userId: king.id, active: true, ...(imperialTitle ? { id: { not: imperialTitle.id } } : {}) }, data: { active: false, thuHoiAt: new Date(), ghiChu: 'Thu hồi bản ghi trùng khi chuẩn hóa một người chỉ giữ một tước hiệu lực.' } });
    if (imperialTitle) {
      await db.tuocVi.update({ where: { id: imperialTitle.id }, data: { danhXung: king.displayName.includes('Cá Mập') ? 'Cá Mập Thiên tử' : imperialTitle.danhXung, thanhTrungTamId: capital.id, thucAp: 'Tương Dương', phamViVung: `REALM:${king.id}`, ghiChu: 'Vua chính thống tại Hoàng đô Tương Dương; không thuộc ngạch quan lại hay tướng triều đình.' } });
    } else await db.tuocVi.create({ data: { userId: king.id, thanhTrungTamId: capital.id, capBac: 'THIEN_TU', danhXung: king.displayName.includes('Cá Mập') ? 'Cá Mập Thiên tử' : 'Đại Hán Thiên tử', thucAp: 'Tương Dương', phamViVung: `REALM:${king.id}`, congLaoLucPhong: 100000, ghiChu: 'Vua chính thống tại Hoàng đô Tương Dương; không thuộc ngạch quan lại hay tướng triều đình.' } });
  }

  await db.tuocVi.updateMany({
    where: { active: true, capBac: 'VUONG', danhXung: { in: ['Thục Vương', 'Ngụy Vương', 'Ngô Vương'] } },
    data: { active: false, thuHoiAt: new Date(), ghiChu: 'Thu hồi danh xưng Vương phủ legacy; hệ thống chuẩn hóa thành Ngưu Vương, Ma Vương và Win Vương.' },
  });

  for (const seat of ROYAL_SEATS) {
    const city = seat.slug === 'son-duong' ? sonDuong : await db.thanh.findUnique({ where: { slug: seat.slug } });
    if (!city) continue;
    const holder = await ensureRoyalSeatHolder(city, seat, db);
    const seededEmail = `thaithu.${seat.slug}@thaithuso.local`;
    const holderName = holder.user.email === seededEmail ? seat.persona : holder.user.displayName;
    if (holder.user.email === seededEmail && holder.user.displayName !== holderName) await db.user.update({ where: { id: holder.userId }, data: { displayName: holderName } });
    await db.tuocVi.updateMany({
      where: { active: true, capBac: 'VUONG', userId: { not: holder.userId }, OR: [{ thanhTrungTamId: city.id }, { danhXung: seat.title }] },
      data: { active: false, thuHoiAt: new Date(), ghiChu: `Thu hồi ${seat.title} vì người giữ không còn trực trị ${city.ten}.` },
    });
    if (holder.user.systemRole === 'KING') { await db.thanh.update({ where: { id: city.id }, data: { tenThaiThu: holderName } }); continue; }
    const activeSeat = await db.tuocVi.findFirst({ where: { active: true, capBac: 'VUONG', thanhTrungTamId: city.id, userId: holder.userId } });
    await db.tuocVi.updateMany({ where: { userId: holder.userId, active: true, capBac: { not: 'THIEN_TU' }, ...(activeSeat ? { id: { not: activeSeat.id } } : {}) }, data: { active: false, thuHoiAt: new Date(), ghiChu: 'Hệ thống chuẩn hóa lại ba Vương phủ theo chiếu lập quốc.' } });
    if (activeSeat) {
      const isCustomName = String(activeSeat.ghiChu || '').includes('Danh xưng được đổi bởi') && !['Thục Vương', 'Ngụy Vương', 'Ngô Vương', 'Ngưu Vương', 'Win Vương', 'Ma Vương'].includes(activeSeat.danhXung);
      await db.tuocVi.update({ where: { id: activeSeat.id }, data: { ...(!isCustomName ? { danhXung: seat.title } : {}), thucAp: city.ten, phamViVung: seat.region } });
    } else {
      await db.tuocVi.create({ data: { userId: holder.userId, thanhTrungTamId: city.id, capBac: 'VUONG', danhXung: seat.title, thucAp: city.ten, phamViVung: seat.region, congLaoLucPhong: 5000, nguoiPhongId: king?.id || null, ghiChu: 'Vương tước cố định do hệ thống lập tại ba Vương phủ.' } });
    }
    await db.thanh.update({ where: { id: city.id }, data: { tenThaiThu: holderName } });
  }
  return { capitalId: capital?.id || null, kingId: king?.id || null, royalSeats: ROYAL_SEATS };
}

export { ROYAL_SEATS };
