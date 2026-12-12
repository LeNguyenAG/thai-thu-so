import prisma from '../config/prisma.js';
import { hashPassword } from '../services/auth.service.js';
import { ensureImperialDefaults, ROYAL_SEATS } from '../services/imperialDefaults.service.js';

const KING_EMAIL = 'hoangde@thaithuso.local';
const KING_PASSWORD = 'TamQuoc@2026';

async function main() {
  const passwordHash = await hashPassword(KING_PASSWORD);
  await prisma.user.upsert({
    where: { email: KING_EMAIL },
    update: { displayName: 'Cá Mập', passwordHash, systemRole: 'KING', isActive: true },
    create: { email: KING_EMAIL, displayName: 'Cá Mập', passwordHash, systemRole: 'KING', isActive: true },
  });

  const result = await ensureImperialDefaults(prisma);
  const king = await prisma.user.findUnique({ where: { email: KING_EMAIL } });
  const seats = [];
  for (const seat of ROYAL_SEATS) {
    const city = await prisma.thanh.findUnique({ where: { slug: seat.slug } });
    const title = city ? await prisma.tuocVi.findFirst({
      where: { active: true, capBac: 'VUONG', danhXung: seat.title, thanhTrungTamId: city.id },
      include: { nguoiNhan: { select: { displayName: true } } },
    }) : null;
    if (!city || !title) throw new Error(`Chưa đồng bộ được ${seat.title} tại ${seat.slug}.`);
    seats.push(`${city.ten}=${title.danhXung} (${title.nguoiNhan.displayName})`);
  }
  const capital = await prisma.thanh.findUnique({ where: { slug: 'tuong-duong' } });
  const capitalAssignment = capital && king ? await prisma.thanhAssignment.findFirst({ where: { userId: king.id, thanhId: capital.id, role: 'GOVERNOR', active: true } }) : null;
  const imperialTitle = king ? await prisma.tuocVi.findFirst({ where: { userId: king.id, active: true, capBac: 'THIEN_TU' } }) : null;
  if (!king?.isActive || king.systemRole !== 'KING' || !capitalAssignment || !imperialTitle || result.kingId !== king.id) throw new Error('Chưa chuẩn hóa được tài khoản Hán Đế tại Tương Dương.');

  console.log(`Đã khôi phục đăng nhập: ${KING_EMAIL} / ${KING_PASSWORD}`);
  console.log(`Vua: ${king.displayName} · ${imperialTitle.danhXung} · Tương Dương`);
  console.log(`Ba Vương phủ: ${seats.join(' · ')}`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => prisma.$disconnect());
