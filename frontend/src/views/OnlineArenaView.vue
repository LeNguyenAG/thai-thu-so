<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import {
  Bot,
  CheckCircle2,
  Crown,
  Flag,
  Gamepad2,
  Globe,
  Grid3x3,
  LogOut,
  Map as MapIcon,
  Plus,
  RefreshCw,
  Send,
  Shield,
  Swords,
  UserPlus,
  Users,
  Wifi,
} from '@lucide/vue';
import api, { apiError } from '../api/axios.js';
import LoadingState from '../components/LoadingState.vue';
import ConquestBattleCanvas from '../components/ConquestBattleCanvas.vue';
import ArenaBattleCanvas from '../components/ArenaBattleCanvas.vue';
import OnlineChessBattle from '../components/OnlineChessBattle.vue';
import SeasonTerritoryMap from '../components/SeasonTerritoryMap.vue';
import { useAuthStore } from '../stores/auth.store.js';
import { useMultiplayerStore } from '../stores/multiplayer.store.js';
import { buildGridFromPreset } from '../data/arenaEngine.js';
import { loadControlProfiles, saveControlProfiles } from '../data/conquestControls.js';
import { loadArenaControls, saveArenaControls } from '../data/arenaControls.js';
import { deepClone } from '../utils/activityManager.js';

const route = useRoute();
const router = useRouter();
const auth = useAuthStore();
const mp = useMultiplayerStore();

const loading = ref(true);
const error = ref('');
const notice = ref('');
const bootstrap = ref(null);
const createGameType = ref('CONQUEST');
const createSlots = ref(4);
const createTeamMode = ref('FFA');
const createRegionCode = ref('');
const createTitle = ref('');
const joinCodeInput = ref('');
const chatInput = ref('');
const invitedIds = ref(new Set());
const showSeasonMap = ref(true);

const conquestControls = ref(loadControlProfiles('PVE_1P'));
const arenaControls = ref(loadArenaControls('PVE_AI'));
const playingRoom = ref(null);
const matchSummary = ref(null);
let unsubStart = null;

const TEAM_OPTIONS = [
  { id: 'FFA', label: '⚔️ Tự Do (Độc lập)' },
  { id: 'TEAM_1', label: '🔴 Đội 1 (Liên Minh Đỏ)' },
  { id: 'TEAM_2', label: '🔵 Đội 2 (Liên Minh Xanh)' },
  { id: 'TEAM_3', label: '🟢 Đội 3 (Liên Minh Lục)' },
];

const regionsList = computed(() => bootstrap.value?.regions || []);
const regionsByCode = computed(() => Object.fromEntries(regionsList.value.map((r) => [r.code, r])));

const myUserId = computed(() => String(auth.user?.id || ''));
const myRegionCode = computed(() => auth.primaryThanh?.chau || auth.primaryThanh?.vungKiemSoat || 'TU_LE');
const myRegionName = computed(() => regionsByCode.value[myRegionCode.value]?.name || myRegionCode.value);
const canAdvanceSeason = computed(() => ['ADMIN', 'KING'].includes(auth.user?.systemRole));

const activeRoom = computed(() => mp.activeRoom);
const isHost = computed(() => Boolean(activeRoom.value && String(activeRoom.value.hostUserId) === myUserId.value));
const mySlot = computed(() => activeRoom.value?.slots?.find((s) => s.kind === 'HUMAN' && String(s.userId) === myUserId.value) || null);
const allHumansReady = computed(() => {
  const humans = (activeRoom.value?.slots || []).filter((s) => s.kind === 'HUMAN');
  return humans.length > 0 && humans.every((s) => s.ready);
});
const hasOpenSlot = computed(() => Boolean(activeRoom.value?.slots?.some((s) => s.kind === 'OPEN')));

function resolveSeasonEmpireForRegion(regionCode) {
  const terr = mp.season?.territories?.[regionCode];
  const empireCode = terr?.dominantEmpireCode || terr?.shares?.[0]?.empireCode || regionCode;
  const empireObj = (mp.empires || []).find((e) => e.empireCode === empireCode) || null;
  const extraRegionShares = [];
  if (mp.season?.territories) {
    for (const [rCode, t] of Object.entries(mp.season.territories)) {
      if (rCode === regionCode) continue;
      const sh = t.shares?.find((s) => s.empireCode === empireCode);
      if (sh && sh.share >= 30) extraRegionShares.push({ regionCode: rCode, share: sh.share });
    }
  }
  return {
    empireCode,
    empireName: empireObj?.empireName || regionsByCode.value[empireCode]?.name || regionCode,
    extraRegionShares,
    weightedRegions: empireObj?.weightedRegions || 1,
  };
}

function regionOptionLabel(r) {
  const terr = mp.season?.territories?.[r.code];
  if (!terr) return r.name;
  if (terr.isSplit) {
    const desc = terr.shares.slice(0, 2).map((s) => `${s.share}% ${s.empireShort || s.empireName}`).join('/');
    return `${r.name} (🌗 ${desc})`;
  }
  const owner = terr.shares?.[0];
  if (owner && owner.empireCode !== r.code) {
    return `${r.name} (thuộc ${owner.empireName})`;
  }
  const emp = (mp.empires || []).find((e) => e.empireCode === r.code);
  if (emp && emp.weightedRegions > 1) {
    return `${r.name} · Đế chế ${emp.weightedRegions} vùng`;
  }
  return r.name;
}

