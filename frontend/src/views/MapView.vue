<script setup>
import { computed, onBeforeUnmount, onMounted, reactive, ref } from 'vue';
import {
  Castle, Check, ChevronRight, Crown, LocateFixed, MapPinned, Mountain,
  ArrowUpRight, Maximize2, Minimize2, Pencil, Plus, RotateCcw, Save, Search, ShieldAlert, SlidersHorizontal, Sparkles, Thermometer, X,
} from '@lucide/vue';
import { useAuthStore } from '../stores/auth.store.js';
import { useWorldStore } from '../stores/world.store.js';
import { apiError } from '../api/axios.js';
import { formatNumber } from '../utils/format.js';
import {
  buildInfluenceCells, historicalRoads, outerTerritories, provinceByCode, provinceMap, provinceOptions, rivers, strategicPasses,
} from '../data/threeKingdomsMap.js';
import { terrainAdvice, terrainCatalog } from '../data/geographyCatalog.js';
import { resourceCatalog } from '../data/economyCatalog.js';
import { canRunBackgroundWork } from '../utils/activityManager.js';

const auth = useAuthStore();
const world = useWorldStore();
const svgRef = ref(null);
const atlasStageRef = ref(null);
const editorFormRef = ref(null);
const selectedId = ref(null);
const layer = ref('HANH_CHINH');
const selectedProvince = ref('ALL');
const securityFilter = ref('ALL');
const terrainFilter = ref('ALL');
const specializationFilter = ref('ALL');
const strengthFilter = ref('ALL');
const resourceFilter = ref('ALL');
const regionStrengthFilter = ref('ALL');
const strengthLayer = ref('KINH_TE');
const searchQuery = ref('');
const showPasses = ref(false);
const showRivers = ref(false);
const showCities = ref(false);
const showControlRegions = ref(false);
const showMovements = ref(false);
const showTerrain = ref(true);
const showRoads = ref(false);
const roadStatusFilter = ref('MO');
const roadDangerFilter = ref('ALL');
const showWeather = ref(false);
const showStrategicSites = ref(false);
const layerLoading = reactive({ cities: false, activity: false, sites: false });
const weatherFilter = ref('ALL');
const strategicSiteFilter = ref('ALL');
const pageVisible = ref(true);
const mapZoom = ref(1);
const isFullscreen = ref(false);
const fullscreenFiltersOpen = ref(false);
const mapCenter = reactive({ x: 50, y: 50 });
const panState = reactive({ active: false, moved: false, suppressClick: false, startX: 0, startY: 0, originX: 50, originY: 50 });
const now = ref(Date.now());
const editorMode = ref(null);
const saving = ref(false);
const savingRegionColor = ref(false);
const message = ref('');
const errorMessage = ref('');

const emptyForm = () => ({
  ten: '', tenThaiThu: '', khuVuc: '', moTa: '', chau: 'TU_LE', loaiDiaDiem: 'THANH_TRI',
  toaDoX: 55, toaDoY: 55, danSo: 12000, soHo: 3000, thueSuat: 12, khoLuong: 80000,
  nganKho: 25000, vang: 250, danY: 72, uyTin: 50, loaiDiaHinh: 'DONG_BANG', trangThaiAnNinh: 'HOA_BINH',
  aiTuTri: true, phongCachAI: 'CAN_TRONG', hienNhan: false, mauDanhDau: '#f0b75a',
});
const form = reactive(emptyForm());

const isKing = computed(() => auth.isKing);
const selectedCity = computed(() => world.cities.find((city) => city.id === selectedId.value) || null);
const pureMap = computed(() => !showCities.value && !showControlRegions.value && !showMovements.value && !showRoads.value && !showWeather.value && !showStrategicSites.value && !showPasses.value && !showRivers.value);
function searchable(value) { return String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim(); }
const filteredCities = computed(() => {
  const query = searchable(searchQuery.value);
  const allowedRegions = regionStrengthFilter.value === 'ALL' ? null : new Set(world.regionInsights.filter((row) => row.primary === regionStrengthFilter.value).map((row) => row.code));
  return world.cities.filter((city) => (
    (selectedProvince.value === 'ALL' || city.chau === selectedProvince.value)
    && (securityFilter.value === 'ALL' || city.trangThaiAnNinh === securityFilter.value)
    && (terrainFilter.value === 'ALL' || city.loaiDiaHinh === terrainFilter.value)
    && (specializationFilter.value === 'ALL' || city.chuyenMon === specializationFilter.value)
    && (strengthFilter.value === 'ALL' || city.insight?.primary === strengthFilter.value)
    && (resourceFilter.value === 'ALL' || city.insight?.dominantResource === resourceFilter.value)
    && (!allowedRegions || allowedRegions.has(city.chau))
    && (!query || searchable(`${city.ten} ${city.tenThaiThu} ${city.khuVuc} ${provinceByCode[city.chau]?.name}`).includes(query))
  ));
});
const activeRegion = computed(() => selectedProvince.value === 'ALL' ? null : provinceByCode[selectedProvince.value]);
const activity = computed(() => world.mapActivity || { marches: [], caravans: [], battles: [], roads: [], camps: [] });
const visibleRoads = computed(() => (activity.value.roads || []).filter((road) => (roadStatusFilter.value === 'ALL' || road.trangThai === roadStatusFilter.value) && (roadDangerFilter.value === 'ALL' || (roadDangerFilter.value === 'CAO' ? Number(road.mucNguyHiem || 0) >= 50 : Number(road.mucNguyHiem || 0) < 50))));
const controlCells = computed(() => buildInfluenceCells(world.cities.filter((city) => city.vungKiemSoat || city.chau)));
const regionInsights = computed(() => world.regionInsights || []);
const activeRegionInsight = computed(() => regionInsights.value.find((row) => row.code === selectedProvince.value));
const resourceOptions = computed(() => Object.entries(resourceCatalog).filter(([, item]) => item.group !== 'RARE'));
const weatherOptions = [
  ['ALL', 'Mọi thời tiết'], ['QUANG_DANG', 'Quang đãng'], ['MUA_LON', 'Mưa lớn'],
  ['SUONG_MU', 'Sương mù'], ['GIO_MANH', 'Gió mạnh'], ['BAO_TUYET', 'Bão tuyết'], ['NANG_GAT', 'Nắng gắt'],
];
const weatherCities = computed(() => filteredCities.value.filter((city) => (
  city.climate?.weather && (weatherFilter.value === 'ALL' || city.climate.weather === weatherFilter.value)
)));
const visibleStrategicSites = computed(() => world.strategicSites.filter((site) => (
  strategicSiteFilter.value === 'ALL' || site.loai === strategicSiteFilter.value
)));
const strategicSiteOptions = computed(() => Object.entries(world.strategicSiteRules || {}));
const weatherCounts = computed(() => weatherCities.value.reduce((counts, city) => ({ ...counts, [city.climate.weather]: (counts[city.climate.weather] || 0) + 1 }), {}));
const seasonName = computed(() => ({ 1: 'Xuân', 2: 'Hạ', 3: 'Thu', 4: 'Đông' })[world.climatePeriod?.season] || 'Xuân');
const mapViewBox = computed(() => { const width = 120 / mapZoom.value; const height = 130 / mapZoom.value; return `${mapCenter.x - width / 2} ${mapCenter.y - height / 2} ${width} ${height}`; });
// Bù đúng hệ số zoom để biểu tượng thành giữ kích thước dễ đọc trên màn hình.
const mapSymbolScale = computed(() => 1 / mapZoom.value);
let liveTimer; let refreshTimer; let panRafId = 0; let panRect = null; let pendingPanX = 0; let pendingPanY = 0;

const securityColors = {
  HOA_BINH: '#39c982',
  CANH_BAO: '#ffb44c',
  CHIEN_TRANH: '#ff5d66',
};
const locationLabels = { DO_THANH: 'Đô thành', THANH_TRI: 'Thành trì', QUAN_AI: 'Quan ải', CANG_THI: 'Cảng thị' };
const terrainLabels = Object.fromEntries(Object.entries(terrainCatalog).map(([key, item]) => [key, item.name]));
const securityLabels = { HOA_BINH: 'Hòa bình', CANH_BAO: 'Cảnh báo', CHIEN_TRANH: 'Chiến trận' };
const regionColorChoices = ['#c74352', '#3d78c5', '#2f9b73', '#864fc4', '#d05a37', '#258aa5', '#b23f83', '#567f35', '#6b5bd2', '#bd4e32', '#2d9a91', '#a84464'];

