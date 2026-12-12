<script setup>
import { computed, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue';
import { Castle, ChevronLeft, Clock, CloudRain, Shield, Swords, TentTree, Wheat, X } from '@lucide/vue';
import CountdownText from './CountdownText.vue';
import { acquireFocusMode } from '../utils/activityManager.js';
import { battleActionCatalog, defenseSupplyCatalog, formationCatalog, formationSchoolCatalog, tacticCatalog, terrainCatalog, unitCatalog, weatherCatalog } from '../data/militaryCatalog.js';
import { formatNumber } from '../utils/format.js';

const props = defineProps({ live: { type: Object, required: true }, busy: Boolean });
const emit = defineEmits(['close', 'command', 'advance']);
const battle = computed(() => props.live.battle);
const wall = computed(() => props.live.scene.wall || {});
const camp = computed(() => props.live.scene.camp || {});
const wallState = computed(() => wall.value.wallIntegrity > 80 ? 'Nguyên vẹn' : wall.value.wallIntegrity > 45 ? 'Rạn nứt' : wall.value.wallIntegrity > 0 ? 'Vỡ lớn' : 'Đã mở lỗ công thành');
function defaultSide(live) {
  return live.permissions.raider && !live.permissions.directDefender ? 'VIEN_QUAN' : live.permissions.attacker ? 'TAN_CONG' : 'PHONG_THU';
}
const side = ref(defaultSide(props.live));
const order = reactive({
  formation: side.value === 'TAN_CONG' ? battle.value.tranDiaTanCong : side.value === 'VIEN_QUAN' ? 'PHUC_KICH' : battle.value.tranDiaPhongThu,
  tactic: side.value === 'TAN_CONG' ? 'PHA_THANH' : side.value === 'VIEN_QUAN' ? 'DOT_KICH' : 'GIU_TRAN',
  action: side.value === 'VIEN_QUAN' ? 'TAP_KICH_TRAI' : 'TIEP_TUC',
  defenseSupply: null,
  deputyId: null,
  note: '',
});
const suggestions = computed(() => side.value === 'TAN_CONG' ? props.live.formations.attacker : props.live.formations.defender);
const selectedFormation = computed(() => suggestions.value?.find((item) => item.code === order.formation) || null);
const enemyFormationCode = computed(() => side.value === 'TAN_CONG' ? battle.value.tranDiaPhongThu : battle.value.tranDiaTanCong);
const commanders = computed(() => side.value === 'TAN_CONG' ? battle.value.thanhTanCong?.tuongLinh || [] : battle.value.thanhPhongThu?.tuongLinh || []);
const activeCommanderId = computed(() => side.value === 'TAN_CONG' ? battle.value.lucLuongTanCong?.commanderId || commanders.value[0]?.id : battle.value.lucLuongPhongThu?.commanderId || commanders.value[0]?.id);
const activeRelations = computed(() => side.value === 'TAN_CONG' ? props.live.generalRelations?.attacker || [] : props.live.generalRelations?.defender || []);
const actionOptions = computed(() => side.value === 'TAN_CONG' ? ['TIEP_TUC', 'DONG_TRAI', 'RUT_LUI'] : side.value === 'VIEN_QUAN' ? ['TAP_KICH_TRAI'] : ['TIEP_TUC', 'TRUY_KICH', 'TAP_KICH_TRAI', 'DAU_HANG']);
const defenseStocks = computed(() => battle.value.thanhPhongThu?.vatTuThuThanh || []);
const latestRound = computed(() => battle.value.cacHiep?.[0]);
const latestEffect = computed(() => latestRound.value?.baoCao?.effect || null);
const terrainInfo = computed(() => terrainCatalog[battle.value.diaHinh] || [battle.value.diaHinh, '🗺️']);

function syncOrderForSide(value) {
  order.formation = value === 'TAN_CONG' ? battle.value.tranDiaTanCong : value === 'VIEN_QUAN' ? 'PHUC_KICH' : battle.value.tranDiaPhongThu;
  order.tactic = value === 'TAN_CONG' ? 'PHA_THANH' : value === 'VIEN_QUAN' ? 'DOT_KICH' : 'GIU_TRAN';
  order.action = value === 'VIEN_QUAN' ? 'TAP_KICH_TRAI' : 'TIEP_TUC';
  order.defenseSupply = null;
  order.deputyId = null;
}
watch(side, syncOrderForSide);
watch(() => props.live.battle.id, () => {
  side.value = defaultSide(props.live);
  syncOrderForSide(side.value);
  order.note = '';
});

function unit(type) { return unitCatalog[type] || { emoji: '⚔️', name: type }; }
function formationName(code) { return formationCatalog[code] || suggestions.value?.find((item) => item.code === code)?.name || code; }
function schoolMeta(school) { return formationSchoolCatalog[school] || { short: school || '', color: '#d4ad72' }; }
function matchupTone(relation) {
  if (relation === 'COUNTER' || relation === 'SCHOOL_COUNTER') return 'counter';
  if (relation === 'WEAK' || relation === 'SCHOOL_WEAK') return 'weak';
  return 'neutral';
}
function deputyRelationTag(personId) {
  const cmdId = Number(activeCommanderId.value);
  if (!cmdId || Number(personId) === cmdId) return '';
  const rel = activeRelations.value.find((row) => (row.tuongAId === cmdId && row.tuongBId === personId) || (row.tuongBId === cmdId && row.tuongAId === personId));
  if (!rel) return '';
  const map = { HUYNH_DE: '★ Huynh đệ (+Hợp kích)', SU_DO: '★ Sư đồ (+Hợp kích)', BANG_HUU: '• Bằng hữu', KINH_DICH: '⚠ Kình địch', THU_DICH: '⚠ Thù địch' };
  return map[rel.loai] || '';
}
function submit() { emit('command', { side: side.value, ...order }); }
function blockStyle(block) { return { left: `${block.x}%`, top: `${block.y}%`, '--unit-color': unit(block.type).color }; }
let releaseFocus = null;
onMounted(() => { releaseFocus = acquireFocusMode('LIVE_BATTLEFIELD'); });
onBeforeUnmount(() => { if (releaseFocus) releaseFocus(); });
</script>

<template>
  <div class="battlefield-overlay" role="dialog" aria-modal="true">
    <section class="battlefield-panel">
      <header class="battlefield-head">
        <button class="icon-button" @click="$emit('close')"><ChevronLeft /></button>
        <div>
          <small>Chiến trường trực tiếp · hiệp {{ battle.hiepHienTai }}/{{ battle.hiepToiDa }} · {{ terrainInfo[1] }} {{ terrainInfo[0] }}</small>
          <h2>{{ battle.ten }}</h2>
        </div>
        <span v-if="battle.trangThai === 'DANG_DIEN_RA' && (battle.hiepKetThucAt || battle.congKichAt)" class="head-clock">
          <Clock :size="15" /> <CountdownText :to="battle.hiepKetThucAt || battle.congKichAt" />
        </span>
        <span><CloudRain /> {{ weatherCatalog[battle.thoiTiet]?.[0] || battle.thoiTiet }}</span>
        <button class="icon-button" @click="$emit('close')"><X /></button>
      </header>
      <div class="battlefield-status"><span><Swords /> Phe công {{ battle.tiLeTanCong }}%</span><b><i :style="{ width: `${battle.tiLeTanCong}%` }" /></b><span><Shield /> Phe thủ {{ (100 - battle.tiLeTanCong).toFixed(1) }}%</span></div>
      <div class="battlefield-canvas" :class="[`weather-${battle.thoiTiet.toLowerCase()}`, `effect-${String(latestEffect || '').toLowerCase()}`]">
        <section class="army-zone attacker-zone" :class="`formation-${battle.tranDiaTanCong.toLowerCase()}`"><header>{{ battle.thanhTanCong?.ten }}<small>{{ formationName(battle.tranDiaTanCong) }}</small></header><div class="formation-guide" /><figure v-for="(block,index) in live.scene.attackerBlocks" :key="`a-${block.type}-${index}-${battle.hiepHienTai}`" class="troop-block" :style="blockStyle(block)" :title="`${unit(block.type).name}: ${formatNumber(block.amount)}`"><img :src="unit(block.type).icon" alt="" @error="$event.currentTarget.style.display='none';$event.currentTarget.nextElementSibling.style.display='block'" /><span>{{ unit(block.type).emoji }}</span><b>{{ formatNumber(block.amount) }}</b><em v-if="block.multiplier > 1">×{{ block.multiplier }}</em></figure><div v-if="camp.active" class="camp-art"><TentTree /><b>Doanh trại cấp {{ camp.level }}</b><small>{{ formatNumber(camp.guard || 0) }} quân canh</small></div></section>
        <section class="siege-zone"><div class="wall-art" :class="{ cracked: wall.wallIntegrity <= 80, broken: wall.wallIntegrity <= 45, breached: wall.wallIntegrity <= 0 }"><i /><i /><i /><Castle /></div><strong>{{ wallState }} · tường {{ Math.round(wall.wallIntegrity ?? 100) }}% · cổng {{ Math.round(wall.gateIntegrity ?? 100) }}%</strong><small>{{ wall.defenses?.length ? wall.defenses.map(item => defenseSupplyCatalog[item] || item).join(' · ') : 'Không dùng vật tư trong hiệp gần nhất' }}</small></section>
        <section class="army-zone defender-zone" :class="`formation-${battle.tranDiaPhongThu.toLowerCase()}`"><header>{{ battle.thanhPhongThu?.ten }}<small>{{ formationName(battle.tranDiaPhongThu) }}</small></header><div class="formation-guide" /><figure v-for="(block,index) in live.scene.defenderBlocks" :key="`d-${block.type}-${index}-${battle.hiepHienTai}`" class="troop-block" :style="blockStyle(block)" :title="`${unit(block.type).name}: ${formatNumber(block.amount)}`"><img :src="unit(block.type).icon" alt="" @error="$event.currentTarget.style.display='none';$event.currentTarget.nextElementSibling.style.display='block'" /><span>{{ unit(block.type).emoji }}</span><b>{{ formatNumber(block.amount) }}</b><em v-if="block.multiplier > 1">×{{ block.multiplier }}</em></figure></section>
        <div v-if="latestEffect === 'ROLLING_STONE'" :key="`stone-${battle.hiepHienTai}`" class="round-effect stones"><i v-for="n in 4" :key="n" /></div><div v-else-if="latestEffect === 'BOILING_OIL'" :key="`oil-${battle.hiepHienTai}`" class="round-effect oil">♨️</div><div v-else-if="latestEffect === 'BOLT_VOLLEY'" :key="`bolt-${battle.hiepHienTai}`" class="round-effect bolts">➶ ➶ ➶</div><div v-else-if="latestEffect === 'FIRE_POT'" :key="`fire-${battle.hiepHienTai}`" class="round-effect fire">🔥</div><div v-else-if="latestEffect === 'CAMP_AMBUSH'" :key="`raid-${battle.hiepHienTai}`" class="round-effect raid">⚔ Tập kích doanh trại</div>
      </div>
      <div class="battlefield-columns">
        <article class="command-board">
          <h3>Quân lệnh hiệp kế</h3>
          <template v-if="battle.trangThai === 'DANG_DIEN_RA' && (live.permissions.attacker || live.permissions.defender)">
            <div v-if="live.permissions.attacker && live.permissions.defender" class="side-switch">
              <button :class="{active:side==='TAN_CONG'}" @click="side='TAN_CONG'">Phe công</button>
              <button :class="{active:side==='PHONG_THU'}" @click="side='PHONG_THU'">Phe thủ</button>
            </div>
            <label>Trận pháp
              <select v-model="order.formation">
                <option v-for="item in suggestions" :key="item.code" :value="item.code" :disabled="!item.eligible">
                  {{ item.name }} [{{ item.schoolName }}]{{ item.matchup && item.matchup.relation !== 'NEUTRAL' ? ` · ${item.matchup.label}` : '' }}{{ item.command?.disorder ? ' · ⚠ Trận loạn' : item.command?.thienBien ? ' · ✦ Thiên biến' : '' }} — {{ item.eligible ? 'đủ quân' : `thiếu ${Object.entries(item.missing).map(([k,v]) => `${unit(k).name} ${v}`).join(', ')}` }}
                </option>
              </select>
            </label>
            <div v-if="selectedFormation" class="formation-tactical-box">
              <div class="tactical-badges">
                <span class="school-pill" :style="{ '--school-color': schoolMeta(selectedFormation.school).color }">{{ schoolMeta(selectedFormation.school).short }}</span>
                <span v-if="selectedFormation.matchup" class="matchup-pill" :data-tone="matchupTone(selectedFormation.matchup.relation)">vs {{ formationName(enemyFormationCode) }}: {{ selectedFormation.matchup.label }}</span>
                <span v-if="selectedFormation.cavalryCounter" class="intel-pill">Chống kỵ −{{ Math.round((1 - selectedFormation.cavalryCounter) * 100) }}%</span>
              </div>
              <div v-if="selectedFormation.command" class="tactical-command-note" :class="{ warn: selectedFormation.command.disorder, god: selectedFormation.command.thienBien }">
                <b v-if="selectedFormation.command.disorder">⚠ {{ selectedFormation.command.note }}</b>
                <b v-else-if="selectedFormation.command.thienBien">✦ {{ selectedFormation.command.note }}</b>
                <small v-else>Trí/Mưu chỉ huy {{ selectedFormation.command.commandIntel }}{{ selectedFormation.minIntel ? ` / yêu cầu ${selectedFormation.minIntel}` : '' }} · Thành thạo cấp {{ selectedFormation.command.masteryLevel }} · Cơ động {{ Math.round((selectedFormation.mobility || 1) * 100) }}%</small>
              </div>
            </div>
            <label>Chiến thuật<select v-model="order.tactic"><option v-for="(name,code) in tacticCatalog" :key="code" :value="code">{{ name }}</option></select></label>
            <label>Quyết định sau hiệp<select v-model="order.action"><option v-for="code in actionOptions" :key="code" :value="code">{{ battleActionCatalog[code] }}</option></select></label>
            <label v-if="side==='PHONG_THU'">Vật tư dùng một lần<select v-model="order.defenseSupply"><option :value="null">Không dùng</option><option v-for="item in defenseStocks" :key="item.id" :value="item.loai" :disabled="item.soLuong < 1">{{ defenseSupplyCatalog[item.loai] || item.loai }} · còn {{ item.soLuong }}</option></select></label>
            <label>Phó tướng
              <select v-model.number="order.deputyId">
                <option :value="null">Hệ thống tự chọn</option>
                <option v-for="person in commanders" :key="person.id" :value="person.id" :disabled="person.id === activeCommanderId">
                  {{ person.ten }} · Thống {{ person.thongLinh }} · Trí {{ person.triLuc ?? person.muuLuoc }}{{ deputyRelationTag(person.id) ? ` · ${deputyRelationTag(person.id)}` : '' }}
                </option>
              </select>
            </label>
            <label>Ghi chú<input v-model="order.note" placeholder="Giữ dự bị, đánh cổng phía đông..." /></label>
            <button class="button button-primary" :disabled="busy" @click="submit">Xếp trận cho hiệp kế</button>
            <button class="button button-secondary" :disabled="busy" @click="$emit('advance',1)">Đánh nhanh 1 hiệp</button>
            <button class="button button-secondary" :disabled="busy" @click="$emit('advance',3)">Tua nhanh 3 hiệp</button>
          </template>
          <p v-else-if="battle.trangThai !== 'DANG_DIEN_RA'" class="battle-ended-note">Trận này đã kết thúc: {{ battle.ketThucLyDo || battle.pheThang || 'đã phân thắng bại' }}. Không thể đổi đội hình sau khi hạ lệnh kết thúc.</p>
          <p v-else>Chỉ người quản lý một trong hai thành mới được ra quân lệnh.</p>
        </article>
        <article class="supply-board"><h3><Wheat /> Quân nhu và thương vong</h3><p>Phe công còn <b>{{ formatNumber((battle.luongThaoTanCong || 0) - (battle.tieuHaoTichLuy?.attackerFood || 0)) }}</b> lương</p><p>Phe thủ còn <b>{{ formatNumber((battle.luongThaoPhongThu || 0) - (battle.tieuHaoTichLuy?.defenderFood || 0)) }}</b> lương</p><p>Phe công đã mất <b>{{ formatNumber(battle.tieuHaoTichLuy?.attacker || 0) }}</b> quân</p><p>Phe thủ đã mất <b>{{ formatNumber(battle.tieuHaoTichLuy?.defender || 0) }}</b> quân</p><small>Đóng trại cần 120 gỗ lần đầu và tốn thêm lương; trại có thể bị tập kích. Rút lui có thể bị truy sát. Bão tuyết tiêu hao 135% quân lương.</small></article>
        <article class="round-ledger">
          <h3>Diễn biến từng hiệp</h3>
          <div v-for="round in battle.cacHiep" :key="round.id">
            <b>Hiệp {{ round.soHiep }} · {{ formationCatalog[round.tranPhapTanCong] || round.tranPhapTanCong }} ↔ {{ formationCatalog[round.tranPhapPhongThu] || round.tranPhapPhongThu }}</b>
            <span>{{ round.baoCao?.summary }}</span>
            <ul v-if="round.baoCao?.tactics?.specialEvents?.length" class="tactical-events">
              <li v-for="(evt, idx) in round.baoCao.tactics.specialEvents" :key="idx">{{ evt }}</li>
            </ul>
            <small>Phe công chết/mất sức {{ formatNumber(round.tonThat?.attacker || 0) }} · phe thủ {{ formatNumber(round.tonThat?.defender || 0) }} · tường -{{ round.satThuongTuongThanh }}%</small>
          </div>
          <p v-if="!battle.cacHiep?.length">Hai bên đang chuẩn bị hiệp đầu.</p>
        </article>
      </div>
    </section>
  </div>
</template>

<style scoped>
.battlefield-overlay{position:fixed;inset:0;z-index:80;background:#080b0ddd;display:grid;place-items:center;padding:10px}.battlefield-panel{width:min(1500px,100%);height:min(940px,98vh);overflow:auto;background:#14120f;border:1px solid #8c713a;border-radius:16px;color:#f6e7c3}.battlefield-head{position:sticky;top:0;z-index:20;display:flex;align-items:center;gap:14px;padding:12px 16px;background:#17140ff5;border-bottom:1px solid #57492f}.battlefield-head div{flex:1}.battlefield-head h2{margin:2px 0;font-size:1.2rem}.battlefield-head span{display:flex;gap:7px;align-items:center}.head-clock{padding:4px 10px;border:1px solid #6b5835;border-radius:999px;background:#241e14;color:#efd59a;font-size:.82rem;font-weight:700}.icon-button{border:0;background:#302a20;color:#f6e7c3;border-radius:9px;padding:8px;display:grid}.battlefield-status{display:grid;grid-template-columns:auto 1fr auto;gap:12px;align-items:center;padding:10px 18px}.battlefield-status span{display:flex;gap:6px}.battlefield-status>b{height:9px;background:#53708a;border-radius:9px;overflow:hidden}.battlefield-status i{display:block;height:100%;background:#a84d40}.battlefield-canvas{position:relative;display:grid;grid-template-columns:minmax(0,1fr) 190px minmax(0,1fr);gap:5px;height:430px;margin:0 14px;padding:10px;background:linear-gradient(#50636c55,#66704d55),repeating-linear-gradient(90deg,#fff0 0 48px,#fff1 49px);border:1px solid #655b46;border-radius:14px;overflow:hidden}.army-zone{position:relative;min-width:0}.army-zone header{position:absolute;z-index:8;top:3px;left:0;right:0;text-align:center;font-weight:700}.army-zone header small{display:block;color:#d6ba80}.troop-block{position:absolute;z-index:5;width:42px;height:50px;margin:0;transform:translate(-50%,-50%);display:grid;place-items:center;background:#171a18df;border:1px solid var(--unit-color);border-radius:7px;transition:left .55s ease,top .55s ease;box-shadow:0 2px 5px #0008}.troop-block img{width:24px;height:24px}.troop-block span{display:none}.troop-block b{font-size:.58rem}.troop-block em{position:absolute;right:1px;top:0;color:#ffd77d;font-size:.55rem}.formation-guide{position:absolute;inset:55px 8% 8%;opacity:.28;pointer-events:none}.formation-vien_tran .formation-guide{border:2px dashed #dfc98c;border-radius:50%}.formation-bat_quai .formation-guide{border:2px dashed #c795f2;clip-path:polygon(30% 0,70% 0,100% 30%,100% 70%,70% 100%,30% 100%,0 70%,0 30%);background:#bb78d122}.formation-phong_thi .formation-guide{clip-path:polygon(50% 0,100% 72%,62% 58%,62% 100%,38% 100%,38% 58%,0 72%);background:#dfc98c55}.formation-nhan_tu .formation-guide{border-left:2px dashed #dfc98c;border-right:2px dashed #dfc98c;clip-path:polygon(0 0,100% 0,55% 100%,45% 100%)}.siege-zone{z-index:6;display:grid;place-content:center;text-align:center}.wall-art{height:170px;display:flex;align-items:end;justify-content:center;color:#ae9874}.wall-art i{width:24px;height:105px;background:#887252;border:2px solid #463a2c}.wall-art svg{width:62px;height:62px}.wall-art.cracked i:nth-child(2){transform:translateY(8px) rotate(3deg)}.wall-art.broken i:nth-child(2){height:48px;transform:rotate(9deg)}.wall-art.breached i:nth-child(2){visibility:hidden}.siege-zone small{max-width:185px;color:#c9bda7}.camp-art{position:absolute;z-index:4;left:8px;bottom:8px;display:grid;justify-items:center;color:#eed69c}.camp-art svg{width:38px}.camp-art small{font-size:.6rem}.round-effect{position:absolute;z-index:12;pointer-events:none}.stones{left:47%;top:42%;display:flex;gap:7px}.stones i{width:18px;height:18px;border-radius:50%;background:#6b6256;animation:stone-roll 1.2s ease-out both}.stones i:nth-child(2){animation-delay:.12s}.stones i:nth-child(3){animation-delay:.24s}.stones i:nth-child(4){animation-delay:.36s}.oil{left:43%;top:40%;font-size:3rem;animation:effect-fall 1s both}.bolts{left:45%;top:35%;font-size:2rem;animation:bolt-shot .8s both}.fire{left:40%;top:45%;font-size:3rem;animation:effect-fall 1.2s both}.raid{left:12%;bottom:14%;padding:8px;background:#631f1ddd;border:1px solid #e87c68;animation:flash-once 1s both}.battlefield-columns{display:grid;grid-template-columns:1.15fr .72fr 1.25fr;gap:12px;padding:14px}.battlefield-columns article{background:#211d17;border:1px solid #4d4332;border-radius:12px;padding:14px}.command-board label{display:grid;gap:5px;margin:7px 0}.command-board select,.command-board input{width:100%;background:#15130f;color:#f6e7c3;border:1px solid #655b46;border-radius:7px;padding:8px}.command-board button{margin:5px 5px 0 0}.side-switch{display:flex;gap:5px}.side-switch button{flex:1;background:#302a20;color:#dcc898;border:1px solid #655b46;padding:7px}.side-switch button.active{background:#80483c;color:white}.formation-tactical-box{display:grid;gap:6px;margin:6px 0 9px;padding:9px 10px;border:1px solid #594b34;border-radius:9px;background:#17140f}.tactical-badges{display:flex;flex-wrap:wrap;gap:6px}.school-pill,.matchup-pill,.intel-pill{padding:3px 8px;border-radius:999px;font-size:.72rem;font-weight:700}.school-pill{border:1px solid var(--school-color);color:var(--school-color);background:color-mix(in srgb,var(--school-color) 14%,#14120f)}.matchup-pill[data-tone=counter]{border:1px solid #4d8a5e;background:#162a1d;color:#8ee2a4}.matchup-pill[data-tone=weak]{border:1px solid #9c4a42;background:#2e1614;color:#f29c94}.matchup-pill[data-tone=neutral]{border:1px solid #5c5342;background:#221f19;color:#cfc2aa}.intel-pill{border:1px solid #4e7d94;background:#15232b;color:#93d0ec}.tactical-command-note{font-size:.76rem;color:#c9bda7;line-height:1.4}.tactical-command-note.warn{color:#f5a495}.tactical-command-note.god{color:#e2b8ff}.supply-board h3{display:flex;gap:7px}.round-ledger{max-height:350px;overflow:auto}.round-ledger div{display:grid;gap:3px;padding:8px 0;border-bottom:1px solid #ffffff12}.round-ledger span,.round-ledger small{color:#c9bda7}.tactical-events{margin:4px 0;padding:0;list-style:none;display:grid;gap:3px}.tactical-events li{padding:4px 8px;border-left:2px solid #d4ad72;border-radius:4px;background:#2b2419;color:#efd8a7;font-size:.74rem}@keyframes stone-roll{to{transform:translate(-360px,150px) rotate(520deg)}}@keyframes effect-fall{to{transform:translate(-190px,130px);opacity:.2}}@keyframes bolt-shot{to{transform:translate(-250px,60px);opacity:.15}}@keyframes flash-once{50%{filter:brightness(2)}}@media(max-width:950px){.battlefield-canvas{grid-template-columns:1fr 120px 1fr;height:350px}.troop-block{width:34px;height:40px}.troop-block img{width:19px;height:19px}.battlefield-columns{grid-template-columns:1fr}.battlefield-head span{display:none}}
.battle-ended-note{padding:12px;background:#3a211b;border:1px solid #9c5b47;border-radius:9px;color:#ffd5c3;line-height:1.55}
</style>