const onlineConquestConfig = computed(() => {
  if (!playingRoom.value || playingRoom.value.gameType !== 'CONQUEST' || !bootstrap.value) return null;
  const factions = playingRoom.value.slots.map((slot) => {
    const dbReg = regionsByCode.value[slot.regionCode];
    const emp = resolveSeasonEmpireForRegion(slot.regionCode);
    const labelBase = emp.empireCode !== slot.regionCode
      ? `${emp.empireName} (${dbReg?.short || slot.regionName})`
      : (dbReg?.name || slot.regionName || slot.regionCode);
    return {
      id: slot.factionId,
      teamId: slot.teamId || 'FFA',
      regionCode: slot.regionCode,
      empireCode: emp.empireCode,
      extraRegionShares: emp.extraRegionShares,
      regionName: labelBase,
      baseName: labelBase,
      name: slot.kind === 'HUMAN' ? `${labelBase} (${slot.displayName})` : `${labelBase} (AI)`,
      color: slot.color,
      isAi: slot.kind === 'AI',
      militaryScore: 0,
      carryoverReserve: 0,
      aiExp: 3,
      generals: deepClone(dbReg?.generals || []).map((g) => ({ ...g, stationedCode: null })),
    };
  });
  return {
    controlMode: 'ONLINE_MP',
    regions: bootstrap.value.regions,
    factions,
  };
});

const onlineArenaConfig = computed(() => {
  if (!playingRoom.value || playingRoom.value.gameType !== 'ARENA' || !bootstrap.value) return null;
  const leftSlot = playingRoom.value.slots[0];
  const rightSlot = playingRoom.value.slots[1];
  const regL = deepClone(regionsByCode.value[leftSlot.regionCode] || regionsList.value[0]);
  const regR = deepClone(regionsByCode.value[rightSlot.regionCode] || regionsList.value[1]);
  const empL = resolveSeasonEmpireForRegion(leftSlot.regionCode);
  const empR = resolveSeasonEmpireForRegion(rightSlot.regionCode);
  const buildSide = (reg, emp, preset) => ({
    region: { ...reg, name: emp.empireCode !== reg.code ? `${emp.empireName} (${reg.short})` : reg.name },
    buffs: {},
    grid: buildGridFromPreset({
      presetKey: preset,
      normalCount: Math.min(22, 18 + Math.min(4, Math.floor(emp.weightedRegions - 1))),
      eliteCount: Math.min(3, reg.eliteSoldiers || 3),
      fortCount: 3,
      generalRoles: (reg.generals || []).slice(0, 2).map((g) => g.role),
    }),
    items: ['KHIEN_KIEN_CO', 'PHAN_KICH', 'TIEP_VIEN_NHANH', 'NHIEU_LOAN', 'DIEM_BAN_CHUAN_XAC'],
    canReinforce: true,
  });
  return {
    mode: rightSlot.kind === 'AI' ? 'PVE_AI' : 'PVP_2P',
    matchupLabel: `Online #${playingRoom.value.id} · ${empL.empireName} (${leftSlot.displayName}) vs ${empR.empireName} (${rightSlot.displayName})`,
    roundNumber: 1,
    left: buildSide(regL, empL, 'PHUONG_TRAN'),
    right: buildSide(regR, empR, 'NGU_LAN'),
  };
});

async function refreshLobby() {
  error.value = '';
  try {
    await Promise.all([mp.fetchRooms(), mp.fetchGovernors(), mp.fetchInvites(), mp.fetchSeason()]);
    if (route.params.roomId && (!mp.activeRoom || mp.activeRoom.id !== String(route.params.roomId).toUpperCase())) {
      try {
        await mp.fetchRoom(route.params.roomId);
      } catch {
        router.replace('/dau-online');
      }
    }
  } catch (err) {
    error.value = apiError(err, 'Không thể tải danh sách phòng Online.');
  }
}

async function initPage() {
  loading.value = true;
  error.value = '';
  try {
    mp.connect();
    const { data } = await api.get('/arena/bootstrap');
    bootstrap.value = data;
    createRegionCode.value = myRegionCode.value;
    await refreshLobby();
  } catch (err) {
    error.value = apiError(err, 'Không thể khởi tạo Sảnh Đấu Online.');
  } finally {
    loading.value = false;
  }
}

async function handleCreateRoom() {
  error.value = '';
  try {
    const slots = createGameType.value === 'CONQUEST' ? createSlots.value : 2;
    const room = await mp.createRoom({
      gameType: createGameType.value,
      maxSlots: slots,
      teamMode: createGameType.value === 'CONQUEST' ? createTeamMode.value : 'FFA',
      regionCode: createRegionCode.value || myRegionCode.value,
      title: createTitle.value,
    });
    notice.value = `Đã tạo phòng #${room.id}! Mời Thái Thú khác ở bên phải hoặc bấm "Điền Bot AI" rồi Khai Chiến!`;
    router.replace(`/dau-online/${room.id}`);
  } catch (err) {
    error.value = apiError(err, 'Không thể tạo phòng.');
  }
}

async function handleJoinRoom(roomId) {
  error.value = '';
  try {
    const room = await mp.joinRoom(String(roomId).trim().toUpperCase());
    router.replace(`/dau-online/${room.id}`);
    notice.value = `Đã vào phòng #${room.id}! Bạn có thể đổi vùng/đội của mình rồi bấm nút Sẵn Sàng bên dưới.`;
  } catch (err) {
    error.value = apiError(err, 'Không thể vào phòng.');
  }
}

