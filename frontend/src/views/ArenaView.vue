<script setup>
import { computed, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue';
import { BookOpen, Bot, Crown, Dices, Eye, EyeOff, Flag, Gamepad2, Heart, Play, RotateCcw, ScrollText, Shield, Sliders, Sparkles, Swords, Users, Wheat, X, Zap } from '@lucide/vue';
import api from '../api/axios.js';
import LoadingState from '../components/LoadingState.vue';
import ArenaBattleCanvas from '../components/ArenaBattleCanvas.vue';
import ArenaControlModal from '../components/ArenaControlModal.vue';
import SeasonTerritoryMap from '../components/SeasonTerritoryMap.vue';
import { useAuthStore } from '../stores/auth.store.js';
import { useMultiplayerStore } from '../stores/multiplayer.store.js';
import {
  ARENA_CONTROL_PRESETS,
  applyArenaPreset,
  loadArenaControls,
  saveArenaControls,
} from '../data/arenaControls.js';
import { outerTerritories, provinceMap } from '../data/threeKingdomsMap.js';
import { canRunBackgroundWork, deepClone } from '../utils/activityManager.js';
import {
  ARENA_CONSTANTS,
  ARENA_REGION_BUFFS,
  FORMATION_PRESETS,
  applyGeneralDamage,
  applySurrenderCapture,
  buildGridFromPreset,
  calculatePostBattleRecovery,
  chooseAiGenerals,
  chooseAiItems,
  computeOwnedRegionBuffs,
  eligibleGeneralsForRound,
  evaluateAiExperience,
  evaluateGrainStatus,
  ransomCapturedGeneral,
  recoverGeneralsAfterBattle,
  simulateParallelMatchClient,
  totalRegionSoldiers,
} from '../data/arenaEngine.js';

const STORAGE_KEY = 'tts_arena_campaign_v2';

const loading = ref(true);
const error = ref('');
const notice = ref('');
const showGuide = ref(false);
const showControlModal = ref(false);
const bootstrap = ref(null);
const regions = ref([]);
const selectedRegionCode = ref('KINH_CHAU');
const selectedMatchupId = ref(10);
const playMode = ref('PVE_AI'); // PVP_2P | PVE_AI | AI_VS_AI
const arenaControls = ref(loadArenaControls('PVE_AI'));
const stage = ref('CAMPAIGN'); // CAMPAIGN | SETUP | BATTLE | RESULT
const auth = useAuthStore();
const mp = useMultiplayerStore();
const canAdvanceSeason = computed(() => ['ADMIN', 'KING'].includes(auth.user?.systemRole));

async function handleAdvanceSeason() {
  const nextNum = (mp.season?.seasonNumber || 1) + 1;
  if (!window.confirm(`Chốt sổ Mùa ${mp.season?.seasonNumber || 1} vào Bảng Vàng và mở Mùa ${nextNum}?`)) return;
  try {
    await mp.advanceSeason();
    notice.value = `🏆 Đã khởi tranh MÙA ${nextNum} cho toàn bộ 22 vùng!`;
  } catch { /* ignore */ }
}

function updateArenaControls(next) {
  arenaControls.value = next;
  saveArenaControls(next);
}

function setArenaQuickPreset(side, presetId) {
  const next = {
    left: { ...arenaControls.value.left, bindings: { ...(arenaControls.value.left?.bindings || {}) } },
    right: { ...arenaControls.value.right, bindings: { ...(arenaControls.value.right?.bindings || {}) } },
  };
  next[side] = applyArenaPreset(presetId);
  updateArenaControls(next);
}

// Parallel AFK Auto-War
const autoParallel = ref(false);
const parallelSpeed = ref(1);
const parallelLogs = ref([]);
let parallelTimer = null;

// Active 3-round Battle Session
const session = reactive({
  matchupLabel: '',
  leftCode: '',
  rightCode: '',
  roundNumber: 1,
  leftWins: 0,
  rightWins: 0,
  leftKnockedTotal: 0,
  rightKnockedTotal: 0,
  lastDeployedLeft: [],
  lastDeployedRight: [],
  leftItems: ['KHIEN_KIEN_CO', 'PHAN_KICH', 'TIEP_VIEN_NHANH', 'NHIEU_LOAN', 'DIEM_BAN_CHUAN_XAC'],
  rightItems: ['KHIEN_KIEN_CO', 'BAO_HO_TUONG', 'HOA_CONG', 'NHIEU_LOAN', 'DIEM_BAN_CHUAN_XAC'],
  usedItemsLeft: [],
  usedItemsRight: [],
  hideItemsLeft: false,
  hideItemsRight: false,
  leftBrush: 'NORMAL',
  rightBrush: 'NORMAL',
  leftSetup: { preset: 'PHUONG_TRAN', normal: 10, elite: 2, forts: 3, generals: [], grid: [] },
  rightSetup: { preset: 'NGU_LAN', normal: 10, elite: 2, forts: 3, generals: [], grid: [] },
  roundHistory: [],
  finalSummary: null,
});

const regionMap = computed(() => Object.fromEntries(regions.value.map((r) => [r.code, r])));
const selectedRegion = computed(() => regionMap.value[selectedRegionCode.value] || regions.value[0] || null);
const selectedMatchup = computed(() => (bootstrap.value?.matchups || []).find((m) => m.id === Number(selectedMatchupId.value)) || bootstrap.value?.matchups?.[0] || null);
const leftRegion = computed(() => regionMap.value[session.leftCode] || null);
const rightRegion = computed(() => regionMap.value[session.rightCode] || null);

const leftOwnedBuffs = computed(() => (leftRegion.value ? computeOwnedRegionBuffs(leftRegion.value.ownerCode, regions.value) : {}));
const rightOwnedBuffs = computed(() => (rightRegion.value ? computeOwnedRegionBuffs(rightRegion.value.ownerCode, regions.value) : {}));

const mapPolygons = computed(() => {
  const allGeo = [...outerTerritories, ...provinceMap];
  return allGeo.map((geo) => {
    const reg = regionMap.value[geo.code];
    const owner = reg ? (regionMap.value[reg.ownerCode] || reg) : null;
    const buffInfo = ARENA_REGION_BUFFS[reg?.buff || 'VUA_LUONG'];
    return {
      code: geo.code,
      name: reg?.short || geo.short || geo.name,
      buffIcon: buffInfo?.icon || '🌾',
      color: owner?.color || reg?.color || geo.color,
      soldiers: reg ? totalRegionSoldiers(reg) : 45,
      grain: reg?.grain ?? ARENA_CONSTANTS.INITIAL_GRAIN,
      pointsAttr: geo.pointsAttr,
      lx: geo.label[0],
      ly: 100 - Number(geo.label[1]),
      selected: geo.code === selectedRegionCode.value,
    };
  });
});

const factionLeaderboard = computed(() => {
  const counts = new Map();
  for (const reg of regions.value) {
    const owner = regionMap.value[reg.ownerCode] || reg;
    const prev = counts.get(owner.code) || { code: owner.code, name: owner.name, color: owner.color, territories: 0, soldiers: 0, aiExp: owner.aiExp || 0 };
    prev.territories += 1;
    prev.soldiers += totalRegionSoldiers(reg);
    counts.set(owner.code, prev);
  }
  return Array.from(counts.values()).sort((a, b) => b.territories - a.territories || b.soldiers - a.soldiers).slice(0, 8);
});

const leftEligibleGenerals = computed(() => (
  leftRegion.value ? eligibleGeneralsForRound(leftRegion.value.generals, session.roundNumber, session.lastDeployedLeft) : []
));
const rightEligibleGenerals = computed(() => (
  rightRegion.value ? eligibleGeneralsForRound(rightRegion.value.generals, session.roundNumber, session.lastDeployedRight) : []
));

const activeCanvasConfig = computed(() => {
  if (!leftRegion.value || !rightRegion.value) return null;
  return {
    mode: playMode.value,
    matchupLabel: session.matchupLabel,
    roundNumber: session.roundNumber,
    left: {
      region: leftRegion.value,
      buffs: leftOwnedBuffs.value,
      grid: session.leftSetup.grid,
      items: session.leftItems.filter((code) => !session.usedItemsLeft.includes(code)),
      canReinforce: !session.usedItemsLeft.includes('TIEP_VIEN_NHANH') && totalRegionSoldiers(leftRegion.value) >= session.leftSetup.normal + session.leftSetup.elite + 2,
    },
    right: {
      region: rightRegion.value,
      buffs: rightOwnedBuffs.value,
      grid: session.rightSetup.grid,
      items: session.rightItems.filter((code) => !session.usedItemsRight.includes(code)),
      canReinforce: !session.usedItemsRight.includes('TIEP_VIEN_NHANH') && totalRegionSoldiers(rightRegion.value) >= session.rightSetup.normal + session.rightSetup.elite + 2,
    },
  };
});

function buffInfo(code) {
  return ARENA_REGION_BUFFS[code] || ARENA_REGION_BUFFS.VUA_LUONG;
}

function saveCampaign() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ regions: regions.value, logs: parallelLogs.value.slice(0, 25) }));
  } catch { /* ignore */ }
}

