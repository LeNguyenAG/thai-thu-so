<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue';
import { BarChart3, CalendarClock, Castle, Coins, Crown, Flag, Landmark, Pickaxe, RefreshCw, Scale, Search, Shield, SlidersHorizontal, Sword, UserRound } from '@lucide/vue';
import api, { apiError } from '../api/axios.js';
import { useAuthStore } from '../stores/auth.store.js';
import { formatNumber } from '../utils/format.js';
import { resourceCatalog } from '../data/economyCatalog.js';
import { cancelDeferred, deferTask } from '../utils/defer.js';

const auth = useAuthStore();
const tab = ref('SITES');
const sites = ref([]); const siteRules = ref({}); const offices = ref([]); const candidates = ref({ users: [], talents: [] }); const ranking = ref({ rows: [] });
const loading = reactive({ SITES: false, OFFICES: false, RANKING: false }); const loaded = reactive({ SITES: false, OFFICES: false, RANKING: false }); const message = ref(''); const error = ref(''); const canInvestigate = ref(false);
const officeCursor = ref(null); const officeHasMore = ref(true); const officeSentinel = ref(null); const candidatesLoaded = ref(false); const candidatesLoading = ref(false); const appointmentOfficeId = ref(null); const officeDetails = reactive({}); const detailLoading = reactive({});
const forecast = ref(null); const courtSystem = ref(null); const lobbying = ref(false); const lobby = reactive({ currency: 'BAC', amount: 0 });
const governors = ref([]); const officeTotal = ref(0); const officeFilters = reactive({ search: '', cityId: '', branch: '', grade: '', sort: 'RANK_ASC' });
const lobbyMinimum = computed(() => { const silver = Number(forecast.value?.ownCandidate?.recommendedOffice?.minimumSilver || 0); return lobby.currency === 'VANG' ? Math.max(1, Math.ceil(silver / 120)) : Math.max(1, silver); });
const officeBranches = computed(() => [...new Set((courtSystem.value?.offices || []).filter(row => row.ma !== 'THAI_THU').map(row => row.nganh))]);
const troops = ref(80); const metric = ref('ARMY'); const resource = ref('SAT');
const declaration = reactive({ value: 0, note: '' });
const appointments = reactive({});
const ownCity = computed(() => auth.primaryThanh);
const canAppoint = computed(() => auth.isHighAuthority);
const metricOptions = { ARMY: 'Tổng quân số', ARMY_POWER: 'Binh lực tổng hợp', TREASURY: 'Ngân khố', GOLD: 'Vàng', POPULATION: 'Dân số', VICTORIES: 'Chiến thắng', PROSPERITY: 'Phồn vinh', RESOURCE: 'Một loại tài nguyên', SITE_OUTPUT: 'Sản lượng điểm chiến lược' };
const statusLabels = { VO_CHU: 'Vô chủ', TRANH_CHAP: 'Đang tranh chấp', KHAI_THAC: 'Đang khai thác', TAM_DUNG: 'Cạn/tạm dừng' };

