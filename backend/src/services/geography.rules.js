export const TERRAIN_PROFILES = {
  DONG_BANG: { name: 'Đồng bằng', symbol: '田', tone: '#b8a36a', strengths: ['CANH_TAC', 'THUONG_MAI'], resources: ['LUA_GAO', 'VAI', 'GIA_SUC'], note: 'Đất rộng, đường quan thông suốt; hợp canh tác quy mô lớn và lập chợ.' },
  NUI: { name: 'Núi cao', symbol: '山', tone: '#746f5d', strengths: ['KHAI_KHOANG', 'QUAN_SU'], resources: ['DA', 'SAT', 'DUOC_LIEU'], note: 'Sơn thế hiểm trở; giàu đá, sắt và dễ dựng phòng tuyến.' },
  SONG: { name: 'Lưu vực sông', symbol: '川', tone: '#708f94', strengths: ['HANG_HAI', 'THUONG_MAI', 'CANH_TAC'], resources: ['CA', 'LUA_GAO', 'MUOI'], note: 'Thủy lộ dồi dào; thuận vận lương, đánh cá và ruộng nước.' },
  RUNG: { name: 'Rừng rậm', symbol: '林', tone: '#66775c', strengths: ['THU_CONG', 'HOC_THUAT'], resources: ['GO', 'DUOC_LIEU', 'TRAM_HUONG'], note: 'Lâm sản và dược liệu phong phú; khai mộc, thủ công phát triển mạnh.' },
  BIEN: { name: 'Duyên hải', symbol: '海', tone: '#5f7e86', strengths: ['HANG_HAI', 'THUONG_MAI'], resources: ['CA', 'MUOI', 'NGOC_TRAI'], note: 'Có hải cảng và ruộng muối; mạnh thương thuyền, thủy quân và hải sản.' },
  HO: { name: 'Hồ đầm', symbol: '澤', tone: '#6f9187', strengths: ['HANG_HAI', 'CANH_TAC'], resources: ['CA', 'LUA_GAO', 'DUOC_LIEU'], note: 'Hồ đầm điều hòa nước; hợp đánh cá, lúa nước và thảo dược.' },
  SA_MAC: { name: 'Sa mạc', symbol: '漠', tone: '#a9875a', strengths: ['THUONG_MAI', 'QUAN_SU'], resources: ['MUOI', 'GIA_SUC', 'NGUA_THIEN_LY'], note: 'Khô hạn nhưng giữ tuyến thương lữ; hợp dịch trạm, kỵ binh và buôn xa.' },
  DOI: { name: 'Đồi gò', symbol: '丘', tone: '#8c8061', strengths: ['CANH_TAC', 'THU_CONG', 'QUAN_SU'], resources: ['GO', 'GIA_SUC', 'DO_GOM'], note: 'Địa thế chuyển tiếp; hợp chăn nuôi, lâm sản, gốm và đồn lũy.' },
};

const specializationNames = { CANH_TAC: 'Canh tác', KHAI_KHOANG: 'Khai khoáng', THU_CONG: 'Thủ công', QUAN_SU: 'Quân sự', THUONG_MAI: 'Thương mại', HOC_THUAT: 'Học thuật', HANG_HAI: 'Hàng hải' };
const resourceNames = { LUA_GAO: 'lúa gạo', GO: 'gỗ', DA: 'đá', SAT: 'sắt', CA: 'cá', VAI: 'vải', MUOI: 'muối', DUOC_LIEU: 'dược liệu', GIA_SUC: 'gia súc', DO_GOM: 'đồ gốm', NGOC_TRAI: 'ngọc trai', TRAM_HUONG: 'trầm hương', NGUA_THIEN_LY: 'ngựa thiên lý' };

export function terrainProfile(terrain) {
  return TERRAIN_PROFILES[terrain] || TERRAIN_PROFILES.DONG_BANG;
}

export function terrainSpecializationFit(terrain, specialization) {
  const profile = terrainProfile(terrain);
  const index = profile.strengths.indexOf(specialization);
  if (index === 0) return { multiplier: 1.18, grade: 'RẤT_PHÙ_HỢP', label: 'Rất phù hợp địa thế' };
  if (index > 0) return { multiplier: 1.1, grade: 'PHÙ_HỢP', label: 'Phù hợp địa thế' };
  return { multiplier: 1, grade: 'TRUNG_BINH', label: 'Không có lợi thế địa hình' };
}

export function geographySummary(city) {
  const profile = terrainProfile(city.loaiDiaHinh);
  const fit = terrainSpecializationFit(city.loaiDiaHinh, city.chuyenMon);
  return {
    code: city.loaiDiaHinh,
    ...profile,
    fit,
    recommendation: `Khuyên chọn ${profile.strengths.map((item) => specializationNames[item] || item).join(' hoặc ')}; tài nguyên thuận lợi: ${profile.resources.map((item) => resourceNames[item] || item).join(', ')}.`,
  };
}
