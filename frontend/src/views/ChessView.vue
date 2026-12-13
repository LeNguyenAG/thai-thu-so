<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import {
  BookOpen,
  Bot,
  Crown,
  Dices,
  Flag,
  Maximize2,
  Minimize2,
  ScrollText,
  Shield,
  Sparkles,
  Swords,
  Undo2,
  Users,
  X,
} from '@lucide/vue';
import api from '../api/axios.js';
import LoadingState from '../components/LoadingState.vue';
import SeasonTerritoryMap from '../components/SeasonTerritoryMap.vue';
import { useAuthStore } from '../stores/auth.store.js';
import { useMultiplayerStore } from '../stores/multiplayer.store.js';
import { playArenaSfx } from '../data/arenaEngine.js';
import { acquireFocusMode, deepClone } from '../utils/activityManager.js';
import {
  CHESS_BOARD,
  CHESS_CLASSIC_TACTICS,
  CHESS_PIECES,
  CHESS_TERRAINS,
  REGION_DOCTRINES,
  applyChessAction,
  buildBalancedRosterSpec,
  calculateCombatPreview,
  chooseBestAiChessMove,
  createInitialChessPieces,
  generateUniqueBorderBoard,
  getDoctrineForRegion,
  getLegalActions,
  isKingInCheck,
} from '../data/chessEngine.js';

const loading = ref(true);
const error = ref('');
const notice = ref('');
const showGuide = ref(false);
const guideTab = ref('RULES');
const bootstrap = ref(null);

const stage = ref('LOBBY'); // LOBBY | PLAY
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
const playMode = ref('PVE_1P'); // PVE_1P | PVP_2P | AI_VS_AI
const aiDelayMs = ref(1650); // AI đi chậm rãi dễ nhìn (mặc định 1.65s, đổi được 2.3s / 1.2s)
const regionSouthCode = ref('KINH_CHAU');
const regionNorthCode = ref('TU_LE');
const rosterSouth = ref([]);
const rosterNorth = ref([]);

const playShellRef = ref(null);
const isBrowserFullscreen = ref(false);

// Trạng thái ván cờ đang chơi
const boardGrid = ref([]);
const terrainLabel = ref('');
const pieces = ref([]);
const turnSide = ref('SOUTH');
const selectedPieceId = ref(null);
const hoveredAction = ref(null);
const lastMove = ref(null);
const impactCell = ref(null);
const lastActionToast = ref('');
const aiStrategyBadge = ref('');
const moveLogs = ref([]);
const sideMoveHistory = ref({ SOUTH: [], NORTH: [] });
const undoStack = ref([]);
const winnerSide = ref(null);
const aiThinking = ref(false);
let aiTimer = null;
let releaseFocus = null;

const TERRAIN_SHORT = Object.freeze({
  DONG_BANG: '',
  DOI: 'Đồi',
  NUI: 'Núi',
  SONG: 'Sông',
  HO: 'Hồ',
  BIEN: 'Biển',
  RUNG: 'Rừng',
  SA_MAC: 'Cát',
  CAU_DA: 'Cầu',
  THANH_TRI: 'Thành',
});

const regionsList = computed(() => bootstrap.value?.regions || []);
const regionsByCode = computed(() => Object.fromEntries(regionsList.value.map((r) => [r.code, r])));
const matchups = computed(() => bootstrap.value?.matchups || []);

const southRegion = computed(() => regionsByCode.value[regionSouthCode.value] || null);
const northRegion = computed(() => regionsByCode.value[regionNorthCode.value] || null);

const adjacentNorthRegions = computed(() => {
  const sCode = regionSouthCode.value;
  const adjCodes = new Set();
  for (const m of matchups.value) {
    if (m.a === sCode) adjCodes.add(m.b);
    else if (m.b === sCode) adjCodes.add(m.a);
  }
  return regionsList.value.filter((r) => adjCodes.has(r.code));
});

const previewBoard = computed(() => {
  if (!regionSouthCode.value || !regionNorthCode.value) return null;
  return generateUniqueBorderBoard(regionNorthCode.value, regionSouthCode.value);
});

const southDoctrine = computed(() => getDoctrineForRegion(regionSouthCode.value));
const northDoctrine = computed(() => getDoctrineForRegion(regionNorthCode.value));

const selectedPiece = computed(() => pieces.value.find((p) => p.id === selectedPieceId.value && p.alive) || null);
const legalActions = computed(() => (
  selectedPiece.value && !winnerSide.value
    ? getLegalActions(selectedPiece.value, pieces.value, boardGrid.value, sideMoveHistory.value[selectedPiece.value.side] || [])
    : []
));
const legalByCell = computed(() => {
  const map = new Map();
  for (const a of legalActions.value) map.set(`${a.toRow},${a.toCol}`, a);
  return map;
});

const southInCheck = computed(() => stage.value === 'PLAY' && !winnerSide.value && isKingInCheck('SOUTH', pieces.value, boardGrid.value));
const northInCheck = computed(() => stage.value === 'PLAY' && !winnerSide.value && isKingInCheck('NORTH', pieces.value, boardGrid.value));

const southAliveCount = computed(() => pieces.value.filter((p) => p.alive && p.side === 'SOUTH').length);
const northAliveCount = computed(() => pieces.value.filter((p) => p.alive && p.side === 'NORTH').length);

const combatForecast = computed(() => {
  if (!selectedPiece.value || !hoveredAction.value || hoveredAction.value.kind !== 'ATTACK') return null;
  const target = pieces.value.find((p) => p.id === hoveredAction.value.targetId && p.alive);
  if (!target) return null;
  const viaPassenger = Boolean(hoveredAction.value.viaPassenger);
  const attackerPiece = viaPassenger && selectedPiece.value.passenger ? selectedPiece.value.passenger : selectedPiece.value;
  return {
    attacker: attackerPiece,
    ship: viaPassenger ? selectedPiece.value : null,
    defender: target,
    ranged: hoveredAction.value.ranged,
    viaPassenger,
    ...calculateCombatPreview({
      attacker: selectedPiece.value,
      defender: target,
      grid: boardGrid.value,
      pieces: pieces.value,
      moveSteps: hoveredAction.value.steps || 1,
      viaPassenger,
    }),
  };
});

function isCurrentTurnAi() {
  if (playMode.value === 'AI_VS_AI') return true;
  if (playMode.value === 'PVE_1P') return turnSide.value === 'NORTH';
  return false;
}

function resetRoster(side) {
  if (side === 'SOUTH') {
    rosterSouth.value = buildBalancedRosterSpec(regionSouthCode.value);
  } else {
    rosterNorth.value = buildBalancedRosterSpec(regionNorthCode.value);
  }
}

function pickRandomAdjacentPair() {
  if (!matchups.value.length) return;
  const m = matchups.value[Math.floor(Math.random() * matchups.value.length)];
  regionSouthCode.value = m.a;
  regionNorthCode.value = m.b;
  resetRoster('SOUTH');
  resetRoster('NORTH');
  notice.value = `🎲 Bốc thăm cặp biên giới: ${regionsByCode.value[m.a]?.name} ⚔ ${regionsByCode.value[m.b]?.name}!`;
}

watch(regionSouthCode, () => {
  if (!adjacentNorthRegions.value.some((r) => r.code === regionNorthCode.value)) {
    regionNorthCode.value = adjacentNorthRegions.value[0]?.code || 'TU_LE';
  }
  resetRoster('SOUTH');
});

watch(regionNorthCode, () => {
  resetRoster('NORTH');
});

async function loadBootstrap() {
  loading.value = true;
  error.value = '';
  try {
    const { data } = await api.get('/arena/bootstrap');
    bootstrap.value = data;
    resetRoster('SOUTH');
    resetRoster('NORTH');
  } catch (err) {
    error.value = err?.response?.data?.message || 'Không thể tải dữ liệu 22 vùng & võ tướng từ máy chủ.';
  } finally {
    loading.value = false;
  }
}

function startChessMatch() {
  if (!southRegion.value || !northRegion.value) return;
  const generated = generateUniqueBorderBoard(regionNorthCode.value, regionSouthCode.value);
  boardGrid.value = generated.grid;
  terrainLabel.value = generated.terrainLabel;
  pieces.value = createInitialChessPieces({
    sideA: 'NORTH',
    sideB: 'SOUTH',
    rosterA: deepClone(rosterNorth.value),
    rosterB: deepClone(rosterSouth.value),
    generalsA: northRegion.value.generals || [],
    generalsB: southRegion.value.generals || [],
  });
  turnSide.value = 'SOUTH';
  selectedPieceId.value = null;
  hoveredAction.value = null;
  lastMove.value = null;
  aiStrategyBadge.value = '';
  lastActionToast.value = `⚔️ Khai cục 14×12 công bằng Lv.1: ${southRegion.value.short} vs ${northRegion.value.short}!`;
  sideMoveHistory.value = { SOUTH: [], NORTH: [] };
  moveLogs.value = [{
    id: 0,
    side: 'SYS',
    text: `⚔️ Khai cục 14×12 (tất cả quân khởi đầu Cấp 1 — đánh ăn quân lên Cấp 2→10!): ${southRegion.value.name} (Nam · Đỏ) vs ${northRegion.value.name} (Bắc · Xanh). Sông To + Vịnh Biển Đông 3 cột + Đảo Đồi chiến lược!`,
  }];
  undoStack.value = [];
  winnerSide.value = null;
  stage.value = 'PLAY';
  if (!releaseFocus) releaseFocus = acquireFocusMode('CHESS_BATTLE');
  playArenaSfx('drum', false);
  scheduleAiIfNeeded();
}

