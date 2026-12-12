<script setup>
import { computed, onMounted, reactive, ref, watch } from 'vue';
import { Bot, Boxes, Check, Coins, Crown, Gem, Info, Landmark, PackageCheck, RefreshCw, Save, ShieldCheck, Sparkles, Trash2 } from '@lucide/vue';
import LoadingState from '../components/LoadingState.vue';
import CitySearchSelect from '../components/CitySearchSelect.vue';
import { useRoyalTreasuryStore } from '../stores/royalTreasury.store.js';
import { apiError } from '../api/axios.js';
import { resourceCatalog } from '../data/economyCatalog.js';
import { formatNumber } from '../utils/format.js';

const treasury = useRoyalTreasuryStore();
const activeTab = ref('POLICY');
const message = ref('');
const actionError = ref('');
const savingPolicy = ref(false);
const collectingYear = ref(null);
const executingOrder = ref(false);
const deletingIds = ref(new Set());
const selectedIds = ref(new Set());
const policyDraft = reactive({ tyLeDoanhThu: 18, tyLeTaiNguyen: 8, aiTuDieuChinh: true, lyDo: '' });
const order = reactive({ thanhId: null, hanhDong: 'BAN_THUONG', donViTien: 'BAC', soTien: 0, vatPham: '', soLuongVatPham: 0, lyDo: 'Khuyến khích thành phát triển và ổn định dân sinh.' });

const data = computed(() => treasury.data);
const resources = computed(() => data.value?.resources || []);
const history = computed(() => data.value?.history || []);
const totalResources = computed(() => resources.value.reduce((sum, row) => sum + Number(row.soLuong || 0), 0));
const debtCount = computed(() => (data.value?.outstandingMoneyTaxes?.length || 0) + (data.value?.outstandingResourceTaxes?.length || 0));
const allHistorySelected = computed(() => history.value.length > 0 && history.value.every((row) => selectedIds.value.has(row.id)));
const selectedCount = computed(() => selectedIds.value.size);
const debtYears = computed(() => {
  const grouped = new Map();
  for (const row of data.value?.outstandingMoneyTaxes || []) {
    const item = grouped.get(row.nam) || { year: row.nam, silver: 0, resources: 0, resourceKinds: new Set() };
    item.silver += Math.max(0, Number(row.thuePhaiNop || 0) - Number(row.thueDaNop || 0));
    grouped.set(row.nam, item);
  }
  for (const row of data.value?.outstandingResourceTaxes || []) {
    const item = grouped.get(row.nam) || { year: row.nam, silver: 0, resources: 0, resourceKinds: new Set() };
    item.resources += Math.max(0, Number(row.thuePhaiNop || 0) - Number(row.thueDaNop || 0));
    item.resourceKinds.add(row.loai);
    grouped.set(row.nam, item);
  }
  return [...grouped.values()].sort((a, b) => b.year - a.year);
});

watch(() => data.value?.policy, (value) => {
  if (!value) return;
  policyDraft.tyLeDoanhThu = Math.round(Number(value.tyLeDoanhThu) * 1000) / 10;
  policyDraft.tyLeTaiNguyen = Math.round(Number(value.tyLeTaiNguyen) * 1000) / 10;
  policyDraft.aiTuDieuChinh = Boolean(value.aiTuDieuChinh);
}, { immediate: true });

function clearNotice() { message.value = ''; actionError.value = ''; }
function cityOption(item) { return `${item.ten} · ${item.tenThaiThu || 'Chưa bổ nhiệm'}`; }
function resourceName(type) { return resourceCatalog[type]?.name || type.replaceAll('_', ' ').toLowerCase(); }
function resourceEmoji(type) { return resourceCatalog[type]?.emoji || '📦'; }
function historyDelta(row) {
  const parts = [];
  if (row.bienDongBac) parts.push(`${row.bienDongBac > 0 ? '+' : ''}${formatNumber(row.bienDongBac)} bạc`);
  if (row.bienDongVang) parts.push(`${row.bienDongVang > 0 ? '+' : ''}${formatNumber(row.bienDongVang)} vàng`);
  for (const [type, amount] of Object.entries(row.taiNguyen || {})) parts.push(`${Number(amount) > 0 ? '+' : ''}${formatNumber(amount)} ${resourceName(type)}`);
  return parts.join(' · ') || 'Thay đổi chính sách';
}
function toggleHistory(id) {
  const next = new Set(selectedIds.value);
  if (next.has(id)) next.delete(id); else next.add(id);
  selectedIds.value = next;
}
function toggleAllHistory() { selectedIds.value = allHistorySelected.value ? new Set() : new Set(history.value.map((row) => row.id)); }
function markDeleting(ids, enabled) {
  const next = new Set(deletingIds.value);
  for (const id of ids) enabled ? next.add(id) : next.delete(id);
  deletingIds.value = next;
}
function unselect(ids) {
  const next = new Set(selectedIds.value);
  for (const id of ids) next.delete(id);
  selectedIds.value = next;
}