async function loadSites(force = false) {
  if (loading.SITES || (loaded.SITES && !force)) return;
  loading.SITES = true; error.value = '';
  try { const { data } = await api.get('/imperial/sites'); sites.value = data.sites || []; siteRules.value = data.rules || {}; loaded.SITES = true; }
  catch (err) { error.value = apiError(err, 'Không thể tải điểm chiến lược.'); }
  finally { loading.SITES = false; }
}
async function loadOffices(force = false) {
  if (loading.OFFICES) return;
  if (force) { offices.value = []; officeCursor.value = null; officeHasMore.value = true; loaded.OFFICES = false; Object.keys(officeDetails).forEach((key) => delete officeDetails[key]); }
  if (!officeHasMore.value) return;
  loading.OFFICES = true; error.value = '';
  try {
    const { data } = await api.get('/imperial/court', { params: { limit: 10, ...(officeCursor.value ? { cursor: officeCursor.value } : {}), ...(officeFilters.search ? { search: officeFilters.search } : {}), ...(officeFilters.cityId ? { cityId: officeFilters.cityId } : {}), ...(officeFilters.branch ? { branch: officeFilters.branch } : {}), ...(officeFilters.grade ? { grade: officeFilters.grade } : {}), sort: officeFilters.sort } });
    const known = new Set(offices.value.map((row) => row.id));
    offices.value.push(...(data.offices || []).filter((row) => !known.has(row.id)));
    officeCursor.value = data.nextCursor || null; officeHasMore.value = Boolean(data.hasMore); officeTotal.value = Number(data.total || 0); governors.value = data.governors || governors.value; canInvestigate.value = Boolean(data.canInvestigate); courtSystem.value = data.system || courtSystem.value; loaded.OFFICES = true;
    if (!forecast.value || force) await loadForecast();
    await nextTick(); observeOfficeSentinel();
  }
  catch (err) { error.value = apiError(err, 'Không thể tải quan chế.'); }
  finally { loading.OFFICES = false; }
}
async function loadForecast() {
  try { const { data } = await api.get('/imperial/court-forecast'); forecast.value = data; courtSystem.value = data.system || courtSystem.value; if (!lobby.amount && data.ownCandidate?.recommendedOffice?.minimumSilver) lobby.amount = lobbyMinimum.value; }
  catch (err) { error.value = apiError(err, 'Không thể lập danh sách ứng cử năm sau.'); }
}
async function submitLobby() {
  const target = forecast.value?.ownCandidate?.recommendedOffice; if (!target) return;
  lobbying.value = true; message.value = ''; error.value = '';
  try { const { data } = await api.post(`/imperial/court/${target.id}/lobby`, { currency: lobby.currency, amount: Number(lobby.amount) }); message.value = data.message; await loadOffices(true); }
  catch (err) { error.value = apiError(err, 'Vận động chức quan không thành.'); }
  finally { lobbying.value = false; }
}
async function loadRanking(force = false) {
  if (loading.RANKING || (loaded.RANKING && !force)) return;
  loading.RANKING = true; error.value = '';
  try { const { data } = await api.get('/imperial/rankings', { params: { metric: metric.value, ...(metric.value === 'RESOURCE' ? { resource: resource.value } : {}) } }); ranking.value = data; loaded.RANKING = true; }
  catch (err) { error.value = apiError(err, 'Không thể tải bảng xếp hạng.'); }
  finally { loading.RANKING = false; }
}
function loadTab(name = tab.value, force = false) { return name === 'SITES' ? loadSites(force) : name === 'OFFICES' ? loadOffices(force) : loadRanking(force); }
let officeObserver;
function observeOfficeSentinel() {
  officeObserver?.disconnect();
  if (!officeSentinel.value || !officeHasMore.value) return;
  officeObserver = new IntersectionObserver((entries) => { if (entries.some((entry) => entry.isIntersecting)) loadOffices(); }, { rootMargin: '280px 0px' });
  officeObserver.observe(officeSentinel.value);
}
async function toggleOfficeDetail(office) {
  if (officeDetails[office.id]) { delete officeDetails[office.id]; return; }
  detailLoading[office.id] = true;
  try { const { data } = await api.get(`/imperial/court/${office.id}`); officeDetails[office.id] = data.office; }
  catch (err) { error.value = apiError(err, 'Không thể tải chi tiết chức quan.'); }
  finally { detailLoading[office.id] = false; }
}
async function openAppointment(office) {
  if (appointmentOfficeId.value === office.id) { appointmentOfficeId.value = null; return; }
  appointmentOfficeId.value = office.id;
  if (candidatesLoaded.value || candidatesLoading.value) return;
  candidatesLoading.value = true;
  try { const { data } = await api.get('/imperial/court/candidates'); candidates.value = { users: data.users || [], talents: data.talents || [] }; candidatesLoaded.value = true; }
  catch (err) { appointmentOfficeId.value = null; error.value = apiError(err, 'Không thể tải danh sách ứng viên.'); }
  finally { candidatesLoading.value = false; }
}
async function claim(site) {
  if (!ownCity.value) return;
  message.value = ''; error.value = '';
  try { const { data } = await api.post(`/imperial/sites/${site.id}/claim`, { cityId: ownCity.value.id, troops: Number(troops.value) }); message.value = data.message; await loadSites(true); }
  catch (err) { error.value = apiError(err, 'Không thể cắm cờ tại điểm này.'); }
}
async function reinforce(site) {
  if (!ownCity.value) return;
  try { const { data } = await api.post(`/imperial/sites/${site.id}/reinforce`, { cityId: ownCity.value.id, troops: Number(troops.value) }); message.value = data.message; await loadSites(true); }
  catch (err) { error.value = apiError(err, 'Không thể tăng viện.'); }
}
function participates(site) { return site.thanhKhaiThac?.some((row) => row.thanhId === ownCity.value?.id); }
async function appoint(office) {
  const value = appointments[office.id]; if (!value) return;
  const [kind, id] = value.split(':');
  try { const { data } = await api.patch(`/imperial/court/${office.id}/appoint`, { ...(kind === 'USER' ? { userId: id } : { talentId: Number(id) }), hereditary: false }); message.value = data.message; appointmentOfficeId.value = null; await loadOffices(true); }
  catch (err) { error.value = apiError(err, 'Không thể bổ nhiệm.'); }
}
async function investigate(office) {
  try { const { data } = await api.post(`/imperial/court/${office.id}/investigate`); message.value = data.message; }
  catch (err) { error.value = apiError(err, 'Không thể mở cuộc điều tra.'); }
}
async function submitDeclaration() {
  if (!ownCity.value) return;
  try { const { data } = await api.patch('/imperial/rankings/declaration', { cityId: ownCity.value.id, metric: metric.value, resource: metric.value === 'RESOURCE' ? resource.value : '', value: Number(declaration.value), note: declaration.note }); message.value = data.message; await loadRanking(true); }
  catch (err) { error.value = apiError(err, 'Không thể niêm yết bản khai.'); }
}
watch(tab, async (value) => { await loadTab(value); if (value === 'OFFICES') { await nextTick(); observeOfficeSentinel(); } });
watch([metric, resource], () => { loaded.RANKING = false; if (tab.value === 'RANKING') loadRanking(); });
watch(() => lobby.currency, () => { lobby.amount = lobbyMinimum.value; });
let filterTimer;
watch(officeFilters, () => { clearTimeout(filterTimer); filterTimer = setTimeout(() => { if (tab.value === 'OFFICES') loadOffices(true); }, 280); }, { deep: true });
let backgroundLoad;
onMounted(async () => { await loadSites(); backgroundLoad = deferTask(async () => { await loadOffices(); await loadRanking(); }, 1200); });
onBeforeUnmount(() => { cancelDeferred(backgroundLoad); officeObserver?.disconnect(); clearTimeout(filterTimer); });
</script>

