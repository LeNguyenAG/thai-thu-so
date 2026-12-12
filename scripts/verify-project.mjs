import { access, readFile, readdir } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import process from 'node:process';

const root = path.resolve(import.meta.dirname, '..');
const required = [
  'setup.cmd',
  'update.cmd',
  'UPDATE_GUIDE.md',
  'start.cmd',
  'backend/prisma/schema.prisma',
  'backend/src/server.js',
  'backend/src/jobs/worldTick.job.js',
  'frontend/src/views/DashboardView.vue',
  'frontend/src/views/MapView.vue',
  'frontend/src/views/EconomyView.vue',
  'frontend/src/views/RoyalTreasuryView.vue',
  'frontend/src/stores/royalTreasury.store.js',
  'frontend/src/views/PopulationView.vue',
  'frontend/src/stores/population.store.js',
  'frontend/src/views/MilitaryView.vue',
  'frontend/src/views/TradeView.vue',
  'frontend/src/views/AdminView.vue',
  'backend/src/services/resourceEconomy.service.js',
  'backend/src/services/resourceEconomy.rules.js',
  'backend/src/services/imperialTreasury.service.js',
  'backend/src/services/imperialTreasury.rules.js',
  'backend/src/services/population.service.js',
  'backend/src/services/population.rules.js',
  'backend/src/services/civilUnrest.rules.js',
  'backend/src/services/civilUnrest.service.js',
  'backend/src/controllers/population.controller.js',
  'backend/src/routes/population.routes.js',
  'backend/src/services/military.service.js',
  'backend/src/services/military.rules.js',
  'backend/src/services/militaryPersonnel.rules.js',
  'backend/src/services/militaryPersonnel.service.js',
  'backend/tests/militaryPersonnel.rules.test.js',
  'backend/src/services/timeAcceleration.service.js',
  'backend/src/services/timeAcceleration.rules.js',
  'backend/src/services/mapTerritory.rules.js',
  'backend/src/services/aiWorld.rules.js',
  'backend/src/services/aiWorld.service.js',
  'backend/src/services/logisticsIntel.rules.js',
  'backend/tests/logisticsIntel.rules.test.js',
  'backend/src/services/imperialDefaults.service.js',
  'backend/src/scripts/repairImperialData.js',
  'backend/src/services/trade.service.js',
  'backend/src/services/trade.rules.js',
  'backend/src/services/talent.service.js',
  'database/01_workbench_init.sql',
  'database/02_full_schema.sql',
  'database/03_v1_4_trade_talent_upgrade.sql',
  'database/04_v1_4_1_imperial_patch.sql',
  'database/05_v1_5_geography_map.sql',
  'database/06_v1_5_2_region_colors.sql',
  'database/07_v1_6_campaign_time.sql',
  'database/08_v1_7_territory_routes_ai.sql',
  'backend/src/scripts/verifyPrismaClient.js',
  'backend/src/scripts/inspectDatabaseState.js',
  'scripts/ensure-runtime-v1.5.1.ps1',
  'frontend/public/assets/han-imperial-atlas-v1.5.1.png',
  'frontend/public/assets/han-imperial-atlas-wide-v1.25.0.webp',
  'frontend/src/components/CitySearchSelect.vue',
  'frontend/src/components/LiveBattlefield.vue',
  'frontend/src/components/FormationDiagram.vue',
  'backend/tests/aiWorld.test.js',
  'backend/tests/market.rules.test.js',
  'backend/tests/imperialTreasury.rules.test.js',
  'backend/tests/imperialTreasury.service.test.js',
  'backend/tests/population.rules.test.js',
  'backend/tests/civilUnrest.rules.test.js',
  'backend/src/services/market.rules.js',
  'backend/src/services/market.service.js',
  'backend/src/services/marketAi.service.js',
  'backend/src/services/strategicItems.service.js',
  'frontend/src/views/MarketView.vue',
  'database/13_v1_14_live_battlefield.sql',
  'database/13_v1_14_live_battlefield_ROLLBACK.sql',
  'database/14_v1_15_siege_tactics.sql',
  'database/14_v1_15_siege_tactics_ROLLBACK.sql',
  'database/16_v1_22_world_market.sql',
  'database/16_v1_22_world_market_ROLLBACK.sql',
  'database/17_v1_23_strategic_items_maps.sql',
  'database/17_v1_23_strategic_items_maps_ROLLBACK.sql',
  'database/19_v1_28_royal_resource_tax.sql',
  'database/19_v1_28_royal_resource_tax_ROLLBACK.sql',
  'database/20_v1_29_tax_market_ai.sql',
  'database/20_v1_29_tax_market_ai_ROLLBACK.sql',
  'database/21_v1_30_population_households.sql',
  'database/21_v1_30_population_households_ROLLBACK.sql',
  'database/22_v1_31_households_rebellion.sql',
  'database/22_v1_31_households_rebellion_ROLLBACK.sql',
  'database/24_v1_33_military_personnel.sql',
  'database/24_v1_33_military_personnel_ROLLBACK.sql',
];

