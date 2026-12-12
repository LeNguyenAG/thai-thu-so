<script setup>
import { computed, onMounted, ref } from 'vue';
import { RouterLink } from 'vue-router';
import {
  ArrowUp, Boxes, Clock3, Coins, Crown, Gem, Hammer, Info, Landmark,
  ShieldCheck, Sparkles, TrendingUp, Users, Wheat,
} from '@lucide/vue';
import LoadingState from '../components/LoadingState.vue';
import CitySearchSelect from '../components/CitySearchSelect.vue';
import CountdownText from '../components/CountdownText.vue';
import { useAuthStore } from '../stores/auth.store.js';
import { useWorldStore } from '../stores/world.store.js';
import { apiError } from '../api/axios.js';
import { formatNumber } from '../utils/format.js';
import { buildingCatalog, buildingCategories, groupLabels, resourceCatalog, seasonCatalog } from '../data/economyCatalog.js';

const auth = useAuthStore();
const world = useWorldStore();
const selectedCityId = ref(null);
const actionMessage = ref('');
const actionError = ref('');
const upgrading = ref('');
const collecting = ref(false);
const paymentCurrency = ref('BAC');
const exchangeDirection = ref('BUY_GOLD');
const exchangeGold = ref(10);
const exchanging = ref(false);
const buildingCategory = ref('ALL');
const buildingStatus = ref('ALL');
const buildingSearch = ref('');

const data = computed(() => world.economy);
const city = computed(() => data.value?.city);
const season = computed(() => seasonCatalog[data.value?.period?.season || 1]);
const inventory = computed(() => Object.fromEntries((city.value?.taiNguyen || []).map((item) => [item.loai, item])));
const resourceGroups = computed(() => ['MAIN', 'SUB', 'MONEY', 'RARE'].map((group) => ({
  group,
  label: groupLabels[group],
  items: Object.entries(resourceCatalog).filter(([, item]) => item.group === group).map(([type, item]) => ({ type, ...item, amount: inventory.value[type]?.soLuong || 0, rate: data.value?.forecast?.output?.[type] || 0 })),
})));
const pendingTaxes = computed(() => (data.value?.taxSummary || []).filter((row) => row.trangThai === 'CHO_THU'));
const pendingResourceTaxes = computed(() => (data.value?.resourceTaxSummary || []).filter((row) => row.trangThai === 'NO_THUE'));
const pendingTaxYears = computed(() => [...new Set([...pendingTaxes.value, ...pendingResourceTaxes.value].map((row) => row.nam))].sort((a, b) => b - a));
const cityLevelProgress = computed(() => Math.min(100, Math.round(((city.value?.kinhNghiemThanh || 0) % 784) / 7.84)));
const filteredBuildings = computed(() => (data.value?.buildings || []).filter((building) => {
  const info = buildingInfo(building.loai); const query = buildingSearch.value.trim().toLocaleLowerCase('vi');
  if (buildingCategory.value !== 'ALL' && building.rule?.category !== buildingCategory.value) return false;
  if (buildingStatus.value === 'BUILT' && !building.capDo) return false;
  if (buildingStatus.value === 'UNBUILT' && building.capDo) return false;
  if (buildingStatus.value === 'MAX' && building.capDo < (data.value?.maxBuildingLevel || 50)) return false;
  return !query || `${info.name} ${info.description}`.toLocaleLowerCase('vi').includes(query);
}));
function buildingTier(level) { if (level >= 50) return 'legendary'; if (level >= 35) return 'epic'; if (level >= 20) return 'high'; if (level >= 10) return 'medium'; return 'low'; }