<template>
  <div class="court-page">
    <section class="page-heading court-heading"><div><span class="eyebrow">Trật tự quyền lực và lợi ích</span><h1>Triều đình · Điểm chiến lược · Xếp hạng</h1><p>AI vận hành chức quan, tranh đoạt tài nguyên và lập báo cáo công khai; Quản trò vẫn nhìn thấy thực lực thật.</p></div><button class="button button-secondary" :disabled="loading[tab]" @click="loadTab(tab, true)"><RefreshCw :size="16" /> Làm mới mục này</button></section>
    <div v-if="message" class="alert alert-success">{{ message }}</div><div v-if="error" class="alert alert-error">{{ error }}</div>
    <nav class="court-tabs"><button :class="{ active: tab === 'SITES' }" @click="tab = 'SITES'"><Pickaxe :size="17" /> Điểm tài nguyên</button><button :class="{ active: tab === 'OFFICES' }" @click="tab = 'OFFICES'"><Landmark :size="17" /> Quan chức</button><button :class="{ active: tab === 'RANKING' }" @click="tab = 'RANKING'"><BarChart3 :size="17" /> Xếp hạng</button></nav>

    <section v-if="tab === 'SITES'" class="court-section">
      <div v-if="loading.SITES && !loaded.SITES" class="panel war-report-loading"><span class="spinner" /> Đang tải điểm tài nguyên...</div>
      <header class="section-title"><div><Flag :size="20" /><span><b>Địa điểm có thể cắm cờ</b><small>Vùng cùng liên minh có thể chia sản lượng; quân đồn trú vẫn có thể bị đánh.</small></span></div><label class="compact-field">Quân điều đi <input v-model.number="troops" type="number" min="20" max="100000" /></label></header>
      <div class="site-grid"><article v-for="site in sites" :key="site.id" class="site-card" :class="site.trangThai.toLowerCase()" :style="{ '--site-color': site.mauCo || '#a88f62' }"><header><span class="site-symbol">{{ siteRules[site.loai]?.symbol || '◆' }}</span><div><b>{{ site.ten }}</b><small>{{ siteRules[site.loai]?.label }} · độ hiếm {{ site.doHiem }}/5</small></div><i :style="{ background: site.mauCo || '#766b58' }">{{ site.kyHieuCo || '∅' }}</i></header><div class="site-stats"><span><b>{{ formatNumber(site.sanLuongCoBan) }}</b>/chu kỳ</span><span><b>{{ formatNumber(site.truLuong) }}</b> trữ lượng</span><span><b>{{ formatNumber(site.phongThu + site.thanhKhaiThac.reduce((s, r) => s + r.quanBaoVe, 0)) }}</b> phòng vệ</span></div><p><strong>{{ statusLabels[site.trangThai] }}</strong> · {{ site.thanhQuanLy?.ten || 'Chưa có thành quản lý' }}<br /><small v-if="site.thanhKhaiThac.length">Khai thác: {{ site.thanhKhaiThac.map(row => `${row.thanh.ten} ${row.tyLeChia}%`).join(' · ') }}</small></p><footer v-if="ownCity"><button v-if="participates(site)" class="button button-secondary" @click="reinforce(site)"><Shield :size="15" /> Tăng viện</button><button v-else class="button button-primary" @click="claim(site)"><Flag :size="15" /> {{ site.vungSoHuu ? 'Tranh/chia điểm' : 'Cắm cờ' }}</button></footer></article></div>
    </section>

    <section v-else-if="tab === 'OFFICES'" class="court-section">
      <div v-if="loading.OFFICES && !loaded.OFFICES" class="panel war-report-loading"><span class="spinner" /> Đang mở sổ quan chế...</div>
      <header class="section-title"><div><Crown :size="20" /><span><b>Người đứng đầu thành và cửu phẩm quan chế</b><small>Thái thú là vai trò lãnh thổ, không phải quan văn hay võ quan. Một Thái thú vẫn có thể kiêm chức Tướng quân hoặc chức triều đình phù hợp.</small></span></div><small>{{ offices.length }}/{{ officeTotal }} chức đã hiển thị</small></header>
      <section class="panel governor-directory"><header class="section-heading"><div><span class="eyebrow">Lãnh đạo lãnh thổ</span><h2>Thái thú và chức kiêm nhiệm</h2></div><UserRound /></header><div class="governor-strip"><article v-for="leader in governors" :key="`${leader.userId}-${leader.cityId}`" :class="{ emperor: leader.systemRole === 'KING' }" :style="{ '--leader-color': leader.city.mauDanhDau || '#b88d4f' }"><span class="leader-medallion">{{ leader.systemRole === 'KING' ? '帝' : '守' }}</span><div><small>{{ leader.territorialRole }}</small><h3>{{ leader.ten }}</h3><b>{{ leader.city.ten }}</b><p v-if="leader.office"><Sword :size="13" /> Kiêm {{ leader.office.ten }} · phẩm {{ leader.office.phamCap }}</p><p v-else>Không giữ chức quan triều đình</p><em v-if="leader.title">{{ leader.title.danhXung }}</em></div></article></div></section>
      <section class="panel office-filter-bar"><label class="office-search"><Search :size="16" /><input v-model.trim="officeFilters.search" placeholder="Tìm tên quan, chức, thành hoặc Thái thú…" /></label><label><Castle :size="15" /><select v-model="officeFilters.cityId"><option value="">Mọi thành</option><option v-for="leader in governors" :key="leader.cityId" :value="leader.cityId">{{ leader.city.ten }} · {{ leader.ten }}</option></select></label><label><Sword :size="15" /><select v-model="officeFilters.branch"><option value="">Mọi ngạch</option><option v-for="branch in officeBranches" :key="branch" :value="branch">{{ branch.replaceAll('_',' ') }}</option></select></label><label><SlidersHorizontal :size="15" /><select v-model="officeFilters.grade"><option value="">Mọi phẩm</option><option v-for="n in 9" :key="n" :value="n">Phẩm {{ n }}</option></select></label><label><BarChart3 :size="15" /><select v-model="officeFilters.sort"><option value="RANK_ASC">Phẩm cao trước</option><option value="RANK_DESC">Phẩm thấp trước</option><option value="SALARY_DESC">Bổng lộc cao</option><option value="POWER_DESC">Quyền lực cao</option><option value="MERIT_DESC">Thành tích cao</option><option value="NAME_ASC">Tên chức A–Z</option></select></label></section>
      <section v-if="courtSystem" class="panel office-hierarchy-panel"><header><div><Landmark :size="20" /><span><b>Cửu phẩm quan giai</b><small>Phẩm số càng nhỏ, quyền lực và điều kiện càng cao. {{ courtSystem.reviewCadence }}</small></span></div></header><div class="office-grade-ladder"><article v-for="(grade, code) in courtSystem.grades" :key="code" :class="`grade-${code}`"><b>{{ code }}</b><span>{{ grade.label }}</span><small>{{ formatNumber(grade.merit) }} công · {{ grade.victories }} thắng · {{ grade.conquests }} chiếm thành · tước bậc {{ grade.titleRank }}</small></article></div></section>
      <section v-if="forecast" class="panel candidate-forecast"><header class="section-heading"><div><span class="eyebrow">Lịch khảo tuyển nhiều năm</span><h2>Ai được đề cử lên chức nào, vào năm nào</h2></div><CalendarClock /></header><div v-if="forecast.ownCandidate" class="own-candidacy"><div><b>Hồ sơ của bạn · {{ formatNumber(forecast.ownCandidate.merit) }} điểm khảo công</b><small v-if="forecast.ownCandidate.isGovernor">Thái thú {{ forecast.ownCandidate.cityName }} · đây là vai trò lãnh thổ, không khóa ngạch văn/võ.</small><small>Quân lực {{ formatNumber(forecast.ownCandidate.armyPower) }} · tài lực {{ formatNumber(forecast.ownCandidate.financialPower) }} · {{ forecast.ownCandidate.territoryCount }} thành</small><small v-if="forecast.ownCandidate.currentOffice">Đang kiêm {{ forecast.ownCandidate.currentOffice }}</small><small v-if="forecast.ownCandidate.recommendedOffice">Đề cử: {{ forecast.ownCandidate.recommendedOffice.ten }} · phẩm {{ forecast.ownCandidate.recommendedOffice.phamCap }} · năm {{ forecast.ownCandidate.expectedYear }}</small></div><form v-if="forecast.ownCandidate.recommendedOffice?.canLobby && !forecast.ownCandidate.recommendedOffice?.qualified" @submit.prevent="submitLobby"><Coins /><select v-model="lobby.currency"><option value="BAC">Bạc</option><option value="VANG">Vàng (1 = 120 bạc)</option></select><input v-model.number="lobby.amount" type="number" :min="lobbyMinimum" required /><button class="button button-primary" :disabled="lobbying">{{ lobbying ? 'Đang vận động…' : 'Lo phần công còn thiếu' }}</button></form><em v-else-if="forecast.ownCandidate.recommendedOffice?.qualified">Đã đủ chuẩn, hệ thống sẽ tự khảo công.</em><em v-else>Tiền chỉ bù điểm công; không bù chiến thắng, chiếm thành hoặc tước vị bắt buộc.</em></div><div class="candidate-table"><header><span>Hạng</span><span>Ứng viên</span><span>Thực lực xét tuyển</span><span>Chức hiện tại</span><span>Đề cử</span></header><div v-for="(row, index) in forecast.candidates.slice(0, 15)" :key="row.userId || `talent-${row.talentId}`"><b>#{{ index + 1 }}</b><span><strong>{{ row.ten }}</strong><small>{{ row.isGovernor ? `Thái thú ${row.cityName}` : row.danhXung || (row.kind === 'TALENT' ? 'Nhân tài hệ thống' : 'Chưa có tước') }}</small></span><em>{{ formatNumber(row.merit) }} điểm<small>{{ row.victories }} thắng · {{ row.conquests }} thành chiếm · quân {{ formatNumber(row.armyPower) }} · tài {{ formatNumber(row.financialPower) }}</small></em><span>{{ row.currentOffice || 'Chưa nhập sĩ' }}</span><span><strong>{{ row.recommendedOffice?.ten || 'Chưa đạt nền tối thiểu' }}</strong><small v-if="row.recommendedOffice">Năm {{ row.expectedYear }} · phẩm {{ row.recommendedOffice.phamCap }} · {{ row.recommendedOffice.nganh.replaceAll('_',' ') }}</small></span></div></div></section>
      <div class="office-list">
        <article v-for="office in offices" :key="office.id" :class="['office-row', 'office-row-lite', `office-grade-${office.phamCap}`]">
          <span class="rank-seal">{{ office.phamCap }}</span>
          <div class="office-main"><header><b>{{ office.ten }}</b><small>{{ office.nganh.replaceAll('_', ' ') }} · {{ office.capTren ? `dưới ${office.capTren.ten}` : 'trực thuộc triều đình' }}</small></header><p><strong>{{ office.tenNguoiGiu || 'Đang khuyết' }}</strong><span v-if="office.thanh"> · phục vụ tại {{ office.thanh.ten }} · Thái thú {{ office.thanh.tenThaiThu }}</span></p><div><span>Quyền lực {{ office.quyenLuc }}</span><span>Bổng lộc {{ formatNumber(office.bongLoc) }}</span><span>Điều quân ≤ {{ formatNumber(office.hanMucQuanHieuLuc) }}</span><span>Thành tích {{ formatNumber(office.thanhTich) }}</span><span v-if="office.tuocVi">{{ office.tuocVi.danhXung }}</span></div></div>
          <div class="office-actions"><button class="button button-ghost" :disabled="detailLoading[office.id]" @click="toggleOfficeDetail(office)">{{ detailLoading[office.id] ? 'Đang tải…' : officeDetails[office.id] ? 'Thu gọn' : 'Chi tiết' }}</button><button v-if="canAppoint" class="button button-ghost" :disabled="candidatesLoading" @click="openAppointment(office)">{{ appointmentOfficeId === office.id ? 'Đóng' : 'Thay người' }}</button><button v-if="canInvestigate" class="button button-ghost investigate-button" @click="investigate(office)"><Scale :size="14" /> Điều tra</button></div>
          <div v-if="officeDetails[office.id]" class="office-detail-panel"><section v-if="officeDetails[office.id].definition" class="office-mandate"><span class="eyebrow">Chức trách thực tế trong hệ thống</span><h4>{{ officeDetails[office.id].definition.purpose }}</h4><div class="office-duty-list"><span v-for="duty in officeDetails[office.id].definition.duties" :key="duty"><Shield :size="13" /> {{ duty }}</span></div><p><b>Quyền hành:</b> {{ officeDetails[office.id].definition.authority }}</p><p><b>Giới hạn:</b> {{ officeDetails[office.id].definition.boundaries }}</p><small>{{ officeDetails[office.id].definition.review }}</small></section><div class="office-audit-stats"><span>Bổng lộc <b>{{ formatNumber(officeDetails[office.id].bongLoc) }}</b></span><span>Tài sản <b>{{ formatNumber(officeDetails[office.id].taiSanRieng) }}</b></span><span>Tham nhũng <b>{{ officeDetails[office.id].thamNhung }}/100</b></span><span>Cấp dưới <b>{{ officeDetails[office.id]._count?.capDuoi || 0 }}</b></span></div><p v-if="officeDetails[office.id].capDuoi?.length">Cấp dưới: {{ officeDetails[office.id].capDuoi.map(row => `${row.ten} — ${row.tenNguoiGiu || 'khuyết'}`).join(' · ') }}</p><p v-if="officeDetails[office.id].lichSu?.length">Nhiệm kỳ gần đây: {{ officeDetails[office.id].lichSu.map(row => row.tenNguoi).join(' · ') }}</p></div>
          <form v-if="canAppoint && appointmentOfficeId === office.id" class="appoint-form office-appoint-lazy" @submit.prevent="appoint(office)"><span v-if="candidatesLoading">Đang tải ứng viên…</span><template v-else><select v-model="appointments[office.id]"><option value="">Chọn người thay thế</option><optgroup label="Người chơi"><option v-for="user in candidates.users" :key="user.id" :value="`USER:${user.id}`">{{ user.displayName }}</option></optgroup><optgroup label="Nhân tài hệ thống"><option v-for="talent in candidates.talents" :key="talent.id" :value="`TALENT:${talent.id}`">{{ talent.ten }} · {{ talent.nangLuc }} · {{ talent.thanh?.ten || 'chưa định thành' }}</option></optgroup></select><button class="button button-primary" :disabled="!appointments[office.id]">Xác nhận bổ nhiệm</button></template></form>
        </article>
      </div>
      <div v-if="officeHasMore" ref="officeSentinel" class="office-load-sentinel"><span v-if="loading.OFFICES" class="spinner" /><button v-else class="button button-secondary" @click="loadOffices">Tải thêm 10 chức quan</button></div><div v-else-if="loaded.OFFICES" class="office-list-end">Đã hiển thị hết {{ offices.length }} chức quan.</div>
    </section>

    <section v-else class="court-section">
      <div v-if="loading.RANKING && !loaded.RANKING" class="panel war-report-loading"><span class="spinner" /> Đang lập bảng xếp hạng...</div>
      <header class="section-title ranking-tools"><div><Scale :size="20" /><span><b>{{ auth.isAdmin ? 'Sổ mật thực lực thật' : 'Bảng niêm yết thiên hạ' }}</b><small>{{ auth.isAdmin ? 'Xếp theo số thật; đối chiếu mức che giấu của từng thành.' : 'Dựa trên bản khai; có thể đúng hoặc cố tình khai thấp.' }}</small></span></div><label>Chỉ số<select v-model="metric"><option v-for="(label, code) in metricOptions" :key="code" :value="code">{{ label }}</option></select></label><label v-if="metric === 'RESOURCE'">Tài nguyên<select v-model="resource"><option v-for="(item, code) in resourceCatalog" :key="code" :value="code">{{ item.name }}</option></select></label></header>
      <form v-if="ownCity && !auth.isAdmin" class="declaration-panel" @submit.prevent="submitDeclaration"><Castle :size="20" /><div><b>Bản khai của {{ ownCity.ten }}</b><small>Chỉ được khai bằng hoặc thấp hơn số thực, không được khai khống cao.</small></div><input v-model.number="declaration.value" type="number" min="0" required placeholder="Giá trị muốn công khai" /><input v-model.trim="declaration.note" maxlength="300" placeholder="Lời giải trình công khai" /><button class="button button-primary">Niêm yết</button></form>
      <div class="ranking-table"><header><span>Hạng</span><span>Thành / Thái thú</span><span>Công khai</span><span v-if="auth.isAdmin">Thực tế</span><span v-if="auth.isAdmin">Che giấu</span></header><div v-for="row in ranking.rows" :key="row.cityId"><b>#{{ row.rank }}</b><span><i :style="{ background: row.color }" /><strong>{{ row.city }}</strong><small>{{ row.governor }} · {{ row.region }}</small></span><em>{{ formatNumber(row.publicValue) }}<small v-if="row.declared">đã tự khai</small></em><em v-if="auth.isAdmin" class="actual">{{ formatNumber(row.actualValue) }}</em><em v-if="auth.isAdmin" :class="{ danger: row.concealed > 0 }">−{{ formatNumber(row.concealed) }}<small>{{ row.truthRate }}% thật</small></em></div></div>
    </section>
  </div>
</template>
