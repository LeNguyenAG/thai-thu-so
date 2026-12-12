const central = (ma, ten, phamCap, nganh, hanMucQuan, bongLoc, quyenLuc, rights) => ({ ma, ten, phamCap, nganh, hanMucQuan, bongLoc, quyenLuc, rights, scope: 'CENTRAL' });
const local = (ma, ten, phamCap, nganh, hanMucQuan, bongLoc, quyenLuc, rights) => ({ ma, ten, phamCap, nganh, hanMucQuan, bongLoc, quyenLuc, rights, scope: 'CITY' });

export const COURT_OFFICES = [
  central('THUA_TUONG', 'Thừa Tướng', 1, 'HANH_CHINH', 8000, 2400, 98, ['DIEU_HANH_TRIEU_CHINH', 'TIEN_CU_QUAN_LAI']),
  central('DAI_TU_MA', 'Đại Tư Mã', 1, 'QUAN_SU', 30000, 2200, 96, ['TONG_DIEU_BINH', 'DINH_QUAN_CHE']),
  central('TU_DO', 'Tư Đồ', 1, 'DAN_CHINH', 6000, 2150, 93, ['AN_DAN', 'GIAO_HOA']),
  central('TU_KHONG', 'Tư Không', 1, 'CONG_TRINH', 5000, 2100, 92, ['DAI_CONG_TRINH', 'THUY_LOI']),
  central('DAI_TUONG_QUAN', 'Đại Tướng Quân', 2, 'QUAN_SU', 25000, 1900, 91, ['DIEU_BINH', 'KHAI_CHIEN']),
  central('PHIEU_KY', 'Phiêu Kỵ Đại Tướng Quân', 2, 'QUAN_SU', 22000, 1800, 88, ['DIEU_BINH', 'TRU_QUAN']),
  central('NGU_SU_DAI_PHU', 'Ngự Sử Đại Phu', 2, 'GIAM_SAT', 3500, 1700, 86, ['DIEU_TRA_QUAN_LAI', 'DAN_HACH']),
  central('THUONG_THU_LENH', 'Thượng Thư Lệnh', 2, 'HANH_CHINH', 3500, 1750, 87, ['DUYET_CONG_VAN', 'KHAO_CONG']),
  central('TRUNG_THU_LENH', 'Trung Thư Lệnh', 2, 'HANH_CHINH', 2500, 1720, 85, ['THAO_CHIEU', 'CO_MAT']),
  central('LAI_BO', 'Lại Bộ Thượng Thư', 3, 'HANH_CHINH', 1200, 1350, 75, ['BO_NHIEM', 'KHAO_CONG']),
  central('HO_BO', 'Hộ Bộ Thượng Thư', 3, 'TAI_CHINH', 1500, 1400, 74, ['THUE_KHOA', 'KIEM_KE']),
  central('LE_BO', 'Lễ Bộ Thượng Thư', 3, 'LE_NGHI', 800, 1250, 68, ['LE_NGHI', 'BANG_GIAO']),
  central('BINH_BO', 'Binh Bộ Thượng Thư', 3, 'QUAN_SU', 12000, 1300, 76, ['TUYEN_QUAN', 'DIEU_VAN']),
  central('HINH_BO', 'Hình Bộ Thượng Thư', 3, 'TU_PHAP', 1800, 1350, 73, ['DIEU_TRA_AN', 'THI_HANH_AN']),
  central('CONG_BO', 'Công Bộ Thượng Thư', 3, 'CONG_TRINH', 1800, 1300, 69, ['XAY_DUNG', 'THUY_LOI']),
  central('THAI_THUONG', 'Thái Thường Khanh', 4, 'LE_NGHI', 700, 1020, 63, ['TE_TU', 'GIAO_HOA']),
  central('QUANG_LOC_HUAN', 'Quang Lộc Huân', 4, 'CAN_VE', 3200, 1030, 65, ['CAN_VE_CUNG_DINH', 'TIEP_DAI']),
  central('VE_UY', 'Vệ Úy', 4, 'QUAN_SU', 7000, 1050, 67, ['CAM_QUAN', 'BAO_VE_HOANG_THANH']),
  central('THAI_BOC', 'Thái Bộc', 4, 'QUAN_SU', 4500, 960, 59, ['QUAN_NGUA', 'VAN_TAI']),
  central('DINH_UY', 'Đình Úy', 4, 'TU_PHAP', 900, 990, 62, ['XET_AN', 'DINH_LUAT']),
  central('DAI_HONG_LU', 'Đại Hồng Lư', 4, 'BANG_GIAO', 500, 940, 58, ['TIEP_SU', 'BANG_GIAO']),
  central('TONG_CHINH', 'Tông Chính', 4, 'HOANG_GIA', 600, 980, 61, ['QUAN_HOANG_TOC', 'GIA_PHA']),
  central('DAI_TU_NONG', 'Đại Tư Nông', 4, 'TAI_CHINH', 1000, 1080, 66, ['QUOC_KHO', 'LUONG_THAO']),
  central('THIEU_PHU', 'Thiếu Phủ', 4, 'TAI_CHINH', 700, 1000, 60, ['NOI_PHU', 'THU_CONG_HOANG_GIA']),
  central('DAI_LY_TU', 'Đại Lý Tự Khanh', 4, 'TU_PHAP', 900, 980, 61, ['PHUC_THAM', 'XET_AN']),
  central('GIAN_NGHI', 'Gián Nghị Đại Phu', 5, 'GIAM_SAT', 300, 720, 53, ['CAN_GIAN', 'DAN_HACH']),
  central('CHINH_DONG', 'Chinh Đông Tướng Quân', 5, 'QUAN_SU', 9000, 760, 55, ['CHINH_PHAT_DONG', 'DIEU_BINH']),
  central('CHINH_TAY', 'Chinh Tây Tướng Quân', 5, 'QUAN_SU', 9000, 760, 55, ['CHINH_PHAT_TAY', 'DIEU_BINH']),
  central('CHINH_NAM', 'Chinh Nam Tướng Quân', 5, 'QUAN_SU', 9000, 760, 55, ['CHINH_PHAT_NAM', 'DIEU_BINH']),
  central('CHINH_BAC', 'Chinh Bắc Tướng Quân', 5, 'QUAN_SU', 9000, 760, 55, ['CHINH_PHAT_BAC', 'DIEU_BINH']),
  local('THAI_THU', 'Thái Thú', 5, 'DIA_PHUONG', 6000, 760, 52, ['TRI_DAN', 'THU_THANH', 'THU_THUE']),
  local('DO_UY', 'Đô Úy', 6, 'QUAN_SU', 4500, 560, 43, ['LUYEN_QUAN', 'THU_THANH']),
  local('TRUONG_SU', 'Trưởng Sử', 6, 'HANH_CHINH', 1000, 520, 40, ['PHU_TA_THAI_THU', 'KHAO_CONG']),
  local('HUYEN_LENH', 'Huyện Lệnh', 7, 'DIA_PHUONG', 1200, 360, 29, ['TRI_DAN', 'XET_AN_NHO']),
  local('HUYEN_UY', 'Huyện Úy', 7, 'QUAN_SU', 900, 340, 28, ['TRI_AN', 'BAT_CUOP']),
  local('CONG_TAO', 'Công Tào', 8, 'HANH_CHINH', 400, 250, 20, ['KHAO_CONG_DIA_PHUONG', 'NHAN_SU']),
  local('CHU_BO', 'Chủ Bộ', 8, 'HANH_CHINH', 300, 230, 18, ['SO_SACH', 'CONG_VAN']),
  local('THU_TA', 'Thư Tá', 9, 'HANH_CHINH', 100, 140, 10, ['SAO_LUC', 'LUU_TRU']),
];