async function loadArena(forceReset = false) {
  loading.value = true;
  error.value = '';
  try {
    const { data } = await api.get('/arena/bootstrap');
    bootstrap.value = data;
    if (!forceReset) {
      try {
        const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
        if (saved?.regions?.length === 22) {
          regions.value = saved.regions;
          parallelLogs.value = saved.logs || [];
          loading.value = false;
          return;
        }
      } catch { /* ignore */ }
    }
    regions.value = deepClone(data.regions);
    parallelLogs.value = [];
    saveCampaign();
    if (forceReset) notice.value = 'Đã đặt lại toàn bộ 22 vùng về chỉ số cân bằng ban đầu (45 lính, 1.200 lương, 6 tướng 2 mạng, 0 XP AI).';
  } catch (err) {
    error.value = err?.response?.data?.message || 'Không thể tải dữ liệu Sa Bàn Rút Gỗ từ máy chủ.';
  } finally {
    loading.value = false;
  }
}

function resetCampaign() {
  if (!window.confirm('Đặt lại toàn bộ 22 vùng đất về trạng thái cân bằng ban đầu (45 lính, 1.200 lương, 6 tướng khỏe mạnh)?')) return;
  autoParallel.value = false;
  stage.value = 'CAMPAIGN';
  loadArena(true);
}

function rollRandomMatchup() {
  const list = bootstrap.value?.matchups || [];
  if (!list.length) return;
  const contesting = list.filter((m) => {
    const a = regionMap.value[m.a];
    const b = regionMap.value[m.b];
    return a && b && a.ownerCode !== b.ownerCode && totalRegionSoldiers(a) >= 4 && totalRegionSoldiers(b) >= 4;
  });
  const pool = contesting.length ? contesting : list;
  const pick = pool[Math.floor(Math.random() * pool.length)];
  selectedMatchupId.value = pick.id;
  notice.value = `🎲 Gieo xăm trúng ${pick.label}: ${regionMap.value[pick.a]?.name} vs ${regionMap.value[pick.b]?.name}!`;
}

function maxFortsFor(sideKey) {
  const reg = sideKey === 'left' ? leftRegion.value : rightRegion.value;
  const buffs = sideKey === 'left' ? leftOwnedBuffs.value : rightOwnedBuffs.value;
  return Math.min(4, Number(reg?.fortifications || 3) + Number(buffs?.fortBonus || 0));
}

function applyPreset(sideKey) {
  const reg = sideKey === 'left' ? leftRegion.value : rightRegion.value;
  const setup = sideKey === 'left' ? session.leftSetup : session.rightSetup;
  if (!reg) return;
  const fortCap = maxFortsFor(sideKey);
  setup.forts = Math.min(setup.forts, fortCap);
  const maxBoardSlots = ARENA_CONSTANTS.GRID_COLS * ARENA_CONSTANTS.GRID_ROWS - 1 - setup.forts - setup.generals.length; // 42 ô chừa 1 ô Kho Lương!
  setup.elite = Math.min(setup.elite, reg.eliteSoldiers, Math.max(0, maxBoardSlots));
  setup.normal = Math.min(setup.normal, reg.normalSoldiers, Math.max(0, maxBoardSlots - setup.elite));
  setup.grid = buildGridFromPreset({
    presetKey: setup.preset,
    normalCount: setup.normal,
    eliteCount: setup.elite,
    fortCount: setup.forts,
    generalRoles: setup.generals,
  });
}

function prepareRoundSetup(roundNumber) {
  session.roundNumber = roundNumber;
  const initSide = (sideKey, reg, lastDeployed) => {
    const setup = sideKey === 'left' ? session.leftSetup : session.rightSetup;
    const elig = eligibleGeneralsForRound(reg.generals, roundNumber, lastDeployed).filter((g) => g.eligible);
    setup.generals = chooseAiGenerals(reg.generals, roundNumber, lastDeployed).slice(0, 2);
    if (!setup.generals.length && elig.length) setup.generals = [elig[0].role];
    setup.forts = maxFortsFor(sideKey);
    setup.elite = Math.min(reg.eliteSoldiers, 3);
    setup.normal = Math.min(reg.normalSoldiers, Math.max(1, Math.min(18, Math.round(reg.normalSoldiers * 0.45))));
    applyPreset(sideKey);
  };
  initSide('left', leftRegion.value, session.lastDeployedLeft);
  initSide('right', rightRegion.value, session.lastDeployedRight);

  if (playMode.value !== 'PVP_2P') {
    session.rightItems = chooseAiItems();
    session.hideItemsRight = true;
  } else {
    session.hideItemsRight = false;
  }
  if (playMode.value === 'AI_VS_AI') {
    session.leftItems = chooseAiItems();
    session.hideItemsLeft = true;
  } else {
    session.hideItemsLeft = false;
  }
}

function openBattleSetup(matchupOrCodes) {
  const leftCode = matchupOrCodes.a || matchupOrCodes.attackerRegion;
  const rightCode = matchupOrCodes.b || matchupOrCodes.defenderRegion;
  const regL = regionMap.value[leftCode];
  const regR = regionMap.value[rightCode];
  if (!regL || !regR) return;
  if (totalRegionSoldiers(regL) <= 0 || totalRegionSoldiers(regR) <= 0) {
    notice.value = 'Một trong hai vùng đã cạn lính — hãy Reset hoặc chọn cặp khác!';
    return;
  }
  regL.generals = recoverGeneralsAfterBattle(regL.generals);
  regR.generals = recoverGeneralsAfterBattle(regR.generals);

  session.matchupLabel = matchupOrCodes.label || `${regL.short} vs ${regR.short}`;
  session.leftCode = leftCode;
  session.rightCode = rightCode;
  session.leftWins = 0;
  session.rightWins = 0;
  session.leftKnockedTotal = 0;
  session.rightKnockedTotal = 0;
  session.lastDeployedLeft = [];
  session.lastDeployedRight = [];
  session.usedItemsLeft = [];
  session.usedItemsRight = [];
  session.roundHistory = [];
  session.finalSummary = null;

  prepareRoundSetup(1);
  stage.value = 'SETUP';
}

function toggleGeneral(sideKey, role) {
  const setup = sideKey === 'left' ? session.leftSetup : session.rightSetup;
  const idx = setup.generals.indexOf(role);
  if (idx >= 0) setup.generals.splice(idx, 1);
  else if (setup.generals.length < ARENA_CONSTANTS.MAX_GENERALS_PER_ROUND) setup.generals.push(role);
  applyPreset(sideKey);
}

function toggleItem(sideKey, code) {
  const list = sideKey === 'left' ? session.leftItems : session.rightItems;
  const idx = list.indexOf(code);
  if (idx >= 0) list.splice(idx, 1);
  else if (list.length < ARENA_CONSTANTS.MAX_ITEMS_SELECTED) list.push(code);
}

function paintGridCell(sideKey, cellIndex) {
  const setup = sideKey === 'left' ? session.leftSetup : session.rightSetup;
  const reg = sideKey === 'left' ? leftRegion.value : rightRegion.value;
  const brush = sideKey === 'left' ? session.leftBrush : session.rightBrush;
  const cell = setup.grid[cellIndex];
  if (!cell) return;
  const countType = (t) => setup.grid.filter((c) => c.type === t).length;

  // Nếu chọn cọ di chuyển Kho Lương
  if (brush === 'DEPOT') {
    if (cell.type === 'GENERAL') return;
    for (const c of setup.grid) if (c.type === 'DEPOT') c.type = null;
    cell.type = 'DEPOT';
  } else if (brush === 'ERASE') {
    if (cell.type === 'GENERAL' || cell.type === 'DEPOT') return;
    cell.type = null;
  } else if (brush.startsWith('GEN:')) {
    const role = brush.slice(4);
    if (!setup.generals.includes(role) || cell.type === 'DEPOT') return;
    for (const c of setup.grid) {
      if (c.type === 'GENERAL' && c.generalRole === role) { c.type = null; c.generalRole = null; }
    }
    cell.type = 'GENERAL';
    cell.generalRole = role;
  } else {
    if (cell.type === 'GENERAL' || cell.type === 'DEPOT') return;
    if (cell.type === brush) {
      cell.type = null;
    } else if (brush === 'NORMAL' && countType('NORMAL') < reg.normalSoldiers) {
      cell.type = 'NORMAL';
    } else if (brush === 'ELITE' && countType('ELITE') < reg.eliteSoldiers) {
      cell.type = 'ELITE';
    } else if (brush === 'FORT' && countType('FORT') < maxFortsFor(sideKey)) {
      cell.type = 'FORT';
    }
  }
  setup.normal = countType('NORMAL');
  setup.elite = countType('ELITE');
  setup.forts = countType('FORT');
}

function startLiveRound() {
  const hasCombat = (grid) => grid.some((c) => c.type && !['FORT', 'DEPOT'].includes(c.type));
  if (!hasCombat(session.leftSetup.grid) || !hasCombat(session.rightSetup.grid)) {
    notice.value = 'Mỗi bên phải đặt ít nhất 1 lính hoặc tướng trên bàn 5×6 trước khi khai chiến!';
    return;
  }
  stage.value = 'BATTLE';
}

