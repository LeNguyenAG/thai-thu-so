export function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

export function calculateEconomy({ danSo, thueSuat, khoLuong, nganKho, danY }) {
  const sanLuong = Math.floor(danSo / 100) * 10;
  const luongNop = Math.floor(sanLuong * Number(thueSuat));
  const thuNganKho = Math.floor(luongNop * 2);
  const bienDongDanY = Number(thueSuat) > 0.25 ? -2 : Number(thueSuat) < 0.1 ? 1 : 0;

  return {
    khoLuong: Math.max(0, khoLuong + sanLuong - luongNop),
    nganKho: nganKho + thuNganKho,
    danY: clamp(danY + bienDongDanY, 0, 100),
    sanLuong,
    luongNop,
    thuNganKho,
  };
}

export function decideMemorial(tauChuong, thanh) {
  const text = `${tauChuong.tieuDe} ${tauChuong.noiDung}`.toLowerCase();
  let score = 45 + Math.min(20, Math.floor(thanh.uyTin / 5));

  if (tauChuong.mucDo === 'KHAN_CAP') score += 8;
  if (tauChuong.mucDo === 'QUAN_TRONG') score += 4;
  if (text.includes('cứu đói') || text.includes('cứu tế') || text.includes('thiên tai')) score += thanh.khoLuong < 50_000 ? 20 : 8;
  if (text.includes('miễn thuế') || text.includes('giảm thuế')) score += thanh.danY < 55 ? 18 : 2;
  if (text.includes('xin quân') || text.includes('điều binh')) score += thanh.trangThaiAnNinh !== 'HOA_BINH' ? 15 : -12;

  const stableNoise = [...`${tauChuong.id}:${tauChuong.tieuDe}`]
    .reduce((sum, char) => sum + char.charCodeAt(0), 0) % 21 - 10;
  score += stableNoise;

  if (score >= 68) {
    return {
      trangThai: 'DA_CHAP_THUAN',
      phanHoi: 'Triều đình chuẩn tấu. Chiếu chỉ sẽ được truyền xuống theo đúng phẩm trật; khanh phải ghi rõ mọi khoản sử dụng vào sổ thành.',
      eventLevel: 'success',
    };
  }
  if (score >= 52) {
    return {
      trangThai: 'CAN_BO_SUNG',
      phanHoi: 'Triều đình chưa thể quyết ngay. Hãy bổ sung số liệu dân hộ, kho lương và ý kiến quan lại cấp dưới rồi dâng lại.',
      eventLevel: 'warning',
    };
  }
  return {
    trangThai: 'BI_TU_CHOI',
    phanHoi: 'Triều đình xét thấy đề nghị chưa đủ căn cứ và không chuẩn tấu ở thời điểm này.',
    eventLevel: 'danger',
  };
}

export function chooseAiTax(thanh) {
  let next = Number(thanh.thueSuat);
  if (thanh.khoLuong < thanh.danSo * 2 || thanh.danY < 45) next -= 0.02;
  else if (thanh.nganKho < 20_000 && thanh.phongCachAI === 'THAM_VONG') next += 0.02;
  else if (thanh.phongCachAI === 'NHAN_DUC' && next > 0.11) next -= 0.01;
  else if (thanh.phongCachAI === 'THUC_DUNG' && next < 0.17) next += 0.01;
  return clamp(Math.round(next * 100) / 100, 0.05, 0.35);
}
