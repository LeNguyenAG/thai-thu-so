<script setup>
import { computed, onMounted, reactive, ref, watch } from 'vue';
import { RouterLink } from 'vue-router';
import { AlertTriangle, ArrowRight, Coins, Crown, FileClock, Landmark, Map, RefreshCw, ScrollText, Sprout, Users } from '@lucide/vue';
import StatCard from '../components/StatCard.vue';
import StatusPill from '../components/StatusPill.vue';
import LoadingState from '../components/LoadingState.vue';
import { useAuthStore } from '../stores/auth.store.js';
import { useWorldStore } from '../stores/world.store.js';
import { apiError } from '../api/axios.js';
import { formatDate, formatMoney, formatNumber } from '../utils/format.js';

const auth = useAuthStore();
const worldStore = useWorldStore();
const taxDraft = ref(14);
const savingTax = ref(false);
const actionMessage = ref('');
const actionError = ref('');
const memorialOpen = ref(false);
const memorialForm = reactive({ tieuDe: '', noiDung: '', mucDo: 'THUONG' });

const data = computed(() => worldStore.dashboard);
const thanh = computed(() => data.value?.thanh);
const isKing = computed(() => auth.isKing);
const worldDay = computed(() => data.value?.world?.ngayHienTai || 1);
const latestEvents = computed(() => data.value?.events || []);
const recentMemorials = computed(() => (data.value?.tauChuong || []).slice(0, 4));
const projectedTaxIncome = computed(() => {
  const est = data.value?.taxEstimate;
  if (!est) {
    const fallback = Math.floor(Math.floor((thanh.value?.danSo || 0) / 100) * 10 * taxDraft.value / 100 * 2);
    return { hourly: Math.round(fallback / 24), daily: fallback };
  }
  const slope = (Number(est.hourlyAt30 || 0) - Number(est.hourlyAt10 || 0)) / 20;
  const hourly = Math.max(0, Math.round(Number(est.hourlyAt10 || 0) + slope * (taxDraft.value - 10)));
  return { hourly, daily: hourly * 24 };
});

watch(thanh, (value) => {
  if (value) taxDraft.value = Math.round(Number(value.thueSuat) * 100);
}, { immediate: true });

onMounted(() => worldStore.fetchDashboard());

async function saveTax() {
  if (!thanh.value) return;
  savingTax.value = true;
  actionError.value = '';
  try {
    const result = await worldStore.updateTax(thanh.value.id, taxDraft.value / 100);
    actionMessage.value = result.message;
  } catch (error) {
    actionError.value = apiError(error, 'Không thể ban bố mức thuế.');
  } finally {
    savingTax.value = false;
  }
}

async function sendMemorial() {
  actionError.value = '';
  try {
    const result = await worldStore.createMemorial({ ...memorialForm, thanhId: thanh.value.id });
    actionMessage.value = result.message;
    memorialForm.tieuDe = '';
    memorialForm.noiDung = '';
    memorialForm.mucDo = 'THUONG';
    memorialOpen.value = false;
  } catch (error) {
    actionError.value = apiError(error, 'Không thể gửi tấu chương.');
  }
}

async function tickWorld() {
  actionMessage.value = '';
  actionError.value = '';
  try {
    const result = await worldStore.triggerTick();
    actionMessage.value = result.message;
  } catch (error) {
    actionError.value = apiError(error, 'Không thể vận hành chu kỳ thế giới.');
  }
}
</script>