function buildingInfo(type) { return buildingCatalog[type] || { name: type, description: '', emoji: '🏗️' }; }
function canAfford(building) {
  if (!building.nextCost || !city.value) return false;
  if (!building.eligible) return false;
  const moneyCost = paymentCurrency.value === 'VANG' ? Math.ceil(building.nextCost.silver / 120) : building.nextCost.silver;
  if ((paymentCurrency.value === 'VANG' ? city.value.vang : city.value.nganKho) < moneyCost) return false;
  return Object.entries(building.nextCost.resources).every(([type, amount]) => (inventory.value[type]?.soLuong || 0) >= amount);
}
function productionText(building) {
  const production = building.rule?.production || {};
  const entries = Object.entries(production);
  if (!entries.length) return 'Công trình hỗ trợ toàn thành';
  return entries.map(([type, value]) => `${resourceCatalog[type]?.name || type} +${value}/giờ nền`).join(' · ');
}
function costText(resources = {}) { return Object.entries(resources).filter(([, amount]) => amount > 0).map(([type, amount]) => `${resourceCatalog[type]?.name || type} ${formatNumber(amount)}`).join(' · '); }
function requirementText(building) {
  const requirements = building.requirements || {};
  const buildings = Object.entries(requirements.buildings || {}).map(([type, level]) => `${buildingInfo(type).name} cấp ${level}`);
  return [`Thành cấp ${requirements.capDoThanh || 1}`, ...buildings].join(' · ');
}

async function loadEconomy(id = selectedCityId.value) {
  try {
    const result = await world.fetchEconomy(id);
    selectedCityId.value = result.city.id;
  } catch {
    // Store already exposes a friendly error.
  }
}

async function selectCity() { await loadEconomy(selectedCityId.value); }
function cityOption(item) { return `${item.ten} · ${item.tenThaiThu || 'Chưa bổ nhiệm'}`; }

async function upgrade(building) {
  upgrading.value = building.loai;
  actionMessage.value = '';
  actionError.value = '';
  try {
    const result = await world.upgradeBuilding(city.value.id, building.loai, paymentCurrency.value);
    actionMessage.value = result.message;
  } catch (error) {
    actionError.value = apiError(error, 'Không thể nâng cấp công trình.');
  } finally {
    upgrading.value = '';
  }
}

async function exchangeMoney() {
  exchanging.value = true; actionMessage.value = ''; actionError.value = '';
  try {
    const result = await world.exchangeCurrency(city.value.id, exchangeDirection.value, exchangeGold.value);
    actionMessage.value = result.message;
  } catch (error) { actionError.value = apiError(error, 'Không thể đổi kim ngân.'); }
  finally { exchanging.value = false; }
}

async function collectTax(year) {
  collecting.value = true;
  actionMessage.value = '';
  actionError.value = '';
  try {
    const result = await world.collectAnnualTaxes(year, city.value.id);
    actionMessage.value = result.message;
  } catch (error) {
    actionError.value = apiError(error, 'Không thể thu thuế năm.');
  } finally {
    collecting.value = false;
  }
}

onMounted(async () => {
  if (auth.isHighAuthority && !world.cities.length) await world.fetchCities();
  await loadEconomy();
});
</script>

