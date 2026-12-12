<script setup>
import { computed, onBeforeUnmount, onMounted, reactive, ref } from 'vue';
import {
  Activity,
  AlertTriangle,
  Clock3,
  Crown,
  Dice5,
  Eye,
  FastForward,
  Gavel,
  Globe,
  History,
  KeyRound,
  Search,
  ShieldAlert,
  SlidersHorizontal,
  Swords,
  Trash2,
  UserCog,
} from '@lucide/vue';
import LoadingState from '../components/LoadingState.vue';
import CitySearchSelect from '../components/CitySearchSelect.vue';
import api from '../api/axios.js';
import { useAuthStore } from '../stores/auth.store.js';
import { useMilitaryStore } from '../stores/military.store.js';
import { formationCatalog } from '../data/militaryCatalog.js';
import { formatNumber } from '../utils/format.js';

const auth = useAuthStore();
const military = useMilitaryStore();
const message = ref('');
const busy = ref(false);
const selectedBattle = ref(null);
const timeSkipResult = ref(null);
const skipProgress = ref(0);
const citySearchQuery = ref('');
const userSearchQuery = ref('');
let skipPollTimer = null;

const battle = reactive({
  thanhTanCongId: null,
  thanhPhongThuId: null,
  lyDo: 'Quản trò dựng biến cố tranh chấp địa giới và tuyến tiếp vận.',
  tranDiaTanCong: 'CAN_THAN',
  tranDiaPhongThu: 'CO_THU',
});
const cityEdit = reactive({ id: null, ten: '', tenThaiThu: '', doPhonVinh: 55, triAn: 70, phongThu: 100 });
const timeSkip = reactive({ hours: 3 });
const cityAccount = reactive({ thanhId: null, displayName: '', email: '', password: '' });

const data = computed(() => military.admin);
const pending = computed(() => data.value?.battles?.filter((row) => row.trangThai !== 'DA_KET_THUC') || []);
const allBattles = computed(() => data.value?.battles || []);
const onlineRooms = computed(() => data.value?.onlineRooms || []);

function normText(s) {
  return String(s || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd');
}

const filteredCities = computed(() => {
  const list = data.value?.cities || [];
  const q = normText(citySearchQuery.value.trim());
  if (!q) return list;
  return list.filter((c) => {
    const gov = c.assignments?.[0]?.user;
    const hay = normText(`${c.ten} ${c.chau || ''} ${c.tenThaiThu || ''} ${gov?.displayName || ''} ${gov?.email || ''}`);
    return hay.includes(q);
  });
});

const filteredUsers = computed(() => {
  const list = data.value?.users || [];
  const q = normText(userSearchQuery.value.trim());
  if (!q) return list;
  return list.filter((u) => {
    const cities = (u.assignments || []).map((a) => `${a.thanh?.ten || ''} ${a.thanh?.chau || ''}`).join(' ');
    const hay = normText(`${u.displayName} ${u.email} ${u.systemRole} ${cities}`);
    return hay.includes(q);
  });
});

async function run(action) {
  busy.value = true;
  message.value = '';
  military.error = '';
  try {
    const result = await action();
    message.value = result?.message || 'Đã thực hiện thành công.';
  } finally {
    busy.value = false;
  }
}

function chooseCity(id) {
  const city = data.value?.cities?.find((row) => row.id === Number(id));
  if (city) {
    Object.assign(cityEdit, {
      id: city.id,
      ten: city.ten,
      tenThaiThu: city.tenThaiThu || '',
      doPhonVinh: city.doPhonVinh,
      triAn: city.triAn,
      phongThu: city.phongThu,
    });
  }
}

function cityOption(city) {
  const gov = city.assignments?.[0]?.user;
  return `${city.ten} (${city.chau || ''}) · ${gov ? `${gov.displayName} (${gov.email})` : (city.tenThaiThu || (city.aiTuTri ? 'AI cai trị' : 'Chưa giao'))}`;
}

async function createBattle() { await run(() => military.adminAct('/admin/battles', battle)); }
async function resolve(id, winner) { await run(() => military.adminAct(`/admin/battles/${id}/resolve`, { winner })); selectedBattle.value = null; }

async function deleteWorldBattle(row) {
  if (!window.confirm(`Xóa vĩnh viễn trận "${row.ten}" (#${row.id}) khỏi danh sách chiến sự?`)) return;
  await run(async () => {
    const { data: res } = await api.delete(`/admin/battles/${row.id}`);
    await military.fetchAdmin();
    if (selectedBattle.value === row.id) selectedBattle.value = null;
    return res;
  });
}

async function deleteOnlineRoom(room) {
  if (!window.confirm(`Đóng và xóa phòng Online #${room.id} (${room.title})? Tất cả người chơi & khán giả trong phòng sẽ được đưa về sảnh.`)) return;
  await run(async () => {
    await api.delete(`/multiplayer/rooms/${room.id}`);
    await military.fetchAdmin();
    return { message: `Đã xóa phòng Online #${room.id} thành công!` };
  });
}

async function saveCity() {
  await run(() => military.adminAct(`/admin/cities/${cityEdit.id}`, {
    ten: cityEdit.ten,
    tenThaiThu: cityEdit.tenThaiThu,
    doPhonVinh: cityEdit.doPhonVinh,
    triAn: cityEdit.triAn,
    phongThu: cityEdit.phongThu,
  }, 'patch'));
}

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
    } catch { /* ignore */ }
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