async function reload() {
  clearNotice();
  try {
    const result = await treasury.fetch();
    order.thanhId ||= result.cities?.[0]?.id || null;
    selectedIds.value = new Set();
  } catch (error) { actionError.value = apiError(error, 'Không thể tải quốc khố hoàng gia.'); }
}
async function savePolicy() {
  clearNotice(); savingPolicy.value = true;
  try {
    const result = await treasury.updatePolicy({ tyLeDoanhThu: Number(policyDraft.tyLeDoanhThu) / 100, tyLeTaiNguyen: Number(policyDraft.tyLeTaiNguyen) / 100, aiTuDieuChinh: policyDraft.aiTuDieuChinh, lyDo: policyDraft.lyDo });
    message.value = result.message; policyDraft.lyDo = '';
  } catch (error) { actionError.value = apiError(error, 'Không thể lưu chính sách thuế.'); }
  finally { savingPolicy.value = false; }
}
async function collectTaxes(year) {
  clearNotice(); collectingYear.value = year;
  try { const result = await treasury.collectTaxes(year); message.value = result.message; }
  catch (error) { actionError.value = apiError(error, 'Không thể thu phần thuế còn thiếu.'); }
  finally { collectingYear.value = null; }
}
async function executeOrder() {
  clearNotice(); executingOrder.value = true;
  try {
    const result = await treasury.executeOrder({ ...order, vatPham: order.vatPham || null });
    message.value = result.message; order.soTien = 0; order.soLuongVatPham = 0;
  } catch (error) { actionError.value = apiError(error, 'Không thể thi hành chiếu chỉ quốc khố.'); }
  finally { executingOrder.value = false; }
}
async function deleteOne(id) {
  clearNotice(); markDeleting([id], true);
  try { const result = await treasury.deleteHistory(id); message.value = result.message; unselect([id]); }
  catch (error) { actionError.value = apiError(error, 'Không thể xóa bản ghi mật sử.'); }
  finally { markDeleting([id], false); }
}
async function deleteSelected() {
  const ids = [...selectedIds.value];
  if (!ids.length) return;
  clearNotice(); markDeleting(ids, true);
  try { const result = await treasury.deleteHistories(ids); message.value = result.message; unselect(ids); }
  catch (error) { actionError.value = apiError(error, 'Không thể xóa các bản ghi đã chọn.'); }
  finally { markDeleting(ids, false); }
}

onMounted(reload);
</script>