<template>
  <LoadingState v-if="world.loading && !data" />
  <div v-else-if="data" class="economy-page">
    <section class="economy-hero" :style="{ '--season-color': season.color }">
      <div class="season-orb"><span>{{ season.symbol }}</span><small>Mùa {{ season.name }}</small></div>
      <div class="economy-hero-copy">
        <span class="eyebrow">Năm kinh tế {{ data.period.year }} · Mùa {{ data.period.season }}/4</span>
        <h1>{{ city.ten }} · Cấp {{ city.capDoThanh }}</h1>
        <p>{{ season.note }} {{ data.period.climate.profile }} hiện {{ data.period.climate.temperature }}°C, {{ data.period.climate.weatherLabel.toLowerCase() }}; sản lượng đã tự tính hệ số khí hậu.</p>
      </div>
      <div class="season-clock"><Clock3 :size="22" /><div><span>Chuyển mùa sau</span><b><CountdownText :to="data.period.nextSeasonAt" /></b><small>6 giờ/mùa · 1 ngày/năm</small></div></div>
    </section>

    <div v-if="actionMessage" class="alert alert-success">{{ actionMessage }}</div>
    <div v-if="actionError || world.error" class="alert alert-error">{{ actionError || world.error }}</div>

    <div v-if="auth.isHighAuthority" class="king-economy-toolbar panel">
      <label class="field"><span>Đang xem thành</span><CitySearchSelect v-model="selectedCityId" :cities="world.cities" :option-text="cityOption" @change="selectCity" /></label>
      <div class="imperial-treasury"><Crown :size="20" /><span><small>Quốc khố Thiên tử</small><b>🥈 {{ formatNumber(data.period.quocKho || 0) }} bạc</b><em>🥇 {{ formatNumber(data.period.quocKhoVang || 0) }} vàng</em></span></div>
    </div>

    <section class="economy-overview">
      <article class="city-level-card panel"><div class="level-seal">{{ city.capDoThanh }}</div><div><span class="eyebrow">Cấp thành trì</span><h2>{{ city.ten }}</h2><div class="level-progress"><i :style="{ width: `${cityLevelProgress}%` }" /></div><small>{{ formatNumber(city.kinhNghiemThanh) }} kinh nghiệm · tăng từ sản xuất và công trình</small></div></article>
      <article class="economy-stat panel"><Users /><span><small>Dân số</small><b>{{ formatNumber(city.danSo) }}</b><em>+{{ data.forecast.populationGrowth }}/giờ dự kiến</em></span></article>
      <article class="economy-stat panel"><TrendingUp /><span><small>Sản lượng</small><b>{{ formatNumber(city.sanLuongGio) }}/giờ</b><em>Địa hình · mùa · khí hậu x{{ data.period.climate.productionFactor }}</em></span></article>
      <article class="economy-stat panel"><Coins /><span><small>Thu nhập bạc</small><b>+{{ formatNumber(data.forecast.income) }}/giờ</b><em>{{ formatNumber(city.thuNhapNam) }} bạc trong năm</em></span></article>
    </section>

    <section class="currency-board panel">
      <header class="section-heading"><div><span class="eyebrow">Kim ngân cục</span><h2>Bạc lưu thông & vàng dự trữ</h2></div><div class="fairness-chip"><Coins :size="16" /> 1 vàng chuẩn = 120 bạc</div></header>
      <div class="currency-grid">
        <article class="money-card silver"><span>🥈</span><div><small>Ngân khố bạc</small><b>{{ formatNumber(city.nganKho) }}</b><em>Thu thương nghiệp +{{ formatNumber(data.forecast.income) }}/giờ · đúc mới +{{ formatNumber(data.forecast.currency?.silverMinted || 0) }}/giờ</em></div></article>
        <article class="money-card gold"><span>🥇</span><div><small>Kho vàng</small><b>{{ formatNumber(city.vang) }}</b><em>Lò luyện +{{ formatNumber(data.forecast.currency?.goldSmelted || 0) }}/giờ · dùng được tại Chợ, đấu giá, triều đình và xây dựng</em></div></article>
        <form v-if="data.canManage" class="exchange-card" @submit.prevent="exchangeMoney">
          <b>Đổi tiền tức thời</b>
          <label><span>Chiều đổi</span><select v-model="exchangeDirection"><option value="BUY_GOLD">Mua vàng · 126 bạc/vàng</option><option value="SELL_GOLD">Bán vàng · nhận 114 bạc/vàng</option></select></label>
          <label><span>Số vàng</span><input v-model.number="exchangeGold" type="number" min="1" max="100000" /></label>
          <small>Chênh lệch 5% ngăn mua–bán vòng tạo tiền vô hạn.</small>
          <button class="button button-primary" :disabled="exchanging">{{ exchanging ? 'Đang đổi...' : 'Xác nhận đổi' }}</button>
        </form>
      </div>
      <p class="economy-explainer"><b>Chu trình thật:</b> Mỏ bạc/vàng → bạc thô/sa khoáng → xưởng đúc/lò luyện → bạc/vàng có thể chi. {{ data.forecast.currency?.reason }} Thành không chuyên mua vàng tại đây hoặc mua nguyên liệu ở Chợ.</p>
    </section>

    <section class="resource-board panel">
      <header class="section-heading"><div><span class="eyebrow">Kho tài nguyên</span><h2>Thu hoạch theo giờ</h2></div><div class="fairness-chip"><ShieldCheck :size="16" /> Hệ số công bằng đang áp dụng</div></header>
      <p class="economy-explainer">Mỗi thành có sản lượng hộ gia đình nền cho 10 tài nguyên phổ thông. Địa hình, mùa, đặc sản vùng và thời tiết chỉ cộng lợi thế trong biên 0,82–1,22; vùng thuận lợi vẫn có sở trường nhưng không thể lấn át vùng khác nhiều lần.</p>
      <div v-for="group in resourceGroups" :key="group.group" class="resource-section" :class="`resource-${group.group.toLowerCase()}`">
        <h3>{{ group.label }}</h3>
        <div class="resource-grid">
          <article v-for="item in group.items" :key="item.type" class="resource-card" :style="{ '--resource-color': item.color }" :title="item.use || item.name">
            <div class="game-icon"><span>{{ item.emoji }}</span><img :src="item.icon" :alt="item.name" @error="$event.currentTarget.remove()" /></div>
            <div class="resource-copy"><span>{{ item.name }}</span><b>{{ formatNumber(item.amount) }}</b><small :class="{ rare: item.group === 'RARE' }">{{ item.group === 'RARE' ? (item.use || 'Rơi theo xác suất hệ thống') : `+${formatNumber(item.rate)}/giờ` }}</small></div>
            <Sparkles v-if="item.group === 'RARE'" class="rare-spark" :size="16" />
          </article>
        </div>
      </div>
    </section>

    <section class="building-board panel">
      <header class="section-heading"><div><span class="eyebrow">Quy hoạch thành trì</span><h2>{{ data.buildings.length }} loại công trình · tối đa cấp {{ data.maxBuildingLevel || 50 }}</h2></div><label class="payment-choice">Thanh toán <select v-model="paymentCurrency"><option value="BAC">🥈 Bạc</option><option value="VANG">🥇 Vàng (1 = 120 bạc)</option></select></label></header>
      <div class="building-filters"><input v-model="buildingSearch" placeholder="Tìm tên hoặc công dụng…" /><select v-model="buildingCategory"><option v-for="(name, code) in buildingCategories" :key="code" :value="code">{{ name }}</option></select><select v-model="buildingStatus"><option value="ALL">Mọi trạng thái</option><option value="BUILT">Đã xây</option><option value="UNBUILT">Chưa xây</option><option value="MAX">Đạt tối đa</option></select><span>{{ filteredBuildings.length }} công trình</span></div>
      <div class="building-grid">
        <article v-for="building in filteredBuildings" :key="building.loai" class="building-card" :class="[{ unbuilt: building.capDo === 0 }, `tier-${buildingTier(building.capDo)}`]">
          <div class="building-art"><span>{{ buildingInfo(building.loai).emoji }}</span><img :src="buildingInfo(building.loai).icon" :alt="buildingInfo(building.loai).name" @error="$event.currentTarget.remove()" /><i>Cấp {{ building.capDo }}</i></div>
          <div class="building-copy"><div><h3>{{ buildingInfo(building.loai).name }}</h3><b>{{ building.capDo ? `Cấp ${building.capDo}/${data.maxBuildingLevel || 50}` : 'Chưa xây' }}</b></div><p>{{ buildingInfo(building.loai).description }}</p><small><strong>Nhóm:</strong> {{ buildingCategories[building.rule?.category] || 'Khác' }}</small><small><strong>Hiện tại:</strong> {{ (building.effects || []).join(' · ') }}</small><small v-if="building.nextCost" class="next-effect"><strong>Sau nâng:</strong> {{ (building.nextEffects || []).join(' · ') }}</small></div>
          <div v-if="building.nextCost" class="building-requirements" :class="{ blocked: !building.eligible }"><b>Điều kiện</b><span>{{ requirementText(building) }}</span><em v-if="!building.eligible">Còn thiếu: {{ building.missingRequirements.join(' · ') }}</em></div>
          <div v-if="building.nextCost" class="building-cost"><span><Coins :size="13" /> {{ paymentCurrency === 'VANG' ? formatNumber(Math.ceil(building.nextCost.silver / 120)) + ' vàng' : formatNumber(building.nextCost.silver) + ' bạc' }}</span><span><Boxes :size="13" /> {{ costText(building.nextCost.resources) }}</span></div>
          <button v-if="data.canManage && building.nextCost" class="button button-secondary button-full" :disabled="upgrading || !canAfford(building)" @click="upgrade(building)"><ArrowUp :size="15" /> {{ upgrading === building.loai ? 'Đang thi công...' : building.capDo ? 'Nâng cấp' : 'Khởi công' }}</button>
          <div v-else-if="!building.nextCost" class="max-level"><Gem :size="15" /> Đã đạt cấp tối đa</div>
        </article>
      </div>
    </section>

    <section class="economy-lower-grid">
      <article class="panel hourly-ledger"><header class="section-heading"><div><span class="eyebrow">Sổ kết toán</span><h2>12 giờ gần nhất</h2></div><Clock3 :size="21" /></header><div class="hourly-list"><div v-for="log in city.nhatKyTaiNguyen" :key="log.id"><span><b>{{ new Date(log.mocGio).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }) }}</b><small>Mùa {{ log.mua }} · Năm {{ log.nam }}</small></span><span><b>+{{ formatNumber(log.thuNhap + (log.bacDuc || 0)) }} bạc</b><small>Đúc {{ formatNumber(log.bacDuc || 0) }} bạc · luyện {{ formatNumber(log.vangLuyen || 0) }} vàng · +{{ log.tangDanSo }} dân</small></span><em v-if="log.vatPhamHiem"><Sparkles :size="13" /> Có vật phẩm hiếm</em></div></div></article>

      <article class="panel tax-board"><header class="section-heading"><div><span class="eyebrow">Thuế triều đình</span><h2>Khóa sổ sau bốn mùa</h2></div><Landmark :size="22" /></header><div class="tax-rule"><Info :size="18" /><p>Cuối mỗi năm 24 giờ thực tế, thành nộp {{ Math.round(Number(data.taxPolicy?.tyLeDoanhThu || 0) * 1000) / 10 }}% doanh thu và {{ Math.round(Number(data.taxPolicy?.tyLeTaiNguyen || 0) * 1000) / 10 }}% tài nguyên sở trường. {{ data.taxPolicy?.aiTuDieuChinh ? 'AI sẽ tự cân đối lại vào niên khóa mới.' : 'Mức hiện tại do Thiên tử ấn định.' }}</p></div><template v-if="auth.isKing"><div class="royal-tax-link"><Crown :size="27" /><span><b>Điều hành thuế đã chuyển sang mục riêng</b><small>Mở trang chuyên biệt để chỉnh mức thu, thu nợ, ban thưởng và xem mật sử.</small></span><RouterLink class="button button-primary" to="/quoc-kho">Mở Thuế & Quốc khố</RouterLink></div></template><template v-else-if="auth.isAdmin"><div v-if="pendingTaxYears.length" class="tax-pending" v-for="year in pendingTaxYears" :key="year"><span><small>Năm {{ year }} còn thiếu</small><b>{{ pendingTaxes.find(row => row.nam === year)?._sum?.thuePhaiNop ? formatNumber((pendingTaxes.find(row => row.nam === year)._sum.thuePhaiNop || 0) - (pendingTaxes.find(row => row.nam === year)._sum.thueDaNop || 0)) + ' bạc' : 'Không thiếu bạc' }} · {{ pendingResourceTaxes.filter(row => row.nam === year).length }} khoản tài nguyên</b></span><button class="button button-primary" :disabled="collecting" @click="collectTax(year)"><Crown :size="15" /> Thu phần còn thiếu</button></div><div v-else class="empty-tax"><Crown :size="28" /><p>Chưa có niên khóa nào còn nợ thuế.</p></div></template><template v-else><div class="tax-history" v-for="row in data.taxSummary" :key="row.id"><span>Năm {{ row.nam }}</span><b>{{ formatNumber(row.thueDaNop) }}/{{ formatNumber(row.thuePhaiNop) }} bạc</b><small>{{ row.trangThai === 'DA_THU' ? 'Đã nộp triều đình' : 'Còn thiếu thuế' }}</small></div><div class="tax-history" v-for="row in data.resourceTaxSummary" :key="`resource-${row.id}`"><span>Năm {{ row.nam }} · {{ resourceCatalog[row.loai]?.name || row.loai }}</span><b>{{ formatNumber(row.thueDaNop) }}/{{ formatNumber(row.thuePhaiNop) }}</b><small>{{ row.trangThai === 'DA_THU' ? 'Đã nộp tài nguyên' : 'Còn thiếu tài nguyên' }}</small></div></template></article>
    </section>

    <footer class="icon-credit">Hình biểu tượng: Lorc và Delapouite từ Game-icons.net, giấy phép CC BY 3.0.</footer>
  </div>