async function handleInvite(gov) {
  if (!activeRoom.value) return;
  error.value = '';
  try {
    await mp.inviteGovernor(activeRoom.value.id, gov.userId);
    invitedIds.value = new Set([...invitedIds.value, gov.userId]);
    notice.value = `📨 Đã gửi lời mời vào Thông báo Thái Thú của ${gov.displayName} (${gov.cityName} · ${gov.regionName})!`;
  } catch (err) {
    error.value = apiError(err, 'Không thể gửi lời mời.');
  }
}

async function handleChangeSlotCount(n) {
  if (!activeRoom.value || !isHost.value) return;
  error.value = '';
  try {
    await mp.updateSlots(activeRoom.value.id, { slotCount: n });
  } catch (err) {
    error.value = apiError(err, 'Không thể đổi số vùng.');
  }
}

async function handleChangeTeamMode(mode) {
  if (!activeRoom.value || !isHost.value) return;
  error.value = '';
  try {
    await mp.updateSlots(activeRoom.value.id, { teamMode: mode });
  } catch (err) {
    error.value = apiError(err, 'Không thể đổi chế độ Liên Minh.');
  }
}

async function handleFillAi() {
  if (!activeRoom.value || !isHost.value) return;
  error.value = '';
  try {
    await mp.updateSlots(activeRoom.value.id, { fillAi: true });
    notice.value = '🤖 Đã lấp Bot AI vào toàn bộ các ô vùng còn trống!';
  } catch (err) {
    error.value = apiError(err, 'Không thể thêm Bot AI.');
  }
}

async function handleSlotUpdate(slotIdx, patch) {
  if (!activeRoom.value) return;
  error.value = '';
  try {
    await mp.updateSlots(activeRoom.value.id, { slotUpdates: [{ slotIdx, ...patch }] });
  } catch (err) {
    error.value = apiError(err, 'Không thể cập nhật ô vùng.');
  }
}

function handleMapSelectRegion(regionCode) {
  if (!activeRoom.value) {
    createRegionCode.value = regionCode;
    return;
  }
  if (mySlot.value && activeRoom.value.status === 'WAITING') {
    handleSlotUpdate(mySlot.value.slotIdx, { regionCode });
  }
}

async function handleToggleReady() {
  if (!activeRoom.value) return;
  error.value = '';
  try {
    await mp.toggleReady(activeRoom.value.id);
  } catch (err) {
    error.value = apiError(err, 'Không thể đổi trạng thái Sẵn Sàng.');
  }
}

async function handleStartMatch() {
  if (!activeRoom.value || !isHost.value) return;
  error.value = '';
  try {
    const room = await mp.startMatch(activeRoom.value.id);
    matchSummary.value = null;
    playingRoom.value = room;
  } catch (err) {
    error.value = apiError(err, 'Chưa thể bắt đầu trận đấu.');
  }
}

async function handleLeaveRoom() {
  if (!activeRoom.value) return;
  const rid = activeRoom.value.id;
  playingRoom.value = null;
  await mp.leaveRoom(rid);
  router.replace('/dau-online');
  await mp.fetchRooms();
}

async function handleAdvanceSeason() {
  const nextNum = (mp.season?.seasonNumber || 1) + 1;
  if (!window.confirm(`Chốt sổ Mùa ${mp.season?.seasonNumber || 1} vào Bảng Vàng và khởi tranh Mùa ${nextNum} từ đầu cho toàn bộ 22 vùng?`)) return;
  error.value = '';
  try {
    await mp.advanceSeason();
    notice.value = `🏆 Đã chính thức mở MÙA ${nextNum}! Toàn bộ 22 vùng đã trở về vạch xuất phát mới.`;
  } catch (err) {
    error.value = apiError(err, 'Không thể mở mùa giải mới.');
  }
}

function sendChat() {
  if (!activeRoom.value || !chatInput.value.trim()) return;
  mp.sendPacket('MP_CHAT', { roomId: activeRoom.value.id, text: chatInput.value.trim() });
  chatInput.value = '';
}