function declareSurrender(sideKey) {
  if (session.roundNumber < 2) return;
  const surrendering = sideKey === 'left' ? leftRegion.value : rightRegion.value;
  const victor = sideKey === 'left' ? rightRegion.value : leftRegion.value;
  const captured = applySurrenderCapture(surrendering, victor.code);
  Object.assign(surrendering, captured.region);
  victor.wins += 1;
  surrendering.losses += 1;
  surrendering.ownerCode = victor.ownerCode;
  surrendering.color = victor.color;

  session.finalSummary = {
    winnerName: victor.name,
    loserName: surrendering.name,
    score: `${session.leftWins}–${session.rightWins}`,
    surrendered: true,
    capturedName: captured.capturedName,
    recoveryLeft: { totalRecovered: 0, randomRecovered: 0, chuCongBonus: 0, regionBonus: 0 },
    recoveryRight: { totalRecovered: 0, randomRecovered: 0, chuCongBonus: 0, regionBonus: 0 },
    headline: `${surrendering.name} tuyên bố ĐẦU HÀNG bảo toàn 100% lực lượng (${totalRegionSoldiers(surrendering)} lính); ${captured.capturedName || 'Chủ tướng'} bị bắt sống (cần 5 lính để chuộc)!`,
  };
  parallelLogs.value.unshift({ id: Date.now(), at: new Date().toLocaleTimeString('vi-VN'), summary: `${session.matchupLabel}: ${session.finalSummary.headline}` });
  saveCampaign();
  const winEmp = mp.season?.territories?.[victor.code]?.dominantEmpireCode || victor.code;
  const surEmp = mp.season?.territories?.[surrendering.code]?.dominantEmpireCode || surrendering.code;
  mp.reportSeasonBattle({
    gameType: 'ARENA',
    mode: 'LOCAL',
    outcome: 'SURRENDER',
    winnerEmpireCode: winEmp,
    participants: [
      { regionCode: victor.code, empireCode: winEmp, displayName: victor.name, won: true },
      { regionCode: surrendering.code, empireCode: surEmp, displayName: surrendering.name, won: false, surrendered: true },
    ],
  }).catch(() => {});
  stage.value = 'RESULT';
}

function onRoundEnd(report) {
  const regL = leftRegion.value;
  const regR = rightRegion.value;

  regL.normalSoldiers = Math.max(0, regL.normalSoldiers - report.leftLosses.normal);
  regL.eliteSoldiers = Math.max(0, regL.eliteSoldiers - report.leftLosses.elite);
  regR.normalSoldiers = Math.max(0, regR.normalSoldiers - report.rightLosses.normal);
  regR.eliteSoldiers = Math.max(0, regR.eliteSoldiers - report.rightLosses.elite);
  regL.grain = Math.max(0, Math.min(regL.maxGrain || ARENA_CONSTANTS.MAX_GRAIN, report.leftGrainAfter));
  regR.grain = Math.max(0, Math.min(regR.maxGrain || ARENA_CONSTANTS.MAX_GRAIN, report.rightGrainAfter));

  for (const role of report.leftLosses.generals) {
    const idx = regL.generals.findIndex((g) => g.role === role);
    if (idx >= 0) regL.generals[idx] = applyGeneralDamage(regL.generals[idx]);
  }
  for (const role of report.rightLosses.generals) {
    const idx = regR.generals.findIndex((g) => g.role === role);
    if (idx >= 0) regR.generals[idx] = applyGeneralDamage(regR.generals[idx]);
  }

  session.lastDeployedLeft = [...session.leftSetup.generals];
  session.lastDeployedRight = [...session.rightSetup.generals];
  session.usedItemsLeft = [...new Set([...session.usedItemsLeft, ...report.triggeredItems.left])];
  session.usedItemsRight = [...new Set([...session.usedItemsRight, ...report.triggeredItems.right])];
  session.leftKnockedTotal += report.leftKnockedEnemy;
  session.rightKnockedTotal += report.rightKnockedEnemy;
  if (report.winner === 'left') session.leftWins += 1;
  else session.rightWins += 1;

  session.roundHistory.push(report);

  const someoneOut = totalRegionSoldiers(regL) <= 0 || totalRegionSoldiers(regR) <= 0;
  if (session.roundNumber >= ARENA_CONSTANTS.ROUNDS_PER_BATTLE || someoneOut) {
    finalizeBattle();
  } else {
    prepareRoundSetup(session.roundNumber + 1);
    stage.value = 'SETUP';
    notice.value = `Kết thúc Hiệp ${report.roundNumber}: ${report.winner === 'left' ? regL.name : regR.name} thắng hiệp! Tướng vừa ra trận bắt buộc nghỉ Hiệp ${session.roundNumber}.`;
  }
  saveCampaign();
}

function finalizeBattle() {
  const regL = leftRegion.value;
  const regR = rightRegion.value;
  const leftWon = session.leftWins > session.rightWins
    || (session.leftWins === session.rightWins && session.leftKnockedTotal >= session.rightKnockedTotal);

  const recL = calculatePostBattleRecovery({
    enemyTroopsKnocked: session.leftKnockedTotal,
    chuCongSurvived: regL.generals.some((g) => g.role === 'CHU_CONG' && g.status === 'SAN_SANG'),
    currentTotal: totalRegionSoldiers(regL),
    bonusRecovery: leftOwnedBuffs.value.recoveryBonus,
  });
  const recR = calculatePostBattleRecovery({
    enemyTroopsKnocked: session.rightKnockedTotal,
    chuCongSurvived: regR.generals.some((g) => g.role === 'CHU_CONG' && g.status === 'SAN_SANG'),
    currentTotal: totalRegionSoldiers(regR),
    bonusRecovery: rightOwnedBuffs.value.recoveryBonus,
  });
  regL.normalSoldiers += recL.totalRecovered;
  regR.normalSoldiers += recR.totalRecovered;

  const victor = leftWon ? regL : regR;
  const loser = leftWon ? regR : regL;
  victor.wins += 1;
  // Chỉ tăng Kinh Nghiệm AI nếu phe thắng là AI (người chơi tự chơi không buff kỹ năng AI)
  const victorWasAi = (leftWon && playMode.value === 'AI_VS_AI') || (!leftWon && playMode.value !== 'PVP_2P');
  if (victorWasAi) victor.aiExp = Number(victor.aiExp || 0) + 1;
  victor.grain = Math.min(victor.maxGrain || ARENA_CONSTANTS.MAX_GRAIN, Number(victor.grain || 0) + ARENA_CONSTANTS.DEPOT_RAID_GRAIN);

  loser.losses += 1;
  loser.ownerCode = victor.ownerCode;
  loser.color = victor.color;

  session.finalSummary = {
    winnerName: victor.name,
    loserName: loser.name,
    score: `${session.leftWins}–${session.rightWins}`,
    surrendered: false,
    recoveryLeft: recL,
    recoveryRight: recR,
    headline: `${victor.name} toàn thắng ${loser.name} (${session.leftWins}–${session.rightWins}), chiếm quyền kiểm soát ${loser.name} (hưởng buff ${buffInfo(loser.buff).name})!`,
  };
  parallelLogs.value.unshift({ id: Date.now(), at: new Date().toLocaleTimeString('vi-VN'), summary: `${session.matchupLabel}: ${session.finalSummary.headline}` });
  saveCampaign();
  const leftEmp = mp.season?.territories?.[regL.code]?.dominantEmpireCode || regL.code;
  const rightEmp = mp.season?.territories?.[regR.code]?.dominantEmpireCode || regR.code;
  mp.reportSeasonBattle({
    gameType: 'ARENA',
    mode: 'LOCAL',
    outcome: 'FULL_CONQUEST',
    winnerEmpireCode: leftWon ? leftEmp : rightEmp,
    participants: [
      { regionCode: regL.code, empireCode: leftEmp, displayName: regL.name, isAi: playMode.value === 'AI_VS_AI', won: leftWon },
      { regionCode: regR.code, empireCode: rightEmp, displayName: regR.name, isAi: playMode.value !== 'PVP_2P', won: !leftWon },
    ],
  }).catch(() => {});
  stage.value = 'RESULT';
}

async function logToWorldChronicle() {
  if (!session.finalSummary) return;
  try {
    await api.post('/arena/record', {
      title: `Sa Bàn Rút Gỗ · ${session.matchupLabel}: ${session.finalSummary.winnerName} thắng`,
      content: session.finalSummary.headline,
      metadata: { matchup: session.matchupLabel, score: session.finalSummary.score },
    });
    notice.value = 'Đã khắc chiến báo trận Sa Bàn Rút Gỗ vào Sử Ký Thế Giới!';
  } catch {
    notice.value = 'Không thể lưu sử ký lúc này (trận đấu vẫn đã được lưu cục bộ).';
  }
}

function handleRansom(region, generalRole) {
  const res = ransomCapturedGeneral(region, generalRole);
  if (!res.ok) { notice.value = res.error; return; }
  Object.assign(region, res.region);
  notice.value = `Đã xuất ${res.cost} lính chuộc ${res.general.name} trở về ${region.name}!`;
  saveCampaign();
}

function runOneParallelWave(count = 3) {
  if (!bootstrap.value?.matchups?.length || !regions.value.length) return;
  const locked = new Set(stage.value !== 'CAMPAIGN' ? [session.leftCode, session.rightCode] : []);
  const byCode = new Map(regions.value.map((r) => [r.code, r]));
  const candidates = bootstrap.value.matchups
    .filter((m) => {
      if (locked.has(m.a) || locked.has(m.b)) return false;
      const a = byCode.get(m.a);
      const b = byCode.get(m.b);
      return a && b && a.ownerCode !== b.ownerCode && totalRegionSoldiers(a) >= 6 && totalRegionSoldiers(b) >= 6;
    })
    .sort(() => Math.random() - 0.5);

  const busy = new Set(locked);
  let ran = 0;
  for (const m of candidates) {
    if (ran >= count) break;
    if (busy.has(m.a) || busy.has(m.b)) continue;
    busy.add(m.a);
    busy.add(m.b);
    const res = simulateParallelMatchClient(byCode.get(m.a), byCode.get(m.b), m.label);
    Object.assign(byCode.get(m.a), res.attackerAfter);
    Object.assign(byCode.get(m.b), res.defenderAfter);
    parallelLogs.value.unshift(res);
    ran += 1;
  }
  if (parallelLogs.value.length > 40) parallelLogs.value.length = 40;
  if (ran > 0) saveCampaign();
}