<template>
  <LoadingState v-if="worldStore.loading && !data" />
  <div v-else-if="data" class="dashboard-page">
    <section class="world-banner">
      <div>
        <span class="eyebrow">Ngày thứ {{ worldDay }} · Kiến An</span>
        <h1 v-if="thanh">{{ thanh.ten }}</h1>
        <h1 v-else>Điện nghị sự thiên hạ</h1>
        <p v-if="thanh">Tình hình thành trì được tổng hợp từ sổ hộ tịch, kho lương và dịch trạm.</p>
        <p v-else>Toàn cảnh {{ data.overview.cityCount }} thành dưới quyền triều đình.</p>
      </div>
      <div class="tick-status">
        <span class="live-dot" />
        <div><b>Thế giới đang vận hành</b><small>Chu kỳ gần nhất: {{ formatDate(data.world.lastTickAt) }}</small></div>
        <button v-if="isKing" class="button button-ghost" @click="tickWorld"><RefreshCw :size="16" /> Chạy một ngày</button>
      </div>
    </section>

    <div v-if="actionMessage" class="alert alert-success">{{ actionMessage }}</div>
    <div v-if="actionError" class="alert alert-error">{{ actionError }}</div>

    <template v-if="thanh">
      <section class="stats-grid">
        <StatCard label="Dân số" :value="formatNumber(thanh.danSo)" :note="`${formatNumber(thanh.soHo)} hộ đã kê khai`" tone="jade"><template #icon><Users /></template></StatCard>
        <StatCard label="Kho lương" :value="formatMoney(thanh.khoLuong)" note="Đơn vị thạch" tone="gold"><template #icon><Sprout /></template></StatCard>
        <StatCard label="Ngân khố bạc" :value="formatMoney(thanh.nganKho)" note="Đơn vị lượng bạc" tone="bronze"><template #icon><Coins /></template></StatCard>
        <StatCard label="Dân ý" :value="`${thanh.danY}/100`" :note="thanh.danY >= 70 ? 'Lòng dân ổn định' : thanh.danY >= 50 ? 'Cần lưu tâm' : 'Nguy cơ bất ổn'" :tone="thanh.danY >= 70 ? 'jade' : 'red'"><template #icon><Crown /></template></StatCard>
      </section>

      <section class="dashboard-grid">
        <article class="panel tax-panel">
          <header class="panel-header">
            <div><span class="eyebrow">Quốc kế dân sinh</span><h2>Điều chỉnh thuế suất</h2></div>
            <span class="tax-value">{{ taxDraft }}%</span>
          </header>
          <p>Thuế cao giúp ngân khố tăng nhanh nhưng bào mòn dân ý. Mức mới chỉ có hiệu lực từ chu kỳ tiếp theo.</p>
          <div class="tax-scale"><span>Khoan sức dân</span><span>Cân bằng</span><span>Sưu cao</span></div>
          <input v-model.number="taxDraft" class="tax-slider" type="range" min="5" max="40" step="1" aria-label="Thuế suất" />
          <div class="tax-impact">
            <div><span>Dự thu kinh tế (mỗi giờ / 1 năm)</span><b>+{{ formatNumber(projectedTaxIncome.hourly) }} bạc/giờ · +{{ formatNumber(projectedTaxIncome.daily) }} bạc/24h</b></div>
            <div><span>Ảnh hưởng dân ý</span><b :class="taxDraft > 25 ? 'text-danger' : 'text-success'">{{ taxDraft > 25 ? '−2 điểm/ngày' : taxDraft < 10 ? '+1 điểm/ngày' : 'Ổn định' }}</b></div>
          </div>
          <button class="button button-primary" :disabled="savingTax || taxDraft === Math.round(Number(thanh.thueSuat) * 100)" @click="saveTax">
            {{ savingTax ? 'Đang đóng ấn...' : 'Ban bố mức thuế' }}
          </button>
        </article>

        <article class="panel memorial-panel">
          <header class="panel-header">
            <div><span class="eyebrow">Dịch trạm triều đình</span><h2>Tấu chương gần đây</h2></div>
            <button class="button button-secondary" @click="memorialOpen = !memorialOpen"><ScrollText :size="17" /> Dâng tấu</button>
          </header>

          <form v-if="memorialOpen" class="memorial-form" @submit.prevent="sendMemorial">
            <label class="field"><span>Tiêu đề</span><input v-model.trim="memorialForm.tieuDe" minlength="4" maxlength="180" required placeholder="Việc cần trình lên triều đình" /></label>
            <label class="field"><span>Nội dung</span><textarea v-model.trim="memorialForm.noiDung" minlength="20" maxlength="5000" required rows="4" placeholder="Trình bày tình hình, căn cứ và thỉnh cầu..." /></label>
            <div class="form-row">
              <label class="field"><span>Mức độ</span><select v-model="memorialForm.mucDo"><option value="THUONG">Thường</option><option value="QUAN_TRONG">Quan trọng</option><option value="KHAN_CAP">Khẩn cấp</option></select></label>
              <button class="button button-primary">Đóng ấn và gửi</button>
            </div>
            <p class="institutional-note"><FileClock :size="16" /> Khẩn cấp chỉ rút ngắn đường đi, không làm tấu chương được xử lý tức thì.</p>
          </form>

          <div v-if="recentMemorials.length" class="memorial-list compact">
            <div v-for="item in recentMemorials" :key="item.id" class="memorial-item">
              <div class="memorial-mark"><ScrollText :size="18" /></div>
              <div><b>{{ item.tieuDe }}</b><small>{{ formatDate(item.submittedAt) }} · {{ item.mucDo.replace('_', ' ').toLowerCase() }}</small></div>
              <StatusPill :value="item.trangThai" />
            </div>
          </div>
          <div v-else class="empty-state"><ScrollText :size="30" /><p>Chưa có tấu chương nào được gửi.</p></div>
          <RouterLink class="text-link" to="/tau-chuong">Xem toàn bộ tấu chương <ArrowRight :size="16" /></RouterLink>
        </article>
      </section>
    </template>

    <section v-else class="stats-grid king-stats">
      <StatCard label="Thành trì" :value="data.overview.cityCount" note="Trong bản đồ quản lý" tone="gold"><template #icon><Landmark /></template></StatCard>
      <StatCard label="Dân số thiên hạ" :value="formatNumber(data.overview.population)" note="Theo sổ kê khai địa phương" tone="jade"><template #icon><Users /></template></StatCard>
      <StatCard label="Khu vực bất ổn" :value="data.overview.warningCount" note="Cảnh báo hoặc chiến sự" tone="red"><template #icon><AlertTriangle /></template></StatCard>
      <StatCard label="Tấu đang chờ" :value="data.overview.pendingMemorials" note="Sẽ được tick xử lý" tone="bronze"><template #icon><FileClock /></template></StatCard>
    </section>

    <section class="dashboard-grid lower-grid">
      <article class="panel events-panel">
        <header class="panel-header">
          <div><span class="eyebrow">Bản tin tình hình</span><h2>Chuyển động mới nhất</h2></div>
          <span class="panel-count">{{ latestEvents.length }} tin</span>
        </header>
        <div class="event-timeline">
          <div v-for="event in latestEvents" :key="event.id" class="event-item" :class="`event-${event.mucDo}`">
            <span class="timeline-dot" />
            <div><div class="event-heading"><b>{{ event.tieuDe }}</b><small>Ngày {{ event.ngayTheGioi }}</small></div><p>{{ event.noiDung }}</p><span v-if="event.thanh">{{ event.thanh.ten }} · {{ formatDate(event.createdAt) }}</span></div>
          </div>
        </div>
      </article>

      <article class="panel map-teaser">
        <div class="map-glow" />
        <Map :size="34" />
        <span class="eyebrow">Thiên hạ đồ</span>
        <h2>Xem thế cục bằng lớp dữ liệu</h2>
        <p>Đổi giữa địa hình và an ninh để nhận ra nơi nào đang thịnh vượng, nơi nào sắp nổi biến.</p>
        <div class="map-legend-preview"><span><i class="dot-green" /> Hòa bình</span><span><i class="dot-amber" /> Cảnh báo</span><span><i class="dot-red" /> Chiến sự</span></div>
        <RouterLink class="button button-primary" to="/ban-do">Mở bản đồ thiên hạ <ArrowRight :size="17" /></RouterLink>
      </article>
    </section>
  </div>
</template>