function mapY(y) { return 100 - Number(y); }
function clampMapCenter() {
  const halfWidth = 60 / mapZoom.value;
  const halfHeight = 65 / mapZoom.value;
  mapCenter.x = Math.max(-10 + halfWidth, Math.min(110 - halfWidth, mapCenter.x));
  mapCenter.y = Math.max(-15 + halfHeight, Math.min(115 - halfHeight, mapCenter.y));
}
function clientMapPoint(event) {
  const matrix = svgRef.value?.getScreenCTM();
  if (!matrix) return null;
  const point = svgRef.value.createSVGPoint();
  point.x = event.clientX; point.y = event.clientY;
  return point.matrixTransform(matrix.inverse());
}
function pointsAttr(points) { return points.map(([x, y]) => `${x},${mapY(y)}`).join(' '); }
function pathAttr(points) { return points.map(([x, y], index) => `${index ? 'L' : 'M'} ${x} ${mapY(y)}`).join(' '); }
function cityColor(city) {
  if (layer.value === 'AN_NINH') return securityColors[city.trangThaiAnNinh];
  if (layer.value === 'DIA_HINH') return terrainCatalog[city.loaiDiaHinh]?.color || '#a8844f';
  if (layer.value === 'THE_MANH') { const rating = city.insight?.ratings?.[strengthLayer.value] || 20; return `hsl(${Math.round((rating - 20) * 1.35)} 72% 46%)`; }
  return city.mauDanhDau || provinceByCode[city.chau]?.color || '#f0b75a';
}
function citySymbolId(city) {
  if (city.slug === 'tuong-duong') return 'city-imperial';
  return { DO_THANH: 'city-capital', QUAN_AI: 'city-pass', CANG_THI: 'city-port', THANH_TRI: 'city-fort' }[city.loaiDiaDiem] || 'city-fort';
}
function cityScale(city) { return Math.min(1.5, .82 + Math.max(1, Number(city.capDoThanh) || 1) * .022); }
function terrainInfo(city) { return city?.geography || terrainAdvice(city?.loaiDiaHinh); }
function regionOpacity(region) {
  if (regionStrengthFilter.value !== 'ALL') return regionInsights.value.find((row) => row.code === region.code)?.primary === regionStrengthFilter.value ? 1 : .2;
  if (selectedProvince.value === 'ALL') return 1;
  return region.code === selectedProvince.value ? 1 : 0.4;
}
function regionColor(region) { return world.mapColors?.[region.code] || region.color || '#3d78c5'; }
function weatherIcon(weather) { return { QUANG_DANG: '☀', MUA_LON: '☂', SUONG_MU: '≋', GIO_MANH: '〰', BAO_TUYET: '❄', NANG_GAT: '☀' }[weather] || '◌'; }
function siteSymbol(site) { return world.strategicSiteRules?.[site.loai]?.symbol || site.metadata?.symbol || '◆'; }
function weatherClass(city) { return `weather-${String(city.climate?.weather || 'QUANG_DANG').toLowerCase()}`; }
function handleVisibility() { pageVisible.value = document.visibilityState !== 'hidden'; }
async function saveRegionColor(color) {
  if (!isKing.value || !activeRegion.value || savingRegionColor.value) return;
  savingRegionColor.value = true;
  errorMessage.value = '';
  try {
    const result = await world.updateMapColors({ [activeRegion.value.code]: color });
    message.value = `${result.message} ${activeRegion.value.name}: ${color.toUpperCase()}.`;
  } catch (error) {
    errorMessage.value = apiError(error, 'Không thể đổi màu viền vùng đất.');
  } finally {
    savingRegionColor.value = false;
  }
}
function randomizeRegionColor() {
  if (!activeRegion.value) return;
  const current = regionColor(activeRegion.value).toLowerCase();
  const choices = regionColorChoices.filter((color) => color.toLowerCase() !== current);
  saveRegionColor(choices[Math.floor(Math.random() * choices.length)]);
}
async function ensureCities() {
  if (world.cities.length || layerLoading.cities) return;
  layerLoading.cities = true;
  try { await world.fetchCities(); } finally { layerLoading.cities = false; }
}
async function ensureActivity() {
  if (layerLoading.activity) return;
  layerLoading.activity = true;
  try { await world.fetchMapActivity(); } catch {} finally { layerLoading.activity = false; }
}
async function ensureSites() {
  if (world.strategicSites.length || layerLoading.sites) return;
  layerLoading.sites = true;
  try { await world.fetchStrategicSites(); } catch {} finally { layerLoading.sites = false; }
}
async function toggleCities() { showCities.value = !showCities.value; if (showCities.value) await ensureCities(); else selectedId.value = null; }
async function toggleControlRegions() { showControlRegions.value = !showControlRegions.value; if (showControlRegions.value) await ensureCities(); }
async function toggleWeather() { showWeather.value = !showWeather.value; if (showWeather.value) await ensureCities(); }
async function toggleRoads() { showRoads.value = !showRoads.value; if (showRoads.value) await ensureActivity(); }
async function toggleMovements() { showMovements.value = !showMovements.value; if (showMovements.value) await ensureActivity(); }
async function toggleStrategicSites() { showStrategicSites.value = !showStrategicSites.value; if (showStrategicSites.value) await ensureSites(); }
function showPureMap() {
  showCities.value = showControlRegions.value = showMovements.value = showRoads.value = showWeather.value = showStrategicSites.value = showPasses.value = showRivers.value = false;
  selectedId.value = null;
  resetFilters();
}
async function locateByName() {
  const query = searchable(searchQuery.value);
  if (!query) return;
  await ensureCities();
  showCities.value = true;
  const city = world.cities.find((row) => searchable(row.ten) === query)
    || world.cities.find((row) => searchable(row.ten).startsWith(query))
    || world.cities.find((row) => searchable(row.ten).includes(query));
  if (!city) { errorMessage.value = `Không tìm thấy thành có tên “${searchQuery.value}”.`; return; }
  errorMessage.value = '';
  selectedProvince.value = 'ALL';
  selectCity(city);
  mapZoom.value = Math.max(2.2, mapZoom.value);
  Object.assign(mapCenter, { x: Number(city.toaDoX), y: mapY(city.toaDoY) });
  clampMapCenter();
}
function resetFilters() {
  selectedProvince.value = securityFilter.value = terrainFilter.value = specializationFilter.value = strengthFilter.value = resourceFilter.value = regionStrengthFilter.value = 'ALL';
  weatherFilter.value = strategicSiteFilter.value = 'ALL';
  searchQuery.value = '';
}
function movementProgress(item, startKey = 'khoiHanhAt', endKey = 'denNoiAt') { const start = new Date(item[startKey]).getTime(); const end = new Date(item[endKey]).getTime(); return Math.max(0, Math.min(1, (now.value - start) / Math.max(1, end - start))); }
function movementGeometry(from, to, bend = 0) { const x1 = Number(from.toaDoX); const y1 = mapY(from.toaDoY); const x2 = Number(to.toaDoX); const y2 = mapY(to.toaDoY); return { x1, y1, x2, y2, cx: (x1 + x2) / 2 + bend, cy: (y1 + y2) / 2 - Math.min(7, Math.abs(x2 - x1) * .12) }; }
function movementPath(from, to, bend = 0) { if (!from || !to) return ''; const g = movementGeometry(from, to, bend); return `M ${g.x1} ${g.y1} Q ${g.cx} ${g.cy} ${g.x2} ${g.y2}`; }
function movementPoint(item, from, to, bend = 0) { const p = movementProgress(item); const g = movementGeometry(from, to, bend); const q = 1 - p; return { x: q * q * g.x1 + 2 * q * p * g.cx + p * p * g.x2, y: q * q * g.y1 + 2 * q * p * g.cy + p * p * g.y2, percent: Math.round(p * 100) }; }
function marchBend(march) { return (march.id % 3) - 1; }
function marchClass(march) { return `mission-${String(march.nhiemVu || 'HANH_QUAN').toLowerCase()}`; }
function marchMarker(march) { return march.nhiemVu === 'DO_THAM' ? 'url(#scout-arrow)' : march.nhiemVu === 'VIEN_TRO' ? 'url(#aid-arrow)' : 'url(#army-arrow)'; }
function countdown(value) { const seconds = Math.max(0, Math.floor((new Date(value).getTime() - now.value) / 1000)); const h = Math.floor(seconds / 3600); const m = Math.floor((seconds % 3600) / 60); const s = seconds % 60; return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`; }
const renderedMarches = computed(() => activity.value.marches.filter((row) => row.thanhDich).map((march) => ({
  ...march,
  renderPoint: movementPoint(march, march.thanhXuatPhat, march.thanhDich, marchBend(march)),
})));
const renderedCaravans = computed(() => activity.value.caravans.map((caravan) => ({
  ...caravan,
  renderPoint: movementPoint(caravan, caravan.thanhGui, caravan.thanhNhan),
})));

function syncFullscreenState() {
  isFullscreen.value = document.fullscreenElement === atlasStageRef.value;
  if (!isFullscreen.value) fullscreenFiltersOpen.value = false;
}
async function toggleFullscreen() {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await atlasStageRef.value?.requestFullscreen();
  } catch {
    errorMessage.value = 'Trình duyệt không cho mở bản đồ toàn màn hình. Hãy thử lại sau khi bấm trực tiếp vào bản đồ.';
  }
}

function selectRegion(event, code) {
  if (panState.suppressClick) { panState.suppressClick = false; return; }
  if (editorMode.value) {
    mapClick(event);
    return;
  }
  selectedProvince.value = selectedProvince.value === code ? 'ALL' : code;
  const region = provinceByCode[code]; if (region && mapZoom.value > 1) { mapCenter.x = region.label[0]; mapCenter.y = mapY(region.label[1]); clampMapCenter(); }
}
function changeZoom(delta, event = null) {
  const oldZoom = mapZoom.value;
  const anchor = event ? clientMapPoint(event) : null;
  const oldWidth = 120 / oldZoom; const oldHeight = 130 / oldZoom;
  const ratioX = anchor ? (anchor.x - (mapCenter.x - oldWidth / 2)) / oldWidth : .5;
  const ratioY = anchor ? (anchor.y - (mapCenter.y - oldHeight / 2)) / oldHeight : .5;
  mapZoom.value = Math.max(1, Math.min(5.5, Math.round((oldZoom + delta) * 10) / 10));
  if (mapZoom.value === 1) Object.assign(mapCenter, { x: 50, y: 50 });
  else if (anchor) {
    const newWidth = 120 / mapZoom.value; const newHeight = 130 / mapZoom.value;
    mapCenter.x = anchor.x - (ratioX - .5) * newWidth;
    mapCenter.y = anchor.y - (ratioY - .5) * newHeight;
  }
  clampMapCenter();
}
function startPan(event) {
  if (editorMode.value || mapZoom.value <= 1 || event.button !== 0 || event.target.closest?.('.city-node')) return;
  panState.active = true; panState.moved = false; panState.startX = event.clientX; panState.startY = event.clientY; panState.originX = mapCenter.x; panState.originY = mapCenter.y;
  panRect = svgRef.value?.getBoundingClientRect() || null;
  svgRef.value?.setPointerCapture?.(event.pointerId);
}
function flushPan() {
  panRafId = 0;
  if (!panState.active) return;
  const width = Math.max(1, panRect?.width || 1);
  const height = Math.max(1, panRect?.height || 1);
  mapCenter.x = panState.originX - pendingPanX * (120 / mapZoom.value) / width;
  mapCenter.y = panState.originY - pendingPanY * (130 / mapZoom.value) / height;
  clampMapCenter();
}
function movePan(event) {
  if (!panState.active || !svgRef.value) return;
  pendingPanX = event.clientX - panState.startX;
  pendingPanY = event.clientY - panState.startY;
  if (Math.abs(pendingPanX) + Math.abs(pendingPanY) > 4) panState.moved = true;
  if (!panRafId) panRafId = window.requestAnimationFrame(flushPan);
}
function endPan(event) {
  if (!panState.active) return;
  if (panRafId) { window.cancelAnimationFrame(panRafId); panRafId = 0; flushPan(); }
  panState.active = false; panState.suppressClick = panState.moved; panRect = null;
  try {
    if (svgRef.value?.hasPointerCapture?.(event.pointerId)) svgRef.value.releasePointerCapture(event.pointerId);
  } catch { /* Pointer capture may already be released by the browser. */ }
  if (panState.moved) window.setTimeout(() => { panState.suppressClick = false; }, 160);
}

function resetForm(values = {}) {
  Object.assign(form, emptyForm(), values);
}

function selectCity(city) {
  selectedId.value = city.id;
  if (editorMode.value === 'create') return;
  editorMode.value = null;
  message.value = '';
  errorMessage.value = '';
  if (mapZoom.value > 1) { Object.assign(mapCenter, { x: Number(city.toaDoX), y: mapY(city.toaDoY) }); clampMapCenter(); }
}

function startCreate() {
  selectedId.value = null;
  resetForm();
  editorMode.value = 'create';
  message.value = 'Bấm một điểm trên bản đồ để lấy tọa độ X/Y, rồi điền hồ sơ thành.';
  errorMessage.value = '';
}

async function startEdit() {
  const city = selectedCity.value;
  if (!city) return;
  saving.value = true;
  errorMessage.value = '';
  let details;
  try { details = await world.fetchCity(city.id); }
  catch (error) { errorMessage.value = apiError(error, 'Không thể tải đầy đủ hồ sơ thành để chỉnh sửa.'); saving.value = false; return; }
  resetForm({
    ...details,
    thueSuat: Math.round(Number(details.thueSuat) * 100),
    mauDanhDau: details.mauDanhDau || provinceByCode[details.chau]?.color || '#f0b75a',
  });
  saving.value = false;
  editorMode.value = 'edit';
  message.value = '';
  errorMessage.value = '';
}

function cancelEditor() {
  editorMode.value = null;
  message.value = '';
  errorMessage.value = '';
}

function mapClick(event) {
  if (panState.suppressClick) { panState.suppressClick = false; return; }
  if (!isKing.value || !editorMode.value || !svgRef.value) return;
  const matrix = svgRef.value.getScreenCTM();
  if (!matrix) return;
  const point = svgRef.value.createSVGPoint();
  point.x = event.clientX;
  point.y = event.clientY;
  const localPoint = point.matrixTransform(matrix.inverse());
  form.toaDoX = Number(Math.max(-8, Math.min(108, localPoint.x)).toFixed(1));
  form.toaDoY = Number(Math.max(-8, Math.min(108, 100 - localPoint.y)).toFixed(1));
  message.value = `Đã chọn tọa độ X ${form.toaDoX.toFixed(1)} · Y ${form.toaDoY.toFixed(1)}. Điền tên thành rồi đóng ấn lưu.`;
  errorMessage.value = '';
}

function payload() {
  return {
    ten: form.ten,
    tenThaiThu: form.tenThaiThu || null,
    khuVuc: form.khuVuc || null,
    moTa: form.moTa || null,
    chau: form.chau,
    loaiDiaDiem: form.loaiDiaDiem,
    toaDoX: Number(form.toaDoX),
    toaDoY: Number(form.toaDoY),
    danSo: Number(form.danSo),
    soHo: Number(form.soHo),
    thueSuat: Number(form.thueSuat) / 100,
    khoLuong: Number(form.khoLuong),
    nganKho: Number(form.nganKho),
    vang: Number(form.vang),
    danY: Number(form.danY),
    uyTin: Number(form.uyTin),
    loaiDiaHinh: form.loaiDiaHinh,
    trangThaiAnNinh: form.trangThaiAnNinh,
    aiTuTri: Boolean(form.aiTuTri),
    phongCachAI: form.phongCachAI,
    hienNhan: Boolean(form.hienNhan),
    mauDanhDau: form.mauDanhDau || null,
  };
}

async function saveCity() {
  if (saving.value) return;
  if (!editorFormRef.value?.checkValidity()) {
    errorMessage.value = 'Hồ sơ còn trường trống hoặc giá trị ngoài giới hạn. Hãy kiểm tra ô được đánh dấu.';
    editorFormRef.value?.reportValidity();
    return;
  }

  const cityPayload = payload();
  if (!Number.isFinite(cityPayload.toaDoX) || !Number.isFinite(cityPayload.toaDoY)) {
    errorMessage.value = 'Tọa độ X/Y chưa hợp lệ.';
    return;
  }

  saving.value = true;
  errorMessage.value = '';
  try {
    const result = editorMode.value === 'create'
      ? await world.createCity(cityPayload)
      : await world.updateCity(selectedCity.value.id, cityPayload);
    await world.fetchCities();
    selectedId.value = result.thanh.id;
    editorMode.value = null;
    message.value = result.message;
    if (auth.primaryThanh?.id === result.thanh.id) await auth.fetchMe();
  } catch (error) {
    errorMessage.value = apiError(error, 'Không thể lưu hồ sơ thành trì.');
  } finally {
    saving.value = false;
  }
}

onMounted(async () => {
  document.addEventListener('fullscreenchange', syncFullscreenState);
  document.addEventListener('visibilitychange', handleVisibility);
  handleVisibility();
  liveTimer = window.setInterval(() => { if (canRunBackgroundWork() && pageVisible.value && (showMovements.value || showRoads.value)) now.value = Date.now(); }, 10_000);
  refreshTimer = window.setInterval(() => {
    if (!canRunBackgroundWork() || !pageVisible.value) return;
    const tasks = [];
    if (showMovements.value || showRoads.value) tasks.push(world.fetchMapActivity());
    if (showStrategicSites.value) tasks.push(world.fetchStrategicSites());
    if (tasks.length) Promise.allSettled(tasks);
  }, 60_000);
});
onBeforeUnmount(() => {
  document.removeEventListener('fullscreenchange', syncFullscreenState);
  document.removeEventListener('visibilitychange', handleVisibility);
  if (panRafId) window.cancelAnimationFrame(panRafId);
  window.clearInterval(liveTimer);
  window.clearInterval(refreshTimer);
});
</script>

<template>
  <div class="map-page">
    <section class="page-heading map-heading">
      <div>
        <span class="eyebrow">Thiên hạ đồ · Kiến An</span>
        <h1>Sơn hà Đại Hán</h1>
        <p>Thiên hạ đồ quân sự–địa lý: sơn hà, quan đạo và địa thế trực tiếp chi phối kinh tế, phòng thủ cùng đường hành quân.</p>
      </div>
      <div class="map-actions">
        <div class="map-counter"><MapPinned :size="20" /><span><b>{{ showCities ? `${filteredCities.length} thành đang hiện` : 'Bản đồ thuần' }}</b><small>{{ showCities ? '13 châu cùng 9 vùng ngoại vi' : 'Chỉ nền và ranh giới vùng đất' }}</small></span></div>
        <button v-if="isKing" class="button button-primary" @click="startCreate"><Plus :size="17" /> Thiên tử lập thành</button>
      </div>
    </section>

    <div v-if="message" class="alert alert-success map-alert">{{ message }}</div>
    <div v-if="errorMessage || world.error" class="alert alert-error map-alert">{{ errorMessage || world.error }}</div>

    <section ref="atlasStageRef" class="atlas-shell" :class="{ 'filters-open': fullscreenFiltersOpen }">
      <aside class="atlas-controls panel">
        <header><Sparkles :size="19" /><div><b>Lớp thiên hạ</b><span>Chọn cách đọc bản đồ</span></div><button v-if="isFullscreen" class="fullscreen-filter-close" type="button" aria-label="Đóng bộ lọc" @click="fullscreenFiltersOpen = false"><X :size="17" /></button></header>

        <div class="filter-section map-layer-switcher">
          <label>Lớp dữ liệu — mặc định ẩn hết</label>
          <button class="pure-map-button" :class="{ active: pureMap }" @click="showPureMap"><MapPinned :size="14" /> Chỉ bản đồ và ranh giới <Check v-if="pureMap" :size="14" /></button>
          <button :class="{ active: showCities }" :disabled="layerLoading.cities" @click="toggleCities"><Castle :size="14" /> {{ layerLoading.cities ? 'Đang tải thành…' : 'Thành trì' }} <Check v-if="showCities" :size="14" /></button>
          <button :class="{ active: showControlRegions }" :disabled="layerLoading.cities" @click="toggleControlRegions"><Crown :size="14" /> Vùng kiểm soát <Check v-if="showControlRegions" :size="14" /></button>
          <button :class="{ active: showStrategicSites }" :disabled="layerLoading.sites" @click="toggleStrategicSites"><span class="site-key">✦</span> {{ layerLoading.sites ? 'Đang tải mỏ…' : 'Mỏ · ngư trường' }} <Check v-if="showStrategicSites" :size="14" /></button>
          <button :class="{ active: showRoads }" :disabled="layerLoading.activity" @click="toggleRoads"><span class="road-key" /> Quan đạo <Check v-if="showRoads" :size="14" /></button>
          <button :class="{ active: showMovements }" :disabled="layerLoading.activity" @click="toggleMovements"><ArrowUpRight :size="14" /> Hành quân · chiến sự <Check v-if="showMovements" :size="14" /></button>
          <button :class="{ active: showWeather }" :disabled="layerLoading.cities" @click="toggleWeather"><span class="weather-key">❄</span> Khí tượng <Check v-if="showWeather" :size="14" /></button>
          <small>Bật lớp nào mới tải dữ liệu của lớp đó; tắt lớp chỉ giữ bản đồ nền để dễ quan sát.</small>
        </div>

        <div v-if="showCities" class="filter-section">
          <label>Màu bản đồ</label>
          <div class="segmented-control">
            <button :class="{ active: layer === 'HANH_CHINH' }" @click="layer = 'HANH_CHINH'">Châu vực</button>
            <button :class="{ active: layer === 'AN_NINH' }" @click="layer = 'AN_NINH'">An ninh</button>
            <button :class="{ active: layer === 'DIA_HINH' }" @click="layer = 'DIA_HINH'">Địa thế</button>
            <button :class="{ active: layer === 'THE_MANH' }" @click="layer = 'THE_MANH'">Thế mạnh</button>
          </div>
        </div>

        <form v-if="showCities" class="map-city-search filter-section" @submit.prevent="locateByName"><label>Tìm nhanh tên thành</label><div><input v-model="searchQuery" list="map-city-names" placeholder="Nhập Hứa Đô, Kiến Nghiệp..." /><button type="submit" aria-label="Tìm thành"><Search :size="15" /></button></div><datalist id="map-city-names"><option v-for="city in world.cities" :key="city.id" :value="city.ten" /></datalist></form>

        <label class="field filter-section"><span>Châu / vùng</span><select v-model="selectedProvince"><option value="ALL">Toàn thiên hạ</option><option v-for="item in provinceOptions" :key="item.code" :value="item.code">{{ item.name }}</option></select></label>
        <div v-if="isKing" class="filter-section region-color-editor">
          <label>Màu thống nhất theo thành quản vùng</label>
          <template v-if="activeRegion">
            <div class="region-color-row">
              <i :style="{ '--region-color': regionColor(activeRegion) }" />
              <span><b>{{ activeRegion.name }}</b><small>Đồng bộ thành, viền vùng và cờ tài nguyên</small></span>
              <input type="color" :value="regionColor(activeRegion)" :disabled="savingRegionColor" aria-label="Chọn màu viền vùng" @change="saveRegionColor($event.target.value)" />
            </div>
            <button type="button" class="region-random-button" :disabled="savingRegionColor" @click="randomizeRegionColor">{{ savingRegionColor ? 'Đang lưu...' : 'Đổi màu ngẫu nhiên' }}</button>
          </template>
          <small v-else>Chọn một châu hoặc vùng đất phía trên để đổi màu.</small>
        </div>
        <label v-if="showCities" class="field filter-section"><span>Tình hình</span><select v-model="securityFilter"><option value="ALL">Mọi trạng thái</option><option value="HOA_BINH">Hòa bình</option><option value="CANH_BAO">Cảnh báo</option><option value="CHIEN_TRANH">Chiến trận</option></select></label>
        <label v-if="showCities" class="field filter-section"><span>Địa hình thành</span><select v-model="terrainFilter"><option value="ALL">Mọi địa hình</option><option v-for="(item, code) in terrainCatalog" :key="code" :value="code">{{ item.name }}</option></select></label>
        <label v-if="showCities" class="field filter-section"><span>Chuyên môn thành</span><select v-model="specializationFilter"><option value="ALL">Mọi chuyên môn</option><option v-for="code in ['CANH_TAC','KHAI_KHOANG','THU_CONG','QUAN_SU','THUONG_MAI','HOC_THUAT','HANG_HAI']" :key="code" :value="code">{{ code.replaceAll('_', ' ') }}</option></select></label>
        <label v-if="showCities" class="field filter-section"><span>Thế mạnh nổi bật của thành</span><select v-model="strengthFilter"><option value="ALL">Mọi thế mạnh</option><option v-for="(name, code) in world.strengthLabels" :key="code" :value="code">{{ name }}</option></select></label>
        <label v-if="showCities" class="field filter-section"><span>Vùng nổi bật về</span><select v-model="regionStrengthFilter"><option value="ALL">Mọi vùng</option><option v-for="(name, code) in world.strengthLabels" :key="code" :value="code">{{ name }}</option></select></label>
        <label v-if="showCities" class="field filter-section"><span>Tài nguyên trội</span><select v-model="resourceFilter"><option value="ALL">Mọi tài nguyên</option><option v-for="([code, item]) in resourceOptions" :key="code" :value="code">{{ item.emoji }} {{ item.name }}</option></select></label>
        <label v-if="showCities && layer === 'THE_MANH'" class="field filter-section strength-layer-select"><span>Tô màu theo chỉ số</span><select v-model="strengthLayer"><option v-for="(name, code) in world.strengthLabels" :key="code" :value="code">{{ name }}</option></select></label>
        <button v-if="showCities || showWeather || showStrategicSites" class="region-random-button map-filter-reset" type="button" @click="resetFilters"><RotateCcw :size="14" /> Xóa toàn bộ bộ lọc</button>

        <div v-if="showWeather || showStrategicSites" class="filter-section map-display-filters">
          <label>Hiển thị chuyên biệt</label>
          <label v-if="showWeather" class="field"><span>Lọc khí tượng</span><select v-model="weatherFilter"><option v-for="([code, name]) in weatherOptions" :key="code" :value="code">{{ name }}</option></select></label>
          <label v-if="showStrategicSites" class="field"><span>Lọc mỏ / tài nguyên</span><select v-model="strategicSiteFilter"><option value="ALL">Mọi điểm tài nguyên</option><option v-for="([code, item]) in strategicSiteOptions" :key="code" :value="code">{{ item.symbol }} {{ item.label }}</option></select></label>
        </div>
        <div v-if="showRoads" class="filter-section map-display-filters"><label>Lọc mạng quân lộ</label><label class="field"><span>Trạng thái đường</span><select v-model="roadStatusFilter"><option value="ALL">Tất cả</option><option value="MO">Đang mở</option><option value="DONG">Bị chặn</option><option value="DANG_XAY">Đang xây</option></select></label><label class="field"><span>Nguy cơ mai phục</span><select v-model="roadDangerFilter"><option value="ALL">Mọi mức</option><option value="CAO">Cao từ 50%</option><option value="THAP">Dưới 50%</option></select></label><small>{{ visibleRoads.length }} tuyến đang hiển thị · năm {{ activity.worldYear || 1 }} · mỗi lần tái lập quan lộ cập nhật ngay đường, nguy hiểm và phiên bản địa đồ.</small></div>

        <div class="filter-section atlas-toggles">
          <label>Địa vật</label>
          <button :class="{ active: showTerrain }" @click="showTerrain = !showTerrain"><Mountain :size="14" /> Núi · rừng · hồ <Check v-if="showTerrain" :size="14" /></button>
          <button :class="{ active: showRivers }" @click="showRivers = !showRivers"><span class="river-key" /> Sông lớn <Check v-if="showRivers" :size="14" /></button>
          <button :class="{ active: showPasses }" @click="showPasses = !showPasses"><span class="pass-key">◇</span> Quan ải <Check v-if="showPasses" :size="14" /></button>
        </div>

        <div class="province-palette">
          <button v-for="province in provinceMap" :key="province.code" :class="{ active: selectedProvince === province.code }" @click="selectedProvince = selectedProvince === province.code ? 'ALL' : province.code">
            <i :style="{ background: regionColor(province) }" />{{ province.name }}<ChevronRight :size="13" />
          </button>
        </div>

        <div v-if="showCities" class="region-intelligence"><header><b>{{ activeRegionInsight ? `Thế mạnh ${provinceByCode[activeRegionInsight.code]?.name || activeRegionInsight.code}` : 'So sánh thế mạnh vùng' }}</b><small>Điểm tương quan 20–100</small></header><button v-for="row in (activeRegionInsight ? [activeRegionInsight] : regionInsights.slice(0, 8))" :key="row.code" @click="selectedProvince = row.code"><span><b>{{ provinceByCode[row.code]?.name || row.code }}</b><small>{{ row.cityCount }} thành · trội {{ row.primaryLabel }}</small></span><em>{{ row.ratings[row.primary] }}</em></button></div>

        <div class="map-principle"><Crown :size="17" /><p v-if="isKing">Thiên tử có toàn quyền đặt tên, đổi Thái thú, khu vực, số liệu và tọa độ của mọi thành.</p><p v-else>Bạn có thể xem thế cục; chỉ Thiên tử được hiệu chỉnh thiên hạ đồ.</p></div>
      </aside>

      <button v-if="isFullscreen && fullscreenFiltersOpen" type="button" class="fullscreen-filter-scrim" aria-label="Đóng bộ lọc bản đồ" @click="fullscreenFiltersOpen = false" />

      <div class="atlas-stage" :class="{ fullscreen: isFullscreen }">
        <svg ref="svgRef" class="three-kingdoms-map" :class="{ 'can-pan': mapZoom > 1 && !editorMode, panning: panState.active, 'effects-paused': !pageVisible }" :viewBox="mapViewBox" preserveAspectRatio="xMidYMid meet" role="img" aria-label="Bản đồ tương tác các châu thời Tam Quốc" @click="mapClick" @wheel.prevent="changeZoom($event.deltaY < 0 ? .25 : -.25, $event)" @pointerdown="startPan" @pointermove="movePan" @pointerup="endPan" @pointercancel="endPan">
          <defs>
            <pattern id="map-grain" width="6" height="6" patternUnits="userSpaceOnUse"><circle cx="1" cy="2" r=".22" fill="#5d4930" opacity=".18" /><circle cx="5" cy="4" r=".18" fill="#fff7db" opacity=".2" /></pattern>
            <pattern id="contour-lines" width="12" height="9" patternUnits="userSpaceOnUse"><path d="M-2 6 Q3 1 8 5 T16 4" fill="none" stroke="#3f3628" stroke-width=".18" opacity=".28" /></pattern>
            <pattern id="sea-lines" width="7" height="5" patternUnits="userSpaceOnUse"><path d="M0 2.7 Q1.8 1.2 3.6 2.7 T7.2 2.7" fill="none" stroke="#adc2bd" stroke-width=".25" opacity=".34" /></pattern>
            <linearGradient id="fullscreen-terrain-edge" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="black" /><stop offset=".075" stop-color="white" /><stop offset=".925" stop-color="white" /><stop offset="1" stop-color="black" /></linearGradient>
            <mask id="fullscreen-terrain-mask" maskUnits="userSpaceOnUse" x="-10" y="-15" width="120" height="130"><rect x="-10" y="-15" width="120" height="130" fill="url(#fullscreen-terrain-edge)" /></mask>
            <symbol id="city-fort" viewBox="-4 -4 8 8"><path d="M-3 2.5V-.9h1v-1.6h1v1.1h2v-1.1h1v1.6h1v3.4Z" /><path d="M-.65 2.5V.35h1.3V2.5" /></symbol>
            <symbol id="city-capital" viewBox="-5 -5 10 10"><path d="M-4 3V-1h1v-2h1.2v1.2h3.6V-3H3v2h1v4Z" /><path d="M-2.7-1h5.4M-1 3V.4h2V3M-3.6 1.7h7.2" /></symbol>
            <symbol id="city-imperial" viewBox="-6 -6 12 12"><path d="M-5 4V-1.2h1.1v-2.3h1.3v1.2h5.2v-1.2h1.3v2.3H5V4Z" /><path d="M-3.8-1.2h7.6M-3.3.2h6.6M-1.25 4V.5h2.5V4M-4.5 2.7h9" /><path d="M-3-3.6 0-5l3 1.4" class="imperial-roof" /></symbol>
            <symbol id="city-pass" viewBox="-4 -4 8 8"><path d="M-3 3V-2h6v5M-1.1 3V.2h2.2V3M-3-2l1-1h4l1 1M-3 1h6" /></symbol>
            <symbol id="city-port" viewBox="-4 -4 8 8"><path d="M-3 2.2Q-1.5 1 0 2.2t3 0M0 1.6v-5M0-3.2 2-1.4H0M-2.8 3.2h5.6" /></symbol>
            <marker id="army-arrow" markerWidth="5" markerHeight="5" refX="4" refY="2.5" orient="auto"><path d="M 0 0 L 5 2.5 L 0 5 Z" fill="#b93f3b" /></marker>
            <marker id="trade-arrow" markerWidth="5" markerHeight="5" refX="4" refY="2.5" orient="auto"><path d="M 0 0 L 5 2.5 L 0 5 Z" fill="#d49b35" /></marker>
            <marker id="scout-arrow" markerWidth="5" markerHeight="5" refX="4" refY="2.5" orient="auto"><path d="M 0 0 L 5 2.5 L 0 5 Z" fill="#327faa" /></marker>
            <marker id="aid-arrow" markerWidth="5" markerHeight="5" refX="4" refY="2.5" orient="auto"><path d="M 0 0 L 5 2.5 L 0 5 Z" fill="#438b62" /></marker>
          </defs>
          <rect x="-10" y="-15" width="120" height="130" rx="2" fill="#b7a477" :mask="isFullscreen ? 'url(#fullscreen-terrain-mask)' : null" />
          <image v-if="showTerrain" class="atlas-terrain-art" href="/assets/han-imperial-atlas-v1.5.1.png" x="-10" y="-15" width="120" height="130" preserveAspectRatio="xMidYMid slice" decoding="async" :mask="isFullscreen ? 'url(#fullscreen-terrain-mask)' : null" />
          <rect v-else x="-10" y="-15" width="120" height="130" fill="#c9b991" :mask="isFullscreen ? 'url(#fullscreen-terrain-mask)' : null" />
          <rect x="-10" y="-15" width="120" height="130" fill="url(#map-grain)" class="atlas-grain" :mask="isFullscreen ? 'url(#fullscreen-terrain-mask)' : null" />

          <g v-if="showControlRegions" class="control-territories"><polygon v-for="cell in controlCells" :key="`control-${cell.id}`" :points="cell.pointsAttr || pointsAttr(cell.points)" :style="{ '--control-color': cell.mauDanhDau || cell.phe?.mauChinh || provinceByCode[cell.vungKiemSoat || cell.chau]?.color || '#3d78c5' }"><title>Vùng kiểm soát {{ provinceByCode[cell.vungKiemSoat || cell.chau]?.name || cell.vungKiemSoat || cell.chau }} · trung tâm {{ cell.ten }} · {{ cell.phe?.ten ? `cờ hiệu ${cell.phe.ten}` : 'chưa gắn cờ hiệu' }}</title></polygon></g>

          <g class="outer-regions" v-memo="[selectedProvince, regionStrengthFilter, world.mapColors, regionInsights]">
            <g v-for="region in outerTerritories" :key="region.code" :style="{ '--region-color': regionColor(region) }" :class="{ selected: selectedProvince === region.code, dimmed: selectedProvince !== 'ALL' && selectedProvince !== region.code }" @click.stop="selectRegion($event, region.code)">
              <polygon :points="region.pointsAttr" fill="transparent" :opacity="regionOpacity(region)" />
              <text :x="region.label[0]" :y="mapY(region.label[1])" class="outer-label">{{ region.name }}</text>
              <text :x="region.label[0]" :y="mapY(region.label[1]) + 2.6" class="outer-subtitle">{{ region.subtitle }}</text>
            </g>
          </g>

          <g class="han-provinces" v-memo="[selectedProvince, regionStrengthFilter, world.mapColors, regionInsights]">
            <g v-for="province in provinceMap" :key="province.code" :style="{ '--region-color': regionColor(province) }" :class="{ selected: selectedProvince === province.code, dimmed: selectedProvince !== 'ALL' && selectedProvince !== province.code }" @click.stop="selectRegion($event, province.code)">
              <polygon :points="province.pointsAttr" fill="transparent" :opacity="regionOpacity(province)" />
              <text :x="province.label[0]" :y="mapY(province.label[1])" class="province-label">{{ province.short }}</text>
              <text :x="province.label[0]" :y="mapY(province.label[1]) + 2.7" class="province-suffix">CHÂU</text>
            </g>
          </g>

          <g v-if="showWeather" class="weather-layer">
            <g class="ocean-wave-symbols" aria-label="Ký hiệu vùng biển">
              <text x="99" y="13">≋</text><text x="105" y="23">≋</text><text x="91" y="101">≋</text><text x="73" y="108">≋</text>
            </g>
            <g v-for="city in weatherCities" :key="`weather-${city.id}`" class="weather-system" :class="weatherClass(city)" :transform="`translate(${city.toaDoX} ${mapY(city.toaDoY)})`">
              <g :transform="`scale(${mapSymbolScale})`">
                <g class="weather-badge" transform="translate(4.7 -5.2)"><circle r="1.4" /><text y=".5">{{ weatherIcon(city.climate.weather) }}</text></g>
              </g>
              <title>{{ city.ten }} · {{ city.climate.weatherLabel }} cấp {{ city.climate.intensity }} · {{ city.climate.temperature }}°C · gió {{ city.climate.wind }} km/h</title>
            </g>
          </g>

          <g v-if="showRoads" v-memo="[showRoads]" class="road-layer"><path v-for="road in historicalRoads" :key="road.name" :d="road.pathAttr"><title>{{ road.name }}</title></path></g>
          <g v-if="showRoads" class="player-road-layer"><path v-for="road in visibleRoads" :key="`road-${road.id}`" :class="road.trangThai.toLowerCase()" :d="movementPath(road.thanhA, road.thanhB, 0)" :style="{ '--road-level': road.capDo }"><title>{{ road.ten }} · {{ road.loaiDuong?.replaceAll('_',' ') }} · lộ v{{ road.phienBanLoTrinh || 1 }} · cấp {{ road.capDo }} · nguy cơ {{ road.mucNguyHiem || 20 }}% · {{ road.trangThai === 'MO' ? `tăng tốc ${Math.round(road.tocDoBonus * 100)}%` : road.trangThai === 'DANG_XAY' ? `đang xây, xong sau ${countdown(road.hoanThanhAt)}` : 'đã bị chặn/lấp' }}{{ road.lyDoThayDoi ? ` · ${road.lyDoThayDoi}` : '' }}</title></path><g v-for="camp in activity.camps || []" :key="`camp-${camp.id}`" class="road-camp" :transform="`translate(${(camp.tuyenDuong.thanhA.toaDoX + camp.tuyenDuong.thanhB.toaDoX) / 2} ${mapY((camp.tuyenDuong.thanhA.toaDoY + camp.tuyenDuong.thanhB.toaDoY) / 2)})`"><path d="M-1.7 1.2 0-1.7 1.7 1.2ZM-2.2 1.5h4.4"/><title>{{ camp.ten }} · {{ camp.thanhChuQuan.ten }} · sĩ khí {{ camp.siKhi }} · sức khỏe {{ camp.sucKhoe }}</title></g></g>

          <g v-if="showStrategicSites" class="strategic-site-layer">
            <g v-for="site in visibleStrategicSites" :key="`site-${site.id}`" class="strategic-site-node" :class="site.trangThai.toLowerCase()" :transform="`translate(${site.toaDoX} ${mapY(site.toaDoY)})`" :style="{ '--site-color': site.mauCo || '#a88f62' }">
              <circle class="site-range" :r="2.7 + Math.min(2, site.phongThu / 350)" />
              <path class="site-marker" d="M0-2.3 2.3 0 0 2.3-2.3 0Z" />
              <text class="site-symbol" y=".65">{{ siteSymbol(site) }}</text>
              <g v-if="site.vungSoHuu" class="site-flag" transform="translate(1.6 -3.4)"><path d="M0 0v4" /><path d="M.1.1h3.4v2.1H.1z" /><text x="1.8" y="1.65">{{ site.kyHieuCo }}</text></g>
              <title>{{ site.ten }} · {{ world.strategicSiteRules?.[site.loai]?.label }} · {{ site.trangThai.replaceAll('_', ' ') }} · trữ lượng {{ site.truLuong.toLocaleString('vi-VN') }} · {{ site.thanhQuanLy?.ten || 'vô chủ' }}</title>
            </g>
          </g>

          <g v-if="showRivers" v-memo="[showRivers]" class="river-layer">
            <g v-for="river in rivers" :key="river.name"><path :d="river.pathAttr" :stroke="river.color" /><text :x="river.midX" :y="river.midY">{{ river.name }}</text></g>
          </g>

          <g v-if="showPasses" v-memo="[showPasses]" class="pass-layer">
            <g v-for="pass in strategicPasses" :key="pass.name" :transform="`translate(${pass.x} ${mapY(pass.y)})`">
              <rect x="-1.25" y="-1.25" width="2.5" height="2.5" rx=".25" />
              <text x="1.9" y=".8">{{ pass.name }}</text>
              <title>{{ pass.note }}</title>
            </g>
          </g>

          <g v-if="showMovements" class="movement-layer">
            <g v-for="march in renderedMarches" :key="`march-${march.id}`" class="army-movement" :class="marchClass(march)">
              <path :d="movementPath(march.thanhXuatPhat, march.thanhDich, marchBend(march))" :marker-end="marchMarker(march)" />
              <g class="moving-token" :transform="`translate(${march.renderPoint.x} ${march.renderPoint.y})`"><circle r="1.95" :fill="march.thanhXuatPhat.phe?.mauChinh || '#b93f3b'" /><text y=".62">{{ march.nhiemVu === 'DO_THAM' ? '◉' : march.nhiemVu === 'VIEN_TRO' ? '✚' : '⚔' }}</text><text class="progress-label" y="-2.8">{{ march.renderPoint.percent }}%</text><title>{{ march.thanhXuatPhat.ten }} → {{ march.thanhDich?.ten }} · đã đi {{ march.renderPoint.percent }}% · {{ countdown(march.denNoiAt) }}</title></g>
            </g>
            <g v-for="caravan in renderedCaravans" :key="`caravan-${caravan.id}`" class="trade-movement" :class="{ 'aid-movement': caravan.ketQua?.aid }">
              <path :d="movementPath(caravan.thanhGui, caravan.thanhNhan, -((caravan.id % 3) + 1))" :marker-end="caravan.ketQua?.aid ? 'url(#aid-arrow)' : 'url(#trade-arrow)'" />
              <g class="moving-token caravan-token" :class="{ 'aid-token': caravan.ketQua?.aid }" :transform="`translate(${caravan.renderPoint.x} ${caravan.renderPoint.y})`"><circle r="1.8" /><text y=".65">{{ caravan.ketQua?.aid ? '✚' : '◆' }}</text><title>{{ caravan.ketQua?.aid ? 'Đoàn viện trợ' : 'Thương đoàn' }} {{ caravan.thanhGui.ten }} → {{ caravan.thanhNhan.ten }} · rủi ro {{ caravan.ruiRo }}% · {{ countdown(caravan.denNoiAt) }}</title></g>
            </g>
            <g v-for="battle in activity.battles" :key="`battle-${battle.id}`" class="battle-marker" :transform="`translate(${battle.thanhPhongThu.toaDoX} ${mapY(battle.thanhPhongThu.toaDoY)})`"><g class="battle-smoke"><circle cx="-1.5" cy="-2" r="1.25" /><circle cx=".2" cy="-3" r="1.5" /><circle cx="1.6" cy="-1.7" r="1.05" /><text x="0" y="1.2">🔥</text></g><circle r="4.4" /><circle r="3.3" /><text y="-5.2">{{ battle.giaiDoan === 'VAY_HAM' ? 'Vây hãm' : 'Dàn quân' }} · {{ countdown(battle.congKichAt) }}</text><title>{{ battle.ten }} · {{ battle.lyDo }}</title></g>
          </g>

          <g v-if="showCities" class="city-layer">
            <g v-for="city in filteredCities" :key="city.id" class="city-node" :class="[{ selected: selectedId === city.id, war: city.trangThaiAnNinh === 'CHIEN_TRANH' }, `type-${city.loaiDiaDiem.toLowerCase()}`]" :transform="`translate(${city.toaDoX} ${mapY(city.toaDoY)})`" @click.stop="selectCity(city)">
              <g class="city-visual" :transform="`scale(${mapSymbolScale})`">
                <circle class="city-halo" :class="{ imperial: city.slug === 'tuong-duong' }" :r="city.slug === 'tuong-duong' ? 4.6 : 3.1" :fill="cityColor(city)" />
                <g class="city-glyph" :style="{ color: cityColor(city) }" :transform="`scale(${cityScale(city)})`"><use :href="`#${citySymbolId(city)}`" x="-4" y="-4" width="8" height="8" /></g>
                <g class="city-level-badge" transform="translate(2.6 2.4)"><circle r="1.45" /><text y=".48">{{ city.capDoThanh }}</text></g>
                <g v-if="city.phe" class="city-flag" transform="translate(-2.2 -5.5)"><path d="M0 0v5" /><path d="M.2.2h4v2.5h-4z" :fill="city.phe.mauChinh" /><text x="2.2" y="2">{{ city.phe.bieuTuong }}</text></g>
                <text v-if="city.hienNhan || selectedId === city.id || city.slug === 'tuong-duong'" class="city-label" x="4" y="-1.2">{{ city.ten }}</text>
                <text v-if="selectedId === city.id" class="governor-label" x="4" y="1.2">Cấp {{ city.capDoThanh }} · {{ city.tenThaiThu || 'Chưa bổ nhiệm' }}</text>
              </g>
              <title>{{ city.ten }} · cấp {{ city.capDoThanh }} · mạnh {{ city.insight?.primaryLabel }} {{ city.insight?.ratings?.[city.insight?.primary] || 0 }}/100 · {{ city.climate?.temperature }}°C · {{ city.climate?.weatherLabel }}</title>
            </g>
          </g>

          <g v-if="editorMode" class="coordinate-target" :transform="`translate(${form.toaDoX} ${mapY(form.toaDoY)})`">
            <circle r="3.3" /><path d="M -5 0 H 5 M 0 -5 V 5" />
          </g>
          <text x="-6" y="110" class="map-north">BẮC ↑</text>
        </svg>

        <div class="atlas-title"><span>大漢十三州圖</span><b>ĐẠI HÁN THẬP TAM CHÂU ĐỒ</b></div>
        <div v-if="showCities || showStrategicSites" class="map-legend-float"><template v-if="showCities"><span><i style="background:#39c982" /> Hòa bình</span><span><i style="background:#ffb44c" /> Cảnh báo</span><span><i style="background:#ff5d66" /> Chiến trận</span></template><span v-if="showStrategicSites"><i class="site-legend" /> Điểm tài nguyên</span></div>
        <div v-if="showWeather" class="weather-status-float"><b>{{ seasonName }} · khí tượng trực tiếp</b><span>☂ {{ weatherCounts.MUA_LON || 0 }}</span><span>❄ {{ weatherCounts.BAO_TUYET || 0 }}</span><span>〰 {{ weatherCounts.GIO_MANH || 0 }}</span></div>
        <button type="button" class="map-fullscreen-button" :aria-label="isFullscreen ? 'Thoát toàn màn hình' : 'Mở bản đồ toàn màn hình'" :title="isFullscreen ? 'Thoát toàn màn hình' : 'Mở bản đồ toàn màn hình'" @click="toggleFullscreen"><Minimize2 v-if="isFullscreen" :size="17" /><Maximize2 v-else :size="17" /><span>{{ isFullscreen ? 'Thu nhỏ' : 'Toàn màn hình' }}</span></button>
        <button v-if="isFullscreen" type="button" class="map-filter-float" :class="{ active: fullscreenFiltersOpen }" aria-label="Mở bộ lọc bản đồ" title="Bộ lọc bản đồ" @click.stop="fullscreenFiltersOpen = !fullscreenFiltersOpen"><SlidersHorizontal :size="17" /><span>Bộ lọc</span></button>
        <div class="map-zoom"><button @click="changeZoom(-.35)">−</button><b>{{ mapZoom.toFixed(1) }}×</b><button @click="changeZoom(.35)">+</button><small>Trỏ để zoom · kéo bản đồ tới mọi góc</small></div>
        <div v-if="editorMode" class="coordinate-readout"><LocateFixed :size="15" /> X {{ Number(form.toaDoX).toFixed(1) }} · Y {{ Number(form.toaDoY).toFixed(1) }}</div>
      </div>

      <aside class="atlas-inspector panel" :class="{ editing: editorMode }">
        <form v-if="editorMode" ref="editorFormRef" class="city-editor" novalidate @submit.prevent="saveCity">
          <header><div><span class="eyebrow">Ngự phê thiên hạ đồ</span><h2>{{ editorMode === 'create' ? 'Lập thành mới' : 'Sửa toàn bộ hồ sơ' }}</h2></div><button type="button" class="icon-button" aria-label="Đóng" @click="cancelEditor"><X :size="18" /></button></header>
          <p class="editor-hint">Mọi trường dưới đây do Thiên tử quyết định và được đồng bộ ngay sau khi đóng ấn.</p>

          <div class="editor-grid">
            <label class="field"><span>Tên thành</span><input v-model.trim="form.ten" minlength="2" maxlength="120" required /></label>
            <label class="field"><span>Tên Thái thú</span><input v-model.trim="form.tenThaiThu" maxlength="120" placeholder="Có thể để trống" /></label>
            <label class="field"><span>Châu / vùng</span><select v-model="form.chau"><option v-for="item in provinceOptions" :key="item.code" :value="item.code">{{ item.name }}</option></select></label>
            <label class="field"><span>Quận / khu nhỏ</span><input v-model.trim="form.khuVuc" maxlength="120" placeholder="Ví dụ: Nam Dương" /></label>
            <label class="field"><span>Loại địa điểm</span><select v-model="form.loaiDiaDiem"><option v-for="(label, key) in locationLabels" :key="key" :value="key">{{ label }}</option></select></label>
            <label class="field"><span>Màu dấu</span><input v-model="form.mauDanhDau" class="color-field" type="color" /></label>
            <label class="field"><span>Tọa độ X</span><input v-model.number="form.toaDoX" type="number" min="-8" max="108" step="0.1" required /></label>
            <label class="field"><span>Tọa độ Y</span><input v-model.number="form.toaDoY" type="number" min="-8" max="108" step="0.1" required /></label>
            <label class="field"><span>Dân số</span><input v-model.number="form.danSo" type="number" min="100" max="10000000" required /></label>
            <label class="field"><span>Số hộ</span><input v-model.number="form.soHo" type="number" min="25" max="3000000" required /></label>
            <label class="field"><span>Kho lương</span><input v-model.number="form.khoLuong" type="number" min="0" required /></label>
            <label class="field"><span>Ngân khố bạc</span><input v-model.number="form.nganKho" type="number" min="0" required /></label>
            <label class="field"><span>Kho vàng</span><input v-model.number="form.vang" type="number" min="0" required /></label>
            <label class="field"><span>Dân ý (0–100)</span><input v-model.number="form.danY" type="number" min="0" max="100" required /></label>
            <label class="field"><span>Uy tín (0–100)</span><input v-model.number="form.uyTin" type="number" min="0" max="100" required /></label>
            <label class="field"><span>Thuế suất (%)</span><input v-model.number="form.thueSuat" type="number" min="5" max="40" required /></label>
            <label class="field"><span>Địa hình</span><select v-model="form.loaiDiaHinh"><option v-for="(label, key) in terrainLabels" :key="key" :value="key">{{ label }}</option></select></label>
            <label class="field"><span>An ninh</span><select v-model="form.trangThaiAnNinh"><option v-for="(label, key) in securityLabels" :key="key" :value="key">{{ label }}</option></select></label>
            <label class="field"><span>Phong cách AI</span><select v-model="form.phongCachAI"><option value="CAN_TRONG">Cẩn trọng</option><option value="NHAN_DUC">Nhân đức</option><option value="THAM_VONG">Tham vọng</option><option value="THUC_DUNG">Thực dụng</option><option value="CHIEN_LUOC">Chiến lược gia</option><option value="THUONG_GIA">Trọng thương</option><option value="HOC_GIA">Học trị</option><option value="DOC_DOAN">Độc đoán</option></select></label>
          </div>
          <label class="field"><span>Mô tả</span><textarea v-model.trim="form.moTa" maxlength="500" rows="3" /></label>
          <div class="editor-checks"><label><input v-model="form.aiTuTri" type="checkbox" /> Thành do AI tự trị</label><label><input v-model="form.hienNhan" type="checkbox" /> Luôn hiện tên trên bản đồ</label></div>
          <div class="editor-actions"><button type="button" class="button button-ghost" @click="cancelEditor"><RotateCcw :size="16" /> Hủy</button><button type="submit" class="button button-primary" :disabled="saving"><Save :size="16" /> {{ saving ? 'Đang đóng ấn...' : 'Đóng ấn lưu' }}</button></div>
        </form>

        <template v-else-if="selectedCity">
          <header class="inspector-heading"><div class="city-emblem" :style="{ '--city-color': cityColor(selectedCity) }"><Castle :size="22" /></div><button class="icon-button" aria-label="Đóng" @click="selectedId = null"><X :size="18" /></button></header>
          <span class="eyebrow">{{ selectedCity.slug === 'tuong-duong' ? 'Hoàng đô Đại Hán' : (provinceByCode[selectedCity.chau]?.name || selectedCity.chau) }} · {{ locationLabels[selectedCity.loaiDiaDiem] }}</span>
          <h2>{{ selectedCity.ten }}</h2>
          <p>{{ selectedCity.moTa || 'Chưa có ghi chép chi tiết về thành trì này.' }}</p>
          <div class="governor-card"><Crown :size="18" /><div><span>Thái thú đương nhiệm</span><b>{{ selectedCity.tenThaiThu || 'Chưa bổ nhiệm' }}</b><small>{{ selectedCity.khuVuc || 'Chưa đặt tên quận/khu' }}</small></div></div>
          <div class="city-metrics atlas-metrics">
            <div><span>Dân số</span><b>{{ formatNumber(selectedCity.danSo) }}</b></div><div><span>Dân ý</span><b>{{ selectedCity.danY }}/100</b></div>
            <div><span>Cấp phát triển</span><b>{{ selectedCity.capDoThanh }}/30</b></div><div><span>Điểm tổng hợp</span><b>{{ selectedCity.development?.score || 0 }}</b></div>
            <div><span>Uy tín</span><b>{{ selectedCity.uyTin }}/100</b></div><div><span>Tọa độ</span><b>{{ selectedCity.toaDoX }}, {{ selectedCity.toaDoY }}</b></div>
          </div>
          <div class="security-banner" :class="selectedCity.trangThaiAnNinh.toLowerCase()"><ShieldAlert :size="18" /><div><span>{{ securityLabels[selectedCity.trangThaiAnNinh] }}</span><small>{{ terrainLabels[selectedCity.loaiDiaHinh] }} · {{ selectedCity.aiTuTri ? 'AI tự trị' : 'Người thật cai quản' }}</small></div></div>
          <div class="climate-banner" :class="`climate-${selectedCity.climate?.weather?.toLowerCase()}`"><Thermometer :size="18" /><div><span>{{ weatherIcon(selectedCity.climate?.weather) }} {{ selectedCity.climate?.profile }} · {{ selectedCity.climate?.temperature }}°C</span><small>{{ selectedCity.climate?.weatherLabel }} cấp {{ selectedCity.climate?.intensity || 1 }} · ẩm {{ selectedCity.climate?.humidity }}% · gió {{ selectedCity.climate?.wind }} km/h · sản lượng ×{{ selectedCity.climate?.productionFactor }}</small></div></div>
          <div class="city-strength-grid"><span v-for="(name, code) in world.strengthLabels" :key="code" :class="{ primary: selectedCity.insight?.primary === code }"><b>{{ name }}</b><em>{{ selectedCity.insight?.ratings?.[code] || 0 }}</em></span></div>
          <div class="terrain-advice" :style="{ '--terrain-color': terrainInfo(selectedCity).tone || terrainInfo(selectedCity).color }">
            <i>{{ terrainInfo(selectedCity).symbol }}</i><div><span>Địa thế {{ terrainInfo(selectedCity).name }}</span><b>{{ terrainInfo(selectedCity).fit?.label || terrainInfo(selectedCity).specialtyText }}</b><p>{{ terrainInfo(selectedCity).note }}</p><small>{{ terrainInfo(selectedCity).recommendation || `Khuyên chọn: ${terrainInfo(selectedCity).specialtyText}` }}</small></div>
          </div>
          <div class="development-breakdown"><span><b>Công trình</b>{{ selectedCity.development?.parts?.buildings || 0 }}</span><span><b>Quân lực</b>{{ selectedCity.development?.parts?.army || 0 }}</span><span><b>Tài nguyên</b>{{ selectedCity.development?.parts?.resources || 0 }}</span><span><b>Phồn vinh</b>{{ selectedCity.development?.parts?.prosperity || 0 }}</span></div>
          <button v-if="isKing" class="button button-primary button-full inspector-edit" @click="startEdit"><Pencil :size="16" /> Sửa tên và toàn bộ thông tin</button>
        </template>

        <div v-else class="inspector-empty"><MapPinned :size="39" /><h2>{{ showCities ? 'Chọn một thành' : 'Đang xem bản đồ thuần' }}</h2><p>{{ showCities ? 'Bấm vào dấu thành để xem Thái thú, khu vực, dân số và tình hình an ninh.' : 'Chỉ nền địa hình và ranh giới vùng đang được hiển thị. Bật lớp Thành trì hoặc Mỏ · ngư trường khi cần xem.' }}</p><button v-if="!showCities" class="button button-secondary" @click="toggleCities"><Castle :size="16" /> Hiện thành trì</button><button v-else-if="isKing" class="button button-secondary" @click="startCreate"><Plus :size="16" /> Lập thành theo tọa độ</button></div>

        <div v-if="!editorMode && showCities" class="city-directory">
          <button v-for="city in filteredCities.slice(0, 30)" :key="city.id" :class="{ active: selectedId === city.id }" @click="selectCity(city)"><i :style="{ background: cityColor(city) }" /><span><b>{{ city.ten }}</b><small>{{ city.insight?.primaryLabel }} {{ city.insight?.ratings?.[city.insight?.primary] || 0 }} · {{ city.climate?.temperature }}°C</small></span><ChevronRight :size="14" /></button>
        </div>
      </aside>
    </section>
  </div>
</template>

<style scoped>
.road-camp path{fill:#7b3029;stroke:#ffd079;stroke-width:.28;vector-effect:non-scaling-stroke;filter:drop-shadow(0 0 1px #000)}
</style>