function syncParallelTimer() {
  if (parallelTimer) { window.clearInterval(parallelTimer); parallelTimer = null; }
  if (!autoParallel.value) return;
  const intervalMs = Math.max(1200, Math.round(4800 / parallelSpeed.value));
  parallelTimer = window.setInterval(() => {
    // Tự động ngủ đông (Sleep) khi đang đánh trận Canvas trực tiếp hoặc tab ẩn để 100% CPU dành cho chiến trường!
    if (stage.value === 'CAMPAIGN' && canRunBackgroundWork()) runOneParallelWave(parallelSpeed.value >= 4 ? 4 : 2);
  }, intervalMs);
}

watch([autoParallel, parallelSpeed], syncParallelTimer);
onMounted(() => {
  loadArena(false);
  mp.connect();
  mp.fetchSeason().catch(() => {});
});
onBeforeUnmount(() => { if (parallelTimer) window.clearInterval(parallelTimer); });
</script>

<template>
  <LoadingState v-if="loading" />
  <section v-else-if="error" class="panel arena-error"><Swords :size="38" /><h2>Không thể mở Sa Bàn Rút Gỗ</h2><p>{{ error }}</p><button class="button button-primary" @click="loadArena(false)">Thử lại</button></section>
  <div v-else class="arena-page">
    <header class="arena-hero panel">
      <div>
        <span class="eyebrow">Mini-Game Chiến Tranh · Thái Thủ Sở · 22 Vùng &amp; 52 Trận Giáp Biên</span>
        <h1>Sa Bàn Rút Gỗ &amp; Bắn Thun Toàn Màn Hình</h1>
        <p>Sân rộng <b>5×6 (30 ô/bên) + 5 Ô Trung Tuyến</b>, <b>không giới hạn thời gian</b> (đánh tới diệt sạch hoặc rút lui), có <b>Kho Lương &amp; Hòm Lương giữa sân</b>, <b>5 Buff Địa Lợi 22 vùng</b> và <b>Kinh nghiệm AI</b> tích lũy theo chiến thắng (người chơi giữ kỹ năng tay nguyên bản, không buff ảo).</p>
      </div>
      <div class="hero-actions">
        <button class="button button-secondary" @click="showGuide = true"><BookOpen :size="17" /> Hướng dẫn &amp; Phím bấm</button>
        <button class="button button-primary" @click="rollRandomMatchup"><Dices :size="17" /> Gieo xăm 1/52 trận</button>
        <button class="button button-secondary" :class="{ 'auto-on': autoParallel }" @click="autoParallel = !autoParallel">
          <Zap :size="17" /> {{ autoParallel ? 'Đang Treo Máy (AI song song)' : 'Bật Treo máy AI song song' }}
        </button>
        <RouterLink to="/dau-online" class="button button-primary">🌐 Đấu Online Liên Máy</RouterLink>
        <button class="button button-secondary" @click="showControlModal = true"><Sliders :size="16" /> Cài đặt Chuột &amp; Phím</button>
        <button class="button button-secondary" @click="resetCampaign"><RotateCcw :size="16" /> Reset cân bằng</button>
      </div>
    </header>

    <div v-if="notice" class="alert alert-success">{{ notice }}</div>

    <!-- BẢN ĐỒ MÙA GIẢI DÙNG CHUNG CHO CẢ 3 MINI-GAME -->
    <SeasonTerritoryMap
      v-if="stage === 'CAMPAIGN' && mp.season"
      :season="mp.season"
      :empires="mp.empires"
      :regions-by-code="regionMap"
      :selected-region-code="selectedRegionCode"
      :can-advance-season="canAdvanceSeason"
      :compact="true"
      @select-region="(code) => { selectedRegionCode = code; }"
      @advance-season="handleAdvanceSeason"
    />

    <!-- MODAL CÀI ĐẶT 3 KIỂU ĐIỀU KHIỂN (CHUỘT / TRÁI / PHẢI) & GÁN TỪNG NÚT -->
    <ArenaControlModal
      v-if="showControlModal"
      :profiles="arenaControls"
      :show-p2="playMode === 'PVP_2P'"
      @update="updateArenaControls"
      @close="showControlModal = false"
    />

    <!-- HỘP HƯỚNG DẪN CHI TIẾT LUẬT CHƠI, PHÍM BẤM & CHÚ GIẢI -->
    <div v-if="showGuide" class="guide-backdrop" @click.self="showGuide = false">
      <section class="guide-modal panel">
        <header>
          <div>
            <span class="eyebrow">Cẩm nang Sa Bàn Rút Gỗ · Đọc 1 phút chơi ngay</span>
            <h2>Cách Chơi, Phím Bấm &amp; Giải Thích Từng Thành Phần</h2>
          </div>
          <button class="icon-close" @click="showGuide = false"><X :size="20" /></button>
        </header>

        <div class="guide-sections">
          <article>
            <h3>🎮 1. Phím Bấm Đối Xứng 2 Người Cùng Máy (Chế độ Toàn Màn Hình)</h3>
            <div class="guide-keys-grid">
              <div>
                <h4>Phe Trái (P1)</h4>
                <ul>
                  <li><kbd>W</kbd> <kbd>A</kbd> <kbd>S</kbd> <kbd>D</kbd> — Di chuyển nòng bắn thun &amp; tiến vào 5 Ô Trung Tuyến</li>
                  <li><kbd>Q</kbd> / <kbd>E</kbd> — Xoay góc ngắm lên / xuống</li>
                  <li><kbd>F</kbd> hoặc <kbd>Space</kbd> — <b>Giữ</b> kéo căng dây thun, <b>Thả</b> bắn (căng >80% = 2 sát thương!)</li>
                  <li><kbd>R</kbd> — Kích hoạt <b>Kỹ năng Tướng</b> (Phó Tướng 2 dựng lính ngã / Phó Tướng 1 đỡ đạn)</li>
                  <li><kbd>G</kbd> — Kích hoạt <b>Điểm Bắn Chuẩn Xác 3s</b> (hiện tia laser ngắm vàng)</li>
                </ul>
              </div>
              <div>
                <h4>Phe Phải (P2)</h4>
                <ul>
                  <li><kbd>↑</kbd> <kbd>↓</kbd> <kbd>←</kbd> <kbd>→</kbd> — Di chuyển nòng bắn thun đối xứng</li>
                  <li><kbd>Num7</kbd> / <kbd>Num9</kbd> (hoặc <kbd>[</kbd> / <kbd>]</kbd>) — Xoay góc ngắm lên / xuống</li>
                  <li><kbd>Num0</kbd> / <kbd>Enter</kbd> / <kbd>/</kbd> — Giữ căng dây thun &amp; Thả bắn</li>
                  <li><kbd>Num5</kbd> / <kbd>Num4</kbd> / <kbd>ShiftR</kbd> — Kích hoạt <b>Kỹ năng Tướng</b></li>
                  <li><kbd>Num6</kbd> / <kbd>Num+</kbd> — Kích hoạt <b>Điểm Bắn Chuẩn Xác 3s</b></li>
                </ul>
              </div>
            </div>
          </article>

          <article>
            <h3>🪵 2. Cái Gì Là Cái Gì Trên Chiến Trường?</h3>
            <div class="guide-objects-grid">
              <span><b>🪵 Khối Gỗ Vàng (Lính Thường):</b> 1 HP — quân chủ lực đông đảo.</span>
              <span><b>★ Khối Xanh Ngọc (Tinh Nhuệ):</b> 2 HP — giáp dày, chịu 2 phát bắn nhẹ.</span>
              <span><b>🧱 Thanh Nâu (Công Sự):</b> 3–4 HP — tường chắn vật lý phía trước lính/tướng.</span>
              <span><b>🌾 KHO LƯƠNG (4 HP):</b> Đặt ở hậu phương; bắn vỡ Kho Lương địch <b>cướp ngay +260 lương</b>!</span>
              <span><b>🌾 Hòm Lương Trung Tuyến:</b> Xuất hiện mỗi 9s giữa sân — chạy vào nhặt hoặc bắn vỡ để lấy <b>+180 lương</b>!</span>
              <span><b>🚩 5 Ô Lãnh Thổ Giữa Sân:</b> Di chuyển vào chiếm cờ phe bạn → <b>+10% tốc độ nạp thun mỗi ô</b>!</span>
            </div>
          </article>

          <article>
            <h3>⚔️ 3. Luật 3 Hiệp (Không Giới Hạn Thời Gian), Dư/Thiếu Lương &amp; Kinh Nghiệm AI</h3>
            <ul>
              <li><b>Không giới hạn thời gian:</b> Đánh đến khi <b>1 bên chết sạch toàn bộ lính &amp; tướng trên bàn</b> hoặc bấm <b>Rút hiệp / Đầu hàng</b>.</li>
              <li><b>Dư lương (≥70%):</b> Nạp đạn nhanh <b>+10%</b>. <b>Thiếu lương (&lt;30%):</b> Nạp chậm <b>−22%</b>, đi chậm <b>−15%</b> — hãy tranh Hòm Lương &amp; bảo vệ Kho Lương!</li>
              <li><b>6 Vị trí Tướng &amp; Cooldown:</b> Chủ Công (+2 lính hồi nếu sống hết 3 hiệp), Đại Tướng (bắn phủ đầu 1 phát), Tiên Phong (đứng cánh lệch), Phó 1 (đỡ đạn), Phó 2 (dựng lại 1 lính ngã), Hậu Ứng (thua hiệp giảm 50% tổn thất). Tướng đánh Hiệp 1 <b>nghỉ Hiệp 2</b>; 2 Mạng (ngã lần 1 nghỉ 1 trận, lần 2 hy sinh).</li>
              <li><b>Đầu hàng bảo toàn quân:</b> Chỉ bấm được trước Hiệp 2 hoặc 3 — giữ 100% quân nhưng <b>Chủ tướng bị bắt sống</b> (chuộc bằng 5 lính).</li>
              <li><b>5 Nhóm Buff Địa Lợi 22 Vùng:</b> Chiếm Vựa Lương (+250 lương), Đất Kỵ Mã (+tốc độ), Hiểm Địa (+1 công sự &amp; +1 HP), Xưởng Rèn (+tụ lực), Thủy Lộ (+tốc chiếm ô &amp; hồi quân).</li>
              <li><b>Kinh nghiệm AI &amp; Công bằng:</b> AI thắng nhiều tăng cấp (<i>Tân Binh → Lão Luyện → Bách Chiến → Danh Tướng AI</i>) giúp AI ngắm chuẩn và né đạn thông minh hơn, quân số chênh lệch càng lớn càng áp đảo; còn <b>người chơi không nhận buff kỹ năng ảo</b> — thắng bằng thực lực thật!</li>
            </ul>
          </article>
        </div>
      </section>
    </div>

    <!-- STAGE 1: BẢN ĐỒ 22 VÙNG & CHIẾN DỊCH SONG SONG -->
    <template v-if="stage === 'CAMPAIGN'">
      <section class="campaign-grid">
        <article class="panel map-panel">
          <header class="section-head">
            <div><span class="eyebrow">Bản đồ chiến dịch 22 vùng · Dữ liệu thành &amp; tướng thật từ MySQL</span><h2>Chiếm Vùng Hưởng Địa Lợi · Thống Nhất Thiên Hạ</h2></div>
            <div class="parallel-bar">
              <span>Tốc độ treo máy:</span>
              <button v-for="spd in [1, 2, 4]" :key="spd" :class="{ active: parallelSpeed === spd }" @click="parallelSpeed = spd">{{ spd }}×</button>
              <button class="mini-run" @click="runOneParallelWave(3)"><Play :size="13" /> Đánh nhanh 3 trận song song</button>
            </div>
          </header>

          <svg viewBox="-8 -8 116 120" class="arena-svg-map" role="img" aria-label="Bản đồ 22 vùng Sa Bàn Rút Gỗ">
            <rect x="-8" y="-8" width="116" height="120" fill="#13100d" />
            <g v-for="poly in mapPolygons" :key="poly.code" class="map-region-g" :class="{ selected: poly.selected }" @click="selectedRegionCode = poly.code">
              <polygon :points="poly.pointsAttr" :fill="poly.color" :fill-opacity="poly.selected ? 0.85 : 0.52" :stroke="poly.selected ? '#ffe79e' : '#f1dfb9'" :stroke-width="poly.selected ? 0.9 : 0.35" />
              <text :x="poly.lx" :y="poly.ly - 1.1" class="map-lbl">{{ poly.buffIcon }} {{ poly.name }}</text>
              <text :x="poly.lx" :y="poly.ly + 2.3" class="map-troops">{{ poly.soldiers }} quân · {{ poly.grain }}🌾</text>
            </g>
          </svg>

          <div class="buff-legend-bar">
            <span v-for="(b, code) in ARENA_REGION_BUFFS" :key="code" :style="{ '--bc': b.color }">
              <b>{{ b.icon }} {{ b.name }}</b><small>{{ b.summary }}</small>
            </span>
          </div>

          <div class="faction-strip">
            <span v-for="f in factionLeaderboard" :key="f.code" :style="{ '--fc': f.color }">
              <i /><b>{{ f.name }}</b><small>{{ f.territories }} vùng · {{ f.soldiers }} quân · {{ evaluateAiExperience(f.aiExp).rank }}</small>
            </span>
          </div>
        </article>

        <aside class="campaign-side">
          <article class="panel match-launcher">
            <header><div><span class="eyebrow">Chọn trận &amp; chế độ chơi</span><h3>Khai chiến Toàn Màn Hình</h3></div><Gamepad2 :size="20" /></header>
            <div class="mode-switch">
              <button :class="{ active: playMode === 'PVP_2P' }" @click="playMode = 'PVP_2P'"><Users :size="15" /> 2P Cùng Máy</button>
              <button :class="{ active: playMode === 'PVE_AI' }" @click="playMode = 'PVE_AI'"><Swords :size="15" /> 1P vs AI</button>
              <button :class="{ active: playMode === 'AI_VS_AI' }" @click="playMode = 'AI_VS_AI'"><Bot :size="15" /> AI vs AI</button>
            </div>
            <div v-if="playMode !== 'AI_VS_AI'" class="ctrl-quick-box">
              <div class="ctrl-quick-head">
                <small>Kiểu điều khiển (Chuột dễ ngắm nhất!):</small>
                <button class="tiny-cfg-btn" @click="showControlModal = true"><Sliders :size="12" /> Tùy chỉnh nút</button>
              </div>
              <div class="ctrl-row">
                <b>P1:</b>
                <button v-for="p in Object.values(ARENA_CONTROL_PRESETS)" :key="p.id" :class="{ active: arenaControls.left?.preset === p.id }" @click="setArenaQuickPreset('left', p.id)">{{ p.short }}</button>
              </div>
              <div v-if="playMode === 'PVP_2P'" class="ctrl-row">
                <b>P2:</b>
                <button v-for="p in Object.values(ARENA_CONTROL_PRESETS)" :key="p.id" :class="{ active: arenaControls.right?.preset === p.id }" @click="setArenaQuickPreset('right', p.id)">{{ p.short }}</button>
              </div>
            </div>
            <label class="field">
              <span>52 Cặp Trận Giáp Biên chuẩn bản đồ</span>
              <select v-model.number="selectedMatchupId">
                <option v-for="m in bootstrap.matchups" :key="m.id" :value="m.id">
                  {{ m.label }}: {{ regionMap[m.a]?.short }} ({{ totalRegionSoldiers(regionMap[m.a]) }} quân) vs {{ regionMap[m.b]?.short }} ({{ totalRegionSoldiers(regionMap[m.b]) }} quân)
                </option>
              </select>
            </label>
            <button v-if="selectedMatchup" class="button button-primary button-full" @click="openBattleSetup(selectedMatchup)">
              <Swords :size="17" /> Vào Bố Trận Lớn 6×7 · {{ selectedMatchup.label }}
            </button>
            <div v-if="bootstrap.liveWars?.length" class="live-db-wars">
              <small>Chiến sự thật đang diễn ra trong Database:</small>
              <button v-for="war in bootstrap.liveWars.slice(0, 3)" :key="war.battleId" class="war-shortcut" @click="openBattleSetup(war)">
                ⚔️ {{ war.attackerCity }} ({{ regionMap[war.attackerRegion]?.short }}) vs {{ war.defenderCity }} ({{ regionMap[war.defenderRegion]?.short }})
              </button>
            </div>
          </article>

          <article v-if="selectedRegion" class="panel region-inspector" :style="{ '--rc': selectedRegion.color }">
            <header>
              <div>
                <span class="eyebrow">Chủ quyền: {{ regionMap[selectedRegion.ownerCode]?.name }} · {{ evaluateAiExperience(selectedRegion.aiExp).rank }} (XP {{ selectedRegion.aiExp || 0 }})</span>
                <h3>{{ selectedRegion.name }} <small>({{ selectedRegion.capitalName }})</small></h3>
              </div>
              <b>{{ totalRegionSoldiers(selectedRegion) }}/50</b>
            </header>
            <div class="reg-buff-pill" :style="{ '--bc': buffInfo(selectedRegion.buff).color }">
              <b>{{ buffInfo(selectedRegion.buff).icon }} Địa lợi: {{ buffInfo(selectedRegion.buff).name }}</b>
              <small>{{ buffInfo(selectedRegion.buff).summary }}</small>
            </div>
            <p class="reg-meta">
              Thái thú: <b>{{ selectedRegion.governorName }}</b> ·
              <Wheat :size="13" /> Lương: <b>{{ selectedRegion.grain ?? 1200 }}/{{ selectedRegion.maxGrain ?? 2000 }}</b> ({{ evaluateGrainStatus(selectedRegion.grain, selectedRegion.maxGrain).label }})
            </p>
            <div class="gen-roster">
              <div v-for="g in selectedRegion.generals" :key="g.role" class="gen-row" :data-status="g.status.toLowerCase()">
                <span>{{ bootstrap.generalsCatalog[g.role]?.badge }} <b>{{ g.name }}</b> <small>({{ g.title }})</small></span>
                <div class="gen-right">
                  <em class="hearts"><Heart v-for="n in 2" :key="n" :size="11" :class="{ lost: n > g.lives }" /></em>
                  <button v-if="g.status === 'BAT_SONG'" class="ransom-btn" @click="handleRansom(selectedRegion, g.role)">Chuộc (5 lính)</button>
                  <small v-else>{{ g.status === 'SAN_SANG' ? 'Khỏe' : g.status === 'TRONG_THUONG' ? 'Dưỡng thương' : 'Hy sinh' }}</small>
                </div>
              </div>
            </div>
          </article>

          <article class="panel parallel-feed">
            <header><div><span class="eyebrow">Chiến sự song song toàn bản đồ</span><h3>Nhật ký 22 mặt trận</h3></div><ScrollText :size="18" /></header>
            <div class="feed-scroll">
              <div v-for="entry in parallelLogs" :key="entry.id" class="feed-item">
                <small>{{ entry.at }}</small>
                <span>{{ entry.summary }}</span>
              </div>
              <p v-if="!parallelLogs.length" class="empty-note">Bật "Treo máy AI song song" hoặc bấm "Đánh nhanh 3 trận song song" để 22 vùng tự giao tranh và tích lũy kinh nghiệm AI.</p>
            </div>
          </article>
        </aside>
      </section>
    </template>

    <!-- STAGE 2: BỐ TRẬN RỘNG 6×7 (42 Ô/PHE) & CHIA QUÂN -->
    <template v-else-if="stage === 'SETUP' && leftRegion && rightRegion">
      <section class="panel setup-topbar">
        <div>
          <span class="eyebrow">{{ session.matchupLabel }} · Tỉ số {{ session.leftWins }} – {{ session.rightWins }} · Sa bàn siêu rộng 6×7 (42 ô/phe)</span>
          <h2>Bố Trận Đại Quân 6×7 · Hiệp {{ session.roundNumber }}/3</h2>
          <small>Chọn "Cọ xếp quân" rồi bấm lên bất kỳ ô nào trong 42 ô để dàn đội hình đông đảo (tới 36 lính + 3 tinh nhuệ + 4 công sự + 3 tướng + Kho Lương)!</small>
        </div>
        <div class="setup-top-actions">
          <button class="button button-secondary" @click="showControlModal = true"><Sliders :size="15" /> Chọn Chuột / Phím</button>
          <button class="button button-primary" @click="startLiveRound"><Swords :size="17" /> KHAI CHIẾN FULL 100% (HIỆP {{ session.roundNumber }})</button>
          <button class="button button-secondary" @click="stage = 'CAMPAIGN'">Về bản đồ 22 vùng</button>
        </div>
      </section>

      <section class="setup-columns">
        <article v-for="sideKey in ['left', 'right']" :key="sideKey" class="panel setup-side" :style="{ '--sc': (sideKey === 'left' ? leftRegion : rightRegion).color }">
          <header class="side-head">
            <div>
              <span class="eyebrow">{{ sideKey === 'left' ? (playMode === 'AI_VS_AI' ? `PHE TRÁI (${evaluateAiExperience(leftRegion.aiExp).rank})` : 'PHE TRÁI · NGƯỜI CHƠI P1 (WASD)') : (playMode === 'PVP_2P' ? 'PHE PHẢI · NGƯỜI CHƠI P2 (MŨI TÊN)' : `PHE PHẢI (${evaluateAiExperience(rightRegion.aiExp).rank})`) }}</span>
              <h3>{{ (sideKey === 'left' ? leftRegion : rightRegion).name }}</h3>
            </div>
            <div class="side-stock">
              <b>Kho: {{ (sideKey === 'left' ? leftRegion : rightRegion).normalSoldiers }} thường · {{ (sideKey === 'left' ? leftRegion : rightRegion).eliteSoldiers }} tinh nhuệ · {{ (sideKey === 'left' ? leftRegion : rightRegion).grain ?? 1200 }}🌾</b>
              <small>{{ evaluateGrainStatus((sideKey === 'left' ? leftRegion : rightRegion).grain, (sideKey === 'left' ? leftRegion : rightRegion).maxGrain).label }} · {{ buffInfo((sideKey === 'left' ? leftRegion : rightRegion).buff).icon }} {{ buffInfo((sideKey === 'left' ? leftRegion : rightRegion).buff).name }}</small>
              <button v-if="session.roundNumber >= 2" class="surrender-btn" @click="declareSurrender(sideKey)">
                <Flag :size="13" /> Đầu hàng bảo toàn quân (mất Chủ tướng)
              </button>
            </div>
          </header>

          <div class="setup-controls">
            <label>
              <span>Sơ đồ bố trận mẫu (6×7)</span>
              <select v-model="(sideKey === 'left' ? session.leftSetup : session.rightSetup).preset" @change="applyPreset(sideKey)">
                <option v-for="(p, k) in FORMATION_PRESETS" :key="k" :value="k">{{ p.name }}</option>
              </select>
            </label>
            <label>
              <span>Lính Thường ({{ (sideKey === 'left' ? session.leftSetup : session.rightSetup).normal }}/{{ (sideKey === 'left' ? leftRegion : rightRegion).normalSoldiers }})</span>
              <input v-model.number="(sideKey === 'left' ? session.leftSetup : session.rightSetup).normal" type="range" min="1" :max="Math.min(36, (sideKey === 'left' ? leftRegion : rightRegion).normalSoldiers)" @input="applyPreset(sideKey)" />
            </label>
            <label>
              <span>Lính Tinh Nhuệ ({{ (sideKey === 'left' ? session.leftSetup : session.rightSetup).elite }}/{{ (sideKey === 'left' ? leftRegion : rightRegion).eliteSoldiers }})</span>
              <input v-model.number="(sideKey === 'left' ? session.leftSetup : session.rightSetup).elite" type="range" min="0" :max="Math.min(3, (sideKey === 'left' ? leftRegion : rightRegion).eliteSoldiers)" @input="applyPreset(sideKey)" />
            </label>
            <label>
              <span>Công sự chắn đạn ({{ (sideKey === 'left' ? session.leftSetup : session.rightSetup).forts }}/{{ maxFortsFor(sideKey) }})</span>
              <input v-model.number="(sideKey === 'left' ? session.leftSetup : session.rightSetup).forts" type="range" min="0" :max="maxFortsFor(sideKey)" @input="applyPreset(sideKey)" />
            </label>
          </div>

          <!-- Cọ Xếp Quân trực quan cho lưới 5×6 -->
          <div class="brush-bar">
            <span>Cọ xếp ô:</span>
            <button v-for="b in [['NORMAL','🪵 Lính'],['ELITE','★ Tinh nhuệ'],['FORT','🧱 Công sự'],['DEPOT','🌾 Dời Kho Lương'],['ERASE','✕ Xóa ô']]" :key="b[0]" :class="{ active: (sideKey === 'left' ? session.leftBrush : session.rightBrush) === b[0] }" @click="sideKey === 'left' ? (session.leftBrush = b[0]) : (session.rightBrush = b[0])">{{ b[1] }}</button>
            <button v-for="role in (sideKey === 'left' ? session.leftSetup.generals : session.rightSetup.generals)" :key="role" :class="{ active: (sideKey === 'left' ? session.leftBrush : session.rightBrush) === `GEN:${role}` }" @click="sideKey === 'left' ? (session.leftBrush = `GEN:${role}`) : (session.rightBrush = `GEN:${role}`)">{{ bootstrap.generalsCatalog[role]?.badge }} Dời {{ bootstrap.generalsCatalog[role]?.title }}</button>
          </div>

          <div class="tactical-grid-box">
            <div class="grid-axis-labels" :class="sideKey">
              <span>Hậu phương</span>
              <span>Trung quân</span>
              <span>Tiền tuyến (giáp trung tuyến)</span>
            </div>
            <div class="tactical-grid-5x6" :class="sideKey">
              <button
                v-for="cell in (sideKey === 'left' ? session.leftSetup.grid : session.rightSetup.grid)"
                :key="cell.index"
                class="grid-cell"
                :data-type="cell.type || 'EMPTY'"
                @click="paintGridCell(sideKey, cell.index)"
              >
                <template v-if="cell.type === 'GENERAL'">
                  <span>{{ bootstrap.generalsCatalog[cell.generalRole]?.badge }}</span>
                  <small>{{ bootstrap.generalsCatalog[cell.generalRole]?.title }}</small>
                </template>
                <template v-else-if="cell.type === 'DEPOT'"><span>🌾</span><small>Kho lương</small></template>
                <template v-else-if="cell.type === 'ELITE'"><span>★</span><small>Tinh nhuệ</small></template>
                <template v-else-if="cell.type === 'NORMAL'"><span>🪵</span><small>Lính</small></template>
                <template v-else-if="cell.type === 'FORT'"><span>🧱</span><small>Công sự</small></template>
                <template v-else><small>·</small></template>
              </button>
            </div>
          </div>

          <div class="gen-picker">
            <strong>Chọn Tướng xuất trận Hiệp {{ session.roundNumber }} (tối đa 3 · tự khóa tướng đang nghỉ Cooldown)</strong>
            <div class="gen-chips">
              <button
                v-for="g in (sideKey === 'left' ? leftEligibleGenerals : rightEligibleGenerals)"
                :key="g.role"
                :disabled="!g.eligible"
                :class="{ active: (sideKey === 'left' ? session.leftSetup.generals : session.rightSetup.generals).includes(g.role) }"
                :title="`${bootstrap.generalsCatalog[g.role]?.description} — ${g.reason}`"
                @click="toggleGeneral(sideKey, g.role)"
              >
                <span>{{ bootstrap.generalsCatalog[g.role]?.badge }} {{ g.title }} · {{ g.name }}</span>
                <small>{{ g.eligible ? bootstrap.generalsCatalog[g.role]?.skillName : g.reason }}</small>
              </button>
            </div>
          </div>

          <div v-if="session.roundNumber === 1" class="item-picker">
            <header>
              <strong>Chọn bí mật 5/7 Item ({{ (sideKey === 'left' ? session.leftItems : session.rightItems).length }}/5)</strong>
              <button class="eye-btn" @click="sideKey === 'left' ? (session.hideItemsLeft = !session.hideItemsLeft) : (session.hideItemsRight = !session.hideItemsRight)">
                <component :is="(sideKey === 'left' ? session.hideItemsLeft : session.hideItemsRight) ? Eye : EyeOff" :size="14" />
                {{ (sideKey === 'left' ? session.hideItemsLeft : session.hideItemsRight) ? 'Hiện để chọn' : 'Che bài (2P)' }}
              </button>
            </header>
            <p v-if="sideKey === 'left' ? session.hideItemsLeft : session.hideItemsRight" class="hidden-items-note">🔒 Đã ẩn 5 Item bí mật để đối thủ không nhìn thấy.</p>
            <div v-else class="item-chips">
              <button
                v-for="(item, code) in bootstrap.itemsCatalog"
                :key="code"
                :class="{ active: (sideKey === 'left' ? session.leftItems : session.rightItems).includes(code) }"
                :title="item.description"
                @click="toggleItem(sideKey, code)"
              >
                <span>{{ item.icon }} {{ item.name }}</span>
                <small>{{ item.description }}</small>
              </button>
            </div>
          </div>
        </article>
      </section>
    </template>

    <!-- STAGE 3: CHIẾN TRƯỜNG 60FPS FULLSCREEN 100% -->
    <template v-else-if="stage === 'BATTLE' && activeCanvasConfig">
      <ArenaBattleCanvas
        :key="`${session.leftCode}-${session.rightCode}-r${session.roundNumber}`"
        :match-config="activeCanvasConfig"
        :generals-catalog="bootstrap.generalsCatalog"
        :items-catalog="bootstrap.itemsCatalog"
        :control-profiles="arenaControls"
        @update-controls="updateArenaControls"
        @round-end="onRoundEnd"
        @exit="stage = 'CAMPAIGN'"
      />
    </template>

    <!-- STAGE 4: TỔNG KẾT TRẬN ĐẤU -->
    <template v-else-if="stage === 'RESULT' && session.finalSummary">
      <section class="panel result-panel">
        <Crown :size="44" class="crown-ico" />
        <span class="eyebrow">{{ session.matchupLabel }} · Tỉ số {{ session.finalSummary.score }}</span>
        <h2>{{ session.finalSummary.winnerName }} Chiến Thắng!</h2>
        <p>{{ session.finalSummary.headline }}</p>
        <div class="result-recovery">
          <article>
            <h4>{{ leftRegion?.name }}</h4>
            <p>Lính còn lại: <b>{{ totalRegionSoldiers(leftRegion) }}</b> · Lương: <b>{{ leftRegion?.grain }}🌾</b></p>
            <small>Hồi quân sau 3 hiệp: +{{ session.finalSummary.recoveryLeft.totalRecovered }} (Ngẫu nhiên {{ session.finalSummary.recoveryLeft.randomRecovered }} + Chủ Công {{ session.finalSummary.recoveryLeft.chuCongBonus }}{{ session.finalSummary.recoveryLeft.regionBonus ? ` + Thủy lộ ${session.finalSummary.recoveryLeft.regionBonus}` : '' }})</small>
          </article>
          <article>
            <h4>{{ rightRegion?.name }}</h4>
            <p>Lính còn lại: <b>{{ totalRegionSoldiers(rightRegion) }}</b> · Lương: <b>{{ rightRegion?.grain }}🌾</b></p>
            <small>Hồi quân sau 3 hiệp: +{{ session.finalSummary.recoveryRight.totalRecovered }} (Ngẫu nhiên {{ session.finalSummary.recoveryRight.randomRecovered }} + Chủ Công {{ session.finalSummary.recoveryRight.chuCongBonus }}{{ session.finalSummary.recoveryRight.regionBonus ? ` + Thủy lộ ${session.finalSummary.recoveryRight.regionBonus}` : '' }})</small>
          </article>
        </div>
        <div class="result-actions">
          <button class="button button-primary" @click="stage = 'CAMPAIGN'">Trở về Bản đồ 22 vùng</button>
          <button class="button button-secondary" @click="logToWorldChronicle"><ScrollText :size="16" /> Ghi chiến báo vào Sử Ký Thế Giới</button>
        </div>
      </section>
    </template>
  </div>
