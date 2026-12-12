import prisma from '../config/prisma.js';

try {
  await prisma.$connect();
  await prisma.worldState.findUnique({ where: { id: 1 } });
  console.log('Kết nối MySQL và cấu trúc bảng: đạt.');
} catch (error) {
  const code = error.code || error.errorCode || 'UNKNOWN';
  const messages = {
    P1000: 'MySQL từ chối tài khoản hoặc mật khẩu trong backend/.env.',
    P1001: 'Không kết nối được MySQL Server tại địa chỉ trong backend/.env.',
    P1003: 'Database trong backend/.env không tồn tại.',
    P2021: 'Database đã kết nối nhưng còn thiếu bảng bắt buộc.',
  };
  console.error(messages[code] || 'Không thể kiểm tra kết nối MySQL và bảng WorldState.');
  console.error(`Mã lỗi: ${code}. Không tự động tạo lại hoặc ghi đè database.`);
  if (process.env.NODE_ENV === 'development' && error.message) console.error(error.message);
  process.exitCode = 1;
} finally {
  await prisma.$disconnect();
}