for (const file of required) await access(path.join(root, file));

async function jsFiles(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    if (entry.name === 'node_modules' || entry.name === 'dist') continue;
    const full = path.join(directory, entry.name);
    if (entry.isDirectory()) files.push(...await jsFiles(full));
    else if (entry.name.endsWith('.js') || entry.name.endsWith('.mjs')) files.push(full);
  }
  return files;
}

for (const file of await jsFiles(path.join(root, 'backend'))) {
  const result = spawnSync(process.execPath, ['--check', file], { encoding: 'utf8' });
  if (result.status !== 0) throw new Error(`Lỗi cú pháp ${path.relative(root, file)}\n${result.stderr}`);
}

const schema = await readFile(path.join(root, 'backend/prisma/schema.prisma'), 'utf8');
const setup = await readFile(path.join(root, 'scripts/setup.ps1'), 'utf8');
const setupBytes = await readFile(path.join(root, 'scripts/setup.ps1'));
const updateScript = await readFile(path.join(root, 'scripts/update.ps1'), 'utf8');
const updateBytes = await readFile(path.join(root, 'scripts/update.ps1'));
const databaseSetup = await readFile(path.join(root, 'backend/src/scripts/createDatabase.js'), 'utf8');
const databaseInspector = await readFile(path.join(root, 'backend/src/scripts/inspectDatabaseState.js'), 'utf8');
const tick = await readFile(path.join(root, 'backend/src/services/worldTick.service.js'), 'utf8');
const cityController = await readFile(path.join(root, 'backend/src/controllers/thanh.controller.js'), 'utf8');
const cityRoutes = await readFile(path.join(root, 'backend/src/routes/thanh.routes.js'), 'utf8');
const mapView = await readFile(path.join(root, 'frontend/src/views/MapView.vue'), 'utf8');
const mainCss = await readFile(path.join(root, 'frontend/src/styles/main.css'), 'utf8');
const mapData = await readFile(path.join(root, 'frontend/src/data/threeKingdomsMap.js'), 'utf8');
const fullSql = await readFile(path.join(root, 'database/02_full_schema.sql'), 'utf8');
const economyService = await readFile(path.join(root, 'backend/src/services/resourceEconomy.service.js'), 'utf8');
const economyRules = await readFile(path.join(root, 'backend/src/services/resourceEconomy.rules.js'), 'utf8');
const economyView = await readFile(path.join(root, 'frontend/src/views/EconomyView.vue'), 'utf8');
const royalTreasuryView = await readFile(path.join(root, 'frontend/src/views/RoyalTreasuryView.vue'), 'utf8');
const economyRoutes = await readFile(path.join(root, 'backend/src/routes/economy.routes.js'), 'utf8');
const imperialTreasuryService = await readFile(path.join(root, 'backend/src/services/imperialTreasury.service.js'), 'utf8');
const imperialTreasuryRules = await readFile(path.join(root, 'backend/src/services/imperialTreasury.rules.js'), 'utf8');
const royalTaxSql = await readFile(path.join(root, 'database/19_v1_28_royal_resource_tax.sql'), 'utf8');
const taxMarketAiSql = await readFile(path.join(root, 'database/20_v1_29_tax_market_ai.sql'), 'utf8');
const populationSql = await readFile(path.join(root, 'database/21_v1_30_population_households.sql'), 'utf8');
const populationRules = await readFile(path.join(root, 'backend/src/services/population.rules.js'), 'utf8');
const populationService = await readFile(path.join(root, 'backend/src/services/population.service.js'), 'utf8');
const populationView = await readFile(path.join(root, 'frontend/src/views/PopulationView.vue'), 'utf8');
const civilUnrestRules = await readFile(path.join(root, 'backend/src/services/civilUnrest.rules.js'), 'utf8');
const civilUnrestService = await readFile(path.join(root, 'backend/src/services/civilUnrest.service.js'), 'utf8');
const rebellionSql = await readFile(path.join(root, 'database/22_v1_31_households_rebellion.sql'), 'utf8');
const militaryRules = await readFile(path.join(root, 'backend/src/services/military.rules.js'), 'utf8');
const militaryPersonnelRules = await readFile(path.join(root, 'backend/src/services/militaryPersonnel.rules.js'), 'utf8');
const militaryPersonnelService = await readFile(path.join(root, 'backend/src/services/militaryPersonnel.service.js'), 'utf8');
const strategicRouteRules = await readFile(path.join(root, 'backend/src/services/strategicRoute.rules.js'), 'utf8');
const militaryController = await readFile(path.join(root, 'backend/src/controllers/military.controller.js'), 'utf8');
const logisticsController = await readFile(path.join(root, 'backend/src/controllers/logistics.controller.js'), 'utf8');
const logisticsIntelRules = await readFile(path.join(root, 'backend/src/services/logisticsIntel.rules.js'), 'utf8');
const militaryView = await readFile(path.join(root, 'frontend/src/views/MilitaryView.vue'), 'utf8');
const liveBattlefield = await readFile(path.join(root, 'frontend/src/components/LiveBattlefield.vue'), 'utf8');
const tradeRules = await readFile(path.join(root, 'backend/src/services/trade.rules.js'), 'utf8');
const tradeService = await readFile(path.join(root, 'backend/src/services/trade.service.js'), 'utf8');
const tradeView = await readFile(path.join(root, 'frontend/src/views/TradeView.vue'), 'utf8');
const marketView = await readFile(path.join(root, 'frontend/src/views/MarketView.vue'), 'utf8');
const marketRules = await readFile(path.join(root, 'backend/src/services/market.rules.js'), 'utf8');
const strategicItems = await readFile(path.join(root, 'backend/src/services/strategicItems.service.js'), 'utf8');
const upgradeSql = await readFile(path.join(root, 'database/03_v1_4_trade_talent_upgrade.sql'), 'utf8');
const adminView = await readFile(path.join(root, 'frontend/src/views/AdminView.vue'), 'utf8');
const tradeController = await readFile(path.join(root, 'backend/src/controllers/trade.controller.js'), 'utf8');
const imperialSql = await readFile(path.join(root, 'database/04_v1_4_1_imperial_patch.sql'), 'utf8');
const seed = await readFile(path.join(root, 'backend/prisma/seed.js'), 'utf8');
const imperialDefaults = await readFile(path.join(root, 'backend/src/services/imperialDefaults.service.js'), 'utf8');
const titleService = await readFile(path.join(root, 'backend/src/services/title.service.js'), 'utf8');
const courtRules = await readFile(path.join(root, 'backend/src/services/court.rules.js'), 'utf8');
const repairImperialData = await readFile(path.join(root, 'backend/src/scripts/repairImperialData.js'), 'utf8');
const prismaGuard = await readFile(path.join(root, 'scripts/ensure-runtime-v1.5.1.ps1'), 'utf8');
const prismaVerifier = await readFile(path.join(root, 'backend/src/scripts/verifyPrismaClient.js'), 'utf8');
const startScript = await readFile(path.join(root, 'start.cmd'), 'utf8');
const startBytes = await readFile(path.join(root, 'start.cmd'));
const prismaConfig = await readFile(path.join(root, 'backend/src/config/prisma.js'), 'utf8');
const aiWorldRules = await readFile(path.join(root, 'backend/src/services/aiWorld.rules.js'), 'utf8');
const aiWorldService = await readFile(path.join(root, 'backend/src/services/aiWorld.service.js'), 'utf8');
const citySearch = await readFile(path.join(root, 'frontend/src/components/CitySearchSelect.vue'), 'utf8');