<template>
  <LoadingState v-if="treasury.loading && !data" />
  <div v-else-if="data" class="royal-page">
    <section class="royal-hero">
      <div class="royal-seal"><Crown /><span>璽</span></div>
      <div><span class="eyebrow">Mật điện Thiên tử</span><h1>Thuế & Quốc khố</h1><p>Quản lý niên khóa, tài nguyên quốc gia và chiếu chỉ tài chính tại một nơi riêng biệt.</p></div>
      <button class="refresh-button" :disabled="treasury.loading" @click="reload"><RefreshCw :size="17" /> Làm mới</button>
    </section>

    <div v-if="message" class="alert alert-success"><Check :size="17" /> {{ message }}</div>
    <div v-if="actionError || treasury.error" class="alert alert-error">{{ actionError || treasury.error }}</div>

    <section class="royal-summary">
      <article><i class="silver"><Coins /></i><span><small>Quốc khố bạc</small><b>{{ formatNumber(data.quocKho) }}</b><em>Ngân lượng lưu thông</em></span></article>
      <article><i class="gold"><Gem /></i><span><small>Quốc khố vàng</small><b>{{ formatNumber(data.quocKhoVang) }}</b><em>Dự trữ hoàng gia</em></span></article>
      <article><i class="resource"><Boxes /></i><span><small>Tổng tài nguyên</small><b>{{ formatNumber(totalResources) }}</b><em>Đủ {{ resources.length }} chủng loại</em></span></article>
      <article><i class="debt"><Landmark /></i><span><small>Khoản đang nợ</small><b>{{ formatNumber(debtCount) }}</b><em>Tiền và tài nguyên</em></span></article>
    </section>

    <nav class="royal-tabs" aria-label="Chức năng quốc khố">
      <button :class="{ active: activeTab === 'POLICY' }" @click="activeTab = 'POLICY'"><Bot :size="18" /> Thuế niên khóa</button>
      <button :class="{ active: activeTab === 'ORDERS' }" @click="activeTab = 'ORDERS'"><Crown :size="18" /> Chiếu chỉ thu–chi</button>
      <button :class="{ active: activeTab === 'HISTORY' }" @click="activeTab = 'HISTORY'"><ShieldCheck :size="18" /> Mật sử <em>{{ history.length }}</em></button>
    </nav>

    <section v-if="activeTab === 'POLICY'" class="tab-panel policy-layout">
      <article class="rounded-box policy-card">
        <header><div><span class="eyebrow">Quốc sách hiện hành</span><h2>Điều chỉnh mức thuế</h2></div><Bot /></header>
        <div class="ai-status" :class="{ enabled: policyDraft.aiTuDieuChinh }"><Sparkles /><span><b>{{ policyDraft.aiTuDieuChinh ? 'AI đang được giao quyền' : 'Vua trực tiếp quyết định' }}</b><small>AI chỉ điều chỉnh một lần ở đầu niên khóa dựa trên mức dự trữ bình quân.</small></span></div>
        <form class="policy-form" @submit.prevent="savePolicy">
          <label><span>Thuế doanh thu năm</span><div><input v-model.number="policyDraft.tyLeDoanhThu" type="number" min="1" max="50" step="0.5" /><em>%</em></div><small>Áp dụng trên tổng doanh thu thực của thành.</small></label>
          <label><span>Thuế tài nguyên sở trường</span><div><input v-model.number="policyDraft.tyLeTaiNguyen" type="number" min="1" max="30" step="0.5" /><em>%</em></div><small>Thu loại thành sản xuất mạnh nhất trong năm.</small></label>
          <label class="ai-switch"><input v-model="policyDraft.aiTuDieuChinh" type="checkbox" /><i /><span><b>Cho AI tự cân đối</b><small>Có hiệu lực từ niên khóa kế tiếp.</small></span></label>
          <label class="reason-field"><span>Mật chỉ/ghi chú</span><input v-model="policyDraft.lyDo" maxlength="500" placeholder="Lý do điều chỉnh, chỉ lưu trong mật sử..." /></label>
          <button class="button button-primary" :disabled="savingPolicy"><Save :size="16" /> {{ savingPolicy ? 'Đang lưu...' : 'Lưu chính sách thuế' }}</button>
        </form>
      </article>

      <article class="rounded-box debt-card">
        <header><div><span class="eyebrow">Nợ thuế toàn quốc</span><h2>Thu bổ sung theo năm</h2></div><Landmark /></header>
        <div class="scroll-box debt-scroll">
          <div v-if="debtYears.length" class="debt-list">
            <article v-for="row in debtYears" :key="row.year"><span><b>Niên khóa {{ row.year }}</b><small>{{ formatNumber(row.silver) }} bạc · {{ formatNumber(row.resources) }} tài nguyên · {{ row.resourceKinds.size }} loại</small></span><button class="button button-secondary" :disabled="collectingYear !== null" @click="collectTaxes(row.year)">{{ collectingYear === row.year ? 'Đang thu...' : 'Thu phần còn thiếu' }}</button></article>
          </div>
          <div v-else class="empty-state"><ShieldCheck /><b>Không còn nợ thuế</b><small>Mọi thành đã hoàn tất nghĩa vụ hiện tại.</small></div>
        </div>
      </article>

      <article class="rounded-box resource-vault">
        <header><div><span class="eyebrow">Kho tài nguyên quốc gia</span><h2>Thu–chi theo từng chủng loại</h2></div><Boxes /></header>
        <div class="scroll-box resource-scroll"><div class="resource-grid"><article v-for="row in resources" :key="row.loai"><i>{{ resourceEmoji(row.loai) }}</i><span><small>{{ resourceName(row.loai) }}</small><b>{{ formatNumber(row.soLuong) }}</b><em>Đã thu {{ formatNumber(row.tongDaThu) }} · đã chi {{ formatNumber(row.tongDaChi) }}</em></span></article></div></div>
      </article>
    </section>

    <section v-else-if="activeTab === 'ORDERS'" class="tab-panel order-layout">
      <article class="rounded-box order-card">
        <header><div><span class="eyebrow">Ngọc tỷ tài chính</span><h2>Ban thưởng hoặc trưng thu</h2></div><Crown /></header>
        <p class="box-intro"><Info :size="18" /> Chiếu được thi hành ngay. Tiền và tài nguyên chuyển trực tiếp giữa quốc khố với thành, sau đó ghi vào mật sử.</p>
        <form class="order-form" @submit.prevent="executeOrder">
          <label class="wide"><span>Thành chịu chiếu</span><CitySearchSelect v-model="order.thanhId" :cities="data.cities" :option-text="cityOption" /></label>
          <label><span>Loại chiếu</span><select v-model="order.hanhDong"><option value="BAN_THUONG">Ban thưởng</option><option value="THU_THUE">Thu thuế gấp</option><option value="XU_PHAT">Xử phạt</option><option value="TRUNG_THU">Trưng thu</option></select></label>
          <label><span>Đơn vị tiền</span><select v-model="order.donViTien"><option value="BAC">Bạc</option><option value="VANG">Vàng</option></select></label>
          <label><span>Số tiền</span><input v-model.number="order.soTien" type="number" min="0" max="100000000" /></label>
          <label><span>Tài nguyên</span><select v-model="order.vatPham"><option value="">Không kèm tài nguyên</option><option v-for="row in resources" :key="row.loai" :value="row.loai">{{ resourceEmoji(row.loai) }} {{ resourceName(row.loai) }} · kho {{ formatNumber(row.soLuong) }}</option></select></label>
          <label><span>Số tài nguyên</span><input v-model.number="order.soLuongVatPham" type="number" min="0" max="1000000" :disabled="!order.vatPham" /></label>
          <label class="wide"><span>Mật chỉ/ghi chú</span><textarea v-model="order.lyDo" rows="3" maxlength="500" /></label>
          <button class="button button-primary wide" :disabled="executingOrder || !order.thanhId"><PackageCheck :size="17" /> {{ executingOrder ? 'Đang thi hành...' : 'Đóng ngọc tỷ và thi hành ngay' }}</button>
        </form>
      </article>
      <article class="rounded-box order-help"><Crown /><h2>Quy tắc bảo toàn</h2><p>Hệ thống từ chối chiếu nếu bên chuyển không đủ số dư. Kho thành và quốc khố không bao giờ bị trừ âm.</p><div><span><b>Ban thưởng</b><small>Quốc khố → Thành</small></span><span><b>Thu thuế / xử phạt / trưng thu</b><small>Thành → Quốc khố</small></span></div></article>
    </section>

    <section v-else class="tab-panel history-panel rounded-box">
      <header class="history-heading"><div><span class="eyebrow">Thông tin tuyệt mật</span><h2>Mật sử thu–chi quốc khố</h2><small>Xóa không hoàn tác số dư. Nút thùng rác xóa ngay, không hỏi lại.</small></div><ShieldCheck /></header>
      <div class="history-toolbar">
        <label><input type="checkbox" :checked="allHistorySelected" @change="toggleAllHistory" /><span>{{ allHistorySelected ? 'Bỏ chọn tất cả' : 'Chọn tất cả' }}</span></label>
        <small>Đã chọn {{ selectedCount }}/{{ history.length }}</small>
        <button class="bulk-delete" :disabled="!selectedCount || deletingIds.size > 0" @click="deleteSelected"><Trash2 :size="16" /> Xóa {{ selectedCount ? `${selectedCount} mục` : 'đã chọn' }}</button>
      </div>
      <div class="scroll-box history-scroll">
        <div v-if="history.length" class="history-list">
          <article v-for="row in history" :key="row.id" :class="{ selected: selectedIds.has(row.id) }">
            <label class="row-check"><input type="checkbox" :checked="selectedIds.has(row.id)" @change="toggleHistory(row.id)" /></label>
            <div class="history-kind"><b>{{ row.hanhDong.replaceAll('_', ' ') }}</b><small>{{ row.thanh?.ten || 'Toàn quốc' }} · ngày {{ row.ngayTheGioi }}</small></div>
            <div class="history-content"><strong>{{ historyDelta(row) }}</strong><p>{{ row.noiDung }}</p><small>{{ new Date(row.createdAt).toLocaleString('vi-VN') }}<template v-if="row.user?.displayName"> · {{ row.user.displayName }}</template></small></div>
            <button class="delete-one" :disabled="deletingIds.has(row.id)" title="Xóa ngay" @click="deleteOne(row.id)"><Trash2 :size="17" /></button>
          </article>
        </div>
        <div v-else class="empty-state"><ShieldCheck /><b>Mật sử đang trống</b><small>Chưa có giao dịch hoặc các bản ghi đã được xóa.</small></div>
      </div>
    </section>
  </div>