export const OFFICE_GRADE_RULES = {
  1: { label: 'Nhất phẩm · Trụ quốc', merit: 1550, victories: 12, conquests: 3, titleRank: 5, termYears: 4 },
  2: { label: 'Nhị phẩm · Phụ chính', merit: 1350, victories: 9, conquests: 2, titleRank: 4, termYears: 4 },
  3: { label: 'Tam phẩm · Thượng thư', merit: 1120, victories: 5, conquests: 1, titleRank: 3, termYears: 4 },
  4: { label: 'Tứ phẩm · Cửu khanh', merit: 900, victories: 2, conquests: 0, titleRank: 2, termYears: 4 },
  5: { label: 'Ngũ phẩm · Trọng nhiệm', merit: 720, victories: 1, conquests: 0, titleRank: 1, termYears: 3 },
  6: { label: 'Lục phẩm · Phụ tá', merit: 580, victories: 0, conquests: 0, titleRank: 0, termYears: 3 },
  7: { label: 'Thất phẩm · Huyện quan', merit: 450, victories: 0, conquests: 0, titleRank: 0, termYears: 3 },
  8: { label: 'Bát phẩm · Thuộc lại', merit: 330, victories: 0, conquests: 0, titleRank: 0, termYears: 2 },
  9: { label: 'Cửu phẩm · Nhập sĩ', merit: 220, victories: 0, conquests: 0, titleRank: 0, termYears: 2 },
};