const rules = [
  [schema.includes('provider = "mysql"'), 'Prisma phải dùng MySQL'],
  [schema.includes('@@index([trangThai, duKienXuLy])'), 'Tấu chương phải có index xử lý theo thời gian'],
  [schema.includes('tenThaiThu') && schema.includes('khuVuc'), 'Schema phải lưu tên Thái thú và khu vực hành chính'],
  [tick.includes('UPDATE Thanh'), 'World Tick phải cập nhật thành theo lệnh SQL hàng loạt'],
  [tick.includes('isTickRunning'), 'World Tick phải có khóa chống chạy trùng'],
  [databaseSetup.includes('CREATE DATABASE IF NOT EXISTS'), 'Bộ cài phải tự tạo database'],
  [setup.includes('npm.cmd run db:create'), 'Bộ cài phải gọi bước tạo database'],
  [setup.includes('inspectDatabaseState.js') && setup.includes('$databaseState -eq 10') && setup.includes('$databaseState -eq 0'), 'Bộ cài phải phân biệt database trống và database hiện hữu'],
  [databaseInspector.includes('Prisma.dmmf.datamodel.models') && databaseInspector.includes('information_schema.COLUMNS') && databaseInspector.includes('DATABASE_READY'), 'Bộ cài phải kiểm tra đủ bảng/cột trước khi bỏ qua db push'],
  [[...setupBytes].every((byte) => byte < 128), 'setup.ps1 phải dùng ASCII để tương thích Windows PowerShell 5.1'],
  [setup.includes('\r\n'), 'setup.ps1 phải dùng xuống dòng CRLF trên Windows'],
  [setup.includes('npm.cmd run db:seed'), 'Bộ cài phải tự nạp dữ liệu mẫu'],
  [[...updateBytes].every((byte) => byte < 128), 'update.ps1 phải dùng ASCII để tương thích Windows PowerShell 5.1'],
  [updateScript.includes('\r\n'), 'update.ps1 phải dùng xuống dòng CRLF trên Windows'],
  [updateScript.includes('/XF .env') && updateScript.includes('db:push') && updateScript.includes('before-v1.4.1'), 'Bộ cập nhật phải giữ .env, nâng schema và tạo sao lưu'],
  [updateScript.includes('Get-CimInstance Win32_Process') && updateScript.includes('Install-Dependencies'), 'Bộ cập nhật phải xử lý tiến trình Node khóa Prisma và tự thử lại'],
  [mapData.includes("code: 'LUONG_CHAU'") && mapData.includes("code: 'GIAO_CHAU'") && mapData.includes("code: 'O_HOAN'") && mapData.includes("code: 'SON_VIET'"), 'Bản đồ phải có đủ châu và vùng ngoại vi chủ đạo'],
  [mapView.includes('Thiên tử lập thành') && mapView.includes('Sửa toàn bộ hồ sơ'), 'Bản đồ phải có công cụ quản trị dành cho Thiên tử'],
  [cityController.includes('tx.user.updateMany'), 'Controller phải đồng bộ tên tài khoản Thái thú'],
  [cityRoutes.includes("requireSystemRole('KING')"), 'API thêm/sửa thành phải khóa quyền Thiên tử'],
  [fullSql.includes('`tenThaiThu`') && fullSql.includes('`chau`') && fullSql.includes('Thanh_chau_idx'), 'SQL Workbench phải đồng bộ cấu trúc bản đồ'],
  [schema.includes('model ThanhTaiNguyen') && schema.includes('model CongTrinh') && schema.includes('model ThueNam'), 'Schema phải có tài nguyên, công trình và thuế năm'],
  [economyRules.includes('Math.sqrt(city.danSo / 12000)') && economyRules.includes('deterministicChance'), 'Kinh tế phải giới hạn lợi thế dân số và chống quay lại vật phẩm hiếm'],
  [economyService.includes('Math.min(168') && economyService.includes('assessAnnualRoyalTaxes') && imperialTreasuryRules.includes('calculateAnnualRoyalTax'), 'Kinh tế phải bù giờ có giới hạn và khóa thuế tiền/tài nguyên theo chính sách'],
  [economyView.includes('data.buildings.length') && economyView.includes('Kim ngân cục') && economyView.includes('12 giờ gần nhất') && economyView.includes('buildingCategories'), 'Giao diện kinh tế phải có bộ lọc công trình, Kim ngân cục và sổ kết toán'],
  [fullSql.includes('`ThanhTaiNguyen`') && fullSql.includes('`CongTrinh`') && fullSql.includes('`ThueNam`'), 'SQL Workbench phải có đầy đủ bảng kinh tế'],
  [schema.includes('model DaoQuan') && schema.includes('model TranDanh') && schema.includes('model AdminAuditLog'), 'Schema phải có quân đội, trận đánh và nhật ký Admin'],
  [militaryRules.includes('calculateBattleOdds') && militaryRules.includes('attackerChance') && militaryRules.includes('upsetReasons'), 'Luật quân sự phải có tỷ lệ, khắc chế và lý do lật kèo'],
  [militaryView.includes('Tách riêng từng binh chủng và từng cấp lính') && militaryView.includes('Do thám') && militaryView.includes('Kết toán hiệp'), 'Giao diện quân sự phải có đủ vòng lặp chiến dịch'],
  [schema.includes('model HiepTranDanh') && schema.includes('model TranPhapThanh'), 'Schema phải lưu từng hiệp và trận pháp tự nghiên cứu'],
  [militaryRules.includes('resolveBattleRound') && militaryRules.includes('battlefieldBlocks') && militaryRules.includes('campaignSupplyPlan'), 'Luật quân sự phải có hiệp chiến, khối quân và quân nhu dài ngày'],
  [liveBattlefield.includes('Quân lệnh hiệp kế') && liveBattlefield.includes('wallIntegrity') && militaryView.includes('Binh thư và sa bàn'), 'Giao diện phải có chiến trường trực tiếp và phòng nghiên cứu trận pháp'],
  [schema.includes('model VatTuThuThanh') && schema.includes('capTuongThanh') && schema.includes('tinhTrangDoanhTrai'), 'Schema phải có tường thành, doanh trại và tồn kho vật tư thủ thành'],
  [militaryRules.includes('VIEN_TRAN') && militaryRules.includes('formationLayout') && militaryRules.includes('ambushDetected'), 'Luật quân sự phải có bố trận không gian và phát hiện phục kích'],
  [militaryRules.includes('HAC_DUC') && militaryRules.includes('LIEN_HOAN') && militaryRules.includes('TANG_PHONG') && militaryRules.includes('recommendFormation'), 'Binh thư phải có 29 trận và AI biết chọn trận theo bối cảnh'],
  [militaryRules.includes('minimumDecisionRound || 6') && liveBattlefield.includes('Xếp trận cho hiệp kế') && militaryView.includes('formation-detail-grid'), 'Chiến trường phải cho xếp lại sau tua hiệp và binh thư phải dễ đọc'],
  [militaryController.includes('craftDefenseSupply') && militaryController.includes('upgradeCityFortress'), 'API quân sự phải cho chế tạo vật tư và nâng cấp thành'],
  [liveBattlefield.includes('Tập kích doanh trại') && liveBattlefield.includes('Tua nhanh 3 hiệp') && militaryView.includes('Nâng cấp thành · chế tạo vật tư thủ thành') && militaryView.includes('29 thế trận'), 'Giao diện phải có tập kích, tua nhanh, nâng cấp thành và 29 trận pháp'],
  [schema.includes('model ThuongVu') && schema.includes('model NhanTai') && schema.includes('chuyenMon'), 'Schema phải có giao thương, nhân tài và chuyên môn thành'],
  [militaryView.includes('Phát hịch cầu viện') && militaryView.includes('Hiệp kế sau'), 'Giao diện quân sự phải có vây hãm và cầu viện theo thời gian'],
  [tradeRules.includes('recommendedEscort') && tradeRules.includes('specializationMultiplier'), 'Luật thương vận phải tính hộ vệ và chuyên môn'],
  [tradeService.includes('processDueTrades') && tradeService.includes('BI_CUOP'), 'Thương đoàn phải được kết toán đến nơi hoặc bị cướp'],
  [tradeView.includes('Đoàn hàng đang di chuyển') && tradeView.includes('Nhân tài do hệ thống phát hiện'), 'Giao diện thương cục phải có thương vận và nhân tài'],
  [upgradeSql.includes('CREATE TABLE IF NOT EXISTS `ThuongVu`') && upgradeSql.includes('CREATE TABLE IF NOT EXISTS `NhanTai`'), 'SQL nâng cấp phải có bảng giao thương và nhân tài'],
  [adminView.includes('Admin can thiệp') && adminView.includes('Đổi tên thành và Thái thú'), 'Bàn Quản Trò phải công khai can thiệp và quản trị nhân sự'],
  [militaryController.includes('z.partialRecord') && !militaryController.includes('quanSo: z.record(z.enum(unitTypes)'), 'Lệnh hành quân phải chấp nhận biên chế một hoặc nhiều binh chủng'],
  [schema.includes('quocKhoVang') && schema.includes('model QuocKhoTaiNguyen') && schema.includes('model ChinhSachThueHoangGia') && schema.includes('model LichSuQuocKho'), 'Schema phải có tiền, tài nguyên, chính sách và mật sử quốc khố'],
  [economyService.includes('collectImperialSeasonTax') && economyService.includes("slug: 'tuong-duong'"), 'Kinh tế phải tự thu thuế Tương Dương theo mùa'],
  [tradeController.includes("'BAN_THUONG', 'THU_THUE', 'XU_PHAT', 'TRUNG_THU'") && tradeController.includes("z.enum(['BAC', 'VANG'])"), 'Thiên tử phải có đủ chiếu thưởng phạt bằng bạc hoặc vàng'],
  [royalTreasuryView.includes('Thuế & Quốc khố') && royalTreasuryView.includes('deleteSelected') && royalTreasuryView.includes('history-scroll') && !economyView.includes('Mật sử thu–chi quốc khố') && !tradeView.includes('Đóng ngọc tỷ ban chiếu'), 'Quốc khố phải có trang riêng, cuộn nội bộ và xóa mật sử hàng loạt'],
  [economyRoutes.includes("requireSystemRole('KING')") && economyRoutes.includes('delete-many'), 'API trang quốc khố và xóa hàng loạt phải khóa quyền Thiên tử'],
  [imperialTreasuryService.includes('chooseAiRoyalTaxRates') && imperialTreasuryService.includes('deleteRoyalTreasuryHistory') && royalTaxSql.includes('CREATE TABLE IF NOT EXISTS `QuocKhoTaiNguyen`'), 'v1.28 phải có AI thuế, xóa mật sử và migration quốc khố tài nguyên'],
  [imperialTreasuryRules.includes('moneyReservePerCity < 8_000 ? .22') && marketRules.includes('marketRestockPlan') && aiWorldService.includes('MAX_NEW_AI_WARS_PER_TICK = 5') && taxMarketAiSql.includes('DEFAULT 0.1800'), 'v1.29 phải tăng thuế tiền, hồi kho Chợ và tăng nhịp AI có giới hạn'],
  [schema.includes('model DanCuThanh') && schema.includes('model HoDanMau') && schema.includes('model NhatKyDanCu') && schema.includes('lastActiveAt') && populationSql.includes('CREATE TABLE `DanCuThanh`'), 'v1.30 phải lưu cơ cấu dân cư, hộ dân mẫu, nhật ký và trạng thái có mặt'],
  [populationRules.includes('representativeHouseholds') && populationRules.includes('conMotLaNam') && populationRules.includes('eligibleMaleRate') && populationService.includes('isPlayerAway') && populationService.includes('AI_TUYEN_DINH'), 'v1.30 phải sinh hộ gia đình, xác định con một/đinh tráng và để AI tuyển quân khi người chơi vắng'],
  [populationView.includes('Nguồn đinh tráng') && populationView.includes('Con một') && populationView.includes('Tiền nhập ngũ') && militaryRules.includes('enlistmentPay'), 'UI và luật tuyển quân phải công khai nguồn người cùng tiền nhập ngũ thực trả'],
  [schema.includes('model TuyenDinhHoDan') && schema.includes('model TinhTrangDanChung') && schema.includes('dinhDaTuyenNam') && rebellionSql.includes('CREATE TABLE `TinhTrangDanChung`'), 'v1.31 phải lưu tuyển đinh theo hộ, hạn ngạch năm và dân tâm thành'],
  [populationRules.includes('householdAt') && populationService.includes('householdPage') && populationService.includes('recruitHouseholdMember') && populationView.includes('Tuyển ngay'), 'v1.31 phải sinh toàn bộ hộ theo trang và tuyển trực tiếp người đủ tuổi'],
  [civilUnrestRules.includes('rebellionOutcome') && civilUnrestRules.includes('AN_DAN') && civilUnrestService.includes('processCivilUnrestWorld') && tick.includes('processCivilUnrestWorld'), 'v1.31 phải vận hành trung thành, bất mãn, chính sách chiếm đóng và phản loạn trong world tick'],
  [imperialSql.includes('`quocKhoVang`') && imperialSql.includes("`slug` = 'tuong-duong'"), 'SQL nâng cấp phải có quốc khố vàng và hoàng đô Tương Dương'],
  [seed.includes("slug: 'tuong-duong'") && seed.includes("role: 'GOVERNOR'") && seed.includes("seededCities['thanh-do'], capBac: 'VUONG', danhXung: 'Ngưu Vương'") && seed.includes("seededCities['nghiep-thanh'], capBac: 'VUONG', danhXung: 'Win Vương'") && seed.includes("seededCities['son-duong'], capBac: 'VUONG', danhXung: 'Ma Vương'"), 'Cá Mập phải giữ Tương Dương; Vương phủ phải là Thành Đô–Ngưu, Nghiệp Thành–Win, Sơn Dương–Ma'],
  [imperialDefaults.includes('__TTS_SWAP_TAO_NGUY__') && imperialDefaults.includes('__TTS_SWAP_DONG_NGO__') && imperialDefaults.indexOf('__TTS_SWAP_TAO_NGUY__') < imperialDefaults.indexOf("ten: 'Win Vương phủ'"), 'Đổi chéo tên Ma/Win phải qua tên tạm để tránh Prisma P2002 Phe_ten_key'],
  [imperialDefaults.includes('ensureRoyalSeatHolder') && imperialDefaults.includes("slug: 'son-duong', title: 'Ma Vương'") && repairImperialData.includes("KING_EMAIL = 'hoangde@thaithuso.local'") && repairImperialData.includes("KING_PASSWORD = 'TamQuoc@2026'"), 'Bộ sửa phải khôi phục đăng nhập Hán Đế và tự bổ sung người giữ đủ ba Vương phủ'],
  [!titleService.includes("territorialFloor: true") && titleService.includes('financialPower') && titleService.includes('armyPower') && titleService.includes("action: 'THU_HOI'") && courtRules.includes('candidate.financialPower') && courtRules.includes('candidate.armyPower'), 'Tước vị và quan chức phải xét công, quyền lực, tài lực, quân lực, lãnh thổ và ảnh hưởng thay vì phong mặc định'],
  [schema.includes('BIEN') && schema.includes('SA_MAC') && prismaVerifier.includes('requiredTerrains'), 'Schema và bộ kiểm tra Prisma phải có đủ địa hình mới'],
  [prismaGuard.includes('node_modules\\.prisma\\client') && prismaGuard.includes('db:generate') && prismaGuard.includes('db:push'), 'Bộ tự sửa phải tái tạo Prisma và đồng bộ MySQL'],
  [startScript.includes('ensure-runtime-v1.5.1.ps1'), 'start.cmd phải kiểm tra Prisma Client trước khi mở API'],
  [[...startBytes].every((byte) => byte < 128) && startScript.includes('\r\n') && !startScript.replaceAll('\r\n', '').includes('\n'), 'start.cmd phải dùng ASCII và CRLF thuần để Windows CMD không cắt lệnh'],
  [prismaConfig.includes("new URL('../../.env', import.meta.url)") && prismaConfig.includes('loadEnv'), 'Prisma runtime phải nạp đúng backend/.env trước khi preflight kết nối MySQL'],
  [mapView.includes('han-imperial-atlas-v1.5.1.png') && !mapView.includes('terrainZones'), 'Bản đồ phải dùng nền thủy mặc thống nhất, không chồng lớp địa hình SVG'],
  [schema.includes('mauSacChau') && cityController.includes('updateMapColorsByKing'), 'Màu viền châu/vùng phải được lưu trong WorldState và chỉ Thiên tử cập nhật'],
  [mapView.includes('Đổi màu ngẫu nhiên') && mapView.includes('--region-color'), 'Bản đồ phải cho Thiên tử đổi màu viền và giữ phần giữa trong suốt'],
  [mapData.includes('clipHalfPlane') && mapData.includes('territoryCell'), 'Ranh giới châu/vùng phải được phân hoạch không chồng lấn'],
  [schema.includes('timeSkipRunning') && schema.includes('totalSkippedHours'), 'WorldState phải lưu khóa và lịch sử tua thời gian'],
  [militaryView.includes('Lập đạo quân viễn chinh') && militaryView.includes('Lương xuất kho'), 'Mở chiến trường phải chọn quân, tướng và lương thật'],
  [adminView.includes('Tua nhanh có quyết toán') && adminView.includes('168'), 'Bàn Admin phải có tua giờ/ngày có giới hạn'],
  [mapView.includes('progress-label') && mapView.includes('controlCells') && mapView.includes('city-flag'), 'Bản đồ phải có tiến độ hành quân, vùng kiểm soát và cờ thành'],
  [mapView.includes('requestFullscreen') && mapView.includes('mapSymbolScale') && mapView.includes('renderedMarches'), 'Bản đồ phải có toàn màn hình, biểu tượng thành giữ cỡ và tính vị trí hành quân tối ưu'],
  [mapView.includes('fullscreenFiltersOpen') && mapView.includes('map-filter-float') && mainCss.includes('han-imperial-atlas-wide-v1.25.0.webp'), 'Toàn màn hình phải có nền atlas rộng và ngăn kéo bộ lọc'],
  [!cityController.includes('fitPointToTerritory') && !cityController.includes('mismatched.map'), 'API đọc bản đồ không được tự sửa tọa độ thành trong database'],
  [schema.includes('model TuyenDuong') && schema.includes('haoPhongThu') && schema.includes('sanSangAt'), 'Schema phải có quân lộ, hào phòng thủ và trinh sát theo thời gian'],
  [adminView.includes('Tạo tài khoản riêng cho người chơi') && adminView.includes('Bàn giao thành AI'), 'Admin phải bàn giao thành AI cho tài khoản người chơi'],
  [citySearch.includes('Gõ tên thành để tìm') && tradeView.includes('CitySearchSelect') && militaryView.includes('CitySearchSelect') && adminView.includes('CitySearchSelect'), 'Các ô chọn thành chính phải hỗ trợ gõ tên tìm kiếm'],
  [tradeView.includes('Viện trợ tài nguyên · bạc vàng · quân đội') && tradeService.includes('createAidConvoy') && tradeService.includes('armiesArrived'), 'Thương cục phải chuyển viện trợ tài nguyên, tiền và quân vào biên chế thành nhận'],
  [aiWorldRules.includes('canAttackTarget') && aiWorldRules.includes('recapture') && aiWorldService.includes('runAiDefenseAid') && aiWorldService.includes('runAiWar'), 'AI phải biết bảo vệ đồng minh, đánh gần, báo thù và tái chiếm'],
  [tick.includes('runAiWorld') && aiWorldService.includes('processArmyLifecycle'), 'World Tick phải vận hành vòng đời quân ngũ và thế giới AI'],
  [schema.includes('thuongBinh') && schema.includes('daoNguTichLuy') && schema.includes('model NhatKyQuanNgu'), 'v1.33 phải lưu riêng thương binh, đào ngũ và nhật ký quân vụ'],
  [schema.includes('model QuanHeTuongLinh') && schema.includes('thamVong') && schema.includes('uyTinQuanDoi'), 'v1.33 phải có tham vọng, quân uy và quan hệ tướng hai chiều'],
  [militaryPersonnelRules.includes('calculateDesertion') && militaryPersonnelRules.includes('splitCasualties') && militaryPersonnelService.includes('processWoundedRecovery'), 'Quân lương phải gây đào ngũ và thương binh phải được điều trị thật'],
  [militaryView.includes('Quân y & Tướng phủ') && militaryView.includes('Điều trị ưu tiên toàn thành') && militaryView.includes('Trung thành, tham vọng'), 'Giao diện v1.33 phải có tab quân y và tướng phủ riêng'],
  [schema.includes('model MatHangCho') && schema.includes('model DauGiaCho') && schema.includes('model LichSuGiaCho'), 'Schema phải có kho Chợ, đấu giá và lịch sử giá'],
  [tick.includes('runAiMarket') && marketView.includes('Đấu giá trực tiếp') && marketView.includes('Giá chỉ dùng tồn kho Chợ'), 'World Tick và giao diện phải vận hành Chợ thế giới theo tồn kho riêng'],
  [marketRules.includes('REGION_MAP_CATALOG') && marketRules.includes('LENH_TAI_LAP_QUAN_LO') && strategicItems.includes('useStrategicItem') && strategicItems.includes('cleanExpiredStrategicItems'), 'Chợ phải có địa đồ niên bản, vật phẩm đổi lộ và vòng đời thanh lý'],
  [schema.includes('phienBanDiaDo') && schema.includes('phienBanLoTrinh') && schema.includes('namHetHan') && marketView.includes('terminal-actions'), 'Schema và UI phải đồng bộ phiên bản địa đồ, niên hạn và nút dùng không bị khuất'],
  [militaryView.includes('Nguồn người để huấn luyện quân') && mapView.includes('battle-smoke') && mapView.includes('aid-movement'), 'Giao diện phải thể hiện vòng đời quân, đoàn viện trợ và khói lửa chiến trường'],
  [schema.includes('model QuanDoan') && schema.includes('model BienCheQuanDoan') && militaryView.includes('Quân đoàn cố định và bộ tham mưu') && militaryView.includes('Mức tập kết'), 'v1.27 phải có quân đoàn cố định, biên chế theo cấp và thời gian tập kết'],
  [strategicRouteRules.includes('KE_THU_CHUNG') && strategicRouteRules.includes('TRUNG_LAP_THOA_THUAN') && militaryView.includes('Phân tích chính trị A → B') && militaryView.includes('Quân nhu tối thiểu bắt buộc'), 'v1.27.1 phải phân tích chính trị hành lang và khóa quân nhu dưới mức tối thiểu'],
  [logisticsController.includes('establishForwardDepot') && logisticsController.includes('dispatchSupplyConvoy') && logisticsIntelRules.includes('mergeDepotCargo'), 'v1.27.2 phải có kho tiền tuyến có sức chứa và đoàn vận lương nhập kho khi đến'],
  [logisticsIntelRules.includes('scoutFreshness') && logisticsIntelRules.includes('makeScoutEstimate') && militaryView.includes('Quân báo có niên hạn'), 'v1.27.2 phải có báo cáo hết hạn, sương mù chiến tranh và nguy cơ tin giả'],
  [aiWorldService.includes('supplyConvoy') && aiWorldService.includes('KHO_TIEN_TUYEN'), 'AI phải dùng cùng hệ thống kho tiền tuyến và đoàn vận lương'],
];

for (const [ok, message] of rules) {
  if (!ok) throw new Error(message);
}

console.log(`Kiểm tra cấu trúc đạt: ${required.length} tệp bắt buộc, ${(await jsFiles(path.join(root, 'backend'))).length} tệp JavaScript hợp lệ.`);