</template>

<style scoped>
.royal-page{display:grid;gap:16px}.royal-hero{position:relative;overflow:hidden;min-height:150px;padding:25px 28px;display:grid;grid-template-columns:auto 1fr auto;gap:20px;align-items:center;border:1px solid rgba(224,177,72,.35);border-radius:24px;background:radial-gradient(circle at 85% 20%,rgba(230,179,63,.2),transparent 34%),linear-gradient(130deg,#332713,#17140f 68%);box-shadow:0 18px 50px rgba(0,0,0,.18)}.royal-hero::after{content:"";position:absolute;width:270px;height:270px;right:12%;top:-190px;border-radius:50%;border:1px solid rgba(255,218,136,.15)}.royal-seal{position:relative;width:78px;height:78px;display:grid;place-items:center;border:1px solid rgba(255,218,136,.5);border-radius:22px;color:#ffe2a1;background:linear-gradient(145deg,#8e601e,#3d2912);box-shadow:0 12px 30px rgba(0,0,0,.3),inset 0 1px rgba(255,255,255,.18)}.royal-seal svg{width:30px;height:30px}.royal-seal span{position:absolute;right:7px;bottom:3px;font:18px Georgia,serif;opacity:.38}.royal-hero h1{margin:5px 0 7px;font:700 clamp(30px,4vw,48px) Georgia,serif;color:#f8e6be}.royal-hero p{margin:0;color:#bcae92}.refresh-button{position:relative;z-index:1;display:flex;gap:8px;align-items:center;padding:11px 15px;border:1px solid rgba(255,221,151,.28);border-radius:14px;color:#eed59a;background:rgba(255,255,255,.05);cursor:pointer}.refresh-button:disabled{opacity:.5}.alert{display:flex;align-items:center;gap:8px;border-radius:14px}.royal-summary{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px}.royal-summary article{min-height:100px;padding:16px;display:flex;gap:12px;align-items:center;border:1px solid rgba(215,188,130,.17);border-radius:19px;background:linear-gradient(145deg,rgba(255,255,255,.045),rgba(255,255,255,.012))}.royal-summary i{width:46px;height:46px;display:grid;place-items:center;border-radius:15px}.royal-summary i svg{width:22px}.royal-summary .silver{color:#c8d5dc;background:rgba(166,190,203,.12)}.royal-summary .gold{color:#f4c95d;background:rgba(244,201,93,.12)}.royal-summary .resource{color:#78b9a5;background:rgba(82,167,140,.12)}.royal-summary .debt{color:#d98976;background:rgba(198,88,69,.12)}.royal-summary span{min-width:0;display:grid;gap:2px}.royal-summary small,.royal-summary em{color:var(--muted);font-size:10px;font-style:normal}.royal-summary b{font:700 24px Georgia,serif;color:#f2dfb5}.royal-tabs{padding:6px;display:flex;gap:6px;border:1px solid rgba(216,183,111,.17);border-radius:17px;background:rgba(10,9,7,.28)}.royal-tabs button{position:relative;flex:1;min-height:47px;display:flex;justify-content:center;align-items:center;gap:8px;border:0;border-radius:12px;color:#a99c87;background:transparent;cursor:pointer}.royal-tabs button.active{color:#ffdfa0;background:linear-gradient(135deg,rgba(203,148,44,.2),rgba(113,78,26,.1));box-shadow:inset 0 0 0 1px rgba(234,190,98,.24)}.royal-tabs em{padding:2px 7px;border-radius:99px;font-size:10px;font-style:normal;background:rgba(255,255,255,.08)}.tab-panel{min-height:510px}.policy-layout{display:grid;grid-template-columns:1.08fr .92fr;gap:14px;align-items:start}.rounded-box{border:1px solid rgba(218,185,113,.18);border-radius:22px;background:linear-gradient(145deg,rgba(255,255,255,.042),rgba(255,255,255,.012));box-shadow:0 12px 34px rgba(0,0,0,.12);overflow:hidden}.rounded-box>header{padding:19px 20px 14px;display:flex;justify-content:space-between;gap:14px;align-items:center;border-bottom:1px solid rgba(255,255,255,.06)}.rounded-box>header h2{margin:3px 0 0}.rounded-box>header>svg{color:#e5bd65}.policy-card{grid-row:span 2}.ai-status{margin:16px 18px 0;padding:14px;display:flex;gap:11px;align-items:center;border:1px solid rgba(190,120,80,.2);border-radius:16px;color:#ce927e;background:rgba(128,58,43,.08)}.ai-status.enabled{color:#76c5ad;border-color:rgba(75,174,145,.25);background:rgba(44,130,105,.08)}.ai-status span{display:grid;gap:3px}.ai-status small{color:var(--muted);line-height:1.4}.policy-form{padding:18px;display:grid;grid-template-columns:1fr 1fr;gap:14px}.policy-form label,.order-form label{display:grid;gap:6px;color:#cbbd9f;font-size:12px}.policy-form label>div{position:relative}.policy-form input,.order-form input,.order-form select,.order-form textarea{width:100%;min-height:44px;padding:0 12px;border:1px solid rgba(218,185,113,.22);border-radius:13px;color:#f2e6ce;background:#15130f}.policy-form label>div input{padding-right:38px}.policy-form label>div em{position:absolute;right:14px;top:13px;color:#d9b35e;font-style:normal}.policy-form label>small{color:var(--muted);font-size:10px;line-height:1.35}.policy-form .ai-switch{grid-column:1/-1;position:relative;display:flex;align-items:center;gap:11px;padding:13px;border:1px solid rgba(218,185,113,.16);border-radius:15px;background:rgba(255,255,255,.018);cursor:pointer}.ai-switch>input{position:absolute;opacity:0}.ai-switch>i{width:44px;height:24px;padding:3px;border-radius:99px;background:#453d31;transition:.2s}.ai-switch>i::after{content:"";display:block;width:18px;height:18px;border-radius:50%;background:#a99b83;transition:.2s}.ai-switch>input:checked+i{background:#326f5c}.ai-switch>input:checked+i::after{transform:translateX(20px);background:#c7f0df}.ai-switch>span{display:grid;gap:2px}.policy-form .reason-field{grid-column:1/-1}.reason-field>input{padding:0 12px}.policy-form button{grid-column:1/-1;justify-self:start}.scroll-box{scrollbar-width:thin;scrollbar-color:rgba(214,172,84,.35) transparent}.debt-scroll{max-height:245px;overflow:auto}.debt-list{padding:10px}.debt-list article{padding:11px 10px;display:flex;justify-content:space-between;gap:12px;align-items:center;border-bottom:1px solid rgba(255,255,255,.06)}.debt-list article:last-child{border-bottom:0}.debt-list span{display:grid;gap:3px}.debt-list small{color:var(--muted)}.resource-vault{grid-column:2}.resource-scroll{max-height:285px;overflow:auto}.resource-grid{padding:12px;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:9px}.resource-grid article{min-width:0;padding:11px;display:flex;gap:10px;align-items:center;border:1px solid rgba(255,255,255,.07);border-radius:15px;background:rgba(255,255,255,.018)}.resource-grid article>i{font-size:23px;font-style:normal}.resource-grid article>span{min-width:0;display:grid;gap:2px}.resource-grid small,.resource-grid em{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.resource-grid small{color:#cdbd9e}.resource-grid b{font-size:17px;color:#f0d695}.resource-grid em{color:var(--muted);font-size:9px;font-style:normal}.empty-state{min-height:180px;display:grid;place-content:center;justify-items:center;gap:7px;color:#7cbda9;text-align:center}.empty-state svg{width:34px;height:34px}.empty-state small{color:var(--muted)}.order-layout{display:grid;grid-template-columns:minmax(0,1fr) 300px;gap:14px;align-items:start}.box-intro{margin:16px 18px 0;padding:13px;display:flex;gap:10px;align-items:flex-start;border:1px solid rgba(107,171,177,.18);border-radius:15px;color:#b8b09f;background:rgba(58,132,143,.06);line-height:1.5}.box-intro svg{flex:0 0 auto;color:#79b7bf}.order-form{padding:18px;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:13px}.order-form .wide{grid-column:1/-1}.order-form textarea{padding:11px;resize:vertical}.order-form input:disabled{opacity:.45}.order-help{padding:24px;text-align:center}.order-help>svg{width:48px;height:48px;padding:11px;border-radius:17px;color:#f0c76d;background:rgba(224,174,64,.11)}.order-help h2{margin:13px 0 7px}.order-help>p{color:var(--muted);line-height:1.6}.order-help>div{margin-top:18px;display:grid;gap:9px;text-align:left}.order-help>div span{padding:12px;display:grid;gap:3px;border:1px solid rgba(255,255,255,.07);border-radius:14px;background:rgba(255,255,255,.018)}.order-help small{color:var(--muted)}.history-panel{min-height:0}.history-heading small{color:var(--muted)}.history-toolbar{position:relative;z-index:2;padding:10px 15px;display:flex;gap:13px;align-items:center;border-bottom:1px solid rgba(255,255,255,.07);background:rgba(14,12,9,.92)}.history-toolbar label{display:flex;gap:8px;align-items:center;cursor:pointer}.history-toolbar small{flex:1;color:var(--muted)}.history-toolbar input,.row-check input{width:17px;height:17px;accent-color:#c7953a}.bulk-delete{padding:9px 12px;display:flex;gap:7px;align-items:center;border:1px solid rgba(213,91,79,.32);border-radius:12px;color:#ee9a8f;background:rgba(157,52,42,.12);cursor:pointer}.bulk-delete:disabled{opacity:.4;cursor:not-allowed}.history-scroll{height:min(58vh,610px);min-height:380px;overflow:auto}.history-list{padding:8px 12px 14px}.history-list article{display:grid;grid-template-columns:auto minmax(145px,.55fr) minmax(250px,1.45fr) auto;gap:13px;align-items:center;padding:13px 9px;border-bottom:1px solid rgba(255,255,255,.065);border-radius:13px;transition:.15s}.history-list article:hover,.history-list article.selected{background:rgba(225,178,76,.055)}.row-check{display:grid}.history-kind,.history-content{min-width:0;display:grid;gap:3px}.history-kind b{font-size:11px;color:#dbc48f}.history-kind small,.history-content small{color:var(--muted);font-size:10px}.history-content strong{color:#f2d172}.history-content p{margin:0;overflow:hidden;text-overflow:ellipsis;color:#c4b9a5;font-size:11px;white-space:nowrap}.delete-one{width:37px;height:37px;display:grid;place-items:center;border:1px solid rgba(213,91,79,.28);border-radius:12px;color:#e98276;background:rgba(157,52,42,.1);cursor:pointer}.delete-one:hover{background:rgba(180,57,45,.24)}.delete-one:disabled{opacity:.4}
@media(max-width:1050px){.royal-summary{grid-template-columns:repeat(2,1fr)}.policy-layout{grid-template-columns:1fr}.policy-card{grid-row:auto}.resource-vault{grid-column:auto}.order-layout{grid-template-columns:1fr}.order-help{display:none}}
@media(max-width:720px){.royal-hero{grid-template-columns:auto 1fr;padding:19px}.royal-seal{width:60px;height:60px}.refresh-button{grid-column:1/-1;justify-self:stretch;justify-content:center}.royal-summary{grid-template-columns:1fr 1fr}.royal-tabs{overflow-x:auto}.royal-tabs button{min-width:155px}.policy-form,.order-form{grid-template-columns:1fr}.policy-form label,.policy-form .ai-switch,.policy-form .reason-field,.policy-form button,.order-form .wide{grid-column:auto}.resource-grid{grid-template-columns:1fr}.history-list article{grid-template-columns:auto 1fr auto}.history-content{grid-column:2/-1}.history-content p{white-space:normal}.history-toolbar{flex-wrap:wrap}.history-toolbar small{order:3;flex-basis:100%}}
@media(max-width:480px){.royal-summary{grid-template-columns:1fr}.royal-hero h1{font-size:31px}.history-scroll{height:55vh}.debt-list article{align-items:flex-start;flex-direction:column}.debt-list button{width:100%}}
</style>
