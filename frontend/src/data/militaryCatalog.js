const icon = (author, slug) => `https://game-icons.net/icons/ffffff/transparent/1x1/${author}/${slug}.svg`;

export const unitCatalog = {
  BO_BINH: { name: 'Bộ binh', emoji: '🗡️', color: '#d4ad72', icon: icon('delapouite', 'infantry'), counter: 'Khắc công thành · yếu trước kỵ binh' },
  THUONG_BINH: { name: 'Thương binh', emoji: '🔱', color: '#d9c668', icon: icon('lorc', 'spear-hook'), counter: 'Khắc kỵ binh · yếu trước cung/nỏ' },
  CUNG_THU: { name: 'Cung thủ', emoji: '🏹', color: '#75b981', icon: icon('lorc', 'high-shot'), counter: 'Khắc bộ/thương · yếu trước kỵ' },
  NO_BINH: { name: 'Nỏ binh', emoji: '🎯', color: '#6bb6ce', icon: icon('lorc', 'crossbow'), counter: 'Phá giáp, thủ thành · yếu khi bị áp sát' },
  KY_BINH: { name: 'Kỵ binh', emoji: '🐎', color: '#e38b55', icon: icon('delapouite', 'cavalry'), counter: 'Khắc cung/nỏ/bộ · yếu trước thương' },
  KY_XA: { name: 'Kỵ xạ', emoji: '🏇', color: '#da6d77', icon: icon('delapouite', 'horse-head'), counter: 'Cơ động, quấy rối · yếu trước thương/nỏ' },
  THUY_BINH: { name: 'Thủy binh', emoji: '⛵', color: '#4ca9bd', icon: icon('delapouite', 'warship'), counter: 'Mạnh sông nước · yếu trên núi/đồng khô' },
  CONG_THANH: { name: 'Công thành binh', emoji: '🪨', color: '#9a8c7a', icon: icon('delapouite', 'catapult'), counter: 'Phá thành · rất yếu ngoài đồng' },
  HO_VE: { name: 'Hộ vệ', emoji: '🛡️', color: '#bb78d1', icon: icon('lorc', 'shield-bash'), counter: 'Tinh binh bảo tướng · tốn quân nhu hiếm' },
};

export const weatherCatalog = {
  QUANG_DANG: ['Quang đãng', '☀️'], MUA_LON: ['Mưa lớn', '🌧️'], SUONG_MU: ['Sương mù', '🌫️'],
  GIO_MANH: ['Gió mạnh', '💨'], BAO_TUYET: ['Bão tuyết', '❄️'], NANG_GAT: ['Nắng gắt', '🔥'],
};
export const terrainCatalog = {
  DONG_BANG: ['Đồng bằng', '🌾'],
  NUI: ['Núi cao', '⛰️'],
  SONG: ['Sông nước', '🌊'],
  RUNG: ['Rừng rậm', '🌲'],
  BIEN: ['Duyên hải', '⚓'],
  HO: ['Đầm hồ', '🏞️'],
  SA_MAC: ['Sa mạc', '🏜️'],
  DOI: ['Đồi gò', '🏔️'],
};
export const formationSchoolCatalog = {
  DOT_PHA: { name: 'Xung kích · Đột phá', short: 'Đột phá', color: '#e38b55', counters: 'Bao vây, Kỳ biến', weakTo: 'Kiên thủ' },
  BAO_VAY: { name: 'Bao vây · Khép cánh', short: 'Bao vây', color: '#75b981', counters: 'Biến hóa', weakTo: 'Đột phá, Kỳ biến' },
  KIEN_THU: { name: 'Kiên thủ · Phương viên', short: 'Kiên thủ', color: '#6bb6ce', counters: 'Đột phá', weakTo: 'Biến hóa' },
  KY_BIEN: { name: 'Kỳ binh · Trí lực', short: 'Kỳ biến', color: '#bb78d1', counters: 'Bao vây, Biến hóa', weakTo: 'Đột phá' },
  LUAN_PHIEN: { name: 'Biến hóa · Công thành', short: 'Biến hóa', color: '#d4ad72', counters: 'Kiên thủ', weakTo: 'Bao vây' },
};
export const formationCatalog = {
  CAN_THAN: 'Cẩn trận', XUNG_PHONG: 'Xung phong', PHUC_KICH: 'Phục kích', CO_THU: 'Cố thủ', VAY_HAM: 'Vây hãm', NGHI_BINH: 'Nghi binh',
  NHAN_TU: 'Nhạn tự trận', PHONG_THI: 'Phong thỉ trận', NGUYEN_UYEN: 'Uyên ương trận', TRUONG_XA: 'Trường xà trận', BAT_MON: 'Bát môn kim tỏa', HOA_CONG: 'Hỏa công trận',
  VIEN_TRAN: 'Viên trận', HAC_DUC: 'Hạc dực trận', NGU_LAN: 'Ngư lân trận', PHUONG_TRAN: 'Phương trận', YEN_NGUYET: 'Yển nguyệt trận',
  TAM_TAI: 'Tam tài trận', CUU_CUNG: 'Cửu cung trận', LUC_HOA: 'Lục hoa trận', XA_LUAN: 'Xa luân trận', CAU_HANH: 'Câu hành trận',
  BOI_THUY: 'Bối thủy trận', LIEN_HOAN: 'Liên hoàn thủy trận', KY_MON: 'Kỳ môn trận', THUAN_BICH: 'Thuẫn bích trận',
  TRUONG_THUONG: 'Trường thương trận', SONG_LONG: 'Song long xuất thủy', TANG_PHONG: 'Tàng phong công thành',
  BAT_QUAI: 'Bát quái trận',
};
export const tacticCatalog = { THAM_DO: 'Thăm dò', DOT_KICH: 'Đột kích', PHA_THANH: 'Tập trung phá thành', GIU_TRAN: 'Giữ trận', CAT_LUONG: 'Cắt đường lương', RUT_QUAN: 'Thu quân có trật tự' };
export const battleActionCatalog = { TIEP_TUC: 'Tiếp tục giao chiến', DONG_TRAI: 'Đóng trại ngoài thành', RUT_LUI: 'Rút lui', TRUY_KICH: 'Truy kích nếu địch rút', TAP_KICH_TRAI: 'Tập kích doanh trại', DAU_HANG: 'Mở thành đầu hàng' };
export const defenseSupplyCatalog = { DA_LAN: 'Đá lăn', VAC_DAU: 'Vạc dầu', CHONG_NHON: 'Chông nhọn', TEN_NO: 'Thùng tên nỏ', HOA_DAU: 'Hỏa dầu' };
export const missionCatalog = {
  HANH_QUAN: 'Hành quân', DONG_QUAN: 'Đóng quân', THU_THANH: 'Thủ thành', CONG_THANH: 'Công thành', VIEN_TRO: 'Viện trợ', DO_THAM: 'Do thám',
};
export function labelFrom(catalog, key) { return catalog[key]?.[0] || catalog[key] || key?.replaceAll('_', ' '); }