function exitMatch() {
  clearTimeout(aiTimer);
  aiThinking.value = false;
  if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {});
  if (releaseFocus) { releaseFocus(); releaseFocus = null; }
  stage.value = 'LOBBY';
}

function executeAction(pieceId, action, strategyLabel = '') {
  const actor = pieces.value.find((p) => p.id === pieceId && p.alive);
  if (!actor) return;
  undoStack.value.push({
    pieces: deepClone(pieces.value),
    turnSide: turnSide.value,
    lastMove: lastMove.value ? { ...lastMove.value } : null,
    sideMoveHistory: deepClone(sideMoveHistory.value),
    aiStrategyBadge: aiStrategyBadge.value,
  });
  if (undoStack.value.length > 25) undoStack.value.shift();

  const fromR = actor.row;
  const fromC = actor.col;
  const actorSide = actor.side;

  const hist = sideMoveHistory.value[actorSide] || [];
  hist.push({ pieceId, kind: action.kind, fromR, fromC, toR: action.toRow, toC: action.toCol });
  if (hist.length > 10) hist.shift();
  sideMoveHistory.value[actorSide] = hist;

  const res = applyChessAction(pieces.value, boardGrid.value, pieceId, action);
  pieces.value = res.pieces;
  lastMove.value = { fromR, fromC, toR: action.toRow, toC: action.toCol };
  if (action.kind === 'ATTACK') {
    impactCell.value = { r: action.toRow, c: action.toCol };
    window.setTimeout(() => {
      if (impactCell.value?.r === action.toRow && impactCell.value?.c === action.toCol) impactCell.value = null;
    }, 450);
  }
  aiStrategyBadge.value = strategyLabel || aiStrategyBadge.value;
  const logText = strategyLabel ? `[${strategyLabel}] ${res.log}` : res.log;
  lastActionToast.value = logText;
  selectedPieceId.value = null;
  hoveredAction.value = null;

  moveLogs.value.unshift({
    id: `${Date.now()}-${Math.random()}`,
    turn: moveLogs.value.length,
    side: actorSide,
    text: logText,
  });

  if (action.kind === 'ATTACK') {
    const onFort = boardGrid.value?.[action.toRow]?.[action.toCol] === 'THANH_TRI';
    const atkSfx = actor.type === 'PHAO_THACH' ? 'cannon' : ['CUNG_BINH', 'THUY_BINH'].includes(actor.type) ? 'shoot' : 'clash';
    playArenaSfx(atkSfx, false);
    if (onFort) playArenaSfx('wall_hit', false);
  } else if (['HEAL', 'EMBARK', 'DISEMBARK'].includes(action.kind)) {
    playArenaSfx('revive', false);
  } else {
    playArenaSfx('march', false);
  }

  if (res.winner) {
    winnerSide.value = res.winner;
    const winName = res.winner === 'SOUTH' ? southRegion.value?.name : northRegion.value?.name;
    lastActionToast.value = `👑 ${winName?.toUpperCase()} TOÀN THẮNG TAM QUỐC ĐỊA KỲ!`;
    moveLogs.value.unshift({ id: 'win', side: 'SYS', text: lastActionToast.value });
    playArenaSfx('capture', false);
    const sEmp = mp.season?.territories?.[regionSouthCode.value]?.dominantEmpireCode || regionSouthCode.value;
    const nEmp = mp.season?.territories?.[regionNorthCode.value]?.dominantEmpireCode || regionNorthCode.value;
    mp.reportSeasonBattle({
      gameType: 'CHESS',
      mode: 'LOCAL',
      outcome: 'FULL_CONQUEST',
      winnerEmpireCode: res.winner === 'SOUTH' ? sEmp : nEmp,
      participants: [
        { regionCode: regionSouthCode.value, empireCode: sEmp, displayName: southRegion.value?.name, isAi: playMode.value === 'AI_VS_AI', won: res.winner === 'SOUTH' },
        { regionCode: regionNorthCode.value, empireCode: nEmp, displayName: northRegion.value?.name, isAi: playMode.value !== 'PVP_2P', won: res.winner === 'NORTH' },
      ],
    }).catch(() => {});
    return;
  }

  turnSide.value = turnSide.value === 'SOUTH' ? 'NORTH' : 'SOUTH';
  scheduleAiIfNeeded();
}

function onCellClick(r, c) {
  if (winnerSide.value || aiThinking.value || isCurrentTurnAi()) return;

  const act = legalByCell.value.get(`${r},${c}`);
  if (act && selectedPiece.value) {
    executeAction(selectedPiece.value.id, act);
    return;
  }

  const clicked = pieces.value.find((p) => p.alive && p.row === r && p.col === c);
  if (clicked && clicked.side === turnSide.value) {
    selectedPieceId.value = selectedPieceId.value === clicked.id ? null : clicked.id;
    hoveredAction.value = null;
  } else {
    selectedPieceId.value = null;
    hoveredAction.value = null;
  }
}

function onCellHover(r, c) {
  hoveredAction.value = legalByCell.value.get(`${r},${c}`) || null;
}

function undoMove() {
  if (!undoStack.value.length || aiThinking.value) return;
  clearTimeout(aiTimer);
  const steps = playMode.value === 'PVE_1P' && undoStack.value.length >= 2 && turnSide.value === 'SOUTH' ? 2 : 1;
  let snap = null;
  for (let i = 0; i < steps; i += 1) snap = undoStack.value.pop();
  if (!snap) return;
  pieces.value = snap.pieces;
  turnSide.value = snap.turnSide;
  lastMove.value = snap.lastMove;
  sideMoveHistory.value = snap.sideMoveHistory || { SOUTH: [], NORTH: [] };
  aiStrategyBadge.value = snap.aiStrategyBadge || '';
  winnerSide.value = null;
  selectedPieceId.value = null;
  hoveredAction.value = null;
  lastActionToast.value = '↩️ Đã hoàn tác nước đi.';
  moveLogs.value.unshift({ id: `undo-${Date.now()}`, side: 'SYS', text: '↩️ Đã hoàn tác nước đi.' });
}

function surrenderCurrent() {
  if (winnerSide.value) return;
  const loserName = turnSide.value === 'SOUTH' ? southRegion.value?.name : northRegion.value?.name;
  if (!window.confirm(`${loserName} nhận thua ván cờ này?`)) return;
  clearTimeout(aiTimer);
  aiThinking.value = false;
  winnerSide.value = turnSide.value === 'SOUTH' ? 'NORTH' : 'SOUTH';
  moveLogs.value.unshift({ id: 'surr', side: 'SYS', text: `🏳️ ${loserName} đầu hàng!` });
}

function scheduleAiIfNeeded() {
  clearTimeout(aiTimer);
  if (stage.value !== 'PLAY' || winnerSide.value || !isCurrentTurnAi()) {
    aiThinking.value = false;
    return;
  }
  aiThinking.value = true;
  aiTimer = window.setTimeout(() => {
    const move = chooseBestAiChessMove(turnSide.value, pieces.value, boardGrid.value, sideMoveHistory.value[turnSide.value] || []);
    aiThinking.value = false;
    if (!move) {
      winnerSide.value = turnSide.value === 'SOUTH' ? 'NORTH' : 'SOUTH';
      moveLogs.value.unshift({ id: 'no-move', side: 'SYS', text: '🏳️ Hết nước đi hợp lệ!' });
      return;
    }
    executeAction(move.pieceId, move.action, move.strategyLabel || '');
  }, aiDelayMs.value);
}

function cycleAiSpeed() {
  aiDelayMs.value = aiDelayMs.value === 1650 ? 2300 : aiDelayMs.value === 2300 ? 1150 : 1650;
}

async function toggleFullscreen() {
  try {
    if (!document.fullscreenElement && playShellRef.value?.requestFullscreen) await playShellRef.value.requestFullscreen();
    else if (document.fullscreenElement && document.exitFullscreen) await document.exitFullscreen();
  } catch { /* ignore */ }
}

function onFullscreenChange() {
  isBrowserFullscreen.value = Boolean(document.fullscreenElement);
}

async function recordToChronicle() {
  if (!winnerSide.value) return;
  const winName = winnerSide.value === 'SOUTH' ? southRegion.value?.name : northRegion.value?.name;
  const loseName = winnerSide.value === 'SOUTH' ? northRegion.value?.name : southRegion.value?.name;
  try {
    await api.post('/arena/record', {
      title: `Tam Quốc Địa Kỳ (14×12): ${winName} đánh bại ${loseName}`,
      content: `Trận cờ chiến thuật thủy-bộ giữa ${southRegion.value?.name} và ${northRegion.value?.name} kết thúc với chiến thắng thuộc về ${winName} sau ${moveLogs.value.length} nước đi.`,
      metadata: { mode: 'TAM_QUOC_DIA_KY', winner: winName, loser: loseName, terrain: terrainLabel.value },
    });
    notice.value = 'Đã khắc chiến tích Tam Quốc Địa Kỳ vào Sử Ký Thế Giới!';
  } catch {
    notice.value = 'Không thể ghi sử ký lúc này.';
  }
}

function pieceOn(r, c) {
  return pieces.value.find((p) => p.alive && p.row === r && p.col === c) || null;
}

onMounted(() => {
  loadBootstrap();
  mp.connect();
  mp.fetchSeason().catch(() => {});
  document.addEventListener('fullscreenchange', onFullscreenChange);
});
onBeforeUnmount(() => {
  clearTimeout(aiTimer);
  document.removeEventListener('fullscreenchange', onFullscreenChange);
  if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {});
  if (releaseFocus) { releaseFocus(); releaseFocus = null; }
});
</script>