export const BRIBE_RULES = { silverPerInfluence: 40, goldSilverValue: 120, minimumBaseRate: .4, corruptionPer1000Silver: 1, maximumCorruption: 100 };

export const COURT_RIGHT_LABELS = {
  DIEU_HANH_TRIEU_CHINH: 'Điều phối công việc toàn triều và buộc các nha môn báo cáo', TIEN_CU_QUAN_LAI: 'Đề cử nhân sự cao cấp để hệ thống hoặc Vua xét bổ nhiệm',
  TONG_DIEU_BINH: 'Tổng điều phối quân lực liên thành trong hạn mức', DINH_QUAN_CHE: 'Đề xuất biên chế, quân hiệu và cơ cấu chỉ huy', AN_DAN: 'Ban chính sách dân sinh và cứu tế', GIAO_HOA: 'Tổ chức giáo hóa, học chính và lễ tục',
  DAI_CONG_TRINH: 'Chủ trì đại công trình liên thành', THUY_LOI: 'Điều phối thủy lợi, đê điều và nguồn nước', DIEU_BINH: 'Điều động quân trong hạn mức chức vụ', KHAI_CHIEN: 'Đề xuất hoặc thi hành chiến dịch được phê chuẩn', TRU_QUAN: 'Bố trí quân trú phòng và tiếp viện',
  DIEU_TRA_QUAN_LAI: 'Mở hồ sơ điều tra tài sản và hành vi quan lại', DAN_HACH: 'Dâng đàn hặc, kiến nghị cách chức hoặc giáng phẩm', DUYET_CONG_VAN: 'Duyệt luồng công văn và tấu trình', KHAO_CONG: 'Chấm nhiệm kỳ, thành tích và đề cử thăng giáng', THAO_CHIEU: 'Soạn chiếu lệnh theo ý chỉ', CO_MAT: 'Tham dự bàn việc cơ mật',
  BO_NHIEM: 'Quản lý hồ sơ bổ nhiệm và luân chuyển', THUE_KHOA: 'Quản lý thuế khóa và nghĩa vụ tài chính', KIEM_KE: 'Kiểm kê kho bạc, lương và tài sản công', LE_NGHI: 'Quản lễ nghi, phẩm phục và nghi trượng', BANG_GIAO: 'Đàm phán và tiếp nhận sứ đoàn', TUYEN_QUAN: 'Tổ chức tuyển quân theo biên chế', DIEU_VAN: 'Điều vận quân nhu và tuyến tiếp tế',
  DIEU_TRA_AN: 'Điều tra trọng án', THI_HANH_AN: 'Thi hành bản án đã phê chuẩn', XAY_DUNG: 'Phê duyệt và giám sát xây dựng', TE_TU: 'Chủ trì tế tự và lễ quốc gia', CAN_VE_CUNG_DINH: 'Quản lực lượng canh vệ cung đình', TIEP_DAI: 'Phụ trách yến tiệc và tiếp đãi triều đình', CAM_QUAN: 'Chỉ huy cấm quân trong hạn mức', BAO_VE_HOANG_THANH: 'Bảo vệ Hoàng thành và yếu nhân',
  QUAN_NGUA: 'Quản ngựa chiến, chuồng trại và thú kéo', VAN_TAI: 'Điều phối vận tải công', XET_AN: 'Xét xử vụ án theo thẩm quyền', DINH_LUAT: 'Giải thích và hoàn thiện luật lệ', TIEP_SU: 'Tiếp sứ thần và quản nghi thức ngoại giao', QUAN_HOANG_TOC: 'Quản hồ sơ và kỷ luật hoàng tộc', GIA_PHA: 'Quản tông phả và kế thừa', QUOC_KHO: 'Điều hành quốc khố theo ngân sách', LUONG_THAO: 'Quản lương thảo cấp triều', NOI_PHU: 'Quản nội phủ và tài sản dùng riêng cho hoàng gia', THU_CONG_HOANG_GIA: 'Quản xưởng thủ công hoàng gia', PHUC_THAM: 'Phúc thẩm án quan trọng', CAN_GIAN: 'Can gián chính sách có rủi ro',
  CHINH_PHAT_DONG: 'Chỉ huy chiến dịch hướng Đông', CHINH_PHAT_TAY: 'Chỉ huy chiến dịch hướng Tây', CHINH_PHAT_NAM: 'Chỉ huy chiến dịch hướng Nam', CHINH_PHAT_BAC: 'Chỉ huy chiến dịch hướng Bắc',
  TRI_DAN: 'Quản trị dân sinh tại địa phương', THU_THANH: 'Tổ chức phòng thủ thành', THU_THUE: 'Tổ chức thu thuế theo mức đã định', LUYEN_QUAN: 'Huấn luyện và duy trì quân địa phương', PHU_TA_THAI_THU: 'Tham mưu cho người đứng đầu thành nhưng không thay quyền Thái thú', KHAO_CONG_DIA_PHUONG: 'Chấm công thuộc lại địa phương', XET_AN_NHO: 'Xử lý tranh chấp và án nhỏ', TRI_AN: 'Giữ trị an địa bàn', BAT_CUOP: 'Trấn áp thổ phỉ và tội phạm', NHAN_SU: 'Quản hồ sơ nhân sự cấp dưới', SO_SACH: 'Quản sổ sách thu chi và hộ tịch', CONG_VAN: 'Tiếp nhận, phân luồng công văn', SAO_LUC: 'Sao lục văn bản', LUU_TRU: 'Lưu trữ hồ sơ',
};

