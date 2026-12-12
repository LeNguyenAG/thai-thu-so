export class AppError extends Error {
  constructor(status, message, details = undefined) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

export function asyncHandler(handler) {
  return (req, res, next) => Promise.resolve(handler(req, res, next)).catch(next);
}

export function errorHandler(error, req, res, next) {
  if (res.headersSent) return next(error);

  const isWriteConflict = error.code === 'P2034' || /deadlock|write conflict/i.test(error.message || '');
  const status = isWriteConflict ? 409 : (error.status || 500);
  const message = isWriteConflict
    ? 'Dữ liệu vừa được tiến trình khác cập nhật. Hệ thống đã bảo toàn dữ liệu; vui lòng thực hiện lại lệnh.'
    : status >= 500
      ? 'Máy chủ không thể xử lý yêu cầu này. Chi tiết kỹ thuật đã được ghi ở cửa sổ backend.'
      : error.message;

  if (status >= 500) console.error(error);

  return res.status(status).json({
    message,
    ...(error.details ? { details: error.details } : {}),
  });
}

export function notFoundHandler(req, res) {
  res.status(404).json({ message: `Không tìm thấy ${req.method} ${req.originalUrl}` });
}