</template>

<style scoped>
.arena-page{display:grid;gap:16px}
.arena-hero{display:flex;justify-content:space-between;align-items:center;gap:18px;padding:22px;border-top:3px solid #d9b05b;background:radial-gradient(circle at 88% 12%,#c7893228,transparent 38%),linear-gradient(145deg,#1d1711,#110e0b)}
.arena-hero h1{margin:4px 0 8px;color:#f5e1b6;font:800 clamp(22px,2.8vw,34px) "Segoe UI",Inter,system-ui,sans-serif}
.arena-hero p{margin:0;max-width:780px;color:#c7bba4;line-height:1.55;font-size:.9rem}
.hero-actions{display:flex;flex-wrap:wrap;gap:8px;justify-content:flex-end}
.hero-actions .auto-on{border-color:#68c987;background:#173120;color:#9cf2b6}

/* GUIDE MODAL */
.guide-backdrop{position:fixed;inset:0;z-index:130;background:#080604dd;display:grid;place-items:center;padding:16px}
.guide-modal{width:min(1040px,100%);max-height:92vh;overflow:auto;padding:22px;border:1px solid #b8914a;display:grid;gap:14px}
.guide-modal>header{display:flex;justify-content:space-between;align-items:center}
.guide-modal h2{margin:3px 0 0;color:#f6e2b4;font:700 1.4rem "Segoe UI",Inter,system-ui,sans-serif}
.icon-close{border:1px solid #63533a;background:#241d15;color:#f5e1b8;border-radius:9px;padding:7px;cursor:pointer;display:grid}
.guide-sections{display:grid;gap:12px}
.guide-sections article{padding:14px;border:1px solid #4d412f;border-radius:12px;background:#15110d;display:grid;gap:8px}
.guide-sections h3{margin:0;color:#f0d696;font-size:1rem}
.guide-sections h4{margin:0 0 6px;color:#e8c77a}
.guide-sections ul{margin:0;padding-left:18px;display:grid;gap:5px;color:#d6c8ad;font-size:.83rem;line-height:1.45}
.guide-keys-grid{display:grid;grid-template-columns:1fr 1fr;gap:14px}
.guide-objects-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;font-size:.8rem;color:#e0d2b4}
.guide-objects-grid span{padding:8px 10px;border-radius:9px;background:#1d1711;border:1px solid #493d2b;line-height:1.4}
kbd{display:inline-block;padding:1px 6px;margin:0 1px;border:1px solid #7d6842;border-bottom-width:2px;border-radius:5px;background:#2a2217;color:#ffebb3;font:700 .72rem monospace}

/* CAMPAIGN */
.campaign-grid{display:grid;grid-template-columns:minmax(0,1.55fr) minmax(330px,.85fr);gap:14px;align-items:start}
.map-panel{padding:18px;display:grid;gap:12px}
.section-head{display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px}
.section-head h2{margin:2px 0 0;color:#f1dcb0;font:700 1.25rem "Segoe UI",Inter,system-ui,sans-serif}
.parallel-bar{display:flex;align-items:center;gap:6px;flex-wrap:wrap;font-size:.78rem;color:#c7b99f}
.parallel-bar button{padding:5px 9px;border:1px solid #594b34;border-radius:8px;background:#1c1711;color:#e0d0b0;cursor:pointer}
.parallel-bar button.active{border-color:#e2b95c;background:#362912;color:#ffea9e}
.parallel-bar .mini-run{display:inline-flex;align-items:center;gap:4px;border-color:#538866;background:#16291d;color:#97e8b1}

.arena-svg-map{width:100%;height:auto;border-radius:14px;border:1px solid #5a4a30;background:#13100d}
.map-region-g{cursor:pointer;transition:opacity .15s ease}
.map-region-g:hover polygon{fill-opacity:.8}
.map-lbl{fill:#fff2d6;font:700 2.5px sans-serif;text-anchor:middle;pointer-events:none}
.map-troops{fill:#ffd98a;font:700 1.9px sans-serif;text-anchor:middle;pointer-events:none}
.buff-legend-bar{display:grid;grid-template-columns:repeat(5,1fr);gap:7px}
.buff-legend-bar span{display:grid;gap:2px;padding:7px 9px;border-radius:10px;border:1px solid color-mix(in srgb,var(--bc) 45%,#3f3526);background:#17130e;font-size:.7rem;color:#c7b9a0}
.buff-legend-bar b{color:var(--bc);font-size:.74rem}
.faction-strip{display:flex;flex-wrap:wrap;gap:7px}
.faction-strip span{display:inline-flex;align-items:center;gap:6px;padding:5px 10px;border-radius:999px;border:1px solid #483d2c;background:#18140f;font-size:.75rem;color:#ded0b6}
.faction-strip i{width:9px;height:9px;border-radius:50%;background:var(--fc)}
.faction-strip small{color:#a89b85}

.campaign-side{display:grid;gap:12px}
.match-launcher,.region-inspector,.parallel-feed{padding:16px;display:grid;gap:10px}
.match-launcher>header,.region-inspector>header,.parallel-feed>header{display:flex;justify-content:space-between;align-items:center;gap:8px}
.match-launcher h3,.region-inspector h3,.parallel-feed h3{margin:2px 0 0;color:#f2ddb2;font:700 1.08rem "Segoe UI",Inter,system-ui,sans-serif}
.mode-switch{display:grid;grid-template-columns:repeat(3,1fr);gap:6px}
.mode-switch button{display:flex;align-items:center;justify-content:center;gap:5px;padding:8px 6px;border:1px solid #594b34;border-radius:9px;background:#19140f;color:#d6c7a9;font-size:.76rem;cursor:pointer}
.mode-switch button.active{border-color:#e0b557;background:#3a2b12;color:#ffea9e;font-weight:700}
.live-db-wars{display:grid;gap:6px;padding-top:6px;border-top:1px solid #3f3526}
.live-db-wars small{color:#b6a88f;font-size:.74rem}
.war-shortcut{padding:7px 10px;border:1px solid #7d4a3d;border-radius:8px;background:#261613;color:#f3c4b6;text-align:left;font-size:.78rem;cursor:pointer}

.region-inspector{border-left:4px solid var(--rc)}
.region-inspector>header b{padding:4px 10px;border-radius:999px;background:#2a2216;color:#f3d896;font-size:.82rem}
.reg-buff-pill{display:grid;gap:2px;padding:8px 10px;border-radius:9px;border:1px solid color-mix(in srgb,var(--bc) 55%,#443a2c);background:color-mix(in srgb,var(--bc) 12%,#17130e);font-size:.76rem;color:#dfd0b4}
.reg-buff-pill b{color:var(--bc)}
.reg-meta{margin:0;color:#c6b89e;font-size:.8rem;display:flex;flex-wrap:wrap;align-items:center;gap:5px}
.gen-roster{display:grid;gap:6px}
.gen-row{display:flex;justify-content:space-between;align-items:center;gap:8px;padding:6px 9px;border-radius:8px;background:#1b1610;border:1px solid #3d3426;font-size:.78rem;color:#eadcc0}
.gen-row[data-status=bat_song]{border-color:#b35c47;background:#2b1713}
.gen-row[data-status=hy_sinh]{opacity:.52}
.gen-right{display:flex;align-items:center;gap:7px}
.hearts{display:inline-flex;gap:2px;color:#e8645a;font-style:normal}
.hearts .lost{opacity:.22}
.ransom-btn{padding:3px 8px;border:1px solid #d4a650;border-radius:6px;background:#3a2b11;color:#ffe69e;font-size:.7rem;cursor:pointer}

.feed-scroll{display:grid;gap:6px;max-height:240px;overflow:auto}
.feed-item{display:grid;gap:2px;padding:7px 9px;border-radius:8px;background:#19140f;border-left:2px solid #cfa557;font-size:.76rem;color:#dfd0b2}
.feed-item small{color:#9a8e79;font-size:.68rem}
.empty-note{margin:0;color:#9d917c;font-size:.8rem}

/* STAGE 2: SETUP 5x6 */
.setup-topbar{display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:14px;padding:18px;border-top:3px solid #e0b557}
.setup-topbar h2{margin:3px 0;color:#f6e2b6;font:700 1.35rem "Segoe UI",Inter,system-ui,sans-serif}
.setup-topbar small{color:#bfb29b}
.setup-top-actions{display:flex;gap:8px}
.setup-columns{display:grid;grid-template-columns:1fr 1fr;gap:14px}
.setup-side{padding:16px;display:grid;gap:12px;border-top:3px solid var(--sc)}
.side-head{display:flex;justify-content:space-between;align-items:flex-start;gap:10px}
.side-head h3{margin:3px 0 0;color:#f3dfb6;font:700 1.2rem "Segoe UI",Inter,system-ui,sans-serif}
.side-stock{display:grid;justify-items:end;gap:4px;font-size:.78rem;color:#e3cf9e;text-align:right}
.side-stock small{color:#b6a990}
.surrender-btn{display:inline-flex;align-items:center;gap:5px;padding:5px 9px;border:1px solid #a84e43;border-radius:8px;background:#2f1613;color:#f7b6aa;font-size:.73rem;cursor:pointer}
.setup-controls{display:grid;grid-template-columns:1fr 1fr;gap:9px}
.setup-controls label{display:grid;gap:4px;font-size:.78rem;color:#d6c8ad}
.setup-controls select{padding:7px;border:1px solid #594b34;border-radius:8px;background:#15120e;color:#f2dfb6}

.brush-bar{display:flex;flex-wrap:wrap;align-items:center;gap:5px;padding:8px 10px;border-radius:10px;background:#18140f;border:1px solid #483c2a;font-size:.73rem;color:#c7b89c}
.brush-bar button{padding:5px 8px;border:1px solid #574934;border-radius:7px;background:#201a13;color:#e2d2b2;font-size:.73rem;cursor:pointer}
.brush-bar button.active{border-color:#ecc35e;background:#3c2d12;color:#fff0bc;font-weight:700}

.tactical-grid-box{display:grid;gap:5px}
.grid-axis-labels{display:flex;justify-content:space-between;font-size:.7rem;color:#a89a82;padding:0 4px}
.grid-axis-labels.right{flex-direction:row-reverse}
.tactical-grid-5x6{display:grid;grid-template-columns:repeat(6,1fr);grid-auto-flow:column;grid-template-rows:repeat(7,44px);gap:4px;padding:9px;border:1px solid #5a4b33;border-radius:12px;background:#15110d}
.ctrl-quick-box{padding:8px 10px;border-radius:9px;background:#15110d;border:1px solid #4c402c;display:grid;gap:6px}
.ctrl-quick-head{display:flex;justify-content:space-between;align-items:center;gap:6px;color:#d6c6a8}
.tiny-cfg-btn{display:inline-flex;align-items:center;gap:4px;padding:3px 8px;border-radius:6px;border:1px solid #c9a14a;background:#32240e;color:#ffeba6;font-size:.7rem;font-weight:700;cursor:pointer}
.ctrl-row{display:flex;align-items:center;gap:5px;flex-wrap:wrap;font-size:.73rem;color:#f3dfb6}
.ctrl-row button{padding:4px 8px;border-radius:6px;border:1px solid #594b34;background:#201a13;color:#d6c8ad;font-size:.7rem;font-weight:700;cursor:pointer}
.ctrl-row button.active{border-color:#f0c457;background:#3a2b10;color:#fff2bd}
.tactical-grid-5x6.right{direction:rtl}
.tactical-grid-5x6.right .grid-cell{direction:ltr}
.grid-cell{display:grid;place-items:center;border:1px solid #453a28;border-radius:7px;background:#1d1812;color:#d9cbb0;cursor:pointer;padding:2px;transition:transform .1s ease,border-color .1s ease}
.grid-cell:hover{border-color:#d4b168;transform:scale(1.03)}
.grid-cell span{font-size:.98rem;line-height:1}
.grid-cell small{font-size:.6rem;color:#baa98c}
.grid-cell[data-type=GENERAL]{border-color:#e8c15d;background:#3a2713;color:#ffe9a6}
.grid-cell[data-type=DEPOT]{border-color:#e6bc53;background:#382a0e;color:#ffea9e}
.grid-cell[data-type=ELITE]{border-color:#44b887;background:#163024;color:#a8f2d0}
.grid-cell[data-type=NORMAL]{border-color:#b88d52;background:#2c2114}
.grid-cell[data-type=FORT]{border-color:#8d714f;background:#261f18}

.gen-picker,.item-picker{display:grid;gap:7px}
.gen-picker strong,.item-picker strong{color:#ecd59e;font-size:.82rem}
.item-picker>header{display:flex;justify-content:space-between;align-items:center}
.eye-btn{display:inline-flex;align-items:center;gap:5px;padding:4px 9px;border:1px solid #5c4e36;border-radius:7px;background:#1e1912;color:#e0cfa8;font-size:.73rem;cursor:pointer}
.hidden-items-note{margin:0;padding:12px;border:1px dashed #69583c;border-radius:10px;background:#18140f;color:#c9b897;font-size:.8rem;text-align:center}
.gen-chips,.item-chips{display:grid;grid-template-columns:repeat(2,1fr);gap:6px}
.gen-chips button,.item-chips button{display:grid;gap:2px;text-align:left;padding:7px 9px;border:1px solid #4d412f;border-radius:9px;background:#18140f;color:#e6d8bc;cursor:pointer}
.gen-chips button.active,.item-chips button.active{border-color:#e5bd57;background:#342611;color:#fff0bd}
.gen-chips button:disabled{opacity:.42;cursor:not-allowed}
.gen-chips small,.item-chips small{color:#a89b84;font-size:.68rem;line-height:1.3}

/* STAGE 4: RESULT */
.result-panel{display:grid;justify-items:center;text-align:center;gap:12px;padding:34px 24px;border-top:3px solid #e8c363}
.crown-ico{color:#f0c457}
.result-panel h2{margin:0;color:#f7e4b9;font:800 1.8rem "Segoe UI",Inter,system-ui,sans-serif}
.result-panel>p{margin:0;max-width:680px;color:#d6c8ad;line-height:1.55}
.result-recovery{display:grid;grid-template-columns:1fr 1fr;gap:12px;width:min(760px,100%);margin:8px 0}
.result-recovery article{padding:14px;border:1px solid #574932;border-radius:12px;background:#1a1510;text-align:left}
.result-recovery h4{margin:0 0 6px;color:#f2dca9}
.result-recovery p{margin:0 0 4px;color:#e5d8bc}
.result-recovery small{color:#9cc9a8;font-size:.78rem}
.result-actions{display:flex;gap:10px;flex-wrap:wrap}

@media(max-width:1150px){.campaign-grid,.setup-columns,.buff-legend-bar{grid-template-columns:1fr}.guide-keys-grid,.guide-objects-grid{grid-template-columns:1fr}}
@media(max-width:650px){.arena-hero{flex-direction:column;align-items:flex-start}.setup-controls,.gen-chips,.item-chips,.result-recovery{grid-template-columns:1fr}}
</style>