const OFFICE_PURPOSES = {
  THUA_TUONG: 'Người điều hành hành chính cao nhất dưới Vua, phối hợp các bộ và chịu trách nhiệm khi triều chính đình trệ.', DAI_TU_MA: 'Người đứng đầu hệ thống quân sự, thống nhất chiến lược, biên chế và điều động liên thành.', TU_DO: 'Phụ trách dân chính, giáo hóa và ổn định xã hội.', TU_KHONG: 'Phụ trách công trình, thủy lợi và hạ tầng quy mô toàn triều.',
  DAI_TUONG_QUAN: 'Tổng chỉ huy tác chiến lớn, trực tiếp tổ chức chiến dịch sau khi được quyền lực tối cao phê chuẩn.', PHIEU_KY: 'Tướng cơ động cấp cao, phụ trách kỵ quân, tiếp viện và đóng quân chiến lược.', NGU_SU_DAI_PHU: 'Đứng đầu giám sát quan lại, có quyền mở điều tra và đàn hặc nhưng không tự kết tội.', THUONG_THU_LENH: 'Điều hành Thượng thư đài, duyệt công văn và khảo công lục bộ.', TRUNG_THU_LENH: 'Soạn chiếu và tham mưu cơ mật; không được tự biến dự thảo thành mệnh lệnh.',
  LAI_BO: 'Quản hồ sơ quan lại, tuyển dụng, bổ nhiệm và luân chuyển.', HO_BO: 'Quản thuế, hộ khẩu, ngân sách và kiểm kê tài sản công.', LE_BO: 'Quản lễ nghi, giáo dục và bang giao nghi lễ.', BINH_BO: 'Quản tuyển quân, quân tịch, điều vận và kế hoạch quân nhu.', HINH_BO: 'Quản điều tra, hình luật và thi hành án.', CONG_BO: 'Quản xây dựng, giao thông và thủy lợi.',
  THAI_THUONG: 'Chủ quản tế tự, lễ nhạc và chuẩn mực nghi lễ quốc gia.', QUANG_LOC_HUAN: 'Quản canh vệ, nghi trượng và tiếp đãi trong cung.', VE_UY: 'Chỉ huy bảo vệ Hoàng thành và cấm vệ được giao.', THAI_BOC: 'Quản ngựa, xe và vận tải công.', DINH_UY: 'Cơ quan xét án và giải thích pháp luật cấp cao.', DAI_HONG_LU: 'Tiếp sứ, tổ chức nghi thức ngoại giao và lễ phiên thuộc.', TONG_CHINH: 'Quản tông thất, gia phả và kỷ luật hoàng tộc.', DAI_TU_NONG: 'Quản quốc khố, kho lương và nguồn thu lớn.', THIEU_PHU: 'Quản nội phủ, xưởng hoàng gia và tài sản cung đình.', DAI_LY_TU: 'Phúc thẩm trọng án, kiểm tra sai án trước khi thi hành.', GIAN_NGHI: 'Phân tích chính sách và can gián quyết định gây hại.',
  CHINH_DONG: 'Tướng chiến khu hướng Đông.', CHINH_TAY: 'Tướng chiến khu hướng Tây.', CHINH_NAM: 'Tướng chiến khu hướng Nam.', CHINH_BAC: 'Tướng chiến khu hướng Bắc.', DO_UY: 'Sĩ quan phụ trách huấn luyện, trị an quân sự và phòng thủ tại một thành.', TRUONG_SU: 'Quan hành chính trưởng giúp Thái thú xử lý công văn và khảo công; không phải người đứng đầu thành.', HUYEN_LENH: 'Người quản một huyện, chịu trách nhiệm dân sinh, thuế và án nhỏ.', HUYEN_UY: 'Phụ trách trị an, tuần phòng và bắt cướp cấp huyện.', CONG_TAO: 'Quản nhân sự và đánh giá công vụ địa phương.', CHU_BO: 'Quản sổ sách, hộ tịch và công văn.', THU_TA: 'Thuộc lại nhập môn phụ trách sao lục và lưu hồ sơ.',
};

