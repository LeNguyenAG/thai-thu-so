import 'dotenv/config';
import prisma from '../src/config/prisma.js';
import { LAM_AP_DEFAULT_CITIES, LAM_AP_DEFAULT_GENERALS } from '../src/services/arena.service.js';

async function main() {
  const existing = await prisma.thanh.count({ where: { chau: 'LAM_AP' } });
  if (existing > 0) {
    console.log(`[seedLamAp] Vùng LAM_AP đã có ${existing} thành trong DB — bỏ qua.`);
    return;
  }

  let phe = await prisma.phe.findFirst({ where: { ten: { contains: 'Lâm Ấp' } } });
  if (!phe) {
    phe = await prisma.phe.create({
      data: {
        ten: 'Lâm Ấp Quốc',
        mauChinh: '#5963c4',
        bieuTuong: '🌊',
        moTa: 'Vương quốc duyên hải phương Nam giáp Giao Châu.',
      },
    }).catch(() => null);
  }

  const createdCities = [];
  for (const c of LAM_AP_DEFAULT_CITIES) {
    const row = await prisma.thanh.upsert({
      where: { slug: c.slug },
      update: {},
      create: {
        slug: c.slug,
        ten: c.ten,
        moTa: c.moTa,
        tenThaiThu: c.tenThaiThu,
        khuVuc: 'Lâm Ấp',
        danSo: c.danSo,
        soHo: Math.round(c.danSo / 4),
        loaiDiaHinh: c.loaiDiaHinh,
        chau: 'LAM_AP',
        vungKiemSoat: 'LAM_AP',
        loaiDiaDiem: c.loaiDiaDiem,
        mauDanhDau: '#5963c4',
        toaDoX: c.toaDoX,
        toaDoY: c.toaDoY,
        capDoThanh: c.capDoThanh,
        phongThu: c.phongThu,
        capTuongThanh: c.capDoThanh >= 5 ? 3 : 2,
        doBenTuongThanh: 100,
        pheId: phe?.id || null,
      },
    });
    createdCities.push(row);
  }

  // Tạo các danh tướng cổ Lâm Ấp cho Kinh đô Khu Túc
  const capital = createdCities[0];
  if (capital) {
    const existGen = await prisma.tuongLinh.count({ where: { thanhId: capital.id } });
    if (existGen === 0) {
      for (let i = 0; i < LAM_AP_DEFAULT_GENERALS.length; i += 1) {
        const name = LAM_AP_DEFAULT_GENERALS[i];
        await prisma.tuongLinh.create({
          data: {
            thanhId: capital.id,
            ten: name,
            chucVu: i === 0 ? 'Chủ Công Lâm Ấp' : 'Tướng Quân Lâm Ấp',
            thongLinh: 84 - i * 3,
            voLuc: 82 - i * 2,
            triLuc: 76 - i * 2,
            muuLuoc: 75 - i * 2,
            trungThanh: 92,
            dangSong: true,
          },
        }).catch(() => {});
      }
    }
  }

  console.log(`[seedLamAp] Đã nạp ${createdCities.length} thành vùng Lâm Ấp: ${createdCities.map((x) => x.ten).join(', ')}`);
}

main()
  .catch((err) => {
    console.error('[seedLamAp] Lỗi:', err.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
