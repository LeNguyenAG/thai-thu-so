<script setup>
import { computed, onBeforeUnmount, onMounted, reactive, ref } from 'vue';
import { Activity, AlertTriangle, Clock3, Crown, Dice5, Eye, FastForward, Gavel, History, KeyRound, ShieldAlert, SlidersHorizontal, Swords, UserCog } from '@lucide/vue';
import LoadingState from '../components/LoadingState.vue';
import CitySearchSelect from '../components/CitySearchSelect.vue';
import api from '../api/axios.js';
import { useAuthStore } from '../stores/auth.store.js';
import { useMilitaryStore } from '../stores/military.store.js';
import { formationCatalog } from '../data/militaryCatalog.js';
import { formatNumber } from '../utils/format.js';

const auth = useAuthStore(); const military = useMilitaryStore(); const message = ref(''); const busy = ref(false); const selectedBattle = ref(null); const timeSkipResult = ref(null); const skipProgress = ref(0); let skipPollTimer = null;
const battle = reactive({ thanhTanCongId: null, thanhPhongThuId: null, lyDo: 'Quản trò dựng biến cố tranh chấp địa giới và tuyến tiếp vận.', tranDiaTanCong: 'CAN_THAN', tranDiaPhongThu: 'CO_THU' });
const cityEdit = reactive({ id: null, ten: '', tenThaiThu: '', doPhonVinh: 55, triAn: 70, phongThu: 100 });
const timeSkip = reactive({ hours: 3 });
const cityAccount = reactive({ thanhId: null, displayName: '', email: '', password: '' });
const data = computed(() => military.admin); const pending = computed(() => data.value?.battles?.filter((row) => row.trangThai !== 'DA_KET_THUC') || []);
async function run(action) { busy.value = true; message.value = ''; military.error = ''; try { const result = await action(); message.value = result.message; } finally { busy.value = false; } }
function chooseCity(id) { const city = data.value.cities.find((row) => row.id === Number(id)); if (city) Object.assign(cityEdit, { id: city.id, ten: city.ten, tenThaiThu: city.tenThaiThu || '', doPhonVinh: city.doPhonVinh, triAn: city.triAn, phongThu: city.phongThu }); }
function cityOption(city) { return `${city.ten} · ${city.phe?.ten || city.tenThaiThu || (city.aiTuTri ? 'AI cai trị' : 'Thành trì')}`; }
async function createBattle() { await run(() => military.adminAct('/admin/battles', battle)); }
async function resolve(id, winner) { await run(() => military.adminAct(`/admin/battles/${id}/resolve`, { winner })); selectedBattle.value = null; }
async function saveCity() { await run(() => military.adminAct(`/admin/cities/${cityEdit.id}`, { ten: cityEdit.ten, tenThaiThu: cityEdit.tenThaiThu, doPhonVinh: cityEdit.doPhonVinh, triAn: cityEdit.triAn, phongThu: cityEdit.phongThu }, 'patch')); }
function stopSkipPolling() { if (skipPollTimer) { window.clearInterval(skipPollTimer); skipPollTimer = null; } }
function startSkipPolling() {
  stopSkipPolling();
  skipPollTimer = window.setInterval(async () => {
    try {
      const { data: statusData } = await api.get('/world/status');
      if (statusData?.world && military.admin?.world) {
        military.admin.world = { ...military.admin.world, ...statusData.world };
        skipProgress.value = Number(statusData.world.timeSkipProgress || 0);
      }
    } catch { /* Tạm bỏ qua lỗi poll thoáng qua khi DB đang khóa ghi. */ }
  }, 2000);
}
async function fastForwardTime() {
  timeSkipResult.value = null;
  skipProgress.value = 1;
  startSkipPolling();
  try {
    await run(async () => {
      const response = await military.fastForward(timeSkip.hours);
      timeSkipResult.value = response.result;
      skipProgress.value = 100;
      return response;
    });
  } finally {
    stopSkipPolling();
  }
}
async function createCityAccount() { await run(() => military.adminAct('/admin/city-accounts', cityAccount)); cityAccount.password = ''; }
async function toggleCityAi(city) { await run(() => military.adminAct(`/admin/cities/${city.id}/ai`, { aiTuTri: !city.aiTuTri }, 'patch')); }
onMounted(async () => { if (!auth.isAdmin) return; await military.fetchAdmin(); battle.thanhTanCongId = data.value.cities[0]?.id; battle.thanhPhongThuId = data.value.cities[1]?.id; cityAccount.thanhId = data.value.cities.find((city) => !city.assignments?.length)?.id || data.value.cities[0]?.id; chooseCity(data.value.cities[0]?.id); });
onBeforeUnmount(stopSkipPolling);
</script>