</template>

<style scoped>
.currency-board{margin:18px 0}.currency-grid{display:grid;grid-template-columns:1fr 1fr 1.2fr;gap:14px}.money-card,.exchange-card{border:1px solid rgba(220,190,120,.2);border-radius:18px;padding:18px;display:flex;gap:14px;background:linear-gradient(135deg,rgba(255,255,255,.045),rgba(255,255,255,.012))}.money-card>span{font-size:34px}.money-card div{display:grid;gap:4px}.money-card b{font-size:25px}.money-card em{font-size:12px;line-height:1.45;color:var(--muted)}.money-card.gold{border-color:rgba(246,196,70,.38);box-shadow:inset 0 0 24px rgba(246,196,70,.05)}.exchange-card{display:grid}.exchange-card label{display:grid;gap:5px;font-size:12px}.exchange-card select,.exchange-card input,.payment-choice select{min-height:40px;border-radius:11px;border:1px solid rgba(220,190,120,.22);background:#15130f;color:inherit;padding:0 11px}.exchange-card small{color:var(--muted)}.payment-choice{display:flex;align-items:center;gap:9px;font-size:13px}@media(max-width:900px){.currency-grid{grid-template-columns:1fr}.payment-choice{align-items:flex-start;flex-direction:column}}
.royal-tax-link{padding:15px;display:grid;grid-template-columns:auto 1fr auto;gap:12px;align-items:center;border:1px solid rgba(221,179,83,.22);border-radius:17px;background:rgba(215,163,55,.055)}.royal-tax-link>svg{color:#e7bd62}.royal-tax-link>span{display:grid;gap:3px}.royal-tax-link small{color:var(--muted)}@media(max-width:700px){.royal-tax-link{grid-template-columns:auto 1fr}.royal-tax-link>a{grid-column:1/-1;text-align:center}}
.building-filters{display:grid;grid-template-columns:minmax(220px,1fr) 180px 170px auto;gap:9px;align-items:center;margin:14px 0;padding:12px;border:1px solid rgba(220,190,120,.14);border-radius:15px;background:rgba(255,255,255,.025)}.building-filters input,.building-filters select{min-height:40px;padding:0 11px;border:1px solid rgba(220,190,120,.22);border-radius:10px;background:#15130f;color:inherit}.building-card{position:relative;overflow:hidden;transition:border-color .2s,box-shadow .2s,transform .2s}.building-card.tier-medium{border-color:#559c67}.building-card.tier-high{border-color:#4c8fc7;box-shadow:inset 0 0 24px #397eb118}.building-card.tier-epic{border-color:#a16cce;box-shadow:0 0 18px #8f58bc22,inset 0 0 28px #8f58bc16}.building-card.tier-legendary{border-color:#f0c85e;box-shadow:0 0 24px #e7b93a38,inset 0 0 35px #e7b93a20;animation:legendaryPulse 2.4s ease-in-out infinite}.building-card.tier-epic:after,.building-card.tier-legendary:after{content:'✦';position:absolute;right:10px;top:7px;color:#f5d779;animation:sparkle 1.8s ease-in-out infinite}@keyframes legendaryPulse{50%{box-shadow:0 0 34px #e7b93a55,inset 0 0 42px #e7b93a28}}@keyframes sparkle{50%{opacity:.25;transform:scale(.7) rotate(25deg)}}@media(max-width:760px){.building-filters{grid-template-columns:1fr 1fr}.building-filters input{grid-column:1/-1}}
</style>
