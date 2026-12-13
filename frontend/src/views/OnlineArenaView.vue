<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import {
  Bot,
  CheckCircle2,
  Crown,
  Eye,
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
  Trash2,
  UserPlus,
  Users,
  Wifi,
} from '@lucide/vue';
import api, { apiError } from '../api/axios.js';
import LoadingState from '../components/LoadingState.vue';
import ConquestBattleCanvas from '../components/ConquestBattleCanvas.vue';
import ArenaBattleCanvas from '../components/ArenaBattleCanvas.vue';
import OnlineChessBattle from '../components/OnlineChessBattle.vue';
import MatchupIntelCard from '../components/MatchupIntelCard.vue';
import SeasonTerritoryMap from '../components/SeasonTerritoryMap.vue';
import { useAuthStore } from '../stores/auth.store.js';
import { useMultiplayerStore } from '../stores/multiplayer.store.js';
import { buildGridFromPreset } from '../data/arenaEngine.js';
import { loadControlProfiles, saveControlProfiles } from '../data/conquestControls.js';
import { loadArenaControls, saveArenaControls } from '../data/arenaControls.js';
import {
  autoBalanceTeams,
  autoBuildContiguousMatchup,
  buildPreBattleTerritoryReport,
  computeEmpireAttackableTargets,
  evaluateTargetFairness,
  getAllowedRegionsForSlot,
  isRegionFullyOwnedClient,
  resolveControllingEmpireClient,
  resolveEmpireBundleClient,
  rollFairBorderMatchup,
  validateClientMatchup,
} from '../data/seasonMatchLogic.js';
import { deepClone } from '../utils/activityManager.js';

const route = useRoute();
const router = useRouter();
const auth = useAuthStore();
const mp = useMultiplayerStore();

const loading = ref(true);
const error = ref('');
const notice = ref('');
const bootstrap = ref(null);

// Cấu hình lập phòng trực quan kiểu game chiến thuật (Phe Ta vs Đối Thủ)
const createGameType = ref('CONQUEST');
const createSlots = ref(4);
const createTeamMode = ref('FFA');
const createRegionCode = ref('TU_LE');
const createOpponentRegions = ref(['KINH_CHAU', 'ICH_CHAU', 'KY_CHAU', 'DUONG_CHAU', 'LUONG_CHAU']);
const createFillAi = ref(false);
const createTitle = ref('');
const mapPickTarget = ref('SELF'); // 'SELF' | 0 | 1 | 2 | 3 | 4 (ô đối thủ đang chọn trên bản đồ)

const joinCodeInput = ref('');
const chatInput = ref('');
const invitedIds = ref(new Set());
const showSeasonMap = ref(true);

const conquestControls = ref(loadControlProfiles('PVE_1P'));
const arenaControls = ref(loadArenaControls('PVE_AI'));
const playingRoom = ref(null);
const matchSummary = ref(null);
const manuallyMinimized = ref(false);
const recordedMatchKeys = new Set();
let unsubPackets = null;

const TEAM_OPTIONS = [
  { id: 'FFA', label: '⚔️ Tự Do (Độc lập)' },
  { id: 'TEAM_1', label: '🔴 Đội 1 (Liên Minh Đỏ)' },
  { id: 'TEAM_2', label: '🔵 Đội 2 (Liên Minh Xanh)' },
  { id: 'TEAM_3', label: '🟢 Đội 3 (Liên Minh Lục)' },
];

const regionsList = computed(() => bootstrap.value?.regions || []);
const regionsByCode = computed(() => Object.fromEntries(regionsList.value.map((r) => [r.code, r])));

const myUserId = computed(() => String(auth.user?.id || ''));
const isAdmin = computed(() => auth.user?.systemRole === 'ADMIN');
const myRegionCode = computed(() => auth.primaryThanh?.chau || auth.primaryThanh?.vungKiemSoat || 'TU_LE');
const myRegionName = computed(() => regionsByCode.value[myRegionCode.value]?.name || myRegionCode.value);
const canAdvanceSeason = computed(() => ['ADMIN', 'KING'].includes(auth.user?.systemRole));

const activeRoom = computed(() => mp.activeRoom);
const isHost = computed(() => Boolean(activeRoom.value && String(activeRoom.value.hostUserId) === myUserId.value));
const mySlot = computed(() => activeRoom.value?.slots?.find((s) => s.kind === 'HUMAN' && String(s.userId) === myUserId.value) || null);
const isSpectatingActive = computed(() => Boolean(playingRoom.value && (!mySlot.value || mp.isSpectating)));

const allHumansReady = computed(() => {
  const humans = (activeRoom.value?.slots || []).filter((s) => s.kind === 'HUMAN');
  return humans.length > 0 && humans.every((s) => s.ready);
});
const hasOpenSlot = computed(() => Boolean(activeRoom.value?.slots?.some((s) => s.kind === 'OPEN')));
const effectiveCreateSlots = computed(() => (createGameType.value === 'CONQUEST' ? createSlots.value : 2));

// Gợi ý đối thủ giáp biên thực tế của TOÀN BỘ ĐẾ CHẾ Phe Ta (gồm cả vùng đã chiếm; không bao giờ gợi ý vùng cùng chủ!)
const selfEmpireFrontier = computed(() => {
  if (!createRegionCode.value || !Object.keys(regionsByCode.value).length) {
    return { empireCode: createRegionCode.value, empireName: '', controlledRegions: [], targets: [] };
  }
  return computeEmpireAttackableTargets(mp.season, createRegionCode.value, regionsByCode.value);
});
const borderRivalsForSelf = computed(() => (selfEmpireFrontier.value.targets || []).map((tg) => ({
  ...tg,
  fairness: evaluateTargetFairness(mp.season, createRegionCode.value, tg.regionCode, regionsByCode.value),
})));

const lobbyPreBattleReport = computed(() => {
  if (!Object.keys(regionsByCode.value).length) return null;
  const participants = previewMapSlots.value.map((s) => ({
    regionCode: s.regionCode,
    displayName: s.displayName,
    teamId: s.teamId || 'FFA',
    color: s.color,
    isAi: s.kind === 'AI',
  }));
  return buildPreBattleTerritoryReport(mp.season, participants, regionsByCode.value);
});

const waitingRoomPreBattleReport = computed(() => {
  if (!activeRoom.value?.slots?.length || !Object.keys(regionsByCode.value).length) return null;
  const participants = activeRoom.value.slots.map((s) => ({
    regionCode: s.regionCode,
    displayName: s.displayName || s.regionName,
    teamId: s.teamId || 'FFA',
    color: s.color,
    isAi: s.kind === 'AI',
  }));
  return buildPreBattleTerritoryReport(mp.season, participants, regionsByCode.value);
});

function isSameFullEmpireAsSelf(regionCode) {
  const selfEmp = resolveControllingEmpireClient(mp.season, createRegionCode.value);
  return isRegionFullyOwnedClient(mp.season, regionCode, selfEmp);
}

// Các slot xem trước trên Bản Đồ Mùa Giải (khi chưa vào phòng -> hiển thị ngay Phe Ta vs Đối Thủ đang chọn!)
const previewMapSlots = computed(() => {
  if (activeRoom.value) return activeRoom.value.slots;
  const palette = ['#d94d42', '#3a88d4', '#3aa86f', '#c99330', '#9d5bd2', '#29a8b8'];
  const list = [
    {
      factionId: 'TA',
      regionCode: createRegionCode.value,
      displayName: auth.user?.displayName || 'Bạn',
      teamId: createTeamMode.value === 'ALLIANCE_2' ? 'TEAM_1' : createTeamMode.value === 'ALLIANCE_3' ? 'TEAM_1' : 'FFA',
      color: palette[0],
      kind: 'HUMAN',
    },
  ];
  const oppCount = effectiveCreateSlots.value - 1;
  for (let i = 0; i < oppCount; i += 1) {
    const code = createOpponentRegions.value[i];
    if (!code) continue;
    list.push({
      factionId: `Đ${i + 1}`,
      regionCode: code,
      displayName: regionsByCode.value[code]?.name || code,
      teamId: createTeamMode.value === 'ALLIANCE_2' ? ((i + 1) % 2 === 0 ? 'TEAM_1' : 'TEAM_2') : createTeamMode.value === 'ALLIANCE_3' ? ['TEAM_1', 'TEAM_2', 'TEAM_3'][(i + 1) % 3] : 'FFA',
      color: palette[(i + 1) % palette.length],
      kind: createFillAi.value ? 'AI' : 'OPEN',
    });
  }
  return list;
});

