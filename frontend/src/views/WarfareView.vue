<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { Castle, Flag, History, Search, Shield, Skull, Swords, Trophy } from '@lucide/vue';
import { useWarStore } from '../stores/war.store.js';
import { formatNumber } from '../utils/format.js';
import { cancelDeferred, deferTask } from '../utils/defer.js';
import { canRunBackgroundWork } from '../utils/activityManager.js';

const war = useWarStore();
const tab = ref('ACTIVE');
const search = ref('');
const resultFilter = ref('ALL');
let refreshTimer; let controlTask;

const report = computed(() => war.report || { overview: {}, active: [], completed: [], ownershipHistory: [], cityControl: [] });
const normalizedSearch = computed(() => search.value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim());
function matches(...values) { return !normalizedSearch.value || values.join(' ').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().includes(normalizedSearch.value); }
const activeBattles = computed(() => report.value.active.filter((row) => matches(row.ten, row.thanhTanCong?.ten, row.thanhPhongThu?.ten, row.lyDo)));
const completedBattles = computed(() => report.value.completed.filter((row) => (
  (resultFilter.value === 'ALL' || row.ketQua === resultFilter.value)
  && matches(row.ten, row.pheThang, row.thanhTanCong?.ten, row.thanhPhongThu?.ten, row.lyDo)
)));
const controlledCities = computed(() => report.value.cityControl.filter((city) => matches(city.ten, city.tenThaiThu, city.phe?.ten, city.regionName, city.homelandName)));
const ownershipHistory = computed(() => report.value.ownershipHistory.filter((row) => matches(row.tieuDe, row.noiDung, row.thanh?.ten)));
const tabs = [
  ['ACTIVE', 'Đang giao chiến'], ['RESULTS', 'Thắng – thua'], ['CONTROL', 'Quyền kiểm soát'], ['HISTORY', 'Lịch sử đổi chủ'],
];
const weatherLabels = { QUANG_DANG: 'Quang đãng', MUA_LON: 'Mưa lớn', SUONG_MU: 'Sương mù', GIO_MANH: 'Gió mạnh', BAO_TUYET: 'Bão tuyết', NANG_GAT: 'Nắng gắt' };
const stageLabels = { HANH_QUAN: 'Đang hành quân', VAY_HAM: 'Đang vây hãm', DAN_QUAN: 'Đã dàn quân', CHUAN_BI: 'Chuẩn bị', DA_KET_THUC: 'Đã kết thúc' };
function dateTime(value) { return value ? new Intl.DateTimeFormat('vi-VN', { dateStyle: 'short', timeStyle: 'short' }).format(new Date(value)) : 'Chưa xác định'; }
function ownerName(city) { return city?.phe?.ten || 'Độc lập / chưa dựng cờ'; }
function ownerColor(city) { return city?.phe?.mauChinh || city?.mauDanhDau || '#88745b'; }
function winnerText(battle) { return battle.ketQua === 'TAN_CONG' ? `${battle.thanhTanCong?.ten} thắng công thành` : `${battle.thanhPhongThu?.ten} giữ được thành`; }

onMounted(async () => {
  await war.fetch();
  controlTask = deferTask(() => war.fetchControl().catch(() => {}), 1200);
  refreshTimer = window.setInterval(() => { if (canRunBackgroundWork()) war.fetch(); }, 60_000);
});
watch(tab, (value) => { if (['CONTROL', 'HISTORY'].includes(value)) war.fetchControl().catch(() => {}); });
onBeforeUnmount(() => { window.clearInterval(refreshTimer); cancelDeferred(controlTask); });
</script>