<template>
  <LoadingState v-if="loading" />
  <section v-else-if="error" class="panel err-box">
    <Swords :size="38" />
    <h2>Không thể mở Tam Quốc Địa Kỳ</h2>
    <p>{{ error }}</p>
    <button class="button button-primary" @click="loadBootstrap">Thử lại</button>
  </section>

  <div v-else class="chess-page">
    <!-- SẢNH CHỌN VÙNG LÂN CẬN · KHỞI ĐẦU CÔNG BẰNG CẤP 1 -->
    <template v-if="stage === 'LOBBY'">
      <header class="chess-hero panel">
        <div>
          <span class="eyebrow">Cờ Thế Thủy-Bộ 14×12 · Khởi Đầu Cấp 1 Thăng Cấp Thực Chiến · Lâu Thuyền &amp; Phục Kích</span>
          <h1>Tam Quốc Địa Kỳ · 三國地棋</h1>
          <p>
            Mọi quân cờ khởi đầu <b>công bằng ở Cấp 1</b> và <b>thăng cấp thực chiến (Lv.1 → Lv.10)</b> khi giao chiến, ăn quân, đổ bộ &amp; cứu thương!
            Bàn rộng <b>14×12 (168 ô)</b> với <b>Sông To 2 làn + Vịnh Biển Đông 3 cột + Đảo Đồi Chiến Lược</b>:
            cho <b>⛵ Thủy binh chở Cung thủ</b> tạo <i>Lâu Thuyền bắn kiểm soát bờ biển</i>, chở <b>🐎 Kỵ binh</b> đổ bộ thần tốc nhảy xa 2 ô,
            ẩn <b>🌲 Rừng Phục Kích (+35% ST)</b>, đánh <b>⚔️ Gọng Kìm (+25% ST)</b> và đấu trí cùng <b>AI Chiến Thuật</b> (Dương Đông Kích Tây, Độ Giang Đổ Bộ, Mai Phục)!
          </p>
        </div>
        <div class="hero-btns">
          <RouterLink to="/dau-online" class="button button-primary">🌐 Mời Thái Thú Đấu Cờ Online</RouterLink>
          <button class="button button-secondary" @click="showGuide = true; guideTab = 'RULES'"><BookOpen :size="16" /> Luật Chơi &amp; 5 Thế Cờ</button>
        </div>
      </header>

      <div v-if="notice" class="alert alert-success">{{ notice }}</div>

      <!-- BẢN ĐỒ MÙA GIẢI DÙNG CHUNG -->
      <SeasonTerritoryMap
        v-if="mp.season"
        :season="mp.season"
        :empires="mp.empires"
        :regions-by-code="regionsByCode"
        :active-slots="[
          { factionId: 'NAM', regionCode: regionSouthCode, displayName: southRegion?.name, color: '#d94d42' },
          { factionId: 'BAC', regionCode: regionNorthCode, displayName: northRegion?.name, color: '#3a88d4' },
        ]"
        :selected-region-code="regionSouthCode"
        :can-advance-season="canAdvanceSeason"
        :compact="true"
        @select-region="(code) => { regionSouthCode = code; }"
        @advance-season="handleAdvanceSeason"
      />

      <section class="lobby-grid">
        <article class="panel setup-card">
          <header>
            <div><span class="eyebrow">Chỉ giao chiến giữa 2 vùng lân cận giáp biên</span><h2>Chọn Mặt Trận &amp; Chế Độ Đấu</h2></div>
            <button class="button button-secondary" @click="pickRandomAdjacentPair"><Dices :size="15" /> Bốc cặp giáp biên</button>
          </header>

          <div class="pair-row">
            <div class="region-pick south">
              <label>🔴 Phe Nam (Đi trước · P1):</label>
              <select v-model="regionSouthCode">
                <option v-for="r in regionsList" :key="r.code" :value="r.code">
                  {{ r.name }} ({{ getDoctrineForRegion(r.code).icon }} {{ getDoctrineForRegion(r.code).name }})
                </option>
              </select>
              <small><b>Thế mạnh:</b> {{ southDoctrine.strength }}</small>
              <small class="weak-txt"><b>Điểm yếu:</b> {{ southDoctrine.weakness }}</small>
            </div>

            <div class="vs-badge">⚔</div>

            <div class="region-pick north">
              <label>🔵 Phe Bắc (Chỉ vùng lân cận với {{ southRegion?.short }}!):</label>
              <select v-model="regionNorthCode">
                <option v-for="r in adjacentNorthRegions" :key="r.code" :value="r.code">
                  {{ r.name }} ({{ getDoctrineForRegion(r.code).icon }} {{ getDoctrineForRegion(r.code).name }})
                </option>
              </select>
              <small><b>Thế mạnh:</b> {{ northDoctrine.strength }}</small>
              <small class="weak-txt"><b>Điểm yếu:</b> {{ northDoctrine.weakness }}</small>
            </div>
          </div>

          <div class="mode-row">
            <button :class="{ active: playMode === 'PVE_1P' }" @click="playMode = 'PVE_1P'"><Swords :size="15" /><b>1 Người vs AI</b><small>AI Dương Đông Kích Tây &amp; Đổ Bộ</small></button>
            <button :class="{ active: playMode === 'PVP_2P' }" @click="playMode = 'PVP_2P'"><Users :size="15" /><b>2 Người Cùng Máy</b><small>Đấu trí luân phiên 14×12</small></button>
            <button :class="{ active: playMode === 'AI_VS_AI' }" @click="playMode = 'AI_VS_AI'"><Bot :size="15" /><b>AI vs AI</b><small>Xem 2 vùng bài binh bố trận</small></button>
          </div>

          <div v-if="previewBoard" class="mini-terrain-box">
            <header>
              <span>🗺️ Địa hình biên giới 14×12: <b>{{ previewBoard.terrainLabel }}</b></span>
              <small>🌊 Sông Trường Giang · ⚓ Biển Đông 3 cột · 🏔️ Đảo Đồi</small>
            </header>
            <div class="mini-grid">
              <template v-for="(row, rIdx) in previewBoard.grid" :key="rIdx">
                <span
                  v-for="(cell, cIdx) in row"
                  :key="`${rIdx}-${cIdx}`"
                  :data-terrain="cell"
                  :title="CHESS_TERRAINS[cell]?.name"
                >{{ CHESS_TERRAINS[cell]?.icon }}</span>
              </template>
            </div>
          </div>

          <button class="button button-primary button-full start-btn" @click="startChessMatch">
            <Crown :size="19" /> KHAI CỤC TOÀN MÀN HÌNH 14×12 ({{ southRegion?.short }} ⚔ {{ northRegion?.short }})
          </button>
        </article>

        <article class="panel army-card">
          <header>
            <div><span class="eyebrow">Khởi đầu công bằng Lv.1 · Đủ 6 Tướng + 9 Binh Chủng + Thuyền Chở Quân</span><h2>Đội Hình &amp; Tinh Nhuệ Chuyên Môn</h2></div>
            <Sparkles :size="18" />
          </header>

          <div class="roster-block south-border">
            <div class="roster-head">
              <b>🔴 {{ southRegion?.name }} · 17 Quân Khởi Đầu Lv.1</b>
              <span class="spec-hint">⭐ Chuyên môn: +25% XP &amp; +10% ST</span>
            </div>
            <div class="unit-chips">
              <div v-for="slot in rosterSouth" :key="slot.slotKey" class="u-chip" :class="{ spec: slot.specialty }">
                <span class="u-emo">{{ CHESS_PIECES[slot.type].emoji }}</span>
                <span>{{ CHESS_PIECES[slot.type].short }}</span>
                <b class="lvl-tag">Lv.1</b>
                <em v-if="slot.specialty" class="spec-star" title="Tinh nhuệ chuyên môn vùng: +25% XP & +10% sát thương">⭐</em>
              </div>
              <div class="u-chip ship-chip">
                <span class="u-emo">🚤</span><span>THUYỀN</span><b class="lvl-tag">Lv.1</b>
              </div>
            </div>
          </div>

          <div class="roster-block north-border">
            <div class="roster-head">
              <b>🔵 {{ northRegion?.name }} · 17 Quân Khởi Đầu Lv.1</b>
              <span class="spec-hint">⭐ Chuyên môn: +25% XP &amp; +10% ST</span>
            </div>
            <div class="unit-chips">
              <div v-for="slot in rosterNorth" :key="slot.slotKey" class="u-chip" :class="{ spec: slot.specialty }">
                <span class="u-emo">{{ CHESS_PIECES[slot.type].emoji }}</span>
                <span>{{ CHESS_PIECES[slot.type].short }}</span>
                <b class="lvl-tag">Lv.1</b>
                <em v-if="slot.specialty" class="spec-star" title="Tinh nhuệ chuyên môn vùng: +25% XP & +10% sát thương">⭐</em>
              </div>
              <div class="u-chip ship-chip">
                <span class="u-emo">🚤</span><span>THUYỀN</span><b class="lvl-tag">Lv.1</b>
              </div>
            </div>
          </div>

          <div class="doctrine-legend">
            <h4>🔥 Chiến Thuật Thủy-Bộ &amp; Thăng Cấp Thực Chiến:</h4>
            <div class="doc-list">
              <span><b>⭐ Thăng Cấp Lv.1 → Lv.10:</b> Đánh trúng +45 XP, ăn quân +100/125 XP, đổ bộ +35 XP, hồi máu +40 XP. Đủ 100 XP tự tăng cấp (+8% HP/Công &amp; hồi sinh lực)!</span>
              <span><b>⛵ Lâu Thuyền Phóng Tiễn:</b> Đưa 🏹 Cung / 🎯 Nỏ / 🏇 Kỵ Xạ / 🪨 Pháo / ♻️ Mưu Sĩ lên Thuyền → <b>bắn thẳng từ Sông/Biển vào bờ địch (+1 tầm, +20% ST)</b>!</span>
              <span><b>⚡ Đổ Bộ Kỵ Binh Thần Tốc:</b> Thuyền chở 🐎 Kỵ Binh / Tiền Phong có thể <b>nhảy đổ bộ xa 2 ô vào bờ</b> nhận ngay <b>+25% đột kích</b>!</span>
              <span><b>🌲 Phục Kích &amp; ⚔️ Gọng Kìm:</b> Quân ẩn vào Rừng nhận <b>+35% Phục Kích</b>; 2 quân giáp công 1 địch nhận <b>+25% Gọng Kìm</b>; Cung/Pháo đánh thuyền nhận <b>+25% Hỏa Công</b>!</span>
            </div>
          </div>
        </article>
      </section>
    </template>

    <!-- CHẾ ĐỘ CHƠI TOÀN MÀN HÌNH 100% (FULLSCREEN WAR ROOM 14×12!) -->
    <section v-else-if="stage === 'PLAY'" ref="playShellRef" class="chess-fullscreen" role="dialog" aria-modal="true">
      <header class="fs-topbar">
        <div class="fs-sides">
          <div class="fs-chip north" :class="{ active: turnSide === 'NORTH' && !winnerSide }">
            <b>🔵 {{ northRegion?.name }}</b>
            <span>{{ northAliveCount }} quân</span>
            <em v-if="northInCheck" class="check-alert">⚠️ CHIẾU!</em>
          </div>
          <div class="fs-toast">
            <strong v-if="winnerSide" class="win-banner">👑 {{ winnerSide === 'SOUTH' ? southRegion?.name : northRegion?.name }} CHIẾN THẮNG!</strong>
            <strong v-else>
              <span v-if="aiStrategyBadge && playMode !== 'PVP_2P'" class="ai-plan-pill">{{ aiStrategyBadge }}</span>
              {{ aiThinking ? '🤖 AI đang bài binh bố trận...' : lastActionToast }}
            </strong>
          </div>
          <div class="fs-chip south" :class="{ active: turnSide === 'SOUTH' && !winnerSide }">
            <em v-if="southInCheck" class="check-alert">⚠️ CHIẾU!</em>
            <span>{{ southAliveCount }} quân</span>
            <b>🔴 {{ southRegion?.name }}</b>
          </div>
        </div>

        <div class="fs-actions">
          <button v-if="playMode !== 'PVP_2P'" class="fs-btn" title="Tốc độ suy nghĩ của AI" @click="cycleAiSpeed">
            🤖 {{ (aiDelayMs / 1000).toFixed(1) }}s
          </button>
          <button class="fs-btn" :disabled="!undoStack.length || aiThinking" @click="undoMove"><Undo2 :size="14" /> Lùi</button>
          <button class="fs-btn" @click="showGuide = true; guideTab = 'RULES'"><BookOpen :size="14" /> Luật &amp; Thế Cờ</button>
          <button class="fs-btn" @click="toggleFullscreen">
            <component :is="isBrowserFullscreen ? Minimize2 : Maximize2" :size="14" /> {{ isBrowserFullscreen ? 'Thu gọn' : 'Full' }}
          </button>
          <button v-if="!winnerSide" class="fs-btn danger" @click="surrenderCurrent"><Flag :size="14" /> Hàng</button>
          <button v-else class="fs-btn gold" @click="recordToChronicle"><ScrollText :size="14" /> Sử Ký</button>
          <button class="fs-btn" @click="exitMatch">Thoát</button>
        </div>
      </header>

      <div class="fs-body">
        <!-- BÀN CỜ 14×12 SIÊU RÕ ĐỊA HÌNH + LOGO QUÂN CỜ TO ĐẸP -->
        <div class="fs-board-stage">
          <div class="chessboard-grid">
            <template v-for="(row, rIdx) in boardGrid" :key="rIdx">
              <div
                v-for="(terrainCode, cIdx) in row"
                :key="`${rIdx}-${cIdx}`"
                class="board-cell"
                :data-terrain="terrainCode"
                :class="{
                  'is-move': legalByCell.get(`${rIdx},${cIdx}`)?.kind === 'MOVE',
                  'is-attack': legalByCell.get(`${rIdx},${cIdx}`)?.kind === 'ATTACK',
                  'is-naval-fire': legalByCell.get(`${rIdx},${cIdx}`)?.viaPassenger,
                  'is-heal': legalByCell.get(`${rIdx},${cIdx}`)?.kind === 'HEAL',
                  'is-embark': legalByCell.get(`${rIdx},${cIdx}`)?.kind === 'EMBARK',
                  'is-disembark': legalByCell.get(`${rIdx},${cIdx}`)?.kind === 'DISEMBARK',
                  'is-last': lastMove && ((lastMove.fromR === rIdx && lastMove.fromC === cIdx) || (lastMove.toR === rIdx && lastMove.toC === cIdx)),
                  'is-impact-atk': impactCell && impactCell.r === rIdx && impactCell.c === cIdx,
                  'border-line': rIdx === 5,
                }"
                :title="`${String.fromCharCode(65 + cIdx)}${CHESS_BOARD.ROWS - rIdx} · ${CHESS_TERRAINS[terrainCode]?.name}: ${CHESS_TERRAINS[terrainCode]?.desc}`"
                @click="onCellClick(rIdx, cIdx)"
                @mouseenter="onCellHover(rIdx, cIdx)"
                @mouseleave="hoveredAction = null"
              >
                <span class="cell-terrain-ico">{{ CHESS_TERRAINS[terrainCode]?.icon }}</span>
                <span v-if="!pieceOn(rIdx, cIdx) && TERRAIN_SHORT[terrainCode]" class="cell-terrain-lbl">{{ TERRAIN_SHORT[terrainCode] }}</span>

                <!-- QUÂN CỜ LOGO LỚN DỄ NHÌN -->
                <div
                  v-if="pieceOn(rIdx, cIdx)"
                  class="chess-token"
                  :data-ptype="pieceOn(rIdx, cIdx).type"
                  :class="[
                    pieceOn(rIdx, cIdx).side.toLowerCase(),
                    {
                      selected: selectedPieceId === pieceOn(rIdx, cIdx).id,
                      'is-king': pieceOn(rIdx, cIdx).type === 'CHU_CONG',
                      'is-ship': pieceOn(rIdx, cIdx).type === 'THUY_BINH' || pieceOn(rIdx, cIdx).type === 'THUYEN_CHO',
                      'has-ambush': pieceOn(rIdx, cIdx).ambushReady,
                      'has-blitz': pieceOn(rIdx, cIdx).blitzBonus,
                    },
                  ]"
                >
                  <span class="tok-lvl" :data-hi="pieceOn(rIdx, cIdx).level >= 2">Lv{{ pieceOn(rIdx, cIdx).level }}</span>
                  <span v-if="pieceOn(rIdx, cIdx).passenger" class="tok-pass" :title="`Đang chở: ${pieceOn(rIdx, cIdx).passenger.name}`">
                    {{ pieceOn(rIdx, cIdx).passenger.emoji }}
                  </span>
                  <span v-else-if="pieceOn(rIdx, cIdx).ambushReady" class="tok-buff ambush" title="Phục kích rừng sẵn sàng (+35% ST)">🌲</span>
                  <span v-else-if="pieceOn(rIdx, cIdx).blitzBonus" class="tok-buff blitz" title="Đột kích đổ bộ (+25% ST)">⚡</span>
                  <span class="tok-emo">{{ pieceOn(rIdx, cIdx).emoji }}</span>
                  <span class="tok-lbl">{{ pieceOn(rIdx, cIdx).short }}</span>
                  <span class="tok-hp"><i :style="{ width: `${Math.max(4, Math.round((pieceOn(rIdx, cIdx).hp / pieceOn(rIdx, cIdx).maxHp) * 100))}%` }" /></span>
                </div>

                <!-- CHỈ BÁO NƯỚC ĐI / BẮN TỪ THUYỀN / ĐỔ BỘ THẦN TỐC / HỒI MÁU -->
                <span v-if="legalByCell.get(`${rIdx},${cIdx}`)?.kind === 'MOVE'" class="move-dot" />
                <span v-else-if="legalByCell.get(`${rIdx},${cIdx}`)?.kind === 'ATTACK'" class="act-badge" :class="legalByCell.get(`${rIdx},${cIdx}`)?.viaPassenger ? 'naval-atk' : 'atk'">
                  {{ legalByCell.get(`${rIdx},${cIdx}`)?.viaPassenger ? '⛵🎯' : legalByCell.get(`${rIdx},${cIdx}`)?.ranged ? '🎯' : '⚔️' }}
                </span>
                <span v-else-if="legalByCell.get(`${rIdx},${cIdx}`)?.kind === 'EMBARK'" class="act-badge boat">⛵Lên</span>
                <span v-else-if="legalByCell.get(`${rIdx},${cIdx}`)?.kind === 'DISEMBARK'" class="act-badge boat">
                  {{ legalByCell.get(`${rIdx},${cIdx}`)?.blitz ? '⚡⚓Đổ' : '⚓Đổ' }}
                </span>
                <span v-else-if="legalByCell.get(`${rIdx},${cIdx}`)?.kind === 'HEAL'" class="act-badge heal">♻️</span>
              </div>
            </template>
          </div>
        </div>

        <!-- THANH CHIẾN THUẬT BÊN PHẢI GỌN GÀNG -->
        <aside class="fs-sidebar">
          <article v-if="combatForecast" class="sb-card forecast-card">
            <h4>
              {{ combatForecast.viaPassenger ? '⛵🎯 Lâu Thuyền Phóng Tiễn' : combatForecast.ranged ? '🎯 Dự Báo Bắn Xa' : '⚔️ Dự Báo Giao Chiến' }}
            </h4>
            <div class="fc-vs">
              <span>{{ combatForecast.ship ? `${combatForecast.ship.emoji}+` : '' }}{{ combatForecast.attacker.emoji }} {{ combatForecast.attacker.short }}(Lv{{ combatForecast.attacker.level }})</span>
              <b>→</b>
              <span>{{ combatForecast.defender.emoji }} {{ combatForecast.defender.short }}(Lv{{ combatForecast.defender.level }})</span>
            </div>
            <p class="fc-dmg">
              Sát thương: <b>-{{ combatForecast.damage }} HP</b> ·
              <span :class="combatForecast.killsDefender ? 'kill-txt' : 'hurt-txt'">
                {{ combatForecast.killsDefender ? '💀 ĂN QUÂN NGAY (+100 XP)!' : `Còn ${combatForecast.remainingHp}/${combatForecast.defender.maxHp} HP` }}
              </span>
            </p>
            <div v-if="combatForecast.notes.length" class="fc-notes">
              <span v-for="n in combatForecast.notes" :key="n">{{ n }}</span>
            </div>
          </article>

          <article class="sb-card piece-card">
            <template v-if="selectedPiece">
              <header>
                <span>{{ selectedPiece.emoji }} <b>{{ selectedPiece.name }}</b></span>
                <small class="lvl-pill">Cấp {{ selectedPiece.level }}/{{ CHESS_BOARD.MAX_LEVEL }}</small>
              </header>
              <div class="p-stats">
                <span>❤️ <b>{{ selectedPiece.hp }}/{{ selectedPiece.maxHp }}</b></span>
                <span>⚔️ <b>{{ selectedPiece.atk }}</b></span>
                <span>{{ CHESS_TERRAINS[boardGrid[selectedPiece.row][selectedPiece.col]]?.icon }} <b>{{ CHESS_TERRAINS[boardGrid[selectedPiece.row][selectedPiece.col]]?.name }}</b></span>
              </div>
              <div class="xp-row">
                <span>XP Thăng Cấp: <b>{{ selectedPiece.xp || 0 }}/{{ CHESS_BOARD.XP_PER_LEVEL }}</b></span>
                <div class="xp-bar"><i :style="{ width: `${Math.min(100, Math.round(((selectedPiece.xp || 0) / CHESS_BOARD.XP_PER_LEVEL) * 100))}%` }" /></div>
              </div>
              <div v-if="selectedPiece.specialty || selectedPiece.ambushReady || selectedPiece.blitzBonus" class="buff-pills">
                <span v-if="selectedPiece.specialty" class="bp gold">⭐ Chuyên môn (+25% XP, +10% ST)</span>
                <span v-if="selectedPiece.ambushReady" class="bp green">🌲 Phục kích sẵn sàng (+35% ST)</span>
                <span v-if="selectedPiece.blitzBonus" class="bp cyan">⚡ Đột kích đổ bộ (+25% ST)</span>
              </div>
              <p v-if="selectedPiece.passenger" class="pass-box">
                ⛵ Đang chở: <b>{{ selectedPiece.passenger.emoji }} {{ selectedPiece.passenger.name }} (Lv{{ selectedPiece.passenger.level }})</b>
                <template v-if="CHESS_PIECES[selectedPiece.passenger.type]?.canFireFromShip">
                  — Có thể <b>BẮN THẲNG TỪ THUYỀN</b> vào ô sáng <b>⛵🎯</b> hoặc bấm <b>⚓Đổ</b> để lên bờ!
                </template>
                <template v-else-if="CHESS_PIECES[selectedPiece.passenger.type]?.fastDisembark">
                  — Đổ bộ <b>THẦN TỐC nhảy xa 2 ô</b> (<b>⚡⚓Đổ</b>) nhận +25% đột kích!
                </template>
                <template v-else>
                  — Bấm ô bờ sáng xanh (<b>⚓Đổ</b>) để đổ bộ!
                </template>
              </p>
              <p class="p-rule">{{ CHESS_PIECES[selectedPiece.type].rule }}</p>
            </template>
            <template v-else>
              <h4><Shield :size="14" /> Chú giải nhanh</h4>
              <p class="p-rule">
                <b style="color:#8cf5b0">Xanh lá:</b> Đi · <b style="color:#ff9488">Đỏ 🎯/⚔️:</b> Bắn/Ăn ·
                <b style="color:#ffcb6b">⛵🎯:</b> Bắn từ thuyền · <b style="color:#7cecff">⛵Lên / ⚡⚓Đổ:</b> Chở quân &amp; Đổ bộ!
              </p>
            </template>
          </article>

          <!-- CHÚ THÍCH ĐỊA HÌNH GỌN -->
          <article class="sb-card terrain-mini-legend">
            <span>🌊 Sông To 2 làn</span>
            <span>⚓ Biển Đông / Bến</span>
            <span>🌉 Cầu đá</span>
            <span>🏔️ Đồi / Đảo (+1 tầm)</span>
            <span>🌲 Rừng (+35% phục kích)</span>
            <span>⛰️ Núi (chặn kỵ/tầm)</span>
          </article>

          <article class="sb-card log-card">
            <h4>📜 Kỳ Phổ ({{ moveLogs.length }})</h4>
            <div class="log-list">
              <p v-for="item in moveLogs.slice(0, 20)" :key="item.id" :data-side="item.side">{{ item.text }}</p>
            </div>
          </article>
        </aside>
      </div>

      <!-- CẨM NANG LUẬT CHƠI NGAY TRONG FULLSCREEN -->
      <div v-if="showGuide" class="modal-backdrop" @click.self="showGuide = false">
        <section class="guide-modal panel">
          <header>
            <div><span class="eyebrow">Kỳ Phổ Tam Quốc Địa Kỳ (14×12)</span><h2>Luật Chơi · Lâu Thuyền · Phục Kích · Thăng Cấp Lv.1→10</h2></div>
            <button class="icon-close" @click="showGuide = false"><X :size="20" /></button>
          </header>
          <div class="guide-tabs">
            <button :class="{ active: guideTab === 'RULES' }" @click="guideTab = 'RULES'">📜 Luật &amp; Thăng Cấp</button>
            <button :class="{ active: guideTab === 'PIECES' }" @click="guideTab = 'PIECES'">⚔️ 16 Loại Quân &amp; Thuyền</button>
            <button :class="{ active: guideTab === 'TERRAINS' }" @click="guideTab = 'TERRAINS'">🗺️ 10 Địa Hình</button>
            <button :class="{ active: guideTab === 'TACTICS' }" @click="guideTab = 'TACTICS'">🔥 5 Thế Cờ Mẫu</button>
          </div>
          <div v-if="guideTab === 'RULES'" class="guide-section">
            <ul>
              <li><b>1. Khởi Đầu Công Bằng Cấp 1 — Thăng Cấp Thực Chiến (Lv.1 → Lv.10):</b> Mọi quân cờ khởi đầu ở <b>Cấp 1</b>. Đánh trúng địch (+45 XP), ăn quân (+100/125 XP), đổ bộ thành công (+35 XP), cứu thương (+40 XP). Mỗi 100 XP tự thăng 1 cấp (+8% HP/Công &amp; hồi máu). Quân có ⭐ <i>Chuyên môn vùng</i> nhận +25% XP &amp; +10% ST!</li>
              <li><b>2. Đại Giang 2 Làn &amp; Vịnh Biển Đông 3 Cột — Lâu Thuyền Tác Chiến:</b> Cho 🏹 Cung, 🎯 Nỏ, 🏇 Kỵ Xạ, 🪨 Pháo hoặc ♻️ Mưu Sĩ bước lên ⛵ Thủy Binh / 🚤 Thuyền Chở Quân → thuyền biến thành <b>Lâu Thuyền Phóng Tiễn</b> bắn thẳng từ nước vào bờ địch (+1 tầm, +20% ST)!</li>
              <li><b>3. Đổ Bộ Kỵ Binh Thần Tốc (⚡⚓Đổ):</b> 🐎 Kỵ Binh, Tiền Phong, Kỵ Xạ lên thuyền có thể nhảy thẳng <b>2 ô vào đất liền</b> khi đổ bộ và nhận <b>+25% đột kích</b> cho đòn đánh đầu tiên!</li>
              <li><b>4. Phục Kích Rừng · Gọng Kìm · Hỏa Công Thuyền:</b> Quân bộ/cung vào 🌲 Rừng kích hoạt <b>Phục Kích (+35% ST)</b>; 2 quân giáp công 1 địch nhận <b>Gọng Kìm (+25% ST)</b>; Cung/Pháo/Mưu Sĩ đánh thuyền địch nhận <b>Hỏa Công (+25% ST)</b>!</li>
              <li><b>5. Luật Cấm Đi Lặp &amp; Điều Kiện Thắng:</b> Cấm đi lặp cùng 1 cặp ô quá 2 lần liên tiếp. Thắng ngay khi hạ 👑 <b>Chủ Công</b> địch, chiếm 🏯 <b>Kinh Thành</b> địch (cột giữa hàng cuối) hoặc tận diệt.</li>
            </ul>
          </div>
          <div v-else-if="guideTab === 'PIECES'" class="cards-grid">
            <article v-for="(p, code) in CHESS_PIECES" :key="code" class="info-card">
              <header><span>{{ p.emoji }} <b>{{ p.name }}</b></span><small>{{ p.category === 'GENERAL' ? 'Tướng' : p.category === 'TRANSPORT' ? 'Thuyền vận tải' : 'Binh chủng' }}</small></header>
              <p>{{ p.rule }}</p>
              <small class="stat-line">HP Lv1: {{ p.baseHp }} · Công Lv1: {{ p.baseAtk }}</small>
            </article>
          </div>
          <div v-else-if="guideTab === 'TERRAINS'" class="cards-grid">
            <article v-for="(t, code) in CHESS_TERRAINS" :key="code" class="info-card" :style="{ borderLeft: `4px solid ${t.color}` }">
              <header><span>{{ t.icon }} <b>{{ t.name }}</b></span><small>Thủ {{ t.defBonus >= 0 ? `+${Math.round(t.defBonus * 100)}%` : `${Math.round(t.defBonus * 100)}%` }}</small></header>
              <p>{{ t.desc }}</p>
            </article>
          </div>
          <div v-else class="tactics-grid">
            <article v-for="t in CHESS_CLASSIC_TACTICS" :key="t.title" class="tactic-card">
              <h4>{{ t.icon }} {{ t.title }}</h4>
              <p>{{ t.desc }}</p>
            </article>
          </div>
        </section>
      </div>
    </section>

    <!-- MODAL LUẬT CHƠI KHI Ở LOBBY -->
    <div v-if="showGuide && stage === 'LOBBY'" class="modal-backdrop" @click.self="showGuide = false">
      <section class="guide-modal panel">
        <header>
          <div><span class="eyebrow">Kỳ Phổ Tam Quốc Địa Kỳ (14×12)</span><h2>Luật Chơi · Lâu Thuyền · Phục Kích · Thăng Cấp Lv.1→10</h2></div>
          <button class="icon-close" @click="showGuide = false"><X :size="20" /></button>
        </header>
        <div class="guide-tabs">
          <button :class="{ active: guideTab === 'RULES' }" @click="guideTab = 'RULES'">📜 Luật &amp; Thăng Cấp</button>
          <button :class="{ active: guideTab === 'PIECES' }" @click="guideTab = 'PIECES'">⚔️ 16 Loại Quân &amp; Thuyền</button>
          <button :class="{ active: guideTab === 'TERRAINS' }" @click="guideTab = 'TERRAINS'">🗺️ 10 Địa Hình</button>
          <button :class="{ active: guideTab === 'TACTICS' }" @click="guideTab = 'TACTICS'">🔥 5 Thế Cờ Mẫu</button>
        </div>
        <div v-if="guideTab === 'RULES'" class="guide-section">
          <ul>
            <li><b>1. Khởi Đầu Công Bằng Cấp 1 — Thăng Cấp Thực Chiến (Lv.1 → Lv.10):</b> Tất cả quân cờ đều xuất phát ở <b>Cấp 1</b>. Giao chiến (+45 XP), ăn quân (+100/125 XP), đổ bộ (+35 XP), hồi máu (+40 XP) giúp quân tự thăng cấp ngay trong trận!</li>
            <li><b>2. Sông To Biển Lớn &amp; Lâu Thuyền Phóng Tiễn:</b> Thuyền chở Cung/Nỏ/Kỵ Xạ/Pháo/Mưu Sĩ có thể <b>bắn thẳng từ sông/biển vào bờ địch (+1 tầm, +20% ST)</b>!</li>
            <li><b>3. Đổ Bộ Kỵ Binh Thần Tốc (⚡⚓Đổ):</b> Thuyền chở Kỵ Binh / Tiền Phong nhảy thẳng <b>2 ô vào đất liền</b> nhận +25% đột kích!</li>
            <li><b>4. Phục Kích Rừng (+35%) · Gọng Kìm (+25%) · Hỏa Công Thuyền (+25%):</b> Tận dụng địa hình, vây cánh và thủy chiến để lật kèo!</li>
            <li><b>5. Luật Cấm Đi Lặp &amp; Thắng Trận:</b> Cấm đi lặp cùng 1 cặp ô quá 2 lần liên tiếp. Hạ 👑 <b>Chủ Công</b> hoặc chiếm 🏯 <b>Kinh Thành</b> địch là thắng ngay!</li>
          </ul>
        </div>
        <div v-else-if="guideTab === 'PIECES'" class="cards-grid">
          <article v-for="(p, code) in CHESS_PIECES" :key="code" class="info-card">
            <header><span>{{ p.emoji }} <b>{{ p.name }}</b></span><small>{{ p.category === 'GENERAL' ? 'Tướng' : p.category === 'TRANSPORT' ? 'Thuyền' : 'Binh chủng' }}</small></header>
            <p>{{ p.rule }}</p>
            <small class="stat-line">HP Lv1: {{ p.baseHp }} · Công Lv1: {{ p.baseAtk }}</small>
          </article>
        </div>
        <div v-else-if="guideTab === 'TERRAINS'" class="cards-grid">
          <article v-for="(t, code) in CHESS_TERRAINS" :key="code" class="info-card" :style="{ borderLeft: `4px solid ${t.color}` }">
            <header><span>{{ t.icon }} <b>{{ t.name }}</b></span><small>Thủ {{ t.defBonus >= 0 ? `+${Math.round(t.defBonus * 100)}%` : `${Math.round(t.defBonus * 100)}%` }}</small></header>
            <p>{{ t.desc }}</p>
          </article>
        </div>
        <div v-else class="tactics-grid">
          <article v-for="t in CHESS_CLASSIC_TACTICS" :key="t.title" class="tactic-card">
            <h4>{{ t.icon }} {{ t.title }}</h4>
            <p>{{ t.desc }}</p>
          </article>
        </div>
      </section>
    </div>
  </div>