async function onOnlineMatchEnd(result) {
  const finishedRoom = playingRoom.value;
  matchSummary.value = result;
  playingRoom.value = null;

  // Chủ phòng gửi kết quả vào Bản Đồ Mùa Giải chung trên Server (tự đồng bộ tới mọi máy qua WebSocket!)
  if (finishedRoom && isHost.value) {
    try {
      if (finishedRoom.gameType === 'CONQUEST' && Array.isArray(result?.factions)) {
        await mp.reportSeasonBattle({
          gameType: 'CONQUEST',
          mode: 'ONLINE',
          outcome: result.outcome || 'FULL_CONQUEST',
          winnerEmpireCode: result.winnerEmpireCode || result.winnerRegionCode || null,
          regionCityBreakdown: result.regionCityBreakdown || undefined,
          participants: result.factions.map((f) => ({
            regionCode: f.regionCode,
            empireCode: f.empireCode || resolveSeasonEmpireForRegion(f.regionCode).empireCode,
            displayName: f.name,
            teamId: f.teamId || 'FFA',
            isAi: Boolean(f.isAi),
            won: Boolean(f.won),
            surrendered: Boolean(f.surrendered),
            citiesHeld: Number(f.citiesHeld || f.territories || 0),
          })),
        });
      } else if (finishedRoom.gameType === 'ARENA' || finishedRoom.gameType === 'CHESS') {
        const s0 = finishedRoom.slots[0];
        const s1 = finishedRoom.slots[1];
        const emp0 = resolveSeasonEmpireForRegion(s0.regionCode);
        const emp1 = resolveSeasonEmpireForRegion(s1.regionCode);
        const winSide = result?.winnerSide || result?.winner || null;
        const isDraw = !winSide || winSide === 'DRAW';
        const s0Won = winSide === 'left' || winSide === 'SOUTH' || winSide === s0.sideKey;
        const isSurrender = Boolean(result?.surrendered || result?.reason === 'SURRENDER');
        await mp.reportSeasonBattle({
          gameType: finishedRoom.gameType,
          mode: 'ONLINE',
          outcome: isDraw ? 'DRAW' : isSurrender ? 'SURRENDER' : 'FULL_CONQUEST',
          winnerEmpireCode: isDraw ? null : (s0Won ? emp0.empireCode : emp1.empireCode),
          participants: [
            { regionCode: s0.regionCode, empireCode: emp0.empireCode, displayName: s0.displayName, isAi: s0.kind === 'AI', won: !isDraw && s0Won, surrendered: isSurrender && !s0Won },
            { regionCode: s1.regionCode, empireCode: emp1.empireCode, displayName: s1.displayName, isAi: s1.kind === 'AI', won: !isDraw && !s0Won, surrendered: isSurrender && s0Won },
          ],
        });
      }
    } catch { /* ignore */ }
  }

  notice.value = `👑 Trận đấu Online đã kết thúc! ${result?.winnerName || ''} — Bản đồ Mùa ${mp.season?.seasonNumber || 1} đã tự động cập nhật màu lãnh thổ!`;
}

function updateConquestControls(next) {
  conquestControls.value = next;
  saveControlProfiles(next);
}

function updateArenaControls(next) {
  arenaControls.value = next;
  saveArenaControls(next);
}

watch(() => route.params.roomId, (rid) => {
  if (rid && (!mp.activeRoom || mp.activeRoom.id !== String(rid).toUpperCase())) {
    mp.fetchRoom(rid).catch(() => router.replace('/dau-online'));
  }
});

onMounted(() => {
  initPage();
  unsubStart = mp.onPacket(({ type, payload }) => {
    if (type === 'MP_MATCH_START' && payload?.room && activeRoom.value?.id === payload.room.id) {
      matchSummary.value = null;
      playingRoom.value = payload.room;
    }
  });
});

onBeforeUnmount(() => {
  if (unsubStart) unsubStart();
});
</script>

