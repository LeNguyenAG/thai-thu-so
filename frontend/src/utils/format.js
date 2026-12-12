export function formatNumber(value) {
  return new Intl.NumberFormat('vi-VN').format(Number(value || 0));
}

export function formatMoney(value) {
  const amount = Number(value || 0);
  if (amount >= 1_000_000) return `${(amount / 1_000_000).toFixed(1)} triệu`;
  if (amount >= 1_000) return `${(amount / 1_000).toFixed(1)} nghìn`;
  return formatNumber(amount);
}

export function formatDate(value) {
  if (!value) return 'Chưa xác định';
  return new Intl.DateTimeFormat('vi-VN', { dateStyle: 'short', timeStyle: 'short' }).format(new Date(value));
}

export const terrainLabels = {
  SONG: 'Sông nước',
  DONG_BANG: 'Đồng bằng',
  NUI: 'Núi cao',
};

export const securityLabels = {
  HOA_BINH: 'Hòa bình',
  CANH_BAO: 'Cảnh báo',
  CHIEN_TRANH: 'Chiến sự',
};

export const memorialStatus = {
  CHO_XU_LY: 'Đang trên đường',
  DA_CHAP_THUAN: 'Đã chuẩn tấu',
  BI_TU_CHOI: 'Không chuẩn tấu',
  CAN_BO_SUNG: 'Cần bổ sung',
};
