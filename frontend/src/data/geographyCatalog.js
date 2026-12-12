const specializationNames = {
  CANH_TAC: 'Canh tác', KHAI_KHOANG: 'Khai khoáng', THU_CONG: 'Thủ công', QUAN_SU: 'Quân sự',
  THUONG_MAI: 'Thương mại', HOC_THUAT: 'Học thuật', HANG_HAI: 'Hàng hải',
};

const resourceNames = {
  LUA_GAO: 'lúa gạo', GO: 'gỗ', DA: 'đá', SAT: 'sắt', CA: 'cá', VAI: 'vải', MUOI: 'muối',
  DUOC_LIEU: 'dược liệu', GIA_SUC: 'gia súc', DO_GOM: 'đồ gốm', NGOC_TRAI: 'ngọc trai',
  TRAM_HUONG: 'trầm hương', NGUA_THIEN_LY: 'ngựa thiên lý',
};

export const terrainCatalog = {
  DONG_BANG: { name: 'Đồng bằng', symbol: '田', color: '#b8a36a', strengths: ['CANH_TAC', 'THUONG_MAI'], resources: ['LUA_GAO', 'VAI', 'GIA_SUC'], note: 'Ruộng rộng và quan đạo tốt; hợp đại canh tác và thương mại.' },
  NUI: { name: 'Núi cao', symbol: '山', color: '#746f5d', strengths: ['KHAI_KHOANG', 'QUAN_SU'], resources: ['DA', 'SAT', 'DUOC_LIEU'], note: 'Giàu khoáng vật, dược liệu và có lợi thế phòng thủ.' },
  SONG: { name: 'Lưu vực sông', symbol: '川', color: '#708f94', strengths: ['HANG_HAI', 'THUONG_MAI', 'CANH_TAC'], resources: ['CA', 'LUA_GAO', 'MUOI'], note: 'Thủy vận, đánh cá và ruộng nước cùng phát triển.' },
  RUNG: { name: 'Rừng rậm', symbol: '林', color: '#66775c', strengths: ['THU_CONG', 'HOC_THUAT'], resources: ['GO', 'DUOC_LIEU', 'TRAM_HUONG'], note: 'Gỗ, dược liệu và lâm sản quý có sản lượng vượt trội.' },
  BIEN: { name: 'Duyên hải', symbol: '海', color: '#5f7e86', strengths: ['HANG_HAI', 'THUONG_MAI'], resources: ['CA', 'MUOI', 'NGOC_TRAI'], note: 'Hợp thương cảng, thủy quân, ruộng muối và hải sản.' },
  HO: { name: 'Hồ đầm', symbol: '澤', color: '#6f9187', strengths: ['HANG_HAI', 'CANH_TAC'], resources: ['CA', 'LUA_GAO', 'DUOC_LIEU'], note: 'Nguồn nước ổn định; hợp cá, lúa nước và thảo dược.' },
  SA_MAC: { name: 'Sa mạc', symbol: '漠', color: '#a9875a', strengths: ['THUONG_MAI', 'QUAN_SU'], resources: ['MUOI', 'GIA_SUC', 'NGUA_THIEN_LY'], note: 'Giữ tuyến thương lữ; hợp dịch trạm, kỵ binh và buôn xa.' },
  DOI: { name: 'Đồi gò', symbol: '丘', color: '#8c8061', strengths: ['CANH_TAC', 'THU_CONG', 'QUAN_SU'], resources: ['GO', 'GIA_SUC', 'DO_GOM'], note: 'Hợp chăn nuôi, lâm sản, gốm và đồn lũy.' },
};

export function terrainAdvice(code) {
  const profile = terrainCatalog[code] || terrainCatalog.DONG_BANG;
  return {
    ...profile,
    specialtyText: profile.strengths.map((item) => specializationNames[item] || item).join(' · '),
    resourceText: profile.resources.map((item) => resourceNames[item] || item).join(' · '),
  };
}