export function courtOfficeDefinition(codeOrOffice) {
  const office = typeof codeOrOffice === 'string' ? { ma: codeOrOffice } : (codeOrOffice || {}); const baseCode = String(office.ma || '').replace(/_\d+$/, '');
  const rule = COURT_OFFICES.find((row) => row.ma === baseCode); if (!rule) return null;
  const duties = rule.rights.map((right) => COURT_RIGHT_LABELS[right] || right.replaceAll('_', ' ').toLowerCase());
  const militaryLimit = Number(office.hanMucQuan ?? rule.hanMucQuan ?? 0);
  return { code: baseCode, scope: rule.scope, purpose: OFFICE_PURPOSES[baseCode] || `Chức ${rule.ten} phụ trách ${rule.nganh.replaceAll('_', ' ').toLowerCase()} theo phân quyền của hệ thống.`, duties, authority: militaryLimit > 0 ? `Được điều phối tối đa ${militaryLimit.toLocaleString('vi-VN')} quân trước khi cộng quyền lợi tước vị và thành tích.` : 'Không có quyền điều quân độc lập.', boundaries: rule.scope === 'CITY' ? 'Chỉ có hiệu lực tại thành được bổ nhiệm; Thái thú vẫn là người đứng đầu lãnh thổ.' : 'Có phạm vi cấp triều nhưng vẫn chịu quyền Vua và các điều kiện phê chuẩn của hệ thống.', review: `Khảo công theo nhiệm kỳ phẩm ${rule.phamCap}; bổng lộc nền ${rule.bongLoc.toLocaleString('vi-VN')}, quyền lực chức vụ ${rule.quyenLuc}/100.` };
}