function resolveSeasonEmpireForRegion(regionCode) {
  const bundle = resolveEmpireBundleClient(mp.season, regionCode, regionsByCode.value);
  const empireObj = (mp.empires || []).find((e) => e.empireCode === bundle.empireCode) || null;
  return {
    ...bundle,
    empireName: empireObj?.empireName || bundle.empireName,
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

function allowedOppRegionsFor(oppIdx) {
  const active = [createRegionCode.value, ...createOpponentRegions.value.slice(0, effectiveCreateSlots.value - 1)];
  return getAllowedRegionsForSlot(mp.season, active, oppIdx + 1, regionsByCode.value);
}

function handleRollFairOnlineMatchup(anchorSelf = true) {
  const cnt = effectiveCreateSlots.value;
  const rolled = rollFairBorderMatchup(mp.season, cnt, regionsByCode.value, {
    anchorRegionCode: anchorSelf ? createRegionCode.value : null,
  });
  if (!rolled || rolled.regionCodes.length < 2) {
    error.value = 'Chưa tìm thấy trận giáp ranh phù hợp.';
    return;
  }
  error.value = '';
  createRegionCode.value = rolled.regionCodes[0];
  const padded = autoBuildContiguousMatchup(mp.season, rolled.regionCodes[0], 6, regionsByCode.value);
  const opps = [...rolled.regionCodes.slice(1)];
  for (const c of padded) {
    if (opps.length >= 5) break;
    if (c !== rolled.regionCodes[0] && !opps.includes(c)) opps.push(c);
  }
  createOpponentRegions.value = opps;
  if (createGameType.value === 'CONQUEST') {
    createTeamMode.value = rolled.teamMode || 'FFA';
  }
  const names = rolled.regionCodes.map((c) => regionsByCode.value[c]?.name || c).join(' ⚔ ');
  notice.value = `🎲 Random Trận Công Bằng (${rolled.balanceScore}% · 100% Giáp Ranh): ${names}!`;
}

function setOpponentRegionAt(idx, code) {
  if (code === createRegionCode.value) return;
  if (isSameFullEmpireAsSelf(code)) {
    error.value = `⚠ ${regionsByCode.value[code]?.name || code} đang thuộc trọn vẹn cùng Đế chế ${selfEmpireFrontier.value.empireName} với Phe Ta — không thể tự đánh nhau trong Mùa này!`;
    return;
  }
  const allowed = allowedOppRegionsFor(idx);
  if (!allowed.has(code)) {
    error.value = `⛔ Không giáp ranh! ${regionsByCode.value[code]?.name || code} không tiếp giáp biên giới với mặt trận hiện tại — chỉ được chọn các vùng giáp ranh 🎯!`;
    return;
  }
  const next = [...createOpponentRegions.value];
  const clash = next.indexOf(code);
  if (clash >= 0 && clash !== idx) {
    next[clash] = next[idx];
  }
  next[idx] = code;
  const check = validateClientMatchup(mp.season, [createRegionCode.value, ...next.slice(0, effectiveCreateSlots.value - 1)], regionsByCode.value);
  if (!check.ok) {
    error.value = check.reason;
    return;
  }
  error.value = '';
  createOpponentRegions.value = next;
}

function quickPickBorderRival(code) {
  const rivalObj = borderRivalsForSelf.value.find((t) => t.regionCode === code);
  if (rivalObj?.fairness && ['BOSS_1V3', 'STRONG_1V2'].includes(rivalObj.fairness.tier) && rivalObj.fairness.helpers?.length) {
    applyLobbyCoalition({
      buttonLabel: `${rivalObj.fairness.shortBadge} chống ${rivalObj.defenderEmpireName}`,
      bossRegionCode: code,
      regionCodes: [createRegionCode.value, code, ...rivalObj.fairness.helpers.map((h) => h.regionCode)],
    });
    return;
  }
  const targetIdx = typeof mapPickTarget.value === 'number' ? mapPickTarget.value : 0;
  setOpponentRegionAt(targetIdx, code);
  notice.value = `⚔️ Đã chọn đối thủ ${regionsByCode.value[code]?.name || code} vào Ô Đối thủ ${targetIdx + 1}!`;
}

function applyLobbyCoalition(coalition) {
  if (!coalition?.regionCodes?.length) return;
  createGameType.value = 'CONQUEST';
  const cnt = Math.max(3, Math.min(6, coalition.regionCodes.length));
  createSlots.value = cnt;
  createTeamMode.value = 'ALLIANCE_2';
  const selfCode = createRegionCode.value;
  const opps = coalition.regionCodes.filter((c) => c !== selfCode);
  const nextOpps = [...createOpponentRegions.value];
  opps.forEach((c, i) => { nextOpps[i] = c; });
  createOpponentRegions.value = nextOpps;
  notice.value = `${coalition.buttonLabel} — Đã bật chế độ 2 Liên Minh (${cnt} vùng) sẵn sàng lập phòng!`;
}

async function applyWaitingRoomCoalition(coalition) {
  if (!activeRoom.value || !isHost.value || !coalition?.regionCodes?.length) return;
  error.value = '';
  try {
    const cnt = Math.max(3, Math.min(6, coalition.regionCodes.length));
    if (activeRoom.value.slots.length < cnt) {
      await mp.updateSlots(activeRoom.value.id, { slotCount: cnt });
    }
    const boss = coalition.bossRegionCode;
    const slotUpdates = (activeRoom.value.slots || []).slice(0, cnt).map((s, idx) => {
      const targetRegion = coalition.regionCodes[idx] || s.regionCode;
      return {
        slotIdx: s.slotIdx,
        regionCode: targetRegion,
        teamId: targetRegion === boss ? 'TEAM_1' : 'TEAM_2',
      };
    });
    await mp.updateSlots(activeRoom.value.id, { teamMode: 'ALLIANCE_2', slotUpdates });
    notice.value = `${coalition.buttonLabel} — Đã chia Liên Minh đánh Bá Chủ ngay trong phòng chờ!`;
  } catch (err) {
    error.value = apiError(err, 'Không thể áp dụng kèo Liên Minh 1 cân 2/3.');
  }
}

function autoFillSurroundingOpponents(selfCode) {
  if (!selfCode || !Object.keys(regionsByCode.value).length) return [];
  const contiguous = autoBuildContiguousMatchup(mp.season, selfCode, 6, regionsByCode.value);
  const picked = contiguous.slice(1);
  if (picked.length) createOpponentRegions.value = picked;
  return picked;
}

watch(createRegionCode, (nextCode, prevCode) => {
  if (!nextCode || nextCode === prevCode || !regionsList.value.length) return;
  autoFillSurroundingOpponents(nextCode);
});

function handleMapSelectRegion(regionCode) {
  if (activeRoom.value) {
    if (mySlot.value && activeRoom.value.status === 'WAITING') {
      handleSlotUpdate(mySlot.value.slotIdx, { regionCode });
    }
    return;
  }
  if (mapPickTarget.value === 'SELF') {
    createRegionCode.value = regionCode;
    const picked = autoFillSurroundingOpponents(regionCode);
    const topNames = picked.slice(0, Math.max(1, effectiveCreateSlots.value - 1)).map((c) => regionsByCode.value[c]?.name || c);
    notice.value = `🛡️ Đã chọn Phe Ta: ${regionsByCode.value[regionCode]?.name || regionCode} — 🎯 tự gợi ý vùng xung quanh: ${topNames.join(', ')}!`;
    mapPickTarget.value = 0;
  } else {
    const oppIdx = Number(mapPickTarget.value);
    if (regionCode === createRegionCode.value) return;
    setOpponentRegionAt(oppIdx, regionCode);
    const maxOpps = effectiveCreateSlots.value - 1;
    mapPickTarget.value = oppIdx + 1 < maxOpps ? oppIdx + 1 : 'SELF';
  }
}

function isMySeatedRoom(room) {
  if (!room?.slots || !myUserId.value) return false;
  return room.slots.some((s) => s.kind === 'HUMAN' && String(s.userId) === myUserId.value);
}

async function handleResumeRoom(roomId) {
  error.value = '';
  manuallyMinimized.value = false;
  try {
    const room = await mp.fetchRoom(String(roomId).trim().toUpperCase());
    mp.isSpectating = !isMySeatedRoom(room);
    router.replace(`/dau-online/${room.id}`);
    if (room.status === 'PLAYING') {
      playingRoom.value = room;
      notice.value = `⚔️ Đã quay lại tiếp tục trận #${room.id}!`;
    }
  } catch (err) {
    error.value = apiError(err, 'Không thể kết nối lại vào trận đấu.');
  }
}

async function refreshLobby() {
  error.value = '';
  try {
    const [, , , , activeRes] = await Promise.all([
      mp.fetchRooms(),
      mp.fetchGovernors(),
      mp.fetchInvites(),
      mp.fetchSeason(),
      mp.fetchMyActiveRoom().catch(() => null),
    ]);

    // Ưu tiên hàng đầu: nếu tài khoản đang có trận PLAYING (vừa F5, vừa quay lại trang, hoặc vừa đăng nhập máy mới tiếp quản!)
    if (activeRes?.room?.id && activeRes.room.status === 'PLAYING') {
      if (String(route.params.roomId || '').toUpperCase() !== activeRes.room.id) {
        router.replace(`/dau-online/${activeRes.room.id}`);
      }
      if (!manuallyMinimized.value && !playingRoom.value) {
        playingRoom.value = activeRes.room;
        notice.value = `🔄 Đã tự động kết nối vào trận #${activeRes.room.id} đang chiến đấu để bạn đánh tiếp!`;
      }
      return;
    }

    if (route.params.roomId) {
      const targetId = String(route.params.roomId).toUpperCase();
      try {
        const room = await mp.fetchRoom(targetId);
        if (room.status === 'PLAYING' && isMySeatedRoom(room) && !manuallyMinimized.value && !playingRoom.value) {
          playingRoom.value = room;
          notice.value = `🔄 Đã tự động vào lại trận #${room.id} đang đánh dở!`;
        }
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
    // Tự động chọn sẵn đối thủ giáp biên cho vùng của người chơi!
    const myReg = data.regions?.find((r) => r.code === myRegionCode.value);
    if (myReg?.neighbors?.length) {
      const defaults = [...myReg.neighbors];
      for (const r of data.regions) {
        if (r.code !== myRegionCode.value && !defaults.includes(r.code)) defaults.push(r.code);
      }
      createOpponentRegions.value = defaults.slice(0, 5);
    }
    await refreshLobby();
    autoFillSurroundingOpponents(createRegionCode.value);
  } catch (err) {
    error.value = apiError(err, 'Không thể khởi tạo Sảnh Đấu Online.');
  } finally {
    loading.value = false;
  }
}

async function handleCreateRoom() {
  error.value = '';
  try {
    const slots = effectiveCreateSlots.value;
    const chosenRegion = createRegionCode.value || myRegionCode.value;
    const chosenOpps = createOpponentRegions.value.slice(0, slots - 1);
    const matchupCheck = validateClientMatchup(mp.season, [chosenRegion, ...chosenOpps], regionsByCode.value);
    if (!matchupCheck.ok) {
      error.value = matchupCheck.reason;
      return;
    }
    const room = await mp.createRoom({
      gameType: createGameType.value,
      maxSlots: slots,
      teamMode: createGameType.value === 'CONQUEST' ? createTeamMode.value : 'FFA',
      regionCode: chosenRegion,
      opponentRegions: chosenOpps,
      fillAiOnCreate: createFillAi.value,
      title: createTitle.value,
    });
    notice.value = `Đã lập phòng #${room.id}! Mời Thái Thú ở bên phải hoặc bấm Khai Chiến ngay!`;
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
    if (room.status === 'PLAYING') {
      playingRoom.value = room;
      notice.value = `🔄 Đã quay lại tiếp tục trận #${room.id}!`;
    } else {
      notice.value = `Đã vào phòng #${room.id}! Chọn vùng/đội của bạn rồi bấm nút Sẵn Sàng.`;
    }
  } catch (err) {
    error.value = apiError(err, 'Không thể vào phòng.');
  }
}

async function handleSpectateRoom(roomId) {
  error.value = '';
  try {
    const res = await mp.spectateRoom(String(roomId).trim().toUpperCase());
    router.replace(`/dau-online/${res.room.id}`);
    if (res.room.status === 'PLAYING') {
      playingRoom.value = res.room;
      notice.value = `👁️ Bạn đang theo dõi trận #${res.room.id} với vai trò Khán giả (chỉ xem trực tiếp).`;
    } else {
      notice.value = `👁️ Đã vào phòng chờ #${res.room.id} với vai trò Khán giả — khi trận khai chiến bạn sẽ tự động được xem trực tiếp!`;
    }
  } catch (err) {
    error.value = apiError(err, 'Không thể vào xem phòng này.');
  }
}

async function handleDeleteRoom(room) {
  if (!window.confirm(`Xóa phòng #${room.id} (${room.title})?`)) return;
  error.value = '';
  try {
    await mp.deleteRoom(room.id);
    if (playingRoom.value?.id === room.id) playingRoom.value = null;
    if (route.params.roomId) router.replace('/dau-online');
    notice.value = `🗑️ Đã đóng và xóa phòng #${room.id}.`;
  } catch (err) {
    error.value = apiError(err, 'Không thể xóa phòng.');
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
  try { await mp.updateSlots(activeRoom.value.id, { slotCount: n }); } catch (err) { error.value = apiError(err, 'Không thể đổi số vùng.'); }
}

async function handleChangeTeamMode(mode) {
  if (!activeRoom.value || !isHost.value) return;
  error.value = '';
  try {
    if (mode === 'ALLIANCE_2' || mode === 'ALLIANCE_3') {
      const k = mode === 'ALLIANCE_3' ? 3 : 2;
      const codes = activeRoom.value.slots.map((s) => s.regionCode);
      const balanced = autoBalanceTeams(codes, k, mp.season, regionsByCode.value);
      const slotUpdates = activeRoom.value.slots.map((s, idx) => ({
        slotIdx: s.slotIdx,
        teamId: balanced.teamAssignments[idx] || 'TEAM_1',
      }));
      await mp.updateSlots(activeRoom.value.id, { teamMode: mode, slotUpdates });
      const desc = balanced.teamTotals.map((t, i) => `Đội ${i + 1} (${t.pct}%): ${t.names.join(' + ')}`).join(' ⚔ ');
      notice.value = `⚖️ Đã tự chia ${k} Liên Minh cân bằng (${balanced.balanceScore}%): ${desc}`;
      return;
    }
    await mp.updateSlots(activeRoom.value.id, { teamMode: mode });
  } catch (err) {
    error.value = apiError(err, 'Không thể đổi chế độ Liên Minh.');
  }
}

async function handleAutoBalanceRoomTeams() {
  if (!activeRoom.value || !isHost.value) return;
  const k = activeRoom.value.teamMode === 'ALLIANCE_3' ? 3 : 2;
  await handleChangeTeamMode(k === 3 ? 'ALLIANCE_3' : 'ALLIANCE_2');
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
  if (patch?.regionCode) {
    const nextRegions = activeRoom.value.slots.map((s) => (s.slotIdx === slotIdx ? patch.regionCode : s.regionCode));
    const check = validateClientMatchup(mp.season, nextRegions, regionsByCode.value);
    if (!check.ok) {
      error.value = check.reason;
      return;
    }
  }
  try { await mp.updateSlots(activeRoom.value.id, { slotUpdates: [{ slotIdx, ...patch }] }); } catch (err) { error.value = apiError(err, 'Không thể cập nhật ô vùng.'); }
}

async function handleToggleReady() {
  if (!activeRoom.value) return;
  error.value = '';
  try { await mp.toggleReady(activeRoom.value.id); } catch (err) { error.value = apiError(err, 'Không thể đổi trạng thái Sẵn Sàng.'); }
}

async function handleStartMatch() {
  if (!activeRoom.value || !isHost.value) return;
  error.value = '';
  const slotRegions = (activeRoom.value.slots || []).map((s) => s.regionCode).filter(Boolean);
  const check = validateClientMatchup(mp.season, slotRegions, regionsByCode.value);
  if (!check.ok) {
    error.value = check.reason;
    return;
  }
  try {
    mp.clearCachedSnapshot(activeRoom.value.id);
    const room = await mp.startMatch(activeRoom.value.id);
    matchSummary.value = null;
    playingRoom.value = room;
  } catch (err) {
    error.value = apiError(err, 'Chưa thể bắt đầu trận đấu.');
  }
}

async function handleLeaveRoom() {
  if (!activeRoom.value) return;
  if (activeRoom.value.status === 'PLAYING' && mySlot.value && !mp.isSpectating) {
    if (!window.confirm('Trận đấu ĐANG DIỄN RA! Bạn có chắc muốn RỜI HẲN trận này (Bot AI sẽ đánh thay)? Nếu chỉ muốn quay lại đánh tiếp, hãy bấm Hủy rồi bấm nút "⚔️ VÀO ĐÁNH TIẾP NGAY"!')) {
      return;
    }
  }
  const rid = activeRoom.value.id;
  manuallyMinimized.value = false;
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

async function recordOnlineSeasonResult(result) {
  const finishedRoom = playingRoom.value || activeRoom.value;
  if (!finishedRoom || isSpectatingActive.value || !isHost.value) return;
  const matchKey = `${finishedRoom.id}_${finishedRoom.startedAt || finishedRoom.matchSeed || 'once'}`;
  if (recordedMatchKeys.has(matchKey)) return;
  recordedMatchKeys.add(matchKey);

  try {
    if (finishedRoom.gameType === 'CONQUEST' && Array.isArray(result?.factions)) {
      await mp.reportSeasonBattle({
        gameType: 'CONQUEST',
        mode: 'ONLINE',
        outcome: result.outcome || 'FULL_CONQUEST',
        winnerEmpireCode: result.winnerEmpireCode || result.winnerRegionCode || null,
        regionCityBreakdown: result.regionCityBreakdown || undefined,
        regionCityOwners: result.regionCityOwners || undefined,
        participants: result.factions.map((f) => ({
          regionCode: f.regionCode,
          empireCode: f.empireCode || resolveSeasonEmpireForRegion(f.regionCode).empireCode,
          displayName: String(f.name || f.regionName || '').slice(0, 110),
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
      const isSurrender = Boolean(result?.surrendered || result?.conceded || result?.reason === 'SURRENDER');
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
    await mp.fetchSeason();
  } catch (err) {
    error.value = apiError(err, 'Không ghi nhận được màu vùng vào Bản đồ Mùa Giải.');
  }
}

async function onOnlineMatchEnd(result) {
  const rid = playingRoom.value?.id || activeRoom.value?.id;
  await recordOnlineSeasonResult(result);
  if (rid) mp.clearCachedSnapshot(rid);
  matchSummary.value = result;
  playingRoom.value = null;
  await mp.fetchSeason().catch(() => {});
  notice.value = `👑 Trận đấu Online đã kết thúc! ${result?.winnerName || ''} — Bản đồ Mùa ${mp.season?.seasonNumber || 1} đã đổi màu lãnh thổ!`;
}

function exitBattleToRoom() {
  const wasPlaying = playingRoom.value;
  playingRoom.value = null;
  manuallyMinimized.value = Boolean(wasPlaying && wasPlaying.status === 'PLAYING' && !mp.isSpectating);
  mp.fetchSeason().catch(() => {});
  if (mp.isSpectating) {
    handleLeaveRoom();
  } else if (wasPlaying && wasPlaying.status === 'PLAYING') {
    mp.fetchRoom(wasPlaying.id).catch(() => {});
    notice.value = `📌 Đã tạm thu gọn trận #${wasPlaying.id} — trận VẪN ĐANG CHẠY! Bấm nút "⚔️ VÀO ĐÁNH TIẾP NGAY" bất cứ lúc nào.`;
  }
}

function updateConquestControls(next) { conquestControls.value = next; saveControlProfiles(next); }
function updateArenaControls(next) { arenaControls.value = next; saveArenaControls(next); }

watch(() => route.params.roomId, (rid) => {
  if (rid && (!mp.activeRoom || mp.activeRoom.id !== String(rid).toUpperCase())) {
    mp.fetchRoom(rid).catch(() => router.replace('/dau-online'));
  }
});

onMounted(() => {
  initPage();
  unsubPackets = mp.onPacket(({ type, payload }) => {
    if (type === 'MP_MATCH_START' && payload?.room && activeRoom.value?.id === payload.room.id) {
      matchSummary.value = null;
      mp.isSpectating = !isMySeatedRoom(payload.room);
      playingRoom.value = payload.room;
    } else if (type === 'MP_ROOM_CLOSED' && (!playingRoom.value || playingRoom.value.id === payload?.roomId)) {
      playingRoom.value = null;
      notice.value = payload?.reason || 'Phòng đấu đã đóng.';
      router.replace('/dau-online');
    }
  });
});

onBeforeUnmount(() => {
  if (unsubPackets) unsubPackets();
});
</script>

<template>
  <LoadingState v-if="loading" />
  <div v-else class="online-page">
    <!-- TRẬN ĐẤU ONLINE FULLSCREEN (NGƯỜI CHƠI HOẶC KHÁN GIẢ CHỈ XEM!) -->
    <template v-if="playingRoom">
      <ConquestBattleCanvas
        v-if="playingRoom.gameType === 'CONQUEST' && onlineConquestConfig"
        :config="onlineConquestConfig"
        :generals-catalog="bootstrap.generalsCatalog"
        :control-profiles="conquestControls"
        :online-ctx="{
          roomId: playingRoom.id,
          myFactionId: mySlot?.factionId || 'SPECTATOR',
          isHost: isHost && !isSpectatingActive,
          spectator: isSpectatingActive,
          humanCount: playingRoom.slots.filter((s) => s.kind === 'HUMAN').length,
          initialSnapshot: mp.getCachedSnapshot(playingRoom.id) || mp.resumeSnapshot,
        }"
        @update-controls="updateConquestControls"
        @match-recorded="recordOnlineSeasonResult"
        @match-end="onOnlineMatchEnd"
        @exit="exitBattleToRoom"
      />
      <ArenaBattleCanvas
        v-else-if="playingRoom.gameType === 'ARENA' && onlineArenaConfig"
        :match-config="onlineArenaConfig"
        :generals-catalog="bootstrap.generalsCatalog"
        :items-catalog="bootstrap.itemsCatalog"
        :control-profiles="arenaControls"
        :online-ctx="{
          roomId: playingRoom.id,
          mySide: mySlot?.sideKey || 'left',
          isHost: isHost && !isSpectatingActive,
          spectator: isSpectatingActive,
          rightIsAi: playingRoom.slots[1]?.kind === 'AI',
          initialSnapshot: mp.getCachedSnapshot(playingRoom.id) || mp.resumeSnapshot,
        }"
        @update-controls="updateArenaControls"
        @round-recorded="recordOnlineSeasonResult"
        @round-end="onOnlineMatchEnd"
        @exit="exitBattleToRoom"
      />
      <OnlineChessBattle
        v-else-if="playingRoom.gameType === 'CHESS'"
        :room="playingRoom"
        :my-side="mySlot?.sideKey || 'SPECTATOR'"
        :is-host="isHost && !isSpectatingActive"
        :spectator="isSpectatingActive"
        :initial-snapshot="mp.getCachedSnapshot(playingRoom.id) || mp.resumeSnapshot"
        :regions-by-code="regionsByCode"
        @match-recorded="recordOnlineSeasonResult"
        @match-end="onOnlineMatchEnd"
        @exit="exitBattleToRoom"
      />
    </template>

    <!-- SẢNH ĐẤU ONLINE KIỂU GAME CHIẾN THUẬT -->
    <template v-else>
      <header class="online-hero panel">
        <div>
          <span class="eyebrow">
            <Wifi :size="14" />
            {{ mp.connected ? `Trực tuyến WebSocket${mp.pingMs ? ` · Ping ${mp.pingMs}ms` : ''}` : 'Đang kết nối máy chủ...' }}
          </span>
          <h1>🌐 Đấu Online Liên Máy · Mùa Giải {{ mp.season?.seasonNumber || 1 }}</h1>
          <p>
            Thái thú: <b>{{ auth.user?.displayName }}</b> ({{ auth.primaryThanh?.ten || 'Trung Ương' }} · <b>{{ myRegionName }}</b>).
            Chọn <b>Phe Ta vs Đối Thủ</b> trực tiếp trên Bản Đồ 22 vùng, rủ bạn bè lập <b>Liên Minh</b>, hoặc bấm <b>👁️ Vào Xem Trận</b> cổ vũ trực tiếp!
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

      <!-- BẢN ĐỒ CHIẾN TRƯỜNG MÙA GIẢI TRỰC QUAN -->
      <SeasonTerritoryMap
        v-if="showSeasonMap && mp.season"
        :season="mp.season"
        :empires="mp.empires"
        :regions-by-code="regionsByCode"
        :active-slots="previewMapSlots"
        :selected-region-code="mySlot?.regionCode || createRegionCode || myRegionCode"
        :attackable-codes="activeRoom ? [] : borderRivalsForSelf.map((t) => t.regionCode)"
        :can-advance-season="canAdvanceSeason"
        @select-region="handleMapSelectRegion"
        @advance-season="handleAdvanceSeason"
      />

      <!-- PHÒNG CHỜ ĐANG THAM GIA -->
      <section v-if="activeRoom" class="room-grid">
        <article class="panel room-main">
          <header class="room-head">
            <div>
              <span class="eyebrow">Phòng #{{ activeRoom.id }} · {{ activeRoom.gameMeta?.name }} · {{ activeRoom.spectatorCount || 0 }} khán giả</span>
              <h2>{{ activeRoom.title }}</h2>
            </div>
            <div class="room-head-actions">
              <button v-if="isHost && hasOpenSlot" class="button button-secondary" @click="handleFillAi">
                <Bot :size="15" /> Điền Bot AI
              </button>
              <button v-if="isAdmin || isHost" class="button button-danger-sm" @click="handleDeleteRoom(activeRoom)">
                <Trash2 :size="14" /> Xóa phòng
              </button>
              <button class="button button-secondary" @click="handleLeaveRoom"><LogOut :size="15" /> Rời phòng</button>
            </div>
          </header>

          <div v-if="activeRoom.gameType === 'CONQUEST' && isHost" class="room-config-rows">
            <div class="slot-count-bar">
              <span>Số vùng:</span>
              <button v-for="n in [2, 3, 4, 5, 6]" :key="n" :class="{ active: activeRoom.slots.length === n }" @click="handleChangeSlotCount(n)">{{ n }} Vùng</button>
            </div>
            <div class="slot-count-bar">
              <span><Shield :size="14" /> Tổ đội:</span>
              <button :class="{ active: activeRoom.teamMode === 'FFA' }" @click="handleChangeTeamMode('FFA')">⚔️ Tự Do</button>
              <button :class="{ active: activeRoom.teamMode === 'ALLIANCE_2' }" @click="handleChangeTeamMode('ALLIANCE_2')">🤝 2 Liên Minh</button>
              <button :class="{ active: activeRoom.teamMode === 'ALLIANCE_3' }" @click="handleChangeTeamMode('ALLIANCE_3')">🛡️ 3 Liên Minh</button>
              <button v-if="activeRoom.slots.length >= 3" class="active" title="Tự động cân chia các vùng mạnh/yếu đều đều giữa các Team" @click="handleAutoBalanceRoomTeams">⚖️ Chia Đều Team</button>
            </div>
          </div>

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
                    (Vùng {{ slot.regionName }}) {{ slot.online ? '· 🟢 Online' : '' }}
                  </small>
                </div>
              </div>

              <div class="slot-right">
                <select
                  v-if="isHost || String(slot.userId) === myUserId"
                  :value="slot.regionCode"
                  @change="handleSlotUpdate(slot.slotIdx, { regionCode: $event.target.value })"
                >
                  <option v-for="r in regionsList" :key="r.code" :value="r.code">{{ regionOptionLabel(r) }}</option>
                </select>

                <select
                  v-if="activeRoom.gameType === 'CONQUEST' && (isHost || String(slot.userId) === myUserId)"
                  :value="slot.teamId || 'FFA'"
                  @change="handleSlotUpdate(slot.slotIdx, { teamId: $event.target.value })"
                >
                  <option v-for="t in TEAM_OPTIONS" :key="t.id" :value="t.id">{{ t.label }}</option>
                </select>

                <button
                  v-if="isHost && slot.slotIdx > 0 && slot.kind !== 'HUMAN'"
                  class="tiny-btn"
                  @click="handleSlotUpdate(slot.slotIdx, { kind: slot.kind === 'AI' ? 'OPEN' : 'AI' })"
                >
                  {{ slot.kind === 'AI' ? '🔓 Mở cho người' : '🤖 Lấp AI' }}
                </button>

                <span class="ready-pill" :class="{ ok: slot.ready }">
                  {{ slot.kind === 'OPEN' ? '⏳ Chờ người' : slot.ready ? '✅ Sẵn sàng' : '⌛ Chưa sẵn sàng' }}
                </span>
              </div>
            </article>
          </div>

          <!-- THỐNG KÊ LÃNH THỔ ĐỐI ĐẦU & KHUYẾN NGHỊ CÂN KÈO TRONG PHÒNG CHỜ -->
          <MatchupIntelCard
            :report="waitingRoomPreBattleReport"
            :can-apply-coalition="isHost && activeRoom.gameType === 'CONQUEST'"
            :can-auto-balance="isHost && activeRoom.gameType === 'CONQUEST' && activeRoom.slots.length >= 3"
            @apply-coalition="applyWaitingRoomCoalition"
            @auto-balance="handleAutoBalanceRoomTeams"
          />

          <!-- BANNER VÀO LẠI TRẬN ĐANG CHẠY NẾU NGƯỜI CHƠI TẠM THU GỌN -->
          <div v-if="activeRoom.status === 'PLAYING'" class="resume-live-banner">
            <div>
              <b>🔥 TRẬN ĐẤU #{{ activeRoom.id }} ĐANG DIỄN RA TRỰC TIẾP!</b>
              <small>Ghế chiến đấu của bạn vẫn được giữ nguyên — bấm nút bên phải để vào tiếp tục điều quân ngay.</small>
            </div>
            <button class="button button-primary start-go" @click="handleResumeRoom(activeRoom.id)">
              <Swords :size="18" /> VÀO ĐÁNH TIẾP NGAY!
            </button>
          </div>

          <div v-else class="room-cta-bar">
            <button v-if="mySlot" class="button ready-btn" :class="mySlot.ready ? 'button-secondary' : 'button-primary'" @click="handleToggleReady">
              <CheckCircle2 :size="18" /> {{ mySlot.ready ? 'Hủy Sẵn Sàng' : '✅ BẤM SẴN SÀNG!' }}
            </button>
            <button v-if="mySlot && !isHost" class="button button-spectate" title="Nhả ghế chiến đấu để xem trận ở góc nhìn Người Quan Sát (Thấy 100% không ẩn)" @click="handleSpectateRoom(activeRoom.id)">
              <Eye :size="16" /> Chuyển sang Quan Sát
            </button>
            <button v-if="isHost" class="button button-primary start-go" :disabled="!allHumansReady" @click="handleStartMatch">
              <Swords :size="18" /> {{ allHumansReady ? 'KHAI CHIẾN NGAY!' : 'Đợi mọi người Sẵn Sàng...' }}
            </button>
            <span v-else-if="mp.isSpectating" class="wait-host-note">👁️ Bạn đang ở góc nhìn Người Quan Sát (Thấy 100% không ẩn) — chờ Chủ phòng bấm Khai Chiến!</span>
            <span v-else class="wait-host-note">
              {{ mySlot?.ready ? `Bạn đã Sẵn Sàng! Chờ ${activeRoom.hostName} bấm Khai Chiến...` : 'Bấm nút Sẵn Sàng màu vàng bên trái để bắt đầu!' }}
            </span>
          </div>

          <div class="chat-box">
            <div class="chat-messages">
              <p v-for="c in activeRoom.chat" :key="c.id"><b>{{ c.sender }}:</b> {{ c.text }}</p>
            </div>
            <form class="chat-form" @submit.prevent="sendChat">
              <input v-model="chatInput" placeholder="Nhắn nhanh trong phòng chờ..." />
              <button type="submit" class="button button-secondary"><Send :size="15" /> Gửi</button>
            </form>
          </div>
        </article>

        <aside class="panel invite-panel">
          <header>
            <h3><UserPlus :size="17" /> Mời Thái Thú Khác ({{ mp.governors.length }})</h3>
            <small>Lời mời nhảy thẳng vào 🔔 Thông báo Thái Thú!</small>
          </header>
          <div class="gov-list">
            <article v-for="g in mp.governors" :key="g.userId" class="gov-item">
              <div>
                <b><span class="dot" :class="{ on: g.online }" /> {{ g.displayName }}</b>
                <small>{{ g.cityName }} · <b>{{ g.regionName }}</b> {{ g.online ? '· 🟢 Online' : '' }}</small>
              </div>
              <button class="tiny-btn gold" :disabled="invitedIds.has(g.userId)" @click="handleInvite(g)">
                {{ invitedIds.has(g.userId) ? '✓ Đã mời' : '📨 Mời' }}
              </button>
            </article>
            <p v-if="!mp.governors.length" class="empty-txt">Chưa có tài khoản Thái Thú nào khác.</p>
          </div>
        </aside>
      </section>

      <!-- SẢNH CHIẾN THUẬT: CHỌN PHE TA VS ĐỐI THỦ & DANH SÁCH PHÒNG -->
      <section v-else class="lobby-grid">
        <article class="panel create-card">
          <header>
            <div><span class="eyebrow">Khởi tạo chiến trường trực tuyến</span><h2><Swords :size="19" /> Thiết Lập Trận Đấu</h2></div>
            <Globe :size="20" />
          </header>

          <!-- BƯỚC 1: CHỌN CHẾ ĐỘ CHƠI -->
          <div class="game-pick-row">
            <button :class="{ active: createGameType === 'CONQUEST' }" @click="createGameType = 'CONQUEST'">
              <Flag :size="18" /><b>Chiến Thế Lực</b><small>2–6 vùng · Tổ đội + AI</small>
            </button>
            <button :class="{ active: createGameType === 'ARENA' }" @click="createGameType = 'ARENA'">
              <Gamepad2 :size="18" /><b>Sa Bàn Rút Gỗ</b><small>2P Chuột/Phím 6×7</small>
            </button>
            <button :class="{ active: createGameType === 'CHESS' }" @click="createGameType = 'CHESS'">
              <Grid3x3 :size="18" /><b>Tam Quốc Địa Kỳ</b><small>Cờ 14×12 Thủy-Bộ</small>
            </button>
          </div>

          <!-- BƯỚC 2: CHỌN PHE TA VS ĐỐI THỦ TRỰC QUAN -->
          <div class="versus-builder">
            <div class="vb-col self" :class="{ picking: mapPickTarget === 'SELF' }" @click="mapPickTarget = 'SELF'">
              <div class="vb-head">
                <span class="vb-badge red">🛡️ PHE TA (BẠN)</span>
                <small>{{ mapPickTarget === 'SELF' ? '👆 Bấm bản đồ để đổi' : 'Chạm để chọn từ bản đồ' }}</small>
              </div>
              <select v-model="createRegionCode" @click.stop>
                <option v-for="r in regionsList" :key="r.code" :value="r.code">{{ regionOptionLabel(r) }}</option>
              </select>
              <div v-if="borderRivalsForSelf.length" class="border-rivals">
                <small>🎯 Gợi ý vùng biên giới Đế chế {{ selfEmpireFrontier.empireName }} (tự phân tích <b>⚖️ Công bằng</b> hoặc <b>🔥 Nên 1v2 / 1v3</b>):</small>
                <div class="rival-chips">
                  <button
                    v-for="nb in borderRivalsForSelf"
                    :key="nb.regionCode"
                    type="button"
                    class="rival-chip"
                    :class="{ picked: createOpponentRegions.slice(0, effectiveCreateSlots - 1).includes(nb.regionCode) }"
                    :title="nb.fairness?.fullLabel || ''"
                    @click.stop="quickPickBorderRival(nb.regionCode)"
                  >
                    ⚔️ {{ nb.regionName }}<template v-if="nb.defenderEmpireCode !== nb.regionCode"> ({{ nb.defenderEmpireName }})</template>
                    <em
                      v-if="nb.fairness"
                      class="fair-chip-tag"
                      :style="{ borderColor: nb.fairness.color, color: nb.fairness.color }"
                    >{{ nb.fairness.shortBadge }}</em>
                  </button>
                </div>
              </div>
            </div>

            <div class="vb-col rivals">
              <div class="vb-head">
                <span class="vb-badge blue">⚔️ ĐỐI THỦ / ĐỒNG MINH ({{ effectiveCreateSlots - 1 }} ô)</span>
                <div v-if="createGameType === 'CONQUEST'" class="mini-counts">
                  <button v-for="n in [2, 3, 4, 5, 6]" :key="n" type="button" :class="{ active: createSlots === n }" @click="createSlots = n">{{ n }}P</button>
                </div>
              </div>

              <div class="opp-slots-grid">
                <div
                  v-for="idx in (effectiveCreateSlots - 1)"
                  :key="idx"
                  class="opp-pick-row"
                  :class="{ picking: mapPickTarget === idx - 1 }"
                  @click="mapPickTarget = idx - 1"
                >
                  <span class="opp-num">Ô {{ idx + 1 }}</span>
                  <select
                    :value="createOpponentRegions[idx - 1]"
                    @click.stop
                    @change="setOpponentRegionAt(idx - 1, $event.target.value)"
                  >
                    <option
                      v-for="r in regionsList"
                      :key="r.code"
                      :value="r.code"
                      :disabled="r.code === createRegionCode || (createOpponentRegions[idx - 1] !== r.code && !allowedOppRegionsFor(idx - 1).has(r.code))"
                    >
                      {{ allowedOppRegionsFor(idx - 1).has(r.code) ? '⚔️ ' : (createOpponentRegions[idx - 1] !== r.code ? '⛔ ' : '') }}{{ regionOptionLabel(r) }}{{ (createOpponentRegions[idx - 1] !== r.code && !allowedOppRegionsFor(idx - 1).has(r.code)) ? ' [Không giáp]' : '' }}
                    </option>
                  </select>
                </div>
              </div>
            </div>
          </div>

          <!-- TÙY CHỌN RANDOM CÔNG BẰNG, LIÊN MINH & BOT AI -->
          <div class="room-config-rows">
            <div class="slot-count-bar">
              <span>🎲 Sắp trận nhanh:</span>
              <button type="button" class="active" @click="handleRollFairOnlineMatchup(true)">🎯 Random Công Bằng quanh {{ regionsByCode[createRegionCode]?.short || 'Phe Ta' }}</button>
              <button type="button" @click="handleRollFairOnlineMatchup(false)">🎲 Random Toàn Bản Đồ ({{ effectiveCreateSlots }}P)</button>
            </div>
            <div v-if="createGameType === 'CONQUEST'" class="slot-count-bar">
              <span>Chế độ Tổ đội:</span>
              <button :class="{ active: createTeamMode === 'FFA' }" @click="createTeamMode = 'FFA'">⚔️ Tự Do</button>
              <button :class="{ active: createTeamMode === 'ALLIANCE_2' }" @click="createTeamMode = 'ALLIANCE_2'">🤝 2 Liên Minh</button>
              <button :class="{ active: createTeamMode === 'ALLIANCE_3' }" @click="createTeamMode = 'ALLIANCE_3'">🛡️ 3 Liên Minh</button>
            </div>
            <label class="ai-check-row">
              <input v-model="createFillAi" type="checkbox" />
              <span>🤖 Tự động điền Bot AI vào các ô đối thủ (vào phòng bấm Khai Chiến ngay, vẫn mời thêm người đè lên AI được!)</span>
            </label>
          </div>

          <label class="field">
            <span>Tên phòng (tùy chọn)</span>
            <input v-model="createTitle" :placeholder="`VD: ${regionsByCode[createRegionCode]?.name || myRegionName} đánh ${regionsByCode[createOpponentRegions[0]]?.name || 'Thiên Hạ'} · Mùa ${mp.season?.seasonNumber || 1}`" />
          </label>

          <!-- THỐNG KÊ LÃNH THỔ ĐỐI ĐẦU & KHUYẾN NGHỊ CÂN KÈO TRƯỚC KHI LẬP PHÒNG -->
          <MatchupIntelCard
            :report="lobbyPreBattleReport"
            :can-apply-coalition="true"
            :can-auto-balance="false"
            @apply-coalition="applyLobbyCoalition"
          />

          <button class="button button-primary button-full create-go-btn" @click="handleCreateRoom">
            <Crown :size="18" /> LẬP PHÒNG CHIẾN ĐẤU NGAY
          </button>

          <form class="join-code-row" @submit.prevent="joinCodeInput && handleJoinRoom(joinCodeInput)">
            <input v-model="joinCodeInput" placeholder="Nhập mã phòng 6 ký tự (VD: TQ7K2A)..." />
            <button type="submit" class="button button-secondary">Vào phòng</button>
          </form>
        </article>

        <!-- DANH SÁCH PHÒNG ĐANG MỞ & TRẬN ĐANG DIỄN RA (CÓ NÚT XEM TRẬN + XÓA) -->
        <article class="panel rooms-card">
          <header>
            <div>
              <span class="eyebrow">Chiến trường trực tuyến đang hoạt động</span>
              <h2><Users :size="19" /> Danh Sách Phòng ({{ mp.rooms.length }})</h2>
            </div>
            <button class="tiny-btn" @click="mp.fetchRooms()"><RefreshCw :size="13" /> Cập nhật</button>
          </header>

          <div v-if="mp.rooms.length" class="open-rooms-list">
            <article v-for="r in mp.rooms" :key="r.id" class="open-room-item" :class="{ live: r.status === 'PLAYING' }">
              <div class="room-meta">
                <div class="room-badges">
                  <span class="status-tag" :class="r.status === 'PLAYING' ? 'playing' : 'waiting'">
                    {{ r.status === 'PLAYING' ? '🔥 ĐANG ĐÁNH' : '🟢 ĐANG CHỜ' }}
                  </span>
                  <span class="code-tag">#{{ r.id }}</span>
                  <span v-if="r.spectatorCount > 0" class="spec-cnt">👁️ {{ r.spectatorCount }}</span>
                </div>
                <b>{{ r.gameMeta?.icon }} {{ r.title }}</b>
                <small>
                  Chủ phòng: <b>{{ r.hostName }}</b> · {{ r.slots.filter((s) => s.kind === 'HUMAN').length }}/{{ r.maxSlots }} người
                </small>
                <div class="room-regions-chips">
                  <span v-for="s in r.slots" :key="s.slotIdx" :style="{ '--rc': s.color }">
                    {{ s.regionName }}<em v-if="s.kind === 'AI'"> (AI)</em>
                  </span>
                </div>
              </div>

              <div class="room-item-btns">
                <button v-if="r.status === 'PLAYING' && isMySeatedRoom(r)" class="button button-primary" @click="handleResumeRoom(r.id)">
                  ⚔️ Vào Đánh Tiếp!
                </button>
                <button v-else-if="r.status === 'WAITING'" class="button button-primary" @click="handleJoinRoom(r.id)">
                  ⚔️ Tham chiến
                </button>
                <button v-else class="button button-spectate" title="Góc nhìn Người Quan Sát: thấy 100% toàn bản đồ không bị ẩn" @click="handleSpectateRoom(r.id)">
                  <Eye :size="15" /> Quan Sát (Thấy hết)
                </button>
                <button v-if="r.status === 'WAITING'" class="tiny-btn" title="Vào vai Người Quan Sát (không chơi, thấy 100% mọi thành & phục binh)" @click="handleSpectateRoom(r.id)">
                  <Eye :size="13" /> Quan Sát
                </button>
                <button v-if="isAdmin || String(r.hostUserId) === myUserId" class="tiny-btn danger" title="Xóa phòng" @click="handleDeleteRoom(r)">
                  <Trash2 :size="13" />
                </button>
              </div>
            </article>
          </div>
          <p v-else class="empty-txt">
            Chưa có phòng nào đang mở. Chọn <b>Phe Ta</b> và <b>Đối Thủ</b> bên trái rồi bấm <b>Lập Phòng Chiến Đấu Ngay</b>!
          </p>
        </article>
      </section>
    </template>
  </div>
</template>

<style scoped>
.online-page{display:grid;gap:14px}
.online-hero{display:flex;justify-content:space-between;align-items:center;gap:14px;flex-wrap:wrap;padding:16px 20px;border-top:3px solid #59c48a;background:radial-gradient(circle at 88% 12%,#3a9c6e2b,transparent 38%),linear-gradient(145deg,#131e18,#100e0b)}
.online-hero h1{margin:4px 0 6px;color:#f6e3b8;font:800 clamp(20px,2.5vw,28px) 'Segoe UI',system-ui,sans-serif}
.online-hero p{margin:0;max-width:820px;color:#c9d1c2;line-height:1.5;font-size:.9rem}
.online-hero .eyebrow{display:inline-flex;align-items:center;gap:6px;color:#8ef5b8}
.hero-btns{display:flex;gap:8px;flex-wrap:wrap}

.lobby-grid{display:grid;grid-template-columns:1.25fr 1fr;gap:14px;align-items:start}
.create-card,.rooms-card,.room-main,.invite-panel{padding:16px;display:grid;gap:13px}
.create-card>header,.rooms-card>header,.room-head{display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap}
.room-head-actions{display:flex;gap:7px;flex-wrap:wrap}
.create-card h2,.rooms-card h2,.room-head h2{margin:2px 0 0;color:#f5e1b6;font:800 1.15rem 'Segoe UI',system-ui,sans-serif;display:inline-flex;align-items:center;gap:7px}

.game-pick-row{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}
.game-pick-row button{display:grid;justify-items:center;gap:3px;min-height:66px;padding:10px 8px;border-radius:11px;border:1.5px solid #594b34;background:#191510;color:#ded0b4;cursor:pointer;font-size:.9rem}
.game-pick-row button.active{border-color:#f2c352;background:linear-gradient(155deg,#3f2d11,#251b0b);color:#fff2bd;box-shadow:0 0 12px #f2c35233}
.game-pick-row button small{color:#b6a88e;font-size:.73rem}

.versus-builder{display:grid;grid-template-columns:1fr 1fr;gap:10px}
.vb-col{padding:12px;border-radius:11px;background:#15120d;border:1.5px solid #483d2b;display:grid;gap:9px;align-content:start;cursor:pointer}
.vb-col.picking{border-color:#f4c652;box-shadow:0 0 14px #f4c6522e}
.vb-head{display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap}
.vb-head small{color:#a89a81;font-size:.72rem}
.vb-badge{padding:3px 9px;border-radius:999px;font-size:.73rem;font-weight:800}
.vb-badge.red{background:#3d1916;border:1px solid #d95a4e;color:#ffd0ca}
.vb-badge.blue{background:#152a42;border:1px solid #4b94d9;color:#cae6ff}
.vb-col select{width:100%;min-height:40px;padding:7px 10px;border-radius:8px;background:#221c14;border:1px solid #63533a;color:#f8e6be;font-size:.86rem;font-weight:700}

.border-rivals{display:grid;gap:5px}
.border-rivals small{color:#d9c8a7;font-size:.74rem}
.rival-chips{display:flex;flex-wrap:wrap;gap:5px}
.rival-chip{padding:5px 9px;border-radius:8px;border:1px solid #5d4e36;background:#201a12;color:#f0ddb5;font-size:.76rem;font-weight:700;cursor:pointer}
.rival-chip:hover,.rival-chip.picked{border-color:#f0c250;background:#3b2c10;color:#fff4c2}

.mini-counts{display:flex;gap:4px}
.mini-counts button{padding:3px 8px;border-radius:6px;border:1px solid #594b34;background:#1e1811;color:#dfd0b4;font-size:.74rem;font-weight:800;cursor:pointer}
.mini-counts button.active{border-color:#f0c457;background:#3c2d11;color:#fff2bd}
.opp-slots-grid{display:grid;gap:6px}
.opp-pick-row{display:grid;grid-template-columns:46px 1fr;align-items:center;gap:6px;padding:4px 6px;border-radius:8px;border:1px solid transparent}
.opp-pick-row.picking{border-color:#f2c352;background:#261d0f}
.opp-num{color:#c9b897;font-size:.76rem;font-weight:800;text-align:center}

.room-config-rows{display:grid;gap:8px;padding:10px 12px;border-radius:10px;background:#15120d;border:1px solid #443928}
.slot-count-bar{display:flex;align-items:center;gap:6px;flex-wrap:wrap;font-size:.82rem;color:#e5d7ba}
.slot-count-bar span{display:inline-flex;align-items:center;gap:4px}
.slot-count-bar button{min-height:34px;padding:5px 11px;border-radius:8px;border:1px solid #594b34;background:#1c1711;color:#dfd0b4;font-weight:700;cursor:pointer}
.slot-count-bar button.active{border-color:#f0c457;background:#3a2b10;color:#fff2bd}
.ai-check-row{display:flex;align-items:center;gap:8px;font-size:.8rem;color:#d6c8ac;cursor:pointer}
.ai-check-row input{width:17px;height:17px;accent-color:#ebb94c}

.create-go-btn{min-height:46px;font-size:.95rem;font-weight:800}
.fair-chip-tag{font-style:normal;font-size:.66rem;font-weight:800;padding:1px 6px;border-radius:999px;border:1px solid currentColor;background:rgba(0,0,0,.35);margin-left:4px}
.join-code-row{display:flex;gap:8px}
.join-code-row input{flex:1;min-height:40px}

.open-rooms-list{display:grid;gap:10px}
.open-room-item{display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;padding:12px 13px;border-radius:11px;background:#17130e;border:1.5px solid #4c402d}
.open-room-item.live{border-color:#d98638;background:linear-gradient(145deg,#21170e,#15120d)}
.room-meta{display:grid;gap:4px}
.room-badges{display:flex;align-items:center;gap:6px;flex-wrap:wrap}
.status-tag{padding:2px 8px;border-radius:999px;font-size:.7rem;font-weight:800}
.status-tag.waiting{background:#143321;color:#9cf5be;border:1px solid #4cc47c}
.status-tag.playing{background:#40200d;color:#ffce7a;border:1px solid #e68f3a}
.code-tag,.spec-cnt{padding:2px 7px;border-radius:6px;background:#241d15;color:#d6c5a3;font-size:.72rem;font-weight:700}
.open-room-item b{color:#f6e3b8;font-size:.92rem}
.open-room-item small{color:#bfb094;font-size:.78rem}
.room-regions-chips{display:flex;flex-wrap:wrap;gap:4px;margin-top:2px}
.room-regions-chips span{padding:2px 7px;border-radius:6px;background:#211b13;border-left:3px solid var(--rc);color:#e8d8b7;font-size:.72rem;font-weight:700}
.room-regions-chips em{font-style:normal;color:#93ceff}
.room-item-btns{display:flex;align-items:center;gap:6px;flex-wrap:wrap}
.button-spectate{background:#1a3654;border:1px solid #59a8eb;color:#d6eeff;display:inline-flex;align-items:center;gap:5px;padding:9px 13px;border-radius:9px;font-weight:800;cursor:pointer}
.button-spectate:hover{background:#234970}
.button-danger-sm{background:#4d1a16;border:1px solid #c4544a;color:#ffd0ca;display:inline-flex;align-items:center;gap:5px;padding:7px 11px;border-radius:8px;font-weight:700;cursor:pointer}

.room-grid{display:grid;grid-template-columns:1.55fr .85fr;gap:14px;align-items:start}
.slots-list{display:grid;gap:8px}
.slot-card{display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;padding:11px 12px;border-radius:10px;background:#17130e;border:1px solid color-mix(in srgb,var(--sc) 55%,#4a3e2c);border-left:4px solid var(--sc)}
.slot-left{display:flex;align-items:center;gap:9px}
.slot-dot{width:11px;height:11px;border-radius:50%;background:var(--sc)}
.slot-left b{display:block;color:#f6e4bc;font-size:.9rem}
.slot-left small{color:#bfb093;font-size:.78rem}
.host-tag,.ai-tag,.me-tag{font-style:normal;margin-left:5px;padding:1px 6px;border-radius:999px;font-size:.68rem}
.host-tag{background:#3a2b0e;color:#ffe48a;border:1px solid #d4aa48}
.ai-tag{background:#182b3b;color:#9cd4ff;border:1px solid #4a89b8}
.me-tag{background:#183a24;color:#8cf7b6;border:1px solid #4cc77d}
.slot-right{display:flex;align-items:center;gap:7px;flex-wrap:wrap}
.slot-right select{min-height:36px;padding:5px 8px;border-radius:7px;background:#241d15;color:#f6e4bc;border:1px solid #63543a;font-size:.8rem;max-width:210px}
.tiny-btn{min-height:34px;padding:5px 10px;border-radius:7px;border:1px solid #63533a;background:#241d15;color:#ecd9b3;font-size:.76rem;font-weight:700;cursor:pointer;display:inline-flex;align-items:center;gap:4px}
.tiny-btn.gold{border-color:#d4ab48;background:#38280e;color:#ffeba6}
.tiny-btn.danger{border-color:#9e4238;background:#3a1613;color:#ffb4a8}
.tiny-btn:disabled{opacity:.5;cursor:default}
.ready-pill{padding:5px 10px;border-radius:999px;background:#2a2216;border:1px solid #66563b;color:#d6c6a8;font-size:.76rem;font-weight:700}
.ready-pill.ok{background:#143020;border-color:#53c47f;color:#9df5bd}

.room-cta-bar{display:flex;align-items:center;gap:10px;flex-wrap:wrap;padding-top:8px;border-top:1px solid #3f3526}
.resume-live-banner{display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;padding:12px 14px;border-radius:11px;background:linear-gradient(125deg,#42290a,#241708);border:2px solid #f5c852;color:#fff2bd}
.resume-live-banner b{display:block;font-size:.94rem}
.resume-live-banner small{color:#e6d39c;font-size:.78rem}
.ready-btn,.start-go{min-height:44px;padding:10px 18px;font-weight:800;font-size:.9rem}
.wait-host-note{color:#c9b898;font-size:.84rem}

.chat-box{display:grid;gap:7px;padding:10px;border-radius:10px;background:#13100c;border:1px solid #443928}
.chat-messages{display:grid;gap:4px;max-height:150px;overflow:auto;font-size:.8rem;color:#e0d2b4}
.chat-messages p{margin:0}
.chat-messages b{color:#f5d98e}
.chat-form{display:flex;gap:7px}
.chat-form input{flex:1;min-height:38px}

.invite-panel>header{display:grid;gap:2px}
.invite-panel>header h3{margin:0;display:inline-flex;align-items:center;gap:6px;color:#f4dfa9;font-size:1rem}
.invite-panel>header small{color:#a89a82;font-size:.76rem}
.gov-list{display:grid;gap:7px;max-height:480px;overflow:auto}
.gov-item{display:flex;justify-content:space-between;align-items:center;gap:8px;padding:9px 10px;border-radius:9px;background:#17130e;border:1px solid #453a28}
.gov-item b{display:flex;align-items:center;gap:6px;font-size:.84rem;color:#f5e3ba}
.gov-item small{color:#b6a88f;font-size:.75rem}
.dot{width:8px;height:8px;border-radius:50%;background:#6b6254;display:inline-block}
.dot.on{background:#4ce688;box-shadow:0 0 8px #4ce688}
.empty-txt{color:#a3957d;font-size:.85rem;margin:0}

@media(max-width:1050px){.lobby-grid,.room-grid,.versus-builder{grid-template-columns:1fr}}
@media(max-width:640px){.game-pick-row{grid-template-columns:1fr}.slot-right{width:100%}.slot-right select{flex:1;max-width:none}}
</style>