async function createCityAccount() {
  await run(() => military.adminAct('/admin/city-accounts', cityAccount));
  cityAccount.password = '';
}

async function toggleCityAi(city) {
  await run(() => military.adminAct(`/admin/cities/${city.id}/ai`, { aiTuTri: !city.aiTuTri }, 'patch'));
}

onMounted(async () => {
  if (!auth.isAdmin) return;
  await military.fetchAdmin();
  battle.thanhTanCongId = data.value?.cities?.[0]?.id;
  battle.thanhPhongThuId = data.value?.cities?.[1]?.id;
  cityAccount.thanhId = data.value?.cities?.find((city) => !city.assignments?.length)?.id || data.value?.cities?.[0]?.id;
  chooseCity(data.value?.cities?.[0]?.id);
});
onBeforeUnmount(stopSkipPolling);
</script>

<template>
  <div v-if="!auth.isAdmin" class="panel admin-denied"><ShieldAlert /><h1>Chỉ dành cho Quản trò</h1><p>Thiên tử quản quốc chính; Admin vận hành hệ thống và mọi can thiệp đều bị lưu vết.</p></div>
  <LoadingState v-else-if="military.loading && !data" />
  <div v-else-if="data" class="admin-page">
    <section class="admin-hero">
      <div>
        <span class="eyebrow">Vai trò hệ thống độc lập</span>
        <h1>Bàn Quản Trò</h1>
        <p>Dựng biến cố, phán xử hoặc xóa trận, xóa phòng Online kẹt, tra cứu nhanh tên thành &amp; tài khoản Thái thú và cân chỉnh thế giới.</p>
      </div>
      <div class="admin-seal"><Gavel /><span>ADMIN</span><small>{{ auth.user.displayName }}</small></div>
    </section>

    <div v-if="message" class="alert alert-success">{{ message }}</div>
    <div v-if="military.error" class="alert alert-error">{{ military.error }}</div>

    <section class="admin-stats">
      <article class="panel"><Swords /><span><b>{{ pending.length }}</b><small>trận chờ phán xử</small></span></article>
      <article class="panel"><Globe /><span><b>{{ onlineRooms.length }}</b><small>phòng Online đang mở</small></span></article>
      <article class="panel"><Crown /><span><b>{{ data.cities.length }}</b><small>thành trong thiên hạ</small></span></article>
      <article class="panel"><UserCog /><span><b>{{ data.users.length }}</b><small>tài khoản hệ thống</small></span></article>
    </section>

    <!-- QUẢN LÝ & XÓA PHÒNG MINI-GAME ONLINE -->
    <section class="panel admin-online-rooms">
      <header class="section-heading">
        <div>
          <span class="eyebrow">Quản lý trận đấu trực tuyến</span>
          <h2>🌐 Phòng Mini-Game Online Đang Mở ({{ onlineRooms.length }})</h2>
        </div>
        <button class="button button-secondary" :disabled="busy" @click="military.fetchAdmin()">Làm mới</button>
      </header>
      <div v-if="onlineRooms.length" class="online-room-list">
        <article v-for="r in onlineRooms" :key="r.id" class="online-room-row">
          <div>
            <b>{{ r.gameMeta?.icon }} #{{ r.id }} · {{ r.title }}</b>
            <small>
              Trạng thái: <b>{{ r.status === 'PLAYING' ? '🔥 Đang đánh' : '⏳ Chờ' }}</b> · Chủ phòng: {{ r.hostName }} ·
              {{ r.slots.filter((s) => s.kind === 'HUMAN').length }} người / {{ r.maxSlots }} vùng · {{ r.spectatorCount || 0 }} khán giả
            </small>
          </div>
          <button class="button button-danger" :disabled="busy" @click="deleteOnlineRoom(r)">
            <Trash2 :size="14" /> Xóa phòng
          </button>
        </article>
      </div>
      <p v-else class="muted">Hiện không có phòng Mini-Game Online nào đang mở.</p>
    </section>

    <section class="panel time-console">
      <header><div><span class="eyebrow">Đồng hồ thế giới</span><h2>Tua nhanh có quyết toán</h2></div><Clock3 /></header>
      <p>Một năm game bằng 24 giờ thực tế; mỗi mùa kéo dài 6 giờ. Khi tua, sản xuất, khí hậu, quân nhu, thuế, hành quân, vận chuyển, chiến trường, tấu chương, tước vị và khảo công quan chức đều đi tới cùng một mốc.</p>
      <div class="time-presets">
        <button v-for="hours in [1,3,6,12,24,72,168]" :key="hours" :class="{ active: timeSkip.hours === hours }" @click="timeSkip.hours = hours">{{ hours < 24 ? `${hours} giờ` : `${hours / 24} năm game` }}</button>
      </div>
      <div class="time-command">
        <label class="field"><span>Số giờ cần tua (tối đa 168)</span><input v-model.number="timeSkip.hours" type="number" min="1" max="168" /></label>
        <button class="button button-primary" :disabled="busy || data.world?.timeSkipRunning || timeSkip.hours < 1 || timeSkip.hours > 168" @click="fastForwardTime"><FastForward /> Tua toàn bộ {{ timeSkip.hours }} giờ</button>
        <span>
          <b>Mùa {{ data.world?.muaKinhTe }} · năm {{ data.world?.namKinhTe }}</b>
          <small v-if="busy || data.world?.timeSkipRunning">Đang xử lý {{ Math.max(skipProgress, data.world?.timeSkipProgress || 0) }}% — khóa lỗi sẽ tự phục hồi</small>
          <small v-else>Đã tua tổng cộng {{ formatNumber(data.world?.totalSkippedHours || 0) }} giờ</small>
          <small v-if="data.world?.timeSkipError" class="danger-text">Lần tua trước: {{ data.world.timeSkipError }}</small>
        </span>
      </div>
      <div v-if="timeSkipResult" class="time-skip-summary">
        <b>Kết quả {{ timeSkipResult.gameYears }} năm game</b>
        <span>Đã khảo công {{ formatNumber(timeSkipResult.courtReviews || 0) }} lượt · đổi {{ formatNumber(timeSkipResult.courtChanges?.length || 0) }} chức · sắc phong {{ formatNumber(timeSkipResult.titlesAwarded?.length || 0) }} tước.</span>
      </div>
    </section>

    <section class="admin-grid">
      <article class="panel admin-battle-maker">
        <header><div><span class="eyebrow">Dựng chiến trường</span><h2>Hai phe và điều kiện ban đầu</h2></div><SlidersHorizontal /></header>
        <div class="versus-select">
          <label class="field"><span>Phe công</span><CitySearchSelect v-model="battle.thanhTanCongId" :cities="data.cities" :option-text="cityOption" /></label>
          <b>VS</b>
          <label class="field"><span>Phe thủ</span><CitySearchSelect v-model="battle.thanhPhongThuId" :cities="data.cities" :option-text="cityOption" /></label>
        </div>
        <label class="field"><span>Lý do / biến cố</span><textarea v-model="battle.lyDo" rows="3" /></label>
        <div class="admin-form-grid">
          <label class="field"><span>Thời tiết</span><input value="Hệ thống tự tính theo vùng, mùa và giờ" disabled /></label>
          <label class="field"><span>Trận địa công</span><select v-model="battle.tranDiaTanCong"><option v-for="(name, type) in formationCatalog" :key="type" :value="type">{{ name }}</option></select></label>
          <label class="field"><span>Trận địa thủ</span><select v-model="battle.tranDiaPhongThu"><option v-for="(name, type) in formationCatalog" :key="type" :value="type">{{ name }}</option></select></label>
        </div>
        <button class="button button-primary button-full" :disabled="busy || battle.thanhTanCongId === battle.thanhPhongThuId" @click="createBattle"><Swords /> Dựng trận, chưa chọn bên thắng</button>
      </article>

      <!-- PHÁN XỬ HOẶC XÓA TRẬN ĐÁNH -->
      <article class="panel adjudication">
        <header><div><span class="eyebrow">Phán xử &amp; Xóa trận</span><h2>Trận đánh trong hệ thống ({{ allBattles.length }})</h2></div><Gavel /></header>
        <div v-if="allBattles.length" class="pending-battles">
          <div v-for="row in allBattles.slice(0, 20)" :key="row.id" class="battle-admin-row" :class="{ active: selectedBattle === row.id }">
            <button class="battle-pick-btn" @click="row.trangThai !== 'DA_KET_THUC' && (selectedBattle = row.id)">
              <span>
                <b>{{ row.ten }}</b>
                <small>{{ row.trangThai === 'DA_KET_THUC' ? `✅ Đã kết thúc (${row.pheThang || ''})` : `⏳ Đang chờ (${row.tiLeTanCong}%)` }} · {{ row.lyDo }}</small>
              </span>
              <Eye v-if="row.trangThai !== 'DA_KET_THUC'" :size="15" />
            </button>
            <button class="del-icon-btn" title="Xóa trận này" :disabled="busy" @click="deleteWorldBattle(row)">
              <Trash2 :size="14" /> Xóa
            </button>
          </div>
        </div>
        <div v-else class="admin-empty"><Activity /><p>Không có trận nào.</p></div>

        <template v-if="selectedBattle">
          <div class="ruling-warning"><AlertTriangle /><p>Chọn phe thắng sẽ gắn dấu <b>“Admin can thiệp”</b> vĩnh viễn trên quân báo.</p></div>
          <div class="ruling-buttons">
            <button :disabled="busy" @click="resolve(selectedBattle, 'RANDOM')"><Dice5 /> Hệ thống random</button>
            <button :disabled="busy" @click="resolve(selectedBattle, 'TAN_CONG')"><Swords /> Phe công thắng</button>
            <button :disabled="busy" @click="resolve(selectedBattle, 'PHONG_THU')"><ShieldAlert /> Phe thủ thắng</button>
          </div>
        </template>
      </article>
    </section>

    <section class="admin-grid lower">
      <article class="panel city-master">
        <header><div><span class="eyebrow">Quyền quản trị nhân sự</span><h2>Đổi tên thành và Thái thú</h2></div><UserCog /></header>
        <label class="field"><span>Chọn thành</span><CitySearchSelect v-model="cityEdit.id" :cities="data.cities" :option-text="cityOption" @change="chooseCity" /></label>
        <div class="admin-form-grid">
          <label class="field"><span>Tên thành</span><input v-model="cityEdit.ten" /></label>
          <label class="field"><span>Tên/chức danh người cai quản</span><input v-model="cityEdit.tenThaiThu" /></label>
          <label class="field"><span>Phồn vinh {{ cityEdit.doPhonVinh }}</span><input v-model.number="cityEdit.doPhonVinh" type="range" min="0" max="100" /></label>
          <label class="field"><span>Trị an {{ cityEdit.triAn }}</span><input v-model.number="cityEdit.triAn" type="range" min="0" max="100" /></label>
          <label class="field"><span>Thành phòng {{ cityEdit.phongThu }}</span><input v-model.number="cityEdit.phongThu" type="range" min="0" max="200" /></label>
        </div>
        <button class="button button-secondary button-full" :disabled="busy" @click="saveCity">Đồng bộ thay đổi toàn hệ thống</button>
      </article>

      <article class="panel audit-ledger">
        <header><div><span class="eyebrow">Không thể che giấu</span><h2>Nhật ký can thiệp</h2></div><History /></header>
        <div>
          <p v-for="log in data.logs" :key="log.id"><i><Gavel /></i><span><b>{{ log.hanhDong.replaceAll('_', ' ') }}</b><small>{{ log.user.displayName }} · {{ log.doiTuong }} #{{ log.doiTuongId }} · {{ new Date(log.createdAt).toLocaleString('vi-VN') }}</small></span></p>
        </div>
      </article>
    </section>

    <!-- TÌM NHANH THÀNH TRÌ & TÀI KHOẢN + BÀN GIAO THÀNH AI -->
    <section class="panel account-provision">
      <header class="section-heading">
        <div>
          <span class="eyebrow">Bàn giao thành AI · Tra cứu 156 thành trì</span>
          <h2>🔍 Tạo tài khoản riêng cho người chơi · Tìm Tên Thành &amp; Tài Khoản</h2>
        </div>
        <KeyRound />
      </header>

      <div class="account-form">
        <label class="field"><span>Thành được giao</span><CitySearchSelect v-model="cityAccount.thanhId" :cities="data.cities" :option-text="cityOption" /></label>
        <label class="field"><span>Tên Thái thú</span><input v-model="cityAccount.displayName" /></label>
        <label class="field"><span>Email đăng nhập</span><input v-model="cityAccount.email" type="email" /></label>
        <label class="field"><span>Mật khẩu ban đầu</span><input v-model="cityAccount.password" type="password" minlength="8" /></label>
        <button class="button button-primary" :disabled="busy || !cityAccount.email || cityAccount.password.length < 8" @click="createCityAccount">Tạo và giao ấn</button>
      </div>

      <!-- Ô TÌM KIẾM THÀNH TRÌ + TÀI KHOẢN -->
      <div class="admin-search-bar">
        <Search :size="16" />
        <input
          v-model="citySearchQuery"
          placeholder="Gõ tên thành (VD: Thành Đô, Lạc Dương), tên vùng (ICH_CHAU, KHUONG), tên Thái thú hoặc email tài khoản..."
        />
        <span class="search-count">Hiển thị <b>{{ filteredCities.length }}</b> / {{ data.cities.length }} thành</span>
      </div>

      <div class="city-account-table-wrap">
        <table class="city-account-table">
          <thead>
            <tr>
              <th>Tên Thành</th>
              <th>Vùng / Châu</th>
              <th>Thái Thú / Cai Quản</th>
              <th>Tài Khoản Người Dùng</th>
              <th>Chế Độ</th>
              <th>Thao Tác</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="city in filteredCities" :key="city.id">
              <td><b>{{ city.ten }}</b></td>
              <td><span class="region-tag">{{ city.chau || '—' }}</span></td>
              <td>{{ city.tenThaiThu || '—' }}</td>
              <td>
                <template v-if="city.assignments?.length">
                  <div v-for="a in city.assignments" :key="a.user?.id || a.id" class="user-cell">
                    <b>{{ a.user?.displayName }}</b>
                    <small>{{ a.user?.email }}</small>
                  </div>
                </template>
                <span v-else class="muted">Chưa có tài khoản</span>
              </td>
              <td>
                <span class="ai-pill" :class="{ on: city.aiTuTri }">{{ city.aiTuTri ? '🤖 AI tự trị' : '👤 Người chơi' }}</span>
              </td>
              <td class="row-actions">
                <button class="mini-btn" @click="chooseCity(city.id)">✏️ Sửa</button>
                <button class="mini-btn" :disabled="busy" @click="toggleCityAi(city)">{{ city.aiTuTri ? 'Tắt AI' : 'Bật AI' }}</button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>

    <!-- DANH SÁCH TÀI KHOẢN KÈM THÀNH ĐANG CAI QUẢN -->
    <section class="panel user-ledger">
      <header class="section-heading">
        <div><span class="eyebrow">Phân quyền &amp; Thành trì</span><h2>Tài khoản đang tồn tại ({{ filteredUsers.length }}/{{ data.users.length }})</h2></div>
        <UserCog />
      </header>
      <div class="admin-search-bar">
        <Search :size="16" />
        <input v-model="userSearchQuery" placeholder="Tìm theo tên tài khoản, email, vai trò hoặc tên thành đang giữ..." />
      </div>
      <div>
        <span v-for="user in filteredUsers" :key="user.id">
          <i :class="user.systemRole.toLowerCase()">{{ user.systemRole }}</i>
          <b>{{ user.displayName }}</b>
          <small>{{ user.email }}</small>
          <small class="user-cities">
            🏰 {{ user.assignments?.length ? user.assignments.map((a) => `${a.thanh?.ten} (${a.thanh?.chau})`).join(', ') : 'Trung Ương / Chưa gắn thành' }}
          </small>
          <em>{{ user.isActive ? 'Đang hoạt động' : 'Đã khóa' }}</em>
        </span>
      </div>
    </section>
  </div>