<template>
  <LoadingState v-if="loading" />
  <div v-else class="online-page">
    <!-- TRẬN ĐẤU ONLINE FULLSCREEN (GAME 1 / GAME 2 / GAME 3) -->
    <template v-if="playingRoom && mySlot">
      <ConquestBattleCanvas
        v-if="playingRoom.gameType === 'CONQUEST' && onlineConquestConfig"
        :config="onlineConquestConfig"
        :generals-catalog="bootstrap.generalsCatalog"
        :control-profiles="conquestControls"
        :online-ctx="{ roomId: playingRoom.id, myFactionId: mySlot.factionId, isHost }"
        @update-controls="updateConquestControls"
        @match-end="onOnlineMatchEnd"
        @exit="playingRoom = null"
      />
      <ArenaBattleCanvas
        v-else-if="playingRoom.gameType === 'ARENA' && onlineArenaConfig"
        :match-config="onlineArenaConfig"
        :generals-catalog="bootstrap.generalsCatalog"
        :items-catalog="bootstrap.itemsCatalog"
        :control-profiles="arenaControls"
        :online-ctx="{ roomId: playingRoom.id, mySide: mySlot.sideKey, isHost, rightIsAi: playingRoom.slots[1]?.kind === 'AI' }"
        @update-controls="updateArenaControls"
        @round-end="onOnlineMatchEnd"
        @exit="playingRoom = null"
      />
      <OnlineChessBattle
        v-else-if="playingRoom.gameType === 'CHESS'"
        :room="playingRoom"
        :my-side="mySlot.sideKey"
        :is-host="isHost"
        :regions-by-code="regionsByCode"
        @match-end="onOnlineMatchEnd"
        @exit="playingRoom = null"
      />
    </template>

    <!-- SẢNH ĐẤU ONLINE & PHÒNG CHỜ SẴN SÀNG -->
    <template v-else>
      <header class="online-hero panel">
        <div>
          <span class="eyebrow">
            <Wifi :size="13" />
            {{ mp.connected ? `Đã kết nối WebSocket trực tuyến${mp.pingMs ? ` · Ping ${mp.pingMs}ms` : ''}` : 'Đang kết nối máy chủ trực tuyến...' }}
          </span>
          <h1>🌐 Đấu Online Liên Máy · Bản Đồ Mùa Giải {{ mp.season?.seasonNumber || 1 }}</h1>
          <p>
            Đăng nhập: <b>{{ auth.user?.displayName }}</b> ({{ auth.primaryThanh?.ten || 'Trung Ương' }} · vùng <b>{{ myRegionName }}</b>).
            Tạo phòng cho cả 3 mini-game, ghép <b>Người + Bot AI</b>, lập <b>Tổ đội Đồng minh</b>, bấm trực tiếp lên <b>Bản đồ 22 vùng</b> để xem thế trận và chinh phục Thống Nhất Thiên Hạ!
          </p>
        </div>
        <div class="hero-btns">
          <button class="button button-secondary" @click="showSeasonMap = !showSeasonMap">
            <MapIcon :size="15" /> {{ showSeasonMap ? 'Thu gọn Bản đồ' : 'Mở Bản đồ Mùa' }}
          </button>
          <button class="button button-secondary" @click="refreshLobby"><RefreshCw :size="15" /> Làm mới</button>
        </div>
      </header>

      <div v-if="error" class="alert alert-danger">{{ error }}</div>
      <div v-if="notice" class="alert alert-success">{{ notice }}</div>

      <!-- BẢN ĐỒ CHIẾN TRƯỜNG MÙA GIẢI TRỰC QUAN (SƠN MÀU & CHIA NỬA MÀU 2 PHE) -->
      <SeasonTerritoryMap
        v-if="showSeasonMap && mp.season"
        :season="mp.season"
        :empires="mp.empires"
        :regions-by-code="regionsByCode"
        :active-slots="activeRoom ? activeRoom.slots : []"
        :selected-region-code="mySlot?.regionCode || createRegionCode || myRegionCode"
        :can-advance-season="canAdvanceSeason"
        @select-region="handleMapSelectRegion"
        @advance-season="handleAdvanceSeason"
      />

      <!-- PHÒNG CHỜ ĐANG THAM GIA -->
      <section v-if="activeRoom" class="room-grid">
        <article class="panel room-main">
          <header class="room-head">
            <div>
              <span class="eyebrow">Mã phòng #{{ activeRoom.id }} · {{ activeRoom.gameMeta?.name }}</span>
              <h2>{{ activeRoom.title }}</h2>
            </div>
            <div class="room-head-actions">
              <button v-if="isHost && hasOpenSlot" class="button button-secondary" @click="handleFillAi">
                <Bot :size="15" /> Điền Bot AI ô trống
              </button>
              <button class="button button-secondary" @click="handleLeaveRoom"><LogOut :size="15" /> Rời phòng</button>
            </div>
          </header>

          <!-- CHỌN SỐ VÙNG (2–6) & CHẾ ĐỘ ĐỒNG MINH / TỔ ĐỘI -->
          <div v-if="activeRoom.gameType === 'CONQUEST' && isHost" class="room-config-rows">
            <div class="slot-count-bar">
              <span>Số vùng (tối đa 6):</span>
              <button
                v-for="n in [2, 3, 4, 5, 6]"
                :key="n"
                :class="{ active: activeRoom.slots.length === n }"
                @click="handleChangeSlotCount(n)"
              >{{ n }} Vùng</button>
            </div>

            <div class="slot-count-bar">
              <span><Shield :size="13" /> Chế độ Tổ đội:</span>
              <button :class="{ active: activeRoom.teamMode === 'FFA' }" @click="handleChangeTeamMode('FFA')">⚔️ Tự Do (FFA)</button>
              <button :class="{ active: activeRoom.teamMode === 'ALLIANCE_2' }" @click="handleChangeTeamMode('ALLIANCE_2')">🤝 2 Liên Minh</button>
              <button :class="{ active: activeRoom.teamMode === 'ALLIANCE_3' }" @click="handleChangeTeamMode('ALLIANCE_3')">🛡️ 3 Liên Minh</button>
            </div>
          </div>

          <!-- DANH SÁCH CÁC VÙNG / NGƯỜI CHƠI / BOT AI & TRẠNG THÁI SẴN SÀNG -->
          <div class="slots-list">
            <article v-for="slot in activeRoom.slots" :key="slot.slotIdx" class="slot-card" :style="{ '--sc': slot.color }">
              <div class="slot-left">
                <i class="slot-dot" />
                <div>
                  <b>
                    {{ slot.factionId }} · {{ slot.displayName }}
                    <em v-if="String(slot.userId) === String(activeRoom.hostUserId)" class="host-tag">👑 Chủ phòng</em>
                    <em v-else-if="slot.kind === 'AI'" class="ai-tag">🤖 Bot AI</em>
                    <em v-if="String(slot.userId) === myUserId" class="me-tag">Bạn</em>
                  </b>
                  <small>
                    {{ slot.cityName ? `${slot.cityName} · ` : '' }}
                    Đế chế: <b>{{ resolveSeasonEmpireForRegion(slot.regionCode).empireName }}</b>
                    (Vùng {{ slot.regionName }})
                    {{ slot.online ? '· 🟢 Online' : '' }}
                  </small>
                </div>
              </div>

              <div class="slot-right">
                <!-- Chọn vùng đất (Chủ phòng đổi được mọi ô, khách đổi được ô của chính mình!) -->
                <select
                  v-if="isHost || String(slot.userId) === myUserId"
                  :value="slot.regionCode"
                  @change="handleSlotUpdate(slot.slotIdx, { regionCode: $event.target.value })"
                >
                  <option v-for="r in regionsList" :key="r.code" :value="r.code">{{ regionOptionLabel(r) }}</option>
                </select>

                <!-- Chọn Tổ đội / Liên minh cho Chiến Thế Lực -->
                <select
                  v-if="activeRoom.gameType === 'CONQUEST' && (isHost || String(slot.userId) === myUserId)"
                  :value="slot.teamId || 'FFA'"
                  @change="handleSlotUpdate(slot.slotIdx, { teamId: $event.target.value })"
                >
                  <option v-for="t in TEAM_OPTIONS" :key="t.id" :value="t.id">{{ t.label }}</option>
                </select>
                <span v-else-if="activeRoom.gameType === 'CONQUEST' && slot.teamId && slot.teamId !== 'FFA'" class="team-pill">
                  {{ slot.teamMeta?.short || slot.teamId }}
                </span>

                <button
                  v-if="isHost && slot.slotIdx > 0 && slot.kind !== 'HUMAN'"
                  class="tiny-btn"
                  @click="handleSlotUpdate(slot.slotIdx, { kind: slot.kind === 'AI' ? 'OPEN' : 'AI' })"
                >
                  {{ slot.kind === 'AI' ? '🔓 Mở cho người vào' : '🤖 Lấp Bot AI' }}
                </button>

                <span class="ready-pill" :class="{ ok: slot.ready }">
                  {{ slot.kind === 'OPEN' ? '⏳ Chờ người' : slot.ready ? '✅ Sẵn sàng' : '⌛ Chưa sẵn sàng' }}
                </span>
              </div>
            </article>
          </div>

          <!-- THANH SẴN SÀNG & KHAI CHIẾN -->
          <div class="room-cta-bar">
            <button v-if="mySlot" class="button ready-btn" :class="mySlot.ready ? 'button-secondary' : 'button-primary'" @click="handleToggleReady">
              <CheckCircle2 :size="17" /> {{ mySlot.ready ? 'Hủy Sẵn Sàng' : '✅ BẤM SẴN SÀNG NGAY!' }}
            </button>
            <button v-if="isHost" class="button button-primary start-go" :disabled="!allHumansReady" @click="handleStartMatch">
              <Swords :size="18" /> {{ allHumansReady ? 'KHAI CHIẾN ONLINE NGAY!' : 'Đợi tất cả người chơi bấm Sẵn Sàng...' }}
            </button>
            <span v-else class="wait-host-note">
              {{ mySlot?.ready ? `Bạn đã Sẵn Sàng! Đang chờ Chủ phòng (${activeRoom.hostName}) bấm Khai Chiến...` : 'Hãy chọn vùng / đội của bạn rồi bấm nút Sẵn Sàng màu vàng bên trái!' }}
            </span>
          </div>

          <!-- CHAT PHÒNG CHỜ -->
          <div class="chat-box">
            <div class="chat-messages">
              <p v-for="c in activeRoom.chat" :key="c.id"><b>{{ c.sender }}:</b> {{ c.text }}</p>
            </div>
            <form class="chat-form" @submit.prevent="sendChat">
              <input v-model="chatInput" placeholder="Nhắn nhanh trong phòng chờ (ví dụ: Anh em chia đội 2v2 rồi bấm Sẵn Sàng nhé!)..." />
              <button type="submit" class="button button-secondary"><Send :size="14" /> Gửi</button>
            </form>
          </div>
        </article>

        <!-- MỜI THÁI THÚ CÁC VÙNG KHÁC VÀO PHÒNG -->
        <aside class="panel invite-panel">
          <header>
            <h3><UserPlus :size="17" /> Mời Thái Thú Khác</h3>
            <small>Lời mời nhảy ngay vào 🔔 Thông báo Thái Thú!</small>
          </header>
          <div class="gov-list">
            <article v-for="g in mp.governors" :key="g.userId" class="gov-item">
              <div>
                <b><span class="dot" :class="{ on: g.online }" /> {{ g.displayName }}</b>
                <small>{{ g.cityName }} · <b>{{ g.regionName }}</b> {{ g.online ? '· 🟢 Đang online' : '' }}</small>
              </div>
              <button
                class="tiny-btn gold"
                :disabled="invitedIds.has(g.userId)"
                @click="handleInvite(g)"
              >
                {{ invitedIds.has(g.userId) ? '✓ Đã mời' : '📨 Mời đấu' }}
              </button>
            </article>
            <p v-if="!mp.governors.length" class="empty-txt">Chưa có tài khoản Thái Thú nào khác trong DB.</p>
          </div>
        </aside>
      </section>

      <!-- SẢNH TẠO PHÒNG & DANH SÁCH PHÒNG ĐANG MỞ -->
      <section v-else class="lobby-grid">
        <article class="panel create-card">
          <header>
            <div><span class="eyebrow">Tạo phòng đấu liên máy</span><h2><Plus :size="18" /> Lập Phòng Mini-Game Online</h2></div>
            <Globe :size="20" />
          </header>

          <div class="game-pick-row">
            <button :class="{ active: createGameType === 'CONQUEST' }" @click="createGameType = 'CONQUEST'">
              <Flag :size="17" /><b>Chiến Thế Lực</b><small>2–6 vùng · Tổ đội + AI</small>
            </button>
            <button :class="{ active: createGameType === 'ARENA' }" @click="createGameType = 'ARENA'">
              <Gamepad2 :size="17" /><b>Sa Bàn Rút Gỗ</b><small>2P Chuột/Phím 6×7</small>
            </button>
            <button :class="{ active: createGameType === 'CHESS' }" @click="createGameType = 'CHESS'">
              <Grid3x3 :size="17" /><b>Tam Quốc Địa Kỳ</b><small>Cờ 14×12 Thủy-Bộ</small>
            </button>
          </div>

          <div v-if="createGameType === 'CONQUEST'" class="room-config-rows">
            <div class="slot-count-bar">
              <span>Số vùng ban đầu:</span>
              <button v-for="n in [2, 3, 4, 5, 6]" :key="n" :class="{ active: createSlots === n }" @click="createSlots = n">{{ n }} Vùng</button>
            </div>
            <div class="slot-count-bar">
              <span>Chế độ:</span>
              <button :class="{ active: createTeamMode === 'FFA' }" @click="createTeamMode = 'FFA'">⚔️ Tự Do</button>
              <button :class="{ active: createTeamMode === 'ALLIANCE_2' }" @click="createTeamMode = 'ALLIANCE_2'">🤝 2 Liên Minh</button>
              <button :class="{ active: createTeamMode === 'ALLIANCE_3' }" @click="createTeamMode = 'ALLIANCE_3'">🛡️ 3 Liên Minh</button>
            </div>
          </div>

          <label class="field">
            <span>Vùng / Đế chế bạn đại diện (bấm trực tiếp trên Bản đồ phía trên cũng được!)</span>
            <select v-model="createRegionCode">
              <option v-for="r in regionsList" :key="r.code" :value="r.code">{{ regionOptionLabel(r) }}</option>
            </select>
          </label>

          <label class="field">
            <span>Tên phòng (tùy chọn)</span>
            <input v-model="createTitle" :placeholder="`Ví dụ: ${regionsByCode[createRegionCode]?.name || myRegionName} tranh bá Mùa ${mp.season?.seasonNumber || 1}!`" />
          </label>

          <button class="button button-primary button-full" @click="handleCreateRoom">
            <Crown :size="17" /> Lập Phòng &amp; Mời Thái Thú (Vùng {{ regionsByCode[createRegionCode]?.name || myRegionName }})
          </button>

          <form class="join-code-row" @submit.prevent="joinCodeInput && handleJoinRoom(joinCodeInput)">
            <input v-model="joinCodeInput" placeholder="Hoặc nhập mã phòng 6 ký tự (VD: TQ7K2A)..." />
            <button type="submit" class="button button-secondary">Vào phòng</button>
          </form>
        </article>

        <article class="panel rooms-card">
          <header>
            <div><span class="eyebrow">Phòng đang chờ người chơi</span><h2><Users :size="18" /> Danh Sách Phòng Đang Mở ({{ mp.rooms.length }})</h2></div>
          </header>
          <div v-if="mp.rooms.length" class="open-rooms-list">
            <article v-for="r in mp.rooms" :key="r.id" class="open-room-item">
              <div>
                <b>{{ r.gameMeta?.icon }} #{{ r.id }} · {{ r.title }}</b>
                <small>
                  Chủ phòng: {{ r.hostName }} · {{ r.slots.filter((s) => s.kind === 'HUMAN').length }}/{{ r.maxSlots }} người
                  ({{ r.slots.map((s) => s.regionName).join(' ⚔ ') }})
                </small>
              </div>
              <button class="button button-primary" :disabled="r.status !== 'WAITING'" @click="handleJoinRoom(r.id)">
                {{ r.status === 'WAITING' ? '⚔️ Tham chiến' : 'Đang đánh' }}
              </button>
            </article>
          </div>
          <p v-else class="empty-txt">Chưa có phòng nào đang mở. Hãy bấm <b>Lập Phòng</b> bên trái rồi gửi lời mời thẳng tới Thông báo Thái Thú của bạn bè!</p>
        </article>
      </section>
    </template>
  </div>