<template>
  <div class="war-info-page">
    <section class="war-info-hero">
      <div class="war-info-seal"><Swords :size="31" /><span>戰報</span></div>
      <div><span class="eyebrow">Hệ thống quân báo toàn thiên hạ</span><h1>Thông tin chiến sự</h1><p>Trận đánh, thắng thua, tổn thất và quyền kiểm soát thành được tổng hợp trực tiếp từ dữ liệu thế giới.</p></div>
      <div class="war-update"><span>Cập nhật hệ thống</span><b>{{ dateTime(report.generatedAt) }}</b><small>Tự làm mới mỗi 60 giây</small></div>
    </section>

    <div v-if="war.error" class="alert alert-error">{{ war.error }}</div>
    <div v-if="war.loading && !war.report" class="panel war-report-loading"><span class="spinner" /> Đang tập hợp quân báo...</div>

    <template v-else>
      <section class="war-overview-grid">
        <article><Swords /><span><small>Đang diễn ra</small><b>{{ formatNumber(report.overview.active || 0) }}</b></span></article>
        <article><Trophy /><span><small>Phe công thắng</small><b>{{ formatNumber(report.overview.attackerWins || 0) }}</b></span></article>
        <article><Shield /><span><small>Phe thủ thắng</small><b>{{ formatNumber(report.overview.defenderWins || 0) }}</b></span></article>
        <article><Skull /><span><small>Tổng tổn thất</small><b>{{ formatNumber(report.overview.totalLosses || 0) }}</b></span></article>
        <article><Flag /><span><small>Thành từng đổi chủ</small><b>{{ formatNumber(report.overview.occupiedCities || 0) }}</b></span></article>
      </section>

      <section class="war-report-toolbar panel">
        <div class="war-report-tabs"><button v-for="item in tabs" :key="item[0]" :class="{ active: tab === item[0] }" @click="tab = item[0]">{{ item[1] }}</button></div>
        <label class="war-report-search"><Search :size="15" /><input v-model="search" placeholder="Tìm thành, phe, Thái thú..." /></label>
        <select v-if="tab === 'RESULTS'" v-model="resultFilter"><option value="ALL">Mọi kết quả</option><option value="TAN_CONG">Phe công thắng</option><option value="PHONG_THU">Phe thủ thắng</option></select>
      </section>

      <section v-if="tab === 'ACTIVE'" class="active-war-grid">
        <article v-for="battle in activeBattles" :key="battle.id" class="panel active-war-card">
          <header><span class="war-live-fire">🔥</span><div><small>{{ stageLabels[battle.giaiDoan] || battle.giaiDoan }}</small><b>{{ battle.ten }}</b></div><em>{{ Math.round(battle.tiLeTanCong) }}% công</em></header>
          <div class="war-sides"><div :style="{ '--side-color': ownerColor(battle.thanhTanCong) }"><span>{{ battle.thanhTanCong?.phe?.bieuTuong || '⚔' }} Phe công</span><b>{{ battle.thanhTanCong?.ten }}</b><small>{{ ownerName(battle.thanhTanCong) }} · {{ formatNumber(battle.forces.attacker) }} quân</small></div><strong>VS</strong><div :style="{ '--side-color': ownerColor(battle.thanhPhongThu) }"><span>{{ battle.thanhPhongThu?.phe?.bieuTuong || '盾' }} Phe thủ</span><b>{{ battle.thanhPhongThu?.ten }}</b><small>{{ ownerName(battle.thanhPhongThu) }} · {{ formatNumber(battle.forces.defender) }} quân</small></div></div>
          <div class="war-odds-static"><i :style="{ width: `${battle.tiLeTanCong}%` }" /><span>{{ Math.round(battle.diemTanCong) }} điểm</span><span>{{ Math.round(battle.diemPhongThu) }} điểm</span></div>
          <p>{{ battle.lyDo }}</p><footer><span>{{ weatherLabels[battle.thoiTiet] || battle.thoiTiet }} · {{ battle.diaHinh }}</span><b>Giao chiến: {{ dateTime(battle.congKichAt) }}</b></footer>
        </article>
        <div v-if="!activeBattles.length" class="panel war-empty"><Shield :size="38" /><b>Thiên hạ tạm yên</b><span>Không có trận đang diễn ra phù hợp bộ lọc.</span></div>
      </section>

      <section v-else-if="tab === 'RESULTS'" class="battle-result-list panel">
        <article v-for="battle in completedBattles" :key="battle.id">
          <div class="result-mark" :class="battle.ketQua.toLowerCase()"><Trophy :size="18" /></div>
          <div class="result-main"><span>{{ winnerText(battle) }}</span><h2>{{ battle.ten }}</h2><p>{{ battle.baoCao?.reason || battle.lyDo }}</p><small>{{ dateTime(battle.ketThucAt) }} · {{ weatherLabels[battle.thoiTiet] || battle.thoiTiet }} · {{ battle.nguoiPhanXu || 'Hệ thống' }}</small></div>
          <div class="result-losses"><span>Phe công mất <b>{{ formatNumber(battle.losses.attacker) }}</b></span><span>Phe thủ mất <b>{{ formatNumber(battle.losses.defender) }}</b></span><small>{{ battle.adminCanThiep ? 'Có quản trò can thiệp' : 'Hệ thống tự phân xử' }}</small></div>
        </article>
        <div v-if="!completedBattles.length" class="war-empty"><History :size="36" /><b>Chưa có kết quả phù hợp</b></div>
      </section>

      <section v-else-if="tab === 'CONTROL'" class="city-control-grid">
        <div v-if="war.controlLoading && !war.controlLoaded" class="panel war-report-loading"><span class="spinner" /> Đang tải quyền kiểm soát...</div>
        <article v-for="city in controlledCities" :key="city.id" class="panel city-control-card" :style="{ '--owner-color': ownerColor(city) }">
          <header><i>{{ city.phe?.bieuTuong || '城' }}</i><span><b>{{ city.ten }}</b><small>{{ city.homelandName }} · cấp {{ city.capDoThanh }}</small></span><em>{{ city.trangThaiAnNinh.replaceAll('_', ' ') }}</em></header>
          <dl><div><dt>Đang thuộc</dt><dd>{{ ownerName(city) }}</dd></div><div><dt>Người đứng đầu</dt><dd>{{ city.phe?.tenChuCong || city.tenThaiThu || 'Chưa xác định' }}</dd></div><div><dt>Thái thú</dt><dd>{{ city.tenThaiThu || 'Chưa bổ nhiệm' }}</dd></div><div><dt>Vùng kiểm soát</dt><dd>{{ city.regionName }}</dd></div><div><dt>Dân số</dt><dd>{{ formatNumber(city.danSo) }}</dd></div></dl>
          <p v-if="city.latestOwnership"><Flag :size="13" /><span><b>Lần đổi chủ gần nhất</b>{{ city.latestOwnership.tieuDe }} · {{ dateTime(city.latestOwnership.createdAt) }}</span></p>
          <p v-else><Castle :size="13" /><span><b>Chưa ghi nhận đổi chủ</b>Quyền kiểm soát hiện tại là trạng thái gốc hoặc chưa phát sinh chiến thắng chiếm thành.</span></p>
        </article>
      </section>

      <section v-else class="ownership-timeline panel">
        <div v-if="war.controlLoading && !war.controlLoaded" class="war-report-loading"><span class="spinner" /> Đang tải sử ký đổi chủ...</div>
        <article v-for="event in ownershipHistory" :key="event.id"><i :style="{ background: ownerColor(event.thanh) }"><Flag :size="13" /></i><div><span>Ngày thế giới {{ event.ngayTheGioi }} · {{ dateTime(event.createdAt) }}</span><h2>{{ event.tieuDe }}</h2><p>{{ event.noiDung }}</p><small>{{ event.thanh?.ten }} · trận #{{ event.metadata?.battleId || 'không rõ' }}</small></div></article>
        <div v-if="!ownershipHistory.length" class="war-empty"><History :size="36" /><b>Chưa có thành đổi chủ</b></div>
      </section>
    </template>
  </div>
</template>