</template>

<style scoped>
.admin-online-rooms{display:grid;gap:12px}
.online-room-list{display:grid;gap:8px}
.online-room-row{display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;padding:10px 12px;border-radius:10px;background:#17130e;border:1px solid #4c402d}
.online-room-row b{display:block;color:#f6e3b8;font-size:.88rem}
.online-room-row small{color:#bfb094;font-size:.76rem}
.button-danger{background:#5c1e1a;border:1px solid #d45b4f;color:#ffe2dd;display:inline-flex;align-items:center;gap:6px;padding:7px 12px;border-radius:8px;cursor:pointer;font-weight:700}
.button-danger:hover{background:#78241f}

.battle-admin-row{display:flex;align-items:center;gap:8px;padding:6px 8px;border-radius:9px;background:#17130e;border:1px solid #453a28}
.battle-admin-row.active{border-color:#ebbf57;background:#2b2111}
.battle-pick-btn{flex:1;display:flex;justify-content:space-between;align-items:center;gap:8px;text-align:left;background:transparent;border:none;color:inherit;cursor:pointer;padding:4px}
.battle-pick-btn b{display:block;color:#f5e2b8;font-size:.84rem}
.battle-pick-btn small{color:#b6a88f;font-size:.74rem}
.del-icon-btn{display:inline-flex;align-items:center;gap:4px;padding:6px 10px;border-radius:7px;border:1px solid #8f3d35;background:#3a1714;color:#ffb4a8;font-size:.74rem;font-weight:700;cursor:pointer}
.del-icon-btn:hover{background:#58201b}

.admin-search-bar{display:flex;align-items:center;gap:8px;padding:8px 12px;border-radius:10px;background:#14110c;border:1px solid #594b34;margin:8px 0}
.admin-search-bar input{flex:1;background:transparent;border:none;color:#f6e6c2;outline:none;font-size:.88rem}
.search-count{color:#bfb094;font-size:.76rem;white-space:nowrap}

.city-account-table-wrap{max-height:420px;overflow:auto;border-radius:10px;border:1px solid #453a28}
.city-account-table{width:100%;border-collapse:collapse;font-size:.8rem}
.city-account-table th{position:sticky;top:0;background:#1e1810;color:#f3d896;text-align:left;padding:9px 10px;border-bottom:1px solid #594b34;z-index:2}
.city-account-table td{padding:8px 10px;border-bottom:1px solid #2e261b;color:#e6d8bc;vertical-align:middle}
.city-account-table tr:hover td{background:#1b1610}
.region-tag{padding:2px 7px;border-radius:6px;background:#261f15;border:1px solid #574934;color:#efd59a;font-size:.72rem;font-weight:700}
.user-cell b{display:block;color:#9df5bd;font-size:.8rem}
.user-cell small{color:#b9ab90;font-size:.72rem}
.ai-pill{padding:2px 8px;border-radius:999px;font-size:.72rem;font-weight:700;background:#173524;color:#9df5bd;border:1px solid #46a870}
.ai-pill.on{background:#1c293a;color:#9fd4ff;border-color:#4b84b8}
.row-actions{display:flex;gap:5px;flex-wrap:wrap}
.mini-btn{padding:4px 8px;border-radius:6px;border:1px solid #5d4f38;background:#231c13;color:#f0ddb6;font-size:.73rem;font-weight:700;cursor:pointer}
.mini-btn:hover{border-color:#ebbf57}
.user-cities{color:#f2d282 !important;font-weight:600}
</style>