</template>

<style scoped>
.chess-page{display:grid;gap:14px}
.chess-hero{display:flex;justify-content:space-between;align-items:center;gap:18px;padding:20px 22px;border-top:3px solid #d9a74a;background:radial-gradient(circle at 86% 14%,#b87d2c28,transparent 38%),linear-gradient(145deg,#1d1711,#110e0a)}
.chess-hero h1{margin:4px 0 8px;color:#f7e4b8;font:800 clamp(22px,2.7vw,33px) "Segoe UI",Inter,system-ui,sans-serif}
.chess-hero p{margin:0;max-width:860px;color:#cfc2aa;line-height:1.52;font-size:.88rem}
.hero-btns{display:flex;gap:8px;flex-wrap:wrap}

.modal-backdrop{position:fixed;inset:0;z-index:200;background:#070604e0;display:grid;place-items:center;padding:16px}
.guide-modal{width:min(1040px,100%);max-height:92vh;overflow:auto;padding:22px;border:1px solid #b58f48;display:grid;gap:14px;background:#17130e}
.guide-modal>header{display:flex;justify-content:space-between;align-items:center}
.guide-modal h2{margin:2px 0 0;color:#f6e2b6;font:700 1.3rem "Segoe UI",Inter,system-ui,sans-serif}
.icon-close{border:1px solid #63533a;background:#241d15;color:#f5e1b8;border-radius:9px;padding:7px;cursor:pointer;display:grid}
.guide-tabs{display:flex;gap:7px;flex-wrap:wrap}
.guide-tabs button{padding:8px 13px;border-radius:9px;border:1px solid #594b34;background:#1a1510;color:#ded0b4;font-weight:700;font-size:.8rem;cursor:pointer}
.guide-tabs button.active{border-color:#ebbf57;background:#382810;color:#fff2bd}
.guide-section ul{margin:0;padding-left:20px;display:grid;gap:8px;color:#ded0b4;font-size:.84rem;line-height:1.55}
.cards-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(270px,1fr));gap:9px}
.info-card{padding:11px 12px;border-radius:10px;background:#16120e;border:1px solid #493d2b;display:grid;gap:5px}
.info-card>header{display:flex;justify-content:space-between;align-items:center;color:#f6e2b6;font-size:.84rem}
.info-card>header small{color:#a89a82;font-size:.7rem}
.info-card p{margin:0;color:#d6c8ad;font-size:.76rem;line-height:1.45}
.stat-line{color:#e8c77b;font-size:.7rem;font-weight:700}
.tactics-grid{display:grid;grid-template-columns:1fr 1fr;gap:10px}
.tactic-card{padding:14px;border-radius:11px;background:#17130e;border:1px solid #665336;display:grid;gap:6px}
.tactic-card h4{margin:0;color:#f5da90;font-size:.94rem}
.tactic-card p{margin:0;color:#d9ccb2;font-size:.82rem;line-height:1.5}

.lobby-grid{display:grid;grid-template-columns:1.15fr 1fr;gap:14px;align-items:start}
.setup-card,.army-card{padding:18px;display:grid;gap:13px}
.setup-card>header,.army-card>header{display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap}
.setup-card h2,.army-card h2{margin:2px 0 0;color:#f5e1b6;font:700 1.2rem "Segoe UI",Inter,system-ui,sans-serif}

.pair-row{display:grid;grid-template-columns:1fr auto 1fr;gap:10px;align-items:stretch}
.region-pick{display:grid;gap:5px;padding:11px;border-radius:11px;background:#18140f;border:1px solid #4c402e}
.region-pick.south{border-left:4px solid #d44d42}
.region-pick.north{border-left:4px solid #3c86d4}
.region-pick label{font-size:.76rem;font-weight:700;color:#f0dcb3}
.region-pick select{padding:7px 8px;border-radius:8px;background:#241d15;color:#f8e8c4;border:1px solid #63543a;font-size:.8rem}
.region-pick small{font-size:.72rem;color:#c9b898;line-height:1.35}
.weak-txt{color:#e09a8b !important}
.vs-badge{display:grid;place-items:center;font-size:1.4rem;color:#f0c458;font-weight:900}

.mode-row{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}
.mode-row button{display:grid;justify-items:center;gap:3px;padding:10px 6px;border-radius:10px;border:1px solid #594b34;background:#191510;color:#ded0b4;cursor:pointer}
.mode-row button.active{border-color:#ebbf57;background:#362710;color:#fff2bd}
.mode-row button small{color:#a89b84;font-size:.68rem}

.mini-terrain-box{display:grid;gap:7px;padding:10px;border-radius:11px;background:#14110d;border:1px solid #473c2a}
.mini-terrain-box>header{display:flex;justify-content:space-between;align-items:center;font-size:.76rem;color:#e8d6b3}
.mini-grid{display:grid;grid-template-columns:repeat(14,1fr);gap:2px}
.mini-grid span{aspect-ratio:1;display:grid;place-items:center;font-size:.6rem;border-radius:3px}
.start-btn{padding:13px;font-size:.96rem}

.roster-block{display:grid;gap:8px;padding:11px;border-radius:11px;background:#17130e;border:1px solid #473c2a}
.south-border{border-left:4px solid #d44d42}
.north-border{border-left:4px solid #3c86d4}
.roster-head{display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap;font-size:.82rem;color:#f5e2b8}
.spec-hint{font-size:.7rem;color:#ffe285;font-weight:700}
.unit-chips{display:flex;flex-wrap:wrap;gap:5px}
.u-chip{display:inline-flex;align-items:center;gap:4px;padding:4px 7px;border-radius:7px;background:#211b13;border:1px solid #4c402d;font-size:.73rem;color:#e6d8bc}
.u-chip.spec{border-color:#d4ab4e;background:#2e2310}
.u-chip.ship-chip{border-color:#3a89a8;background:#122a36}
.u-emo{font-size:.95rem;line-height:1}
.lvl-tag{color:#d8c49a;font-size:.68rem}
.spec-star{font-style:normal;font-size:.7rem}
.doctrine-legend{display:grid;gap:6px;padding-top:8px;border-top:1px solid #3f3526}
.doctrine-legend h4{margin:0;color:#ebd39b;font-size:.8rem}
.doc-list{display:grid;gap:5px;font-size:.74rem;color:#cfc1a6;line-height:1.42}
.doc-list b{color:#f5dda4}

/* === FULLSCREEN CHESS WAR ROOM 100% (14×12) === */
.chess-fullscreen{position:fixed;inset:0;z-index:99999;width:100vw;width:100dvw;height:100vh;height:100dvh;display:grid;grid-template-rows:46px minmax(0,1fr);background:#0c0a07;color:#f6e5c0;overflow:hidden;overscroll-behavior:none;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none;padding-top:env(safe-area-inset-top);padding-bottom:env(safe-area-inset-bottom);font-variant-numeric:tabular-nums;font-feature-settings:"tnum" 1}
.fs-topbar{display:flex;justify-content:space-between;align-items:center;gap:8px;padding:0 10px;background:linear-gradient(180deg,#1c160f,#120e09);border-bottom:1px solid #594930;white-space:nowrap;overflow-x:auto;scrollbar-width:none}
.fs-sides{display:flex;align-items:center;gap:8px;flex:1;min-width:0;overflow:hidden}
.fs-chip{display:inline-flex;align-items:center;gap:6px;height:30px;padding:0 10px;border-radius:8px;background:#1d1711;border:1px solid #4c402d;font-size:.75rem;flex-shrink:0}
.fs-chip.north{border-left:4px solid #3c86d4}
.fs-chip.south{border-right:4px solid #d44d42}
.fs-chip.active{border-color:#f2c75c;background:#352710;box-shadow:0 0 10px #f2c75c44}
.fs-chip b{color:#f8e6bd}
.fs-chip span{color:#c9b898;font-size:.72rem}
.fs-toast{flex:1;min-width:0;text-align:center;overflow:hidden;text-overflow:ellipsis;font-size:.79rem;color:#ffe69e}
.ai-plan-pill{display:inline-block;margin-right:6px;padding:1px 7px;border-radius:999px;background:#20384f;border:1px solid #6ec2ff;color:#b8e7ff;font-size:.68rem;font-weight:800;vertical-align:middle}
.win-banner{color:#ffe16e !important;font-size:.94rem}
.check-alert{padding:1px 6px;border-radius:5px;background:#9e241b;color:#fff2a8;font-size:.66rem;font-style:normal;font-weight:800;animation:pulse .75s infinite alternate}
@keyframes pulse{from{opacity:.7}to{opacity:1}}

.fs-actions{display:flex;align-items:center;gap:5px;flex-shrink:0}
.fs-btn{display:inline-flex;align-items:center;gap:4px;height:30px;padding:0 9px;border-radius:7px;border:1px solid #63533a;background:#241d15;color:#eddab4;font-size:.73rem;font-weight:700;cursor:pointer;white-space:nowrap}
.fs-btn:hover:not(:disabled){border-color:#ebbf57;color:#fff4cc}
.fs-btn:disabled{opacity:.4;cursor:default}
.fs-btn.danger{border-color:#8a443c;color:#f5a79e}
.fs-btn.gold{border-color:#e5bd53;background:#3a2b0e;color:#ffe999}

.fs-body{display:grid;grid-template-columns:minmax(0,1fr) 295px;gap:8px;padding:8px;min-height:0;overflow:hidden}
.fs-board-stage{display:grid;place-items:center;min-height:0;min-width:0;overflow:hidden}
.chessboard-grid{display:grid;grid-template-columns:repeat(14,minmax(0,1fr));grid-template-rows:repeat(12,minmax(0,1fr));gap:2px;width:min(100%,calc((100dvh - 60px) * 14 / 12));height:min(calc(100dvh - 60px),calc((100dvw - 320px) * 12 / 14));padding:5px;border-radius:10px;background:#1a140e;border:2px solid #967740;box-shadow:0 12px 32px #000c;touch-action:manipulation}

/* === ĐỒ HỌA ĐỊA HÌNH RÕ NÉT TỪNG LOẠI === */
.board-cell,.mini-grid span{position:relative;border-radius:5px;display:grid;place-items:center;cursor:pointer;user-select:none;overflow:hidden;touch-action:manipulation;-webkit-tap-highlight-color:transparent}
.board-cell{border:1px solid rgba(255,240,200,.14);transition:box-shadow .1s ease}

[data-terrain=DONG_BANG]{background:linear-gradient(145deg,#4f7339,#3c592a)}
[data-terrain=DOI]{background:radial-gradient(circle at 42% 38%,#b09958,#7c6937 72%,#5c4c26);box-shadow:inset 0 2px 5px rgba(255,244,190,.28)}
[data-terrain=NUI]{background:linear-gradient(155deg,#8d948d 0%,#545a56 48%,#2f3432 100%);border-color:rgba(210,220,215,.35) !important}
[data-terrain=SONG]{background:repeating-linear-gradient(-15deg,#1d5f78 0px,#1d5f78 8px,#267491 8px,#267491 14px);border-color:rgba(130,220,245,.34) !important}
[data-terrain=HO]{background:radial-gradient(circle at 50% 50%,#1f6e78,#144752);border-color:rgba(110,210,220,.28) !important}
[data-terrain=BIEN]{background:repeating-linear-gradient(12deg,#134670 0px,#134670 10px,#20669b 10px,#20669b 18px);border-color:rgba(150,225,255,.45) !important}
[data-terrain=RUNG]{background:radial-gradient(circle at 30% 30%,#386b35,#1e3d1e 65%,#142914)}
[data-terrain=SA_MAC]{background:repeating-linear-gradient(165deg,#b89752 0px,#b89752 9px,#9e7e3e 9px,#9e7e3e 16px)}
[data-terrain=CAU_DA]{background:repeating-linear-gradient(90deg,#9c825a 0px,#9c825a 6px,#6b5538 6px,#6b5538 9px);border:1.5px solid #e5c685 !important}
[data-terrain=THANH_TRI]{background:linear-gradient(180deg,#52463a 0%,#3a3026 55%,#2b221a 100%);border:2px solid #ffd96b !important;box-shadow:inset 0 4px 0 #8a7965,inset 0 -3px 0 #1f1812,inset 0 0 14px rgba(255,214,96,.38)}
[data-terrain=THANH_TRI]::before{content:'';position:absolute;top:0;left:4%;right:4%;height:5px;background:repeating-linear-gradient(90deg,#d9b86c 0,#d9b86c 6px,transparent 6px,transparent 11px);opacity:.9;pointer-events:none}
.board-cell.is-impact-atk::after{content:'';position:absolute;inset:-4px;z-index:8;pointer-events:none;background:radial-gradient(circle,rgba(255,244,170,.95) 0%,rgba(255,112,42,.75) 45%,transparent 75%);animation:ch-hit .44s ease-out forwards}
.board-cell.is-impact-atk .chess-token{animation:ch-shake .3s cubic-bezier(.36,.07,.19,.97)}
@keyframes ch-shake{0%,100%{transform:translate3d(0,0,0)}20%{transform:translate3d(-5px,3px,0)}45%{transform:translate3d(5px,-3px,0)}70%{transform:translate3d(-3px,-2px,0)}85%{transform:translate3d(2px,2px,0)}}
@keyframes ch-hit{0%{transform:scale(.45);opacity:1}60%{transform:scale(1.2);opacity:.9}100%{transform:scale(1.55);opacity:0}}
@keyframes ch-king-glow{0%,100%{box-shadow:0 0 12px #ffe46b88}50%{box-shadow:0 0 20px #ffe46bee}}
@keyframes ch-ship-bob{0%,100%{transform:translateY(0)}50%{transform:translateY(-2px)}}
@keyframes ch-fire-pulse{0%,100%{box-shadow:0 3px 10px rgba(255,115,36,.45)}50%{box-shadow:0 0 16px rgba(255,152,58,.9)}}

.board-cell:hover{box-shadow:inset 0 0 0 2px rgba(255,236,160,.65)}
.board-cell.border-line{border-bottom:2px dashed rgba(255,228,130,.6)}
.board-cell.is-last{box-shadow:inset 0 0 0 2.5px rgba(255,224,115,.8)}
.board-cell.is-move{box-shadow:inset 0 0 0 2.5px #6ef5a4}
.board-cell.is-attack{box-shadow:inset 0 0 0 3px #ff5e52;filter:brightness(1.12)}
.board-cell.is-naval-fire{box-shadow:inset 0 0 0 3px #ffb84d;filter:brightness(1.18)}
.board-cell.is-heal{box-shadow:inset 0 0 0 3px #6eeeff}
.board-cell.is-embark,.board-cell.is-disembark{box-shadow:inset 0 0 0 3px #4ef2ff;filter:brightness(1.16)}

.cell-terrain-ico{position:absolute;top:1px;left:2px;font-size:clamp(9px,.9vw,12px);opacity:.72;pointer-events:none;filter:drop-shadow(0 1px 1px #000a)}
.cell-terrain-lbl{position:absolute;bottom:1px;right:3px;font:700 clamp(7px,.6vw,9px) sans-serif;color:rgba(255,250,235,.82);text-shadow:0 1px 2px #000;pointer-events:none}

/* === LOGO QUÂN CỜ TO RÕ, NỔI BẬT === */
.chess-token{position:relative;width:93%;height:93%;border-radius:50%;display:grid;justify-items:center;align-content:center;border:2.4px solid #f5dca0;box-shadow:0 3px 8px rgba(0,0,0,.78);transition:transform .12s ease;z-index:2}
.chess-token.south{background:radial-gradient(circle at 35% 28%,#db5246,#731a15);border-color:#ffd08a}
.chess-token.north{background:radial-gradient(circle at 35% 28%,#3c88d6,#143a68);border-color:#9ed6ff}
.chess-token.is-king{border-width:3px;border-color:#ffe46b;animation:ch-king-glow 2.2s ease-in-out infinite}
.chess-token.is-ship{border-radius:14px;border-color:#7ce8ff;border-width:2.6px;animation:ch-ship-bob 2s ease-in-out infinite}
.chess-token[data-ptype=PHAO_THACH]{border-color:#ff9c42;animation:ch-fire-pulse 1.9s ease-in-out infinite}
.chess-token[data-ptype=HO_VE]{border-color:#78d2ff}
.chess-token[data-ptype=QUAN_Y]{border-color:#76f5b0}
.chess-token[data-ptype=KY_BINH]{border-color:#ffe085}
.chess-token.has-ambush{box-shadow:0 0 0 2px #6bf28f,0 3px 8px rgba(0,0,0,.8)}
.chess-token.has-blitz{box-shadow:0 0 0 2px #66ecff,0 3px 8px rgba(0,0,0,.8)}
.chess-token.selected{transform:scale(1.1);box-shadow:0 0 0 3px #ffe878,0 6px 14px #000;z-index:5}

.tok-lvl{position:absolute;top:-3px;right:-3px;min-width:20px;height:15px;padding:0 3px;border-radius:999px;background:#1a130b;border:1.2px solid #c9af6d;color:#f5df9c;font:800 .54rem sans-serif;display:grid;place-items:center;z-index:4}
.tok-lvl[data-hi=true]{background:#4a3308;border-color:#ffe46b;color:#fff08c;box-shadow:0 0 6px #ffd44d88}
.tok-pass{position:absolute;top:-4px;left:-4px;width:22px;height:22px;border-radius:50%;background:#0e384a;border:1.8px solid #7ef0ff;font-size:.82rem;display:grid;place-items:center;box-shadow:0 2px 5px #000b;z-index:4}
.tok-buff{position:absolute;top:-4px;left:-4px;width:19px;height:19px;border-radius:50%;font-size:.7rem;display:grid;place-items:center;z-index:4;box-shadow:0 1px 4px #000a}
.tok-buff.ambush{background:#184523;border:1.5px solid #75f597}
.tok-buff.blitz{background:#133d52;border:1.5px solid #72edff}
.tok-emo{font-size:clamp(18px,2.1vw,29px);line-height:1;filter:drop-shadow(0 2px 3px rgba(0,0,0,.8));margin-top:-1px}
.tok-lbl{padding:0 4px;border-radius:4px;background:rgba(12,9,6,.68);font:800 clamp(6.8px,.58vw,8.6px) sans-serif;color:#fff7e0;line-height:1.15;margin-top:-2px;letter-spacing:.2px}
.tok-hp{position:absolute;bottom:2px;left:14%;right:14%;height:3.5px;border-radius:3px;background:rgba(0,0,0,.78);overflow:hidden}
.tok-hp i{display:block;height:100%;background:linear-gradient(90deg,#7df5a2,#ffe066)}

.move-dot{width:14px;height:14px;border-radius:50%;background:rgba(128,255,176,.92);box-shadow:0 0 8px #5ef29b;pointer-events:none;z-index:4}
.act-badge{position:absolute;bottom:1px;right:1px;padding:1px 4px;border-radius:4px;font:800 .66rem sans-serif;z-index:5;pointer-events:none;text-shadow:0 1px 2px #000}
.act-badge.atk{background:rgba(165,24,18,.92);color:#fff}
.act-badge.naval-atk{background:rgba(176,104,12,.95);color:#fff7cf;border:1px solid #ffe078}
.act-badge.boat{background:rgba(12,92,118,.95);color:#c2f8ff;border:1px solid #7aefff;font-size:.58rem}
.act-badge.heal{background:rgba(18,108,114,.92);color:#fff}

.fs-sidebar{display:grid;grid-template-rows:auto auto minmax(0,1fr);gap:7px;min-height:0;overflow:hidden}
.sb-card{padding:10px 11px;border-radius:10px;background:#16120d;border:1px solid #493d2b;display:grid;gap:5px}
.forecast-card{border-color:#d46555;background:#261411}
.forecast-card h4{margin:0;color:#ffb4a8;font-size:.82rem}
.fc-vs{display:flex;justify-content:space-between;align-items:center;font-size:.76rem;color:#f6e4bc;font-weight:700}
.fc-dmg{margin:0;font-size:.76rem;color:#ead9b8}
.kill-txt{color:#ff7e70;font-weight:800}
.hurt-txt{color:#ffe08a;font-weight:700}
.fc-notes{display:flex;flex-wrap:wrap;gap:4px}
.fc-notes span{padding:2px 6px;border-radius:5px;background:#3b1e19;border:1px solid #9e4b3d;color:#ffd8a8;font-size:.66rem;font-weight:700}

.piece-card>header{display:flex;justify-content:space-between;align-items:center;color:#f7e4b8;font-size:.84rem}
.piece-card h4{margin:0;display:inline-flex;align-items:center;gap:5px;color:#f4dfa9;font-size:.8rem}
.lvl-pill{padding:1px 7px;border-radius:999px;background:#382911;border:1px solid #d9b050;color:#ffe694;font-size:.68rem;font-weight:700}
.p-stats{display:flex;flex-wrap:wrap;gap:8px;font-size:.73rem;color:#d6c8ad}
.xp-row{display:grid;gap:3px;font-size:.69rem;color:#e6d4a8}
.xp-bar{height:5px;border-radius:999px;background:#2b2216;overflow:hidden;border:1px solid #59472c}
.xp-bar i{display:block;height:100%;background:linear-gradient(90deg,#e0a93b,#fff08f)}
.buff-pills{display:flex;flex-wrap:wrap;gap:4px}
.bp{padding:2px 6px;border-radius:5px;font-size:.66rem;font-weight:700}
.bp.gold{background:#3a2c10;border:1px solid #d4aa48;color:#ffe694}
.bp.green{background:#193d22;border:1px solid #5bd97c;color:#b8ffc9}
.bp.cyan{background:#123647;border:1px solid #5ad4f0;color:#c2f4ff}
.pass-box{margin:0;padding:5px 7px;border-radius:7px;background:#132f3d;border:1px solid #48a7c7;color:#c7f4ff;font-size:.72rem;line-height:1.38}
.p-rule{margin:0;color:#ded0b4;font-size:.74rem;line-height:1.42}

.terrain-mini-legend{grid-template-columns:1fr 1fr;gap:4px;font-size:.69rem;color:#d8c9ac}
.log-card{grid-template-rows:auto minmax(0,1fr);min-height:0}
.log-card h4{margin:0;color:#f0d798;font-size:.8rem}
.log-list{display:grid;gap:4px;overflow:auto;align-content:start}
.log-list p{margin:0;padding:4px 7px;border-radius:6px;background:#1d1711;border-left:3px solid #6b5a3d;font-size:.71rem;color:#e4d5b5;line-height:1.35}
.log-list p[data-side=SOUTH]{border-left-color:#d44d42}
.log-list p[data-side=NORTH]{border-left-color:#3c86d4}
.log-list p[data-side=SYS]{border-left-color:#e5bd57;color:#ffe79c;font-weight:700}

@media(max-width:1100px){.lobby-grid,.tactics-grid{grid-template-columns:1fr}.pair-row{grid-template-columns:1fr}.vs-badge{display:none}.fs-body{grid-template-columns:1fr;padding:4px}.fs-sidebar{display:none}.chessboard-grid{width:min(98dvw,calc((100dvh - 60px) * 14 / 12));height:min(calc(100dvh - 60px),calc(98dvw * 12 / 14))}}
</style>