</template>

<style scoped>
.online-page{display:grid;gap:14px}
.online-hero{display:flex;justify-content:space-between;align-items:center;gap:16px;flex-wrap:wrap;padding:18px 22px;border-top:3px solid #59c48a;background:radial-gradient(circle at 88% 12%,#3a9c6e2b,transparent 38%),linear-gradient(145deg,#131e18,#100e0b)}
.online-hero h1{margin:4px 0 6px;color:#f6e3b8;font:800 clamp(20px,2.4vw,29px) 'Segoe UI',system-ui,sans-serif;letter-spacing:-.01em}
.online-hero p{margin:0;max-width:820px;color:#c9d1c2;line-height:1.5;font-size:.86rem}
.online-hero .eyebrow{display:inline-flex;align-items:center;gap:6px;color:#8ef5b8}
.hero-btns{display:flex;gap:8px;flex-wrap:wrap}

.lobby-grid{display:grid;grid-template-columns:1.1fr 1fr;gap:14px;align-items:start}
.create-card,.rooms-card,.room-main,.invite-panel{padding:18px;display:grid;gap:13px}
.create-card>header,.rooms-card>header,.room-head{display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap}
.room-head-actions{display:flex;gap:8px;flex-wrap:wrap}
.create-card h2,.rooms-card h2,.room-head h2{margin:2px 0 0;color:#f5e1b6;font:700 1.15rem 'Segoe UI',system-ui,sans-serif;display:inline-flex;align-items:center;gap:7px}

.game-pick-row{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}
.game-pick-row button{display:grid;justify-items:center;gap:3px;padding:11px 6px;border-radius:10px;border:1px solid #594b34;background:#191510;color:#ded0b4;cursor:pointer}
.game-pick-row button.active{border-color:#ebbf57;background:#362710;color:#fff2bd}
.game-pick-row button small{color:#a89b84;font-size:.69rem}

.room-config-rows{display:grid;gap:8px;padding:10px 12px;border-radius:10px;background:#15120d;border:1px solid #443928}
.slot-count-bar{display:flex;align-items:center;gap:6px;flex-wrap:wrap;font-size:.78rem;color:#e5d7ba}
.slot-count-bar span{display:inline-flex;align-items:center;gap:4px}
.slot-count-bar button{padding:5px 10px;border-radius:7px;border:1px solid #594b34;background:#1c1711;color:#dfd0b4;font-weight:700;cursor:pointer}
.slot-count-bar button.active{border-color:#f0c457;background:#3a2b10;color:#fff2bd}

.join-code-row{display:flex;gap:8px}
.join-code-row input{flex:1}

.open-rooms-list{display:grid;gap:9px}
.open-room-item{display:flex;justify-content:space-between;align-items:center;gap:10px;padding:11px 12px;border-radius:10px;background:#17130e;border:1px solid #4c402d}
.open-room-item b{display:block;color:#f6e3b8;font-size:.86rem}
.open-room-item small{color:#bfb094;font-size:.74rem}

.room-grid{display:grid;grid-template-columns:1.55fr .85fr;gap:14px;align-items:start}
.slots-list{display:grid;gap:8px}
.slot-card{display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;padding:10px 12px;border-radius:10px;background:#17130e;border:1px solid color-mix(in srgb,var(--sc) 55%,#4a3e2c);border-left:4px solid var(--sc)}
.slot-left{display:flex;align-items:center;gap:9px}
.slot-dot{width:10px;height:10px;border-radius:50%;background:var(--sc)}
.slot-left b{display:block;color:#f6e4bc;font-size:.84rem}
.slot-left small{color:#bfb093;font-size:.74rem}
.host-tag,.ai-tag,.me-tag{font-style:normal;margin-left:5px;padding:1px 6px;border-radius:999px;font-size:.66rem}
.host-tag{background:#3a2b0e;color:#ffe48a;border:1px solid #d4aa48}
.ai-tag{background:#182b3b;color:#9cd4ff;border:1px solid #4a89b8}
.me-tag{background:#183a24;color:#8cf7b6;border:1px solid #4cc77d}
.slot-right{display:flex;align-items:center;gap:7px;flex-wrap:wrap}
.slot-right select{padding:5px 8px;border-radius:7px;background:#241d15;color:#f6e4bc;border:1px solid #63543a;font-size:.75rem;max-width:210px}
.team-pill{padding:3px 8px;border-radius:999px;background:#2a2216;border:1px solid #7a6644;color:#f2dca4;font-size:.71rem;font-weight:700}
.tiny-btn{padding:5px 9px;border-radius:7px;border:1px solid #63533a;background:#241d15;color:#ecd9b3;font-size:.73rem;font-weight:700;cursor:pointer}
.tiny-btn.gold{border-color:#d4ab48;background:#38280e;color:#ffeba6}
.tiny-btn:disabled{opacity:.5;cursor:default}
.ready-pill{padding:4px 9px;border-radius:999px;background:#2a2216;border:1px solid #66563b;color:#d6c6a8;font-size:.72rem;font-weight:700}
.ready-pill.ok{background:#143020;border-color:#53c47f;color:#9df5bd}

.room-cta-bar{display:flex;align-items:center;gap:10px;flex-wrap:wrap;padding-top:8px;border-top:1px solid #3f3526}
.ready-btn{padding:11px 16px;font-weight:800}
.start-go{padding:11px 18px}
.wait-host-note{color:#c9b898;font-size:.82rem}

.chat-box{display:grid;gap:7px;padding:10px;border-radius:10px;background:#13100c;border:1px solid #443928}
.chat-messages{display:grid;gap:4px;max-height:150px;overflow:auto;font-size:.76rem;color:#e0d2b4}
.chat-messages p{margin:0}
.chat-messages b{color:#f5d98e}
.chat-form{display:flex;gap:7px}
.chat-form input{flex:1}

.invite-panel>header{display:grid;gap:2px}
.invite-panel>header h3{margin:0;display:inline-flex;align-items:center;gap:6px;color:#f4dfa9;font-size:1rem}
.invite-panel>header small{color:#a89a82;font-size:.74rem}
.gov-list{display:grid;gap:7px;max-height:480px;overflow:auto}
.gov-item{display:flex;justify-content:space-between;align-items:center;gap:8px;padding:8px 10px;border-radius:9px;background:#17130e;border:1px solid #453a28}
.gov-item b{display:flex;align-items:center;gap:6px;font-size:.8rem;color:#f5e3ba}
.gov-item small{color:#b6a88f;font-size:.72rem}
.dot{width:8px;height:8px;border-radius:50%;background:#6b6254;display:inline-block}
.dot.on{background:#4ce688;box-shadow:0 0 8px #4ce688}
.empty-txt{color:#a3957d;font-size:.82rem;margin:0}

@media(max-width:1050px){.lobby-grid,.room-grid{grid-template-columns:1fr}.game-pick-row{grid-template-columns:1fr}}
</style>