export function officialMerit(candidate = {}) {
  const personal = Number(candidate.nangLuc || candidate.triLuc || 0) * 3
    + Number(candidate.kinhNghiem || 0) * .35
    + Number(candidate.danhTieng || 0) * 2
    + Number(candidate.trungThanh || 0) * 1.4
    + Number(candidate.cityPrestige || 0) * .8;
  const army = Math.sqrt(Math.max(0, Number(candidate.armyPower || 0))) * 1.6;
  const wealth = Math.log10(Math.max(0, Number(candidate.financialPower || 0)) + 1) * 38;
  const territory = Math.max(0, Number(candidate.territoryCount || 0)) * 32;
  const influence = Math.max(0, Number(candidate.influence || 0)) * .08;
  return personal + army + wealth + territory + influence;
}

export function officeEligibility(office, candidate = {}, lobbySilver = 0) {
  const rule = OFFICE_GRADE_RULES[Math.max(1, Math.min(9, Number(office?.phamCap) || 9))];
  const merit = Math.round(officialMerit(candidate)); const influence = Math.floor(Math.max(0, Number(lobbySilver) || 0) / BRIBE_RULES.silverPerInfluence);
  const missing = { merit: Math.max(0, rule.merit - merit - influence), victories: Math.max(0, rule.victories - Number(candidate.victories || 0)), conquests: Math.max(0, rule.conquests - Number(candidate.conquests || 0)), titleRank: Math.max(0, rule.titleRank - Number(candidate.titleRank || 0)) };
  const baseQualified = merit >= rule.merit && !missing.victories && !missing.conquests && !missing.titleRank;
  const canLobby = merit >= Math.ceil(rule.merit * BRIBE_RULES.minimumBaseRate) && !missing.victories && !missing.conquests && !missing.titleRank;
  const minimumSilver = canLobby ? Math.max(0, (rule.merit - merit) * BRIBE_RULES.silverPerInfluence) : null;
  return { rule, merit, influence, baseQualified, qualified: baseQualified || (canLobby && missing.merit === 0), canLobby, minimumSilver, missing };
}

export function officeCapacity(baseLimit, titleRank = 0, merit = 0) { return Math.max(0, Math.round(Number(baseLimit || 0) * (1 + Number(titleRank) * .08 + Math.min(.35, Number(merit) / 10000)))); }

export function successionDecision(office, candidates = [], random = Math.random()) {
  const scored = candidates.map((candidate) => { const blood = office.chaTruyenConNoi && office.giaToc && candidate.giaToc === office.giaToc ? 900 : 0; const bribe = Math.min(500, Number(candidate.hoiLo || 0) / 20); const intrigue = Number(candidate.amSat || 0) * 4; return { candidate, score: officialMerit(candidate) + blood + bribe + intrigue + random * 30 }; }).sort((a, b) => b.score - a.score);
  return scored[0] || null;
}

export function courtReviewDecision({ incumbentScore = 0, challengerScore = 0, yearsInOffice = 0, corruption = 0 } = {}) {
  const tenure = Math.max(0, Number(yearsInOffice) || 0); const corrupt = Math.max(0, Math.min(100, Number(corruption) || 0)); const requiredLead = Math.max(35, 165 - tenure * 22 - corrupt * 1.25); const expiredTerm = tenure >= 5 && challengerScore >= incumbentScore - 20;
  return { replace: expiredTerm || challengerScore >= incumbentScore + requiredLead, requiredLead, expiredTerm };
}
