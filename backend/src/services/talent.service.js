import prisma from '../config/prisma.js';

const surnames = ['Trần', 'Lưu', 'Tào', 'Tôn', 'Triệu', 'Mã', 'Hoàng', 'Hạ Hầu', 'Gia Cát', 'Tư Mã', 'Lục', 'Chu', 'Điền', 'Quách', 'Thái', 'Cam'];
const givenNames = ['Tín', 'Nghị', 'Uyên', 'Du', 'Túc', 'Lượng', 'Chiêu', 'Thống', 'Khiêm', 'Tuân', 'Dực', 'Hòa', 'Cẩn', 'Lâm', 'Phong', 'Minh', 'Kiệt', 'An'];
const talentRules = {
  QUAN_VAN: ['Hộ tịch và thuế khóa', 'Ngoại giao', 'Trị thủy', 'Quân nhu'],
  QUAN_HUNG: ['Chiêu mộ hào kiệt', 'Do thám', 'Bảo tiêu', 'Du thuyết'],
  THO_REN: ['Rèn giáp', 'Đúc kiếm', 'Cơ quan công thành', 'Nông cụ tinh xảo'],
  HOC_GIA: ['Nông học', 'Y học', 'Luật học', 'Thiên văn'],
  THUONG_NHAN: ['Định giá', 'Thương vận', 'Kho bãi', 'Giao dịch đường dài'],
};

function pick(values) { return values[Math.floor(Math.random() * values.length)]; }
export function randomTalentName() { return `${pick(surnames)} ${pick(givenNames)}`; }
export function randomCommanderName() { return `${pick(surnames)} ${pick(givenNames)}`; }

export async function ensureCityTalents(city, db = prisma) {
  if (await db.nhanTai.count({ where: { thanhId: city.id } }) > 0) return;
  await db.nhanTai.createMany({ data: ['QUAN_VAN', 'THO_REN', 'HOC_GIA'].map((loai, index) => ({ thanhId: city.id, ten: randomTalentName(), loai, tuoi: 20 + index * 4, nangLuc: 48 + index * 6, soTruong: pick(talentRules[loai]) })) });
}

export async function processTalentWorld() {
  const world = await prisma.worldState.findUnique({ where: { id: 1 } });
  const cities = await prisma.thanh.findMany({ include: { congTrinh: true, nhanTai: { where: { dangSong: true } }, tuongLinh: { where: { dangSong: true } } } });
  let appeared = 0;
  for (const city of cities) {
    await ensureCityTalents(city);
    const levels = Object.fromEntries(city.congTrinh.map((row) => [row.loai, row.capDo]));
    const chances = [
      ['QUAN_VAN', .008 + (levels.HOC_PHU || 0) * .0025], ['HOC_GIA', .006 + (levels.HOC_PHU || 0) * .003],
      ['THO_REN', .006 + (levels.XUONG_REN || 0) * .003], ['QUAN_HUNG', .005 + (levels.TUU_QUAN || 0) * .002],
      ['THUONG_NHAN', .006 + (levels.CHO || 0) * .002 + (levels.CANG_THI || 0) * .002],
    ];
    for (const [loai, chance] of chances) if (Math.random() < Math.min(.08, chance)) {
      await prisma.nhanTai.create({ data: { thanhId: city.id, ten: randomTalentName(), loai, tuoi: 18 + Math.floor(Math.random() * 20), nangLuc: 42 + Math.floor(Math.random() * 45), trungThanh: 52 + Math.floor(Math.random() * 40), soTruong: pick(talentRules[loai]), metadata: { discoveredBy: levels.HOC_PHU ? 'Học phủ tiến cử' : 'Hệ thống phát hiện' } } });
      appeared += 1;
    }
    if (Math.random() < Math.min(.035, .004 + (levels.DOANH_TRAI || 0) * .002 + (levels.HOC_PHU || 0) * .0015)) {
      await prisma.tuongLinh.create({ data: { thanhId: city.id, ten: randomCommanderName(), tuoi: 20 + Math.floor(Math.random() * 22), thongLinh: 48 + Math.floor(Math.random() * 40), muuLuoc: 44 + Math.floor(Math.random() * 42), triLuc: 45 + Math.floor(Math.random() * 40), trungThanh: 55 + Math.floor(Math.random() * 40), soTruong: pick(['BO_BINH', 'THUONG_BINH', 'CUNG_THU', 'NO_BINH', 'KY_BINH', 'KY_XA']) } });
      appeared += 1;
    }
  }
  let deaths = 0;
  if (world.namNhanTai < world.namKinhTe) {
    await prisma.$transaction([prisma.nhanTai.updateMany({ where: { dangSong: true }, data: { tuoi: { increment: 1 } } }), prisma.tuongLinh.updateMany({ where: { dangSong: true }, data: { tuoi: { increment: 1 } } }), prisma.worldState.update({ where: { id: 1 }, data: { namNhanTai: world.namKinhTe } })]);
    const elderlyTalents = await prisma.nhanTai.findMany({ where: { dangSong: true, tuoi: { gte: 58 } } });
    for (const person of elderlyTalents) if (Math.random() < Math.min(.55, .02 + (person.tuoi - 58) * .018)) { await prisma.nhanTai.update({ where: { id: person.id }, data: { dangSong: false, ngayMat: new Date() } }); deaths += 1; }
    const elderlyCommanders = await prisma.tuongLinh.findMany({ where: { dangSong: true, tuoi: { gte: 58 } } });
    for (const person of elderlyCommanders) if (Math.random() < Math.min(.55, .018 + (person.tuoi - 58) * .016)) { await prisma.tuongLinh.update({ where: { id: person.id }, data: { dangSong: false, ngayMat: new Date() } }); deaths += 1; }
  }
  return { appeared, deaths };
}