<template>
  <div v-if="!auth.isAdmin" class="panel admin-denied"><ShieldAlert /><h1>Chỉ dành cho Quản trò</h1><p>Thiên tử quản quốc chính; Admin vận hành hệ thống và mọi can thiệp đều bị lưu vết.</p></div>
  <LoadingState v-else-if="military.loading && !data" />
  <div v-else-if="data" class="admin-page">
    <section class="admin-hero"><div><span class="eyebrow">Vai trò hệ thống độc lập</span><h1>Bàn Quản Trò</h1><p>Dựng biến cố, phán xử trận đánh, đổi tên người cai quản và cân chỉnh thế giới. Không hành động nào bị xóa khỏi sử ký.</p></div><div class="admin-seal"><Gavel /><span>ADMIN</span><small>{{ auth.user.displayName }}</small></div></section>
    <div v-if="message" class="alert alert-success">{{ message }}</div><div v-if="military.error" class="alert alert-error">{{ military.error }}</div>
    <section class="admin-stats"><article class="panel"><Swords /><span><b>{{ pending.length }}</b><small>trận chờ phán xử</small></span></article><article class="panel"><Crown /><span><b>{{ data.cities.length }}</b><small>thành trong thiên hạ</small></span></article><article class="panel"><UserCog /><span><b>{{ data.users.length }}</b><small>tài khoản hệ thống</small></span></article><article class="panel"><History /><span><b>{{ data.logs.length }}</b><small>lệnh Admin gần nhất</small></span></article></section>

    <section class="panel time-console"><header><div><span class="eyebrow">Đồng hồ thế giới</span><h2>Tua nhanh có quyết toán</h2></div><Clock3 /></header><p>Một năm game bằng 24 giờ thực tế; mỗi mùa kéo dài 6 giờ. Khi tua, sản xuất, khí hậu, quân nhu, thuế, hành quân, vận chuyển, chiến trường, tấu chương, tước vị và khảo công quan chức đều đi tới cùng một mốc.</p><div class="time-presets"><button v-for="hours in [1,3,6,12,24,72,168]" :key="hours" :class="{ active: timeSkip.hours === hours }" @click="timeSkip.hours = hours">{{ hours < 24 ? `${hours} giờ` : `${hours / 24} năm game` }}</button></div><div class="time-command"><label class="field"><span>Số giờ cần tua (tối đa 168)</span><input v-model.number="timeSkip.hours" type="number" min="1" max="168" /></label><button class="button button-primary" :disabled="busy || data.world?.timeSkipRunning || timeSkip.hours < 1 || timeSkip.hours > 168" @click="fastForwardTime"><FastForward /> Tua toàn bộ {{ timeSkip.hours }} giờ</button><span><b>Mùa {{ data.world?.muaKinhTe }} · năm {{ data.world?.namKinhTe }}</b><small v-if="busy || data.world?.timeSkipRunning">Đang xử lý {{ Math.max(skipProgress, data.world?.timeSkipProgress || 0) }}% — khóa lỗi sẽ tự phục hồi</small><small v-else>Đã tua tổng cộng {{ formatNumber(data.world?.totalSkippedHours || 0) }} giờ</small><small v-if="data.world?.timeSkipError" class="danger-text">Lần tua trước: {{ data.world.timeSkipError }}</small></span></div><div v-if="timeSkipResult" class="time-skip-summary"><b>Kết quả {{ timeSkipResult.gameYears }} năm game</b><span>Đã khảo công {{ formatNumber(timeSkipResult.courtReviews || 0) }} lượt · đổi {{ formatNumber(timeSkipResult.courtChanges?.length || 0) }} chức · sắc phong {{ formatNumber(timeSkipResult.titlesAwarded?.length || 0) }} tước.</span><small v-if="timeSkipResult.courtChanges?.length">{{ timeSkipResult.courtChanges.slice(0, 4).map(row => `${row.office}: ${row.previous} → ${row.successor}`).join(' · ') }}</small><small v-if="timeSkipResult.titlesAwarded?.length">{{ timeSkipResult.titlesAwarded.slice(0, 4).map(row => `${row.displayName}: ${row.danhXung}`).join(' · ') }}</small></div></section>

    <section class="admin-grid"><article class="panel admin-battle-maker"><header><div><span class="eyebrow">Dựng chiến trường</span><h2>Hai phe và điều kiện ban đầu</h2></div><SlidersHorizontal /></header><div class="versus-select"><label class="field"><span>Phe công</span><CitySearchSelect v-model="battle.thanhTanCongId" :cities="data.cities" :option-text="cityOption" /></label><b>VS</b><label class="field"><span>Phe thủ</span><CitySearchSelect v-model="battle.thanhPhongThuId" :cities="data.cities" :option-text="cityOption" /></label></div><label class="field"><span>Lý do / biến cố</span><textarea v-model="battle.lyDo" rows="3" /></label><div class="admin-form-grid"><label class="field"><span>Thời tiết</span><input value="Hệ thống tự tính theo vùng, mùa và giờ" disabled /></label><label class="field"><span>Trận địa công</span><select v-model="battle.tranDiaTanCong"><option v-for="(name, type) in formationCatalog" :key="type" :value="type">{{ name }}</option></select></label><label class="field"><span>Trận địa thủ</span><select v-model="battle.tranDiaPhongThu"><option v-for="(name, type) in formationCatalog" :key="type" :value="type">{{ name }}</option></select></label></div><button class="button button-primary button-full" :disabled="busy || battle.thanhTanCongId === battle.thanhPhongThuId" @click="createBattle"><Swords /> Dựng trận, chưa chọn bên thắng</button></article>

      <article class="panel adjudication"><header><div><span class="eyebrow">Phán xử minh bạch</span><h2>Ngẫu nhiên hoặc ấn định</h2></div><Gavel /></header><div v-if="pending.length" class="pending-battles"><button v-for="row in pending" :key="row.id" :class="{ active: selectedBattle === row.id }" @click="selectedBattle = row.id"><span><b>{{ row.ten }}</b><small>{{ row.lyDo }}</small></span><em>{{ row.tiLeTanCong }}%</em><Eye /></button></div><div v-else class="admin-empty"><Activity /><p>Không có trận nào đang chờ.</p></div><template v-if="selectedBattle"><div class="ruling-warning"><AlertTriangle /><p>Chọn phe thắng sẽ gắn dấu <b>“Admin can thiệp”</b> vĩnh viễn trên quân báo. Chọn ngẫu nhiên dùng đầy đủ hệ số hiện tại.</p></div><div class="ruling-buttons"><button :disabled="busy" @click="resolve(selectedBattle, 'RANDOM')"><Dice5 /> Hệ thống random</button><button :disabled="busy" @click="resolve(selectedBattle, 'TAN_CONG')"><Swords /> Phe công thắng</button><button :disabled="busy" @click="resolve(selectedBattle, 'PHONG_THU')"><ShieldAlert /> Phe thủ thắng</button></div></template></article>
    </section>

    <section class="admin-grid lower"><article class="panel city-master"><header><div><span class="eyebrow">Quyền quản trị nhân sự</span><h2>Đổi tên thành và Thái thú</h2></div><UserCog /></header><label class="field"><span>Chọn thành</span><CitySearchSelect v-model="cityEdit.id" :cities="data.cities" :option-text="cityOption" @change="chooseCity" /></label><div class="admin-form-grid"><label class="field"><span>Tên thành</span><input v-model="cityEdit.ten" /></label><label class="field"><span>Tên/chức danh người cai quản</span><input v-model="cityEdit.tenThaiThu" /></label><label class="field"><span>Phồn vinh {{ cityEdit.doPhonVinh }}</span><input v-model.number="cityEdit.doPhonVinh" type="range" min="0" max="100" /></label><label class="field"><span>Trị an {{ cityEdit.triAn }}</span><input v-model.number="cityEdit.triAn" type="range" min="0" max="100" /></label><label class="field"><span>Thành phòng {{ cityEdit.phongThu }}</span><input v-model.number="cityEdit.phongThu" type="range" min="0" max="200" /></label></div><button class="button button-secondary button-full" :disabled="busy" @click="saveCity">Đồng bộ thay đổi toàn hệ thống</button></article>
      <article class="panel audit-ledger"><header><div><span class="eyebrow">Không thể che giấu</span><h2>Nhật ký can thiệp</h2></div><History /></header><div><p v-for="log in data.logs" :key="log.id"><i><Gavel /></i><span><b>{{ log.hanhDong.replaceAll('_', ' ') }}</b><small>{{ log.user.displayName }} · {{ log.doiTuong }} #{{ log.doiTuongId }} · {{ new Date(log.createdAt).toLocaleString('vi-VN') }}</small></span></p></div></article>
    </section>

    <section class="panel account-provision"><header class="section-heading"><div><span class="eyebrow">Bàn giao thành AI</span><h2>Tạo tài khoản riêng cho người chơi</h2></div><KeyRound /></header><p>Chỉ các thành chưa có Thái thú người chơi mới được bàn giao. Đăng nhập sẽ tắt AI; khi đăng xuất người chơi có thể bật AI tiếp quản để thế giới không ngừng vận hành.</p><div class="account-form"><label class="field"><span>Thành được giao</span><CitySearchSelect v-model="cityAccount.thanhId" :cities="data.cities" :option-text="cityOption" /></label><label class="field"><span>Tên Thái thú</span><input v-model="cityAccount.displayName" /></label><label class="field"><span>Email đăng nhập</span><input v-model="cityAccount.email" type="email" /></label><label class="field"><span>Mật khẩu ban đầu</span><input v-model="cityAccount.password" type="password" minlength="8" /></label><button class="button button-primary" :disabled="busy || !cityAccount.email || cityAccount.password.length < 8" @click="createCityAccount">Tạo và giao ấn</button></div><div class="city-ai-grid"><span v-for="city in data.cities" :key="city.id"><i :class="{ active: city.aiTuTri }" /><b>{{ city.ten }}</b><small>{{ city.assignments?.[0]?.user?.displayName || 'Chưa có người chơi' }}</small><button :disabled="busy" @click="toggleCityAi(city)">{{ city.aiTuTri ? 'Tắt AI' : 'Bật AI' }}</button></span></div></section>

    <section class="panel user-ledger"><header class="section-heading"><div><span class="eyebrow">Phân quyền</span><h2>Tài khoản đang tồn tại</h2></div><UserCog /></header><div><span v-for="user in data.users" :key="user.id"><i :class="user.systemRole.toLowerCase()">{{ user.systemRole }}</i><b>{{ user.displayName }}</b><small>{{ user.email }}</small><em>{{ user.isActive ? 'Đang hoạt động' : 'Đã khóa' }}</em></span></div></section>
  </div>
</template>
