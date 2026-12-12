<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import { Flag, Maximize2, Minimize2, X } from '@lucide/vue';
import { playArenaSfx } from '../data/arenaEngine.js';
import { useMultiplayerStore } from '../stores/multiplayer.store.js';
import { acquireFocusMode } from '../utils/activityManager.js';
import {
  CHESS_PIECES,
  CHESS_TERRAINS,
  applyChessAction,
  buildBalancedRosterSpec,
  calculateCombatPreview,
  chooseBestAiChessMove,
  createInitialChessPieces,
  generateUniqueBorderBoard,
  getLegalActions,
  isKingInCheck,
} from '../data/chessEngine.js';

const props = defineProps({
  room: { type: Object, required: true },
  mySide: { type: String, default: 'SOUTH' }, // 'SOUTH' | 'NORTH' | 'SPECTATOR'
  isHost: { type: Boolean, default: false },
  spectator: { type: Boolean, default: false },
  initialSnapshot: { type: Object, default: null },
  regionsByCode: { type: Object, required: true },
});

const emit = defineEmits(['match-end', 'match-recorded', 'exit']);

const mp = useMultiplayerStore();
const shellRef = ref(null);
const isFullscreen = ref(false);
const isPseudoFullscreen = ref(false);
const showSidePanel = ref(typeof window !== 'undefined' ? window.innerWidth > 900 : true);
const boardGrid = ref([]);
const pieces = ref([]);
const turnSide = ref('SOUTH');
const selectedId = ref(null);
const hoveredAction = ref(null);
const lastMove = ref(null);
const impactCell = ref(null); // { r, c, kind: 'ATTACK'|'MOVE', seq }
const boardShake = ref(false);
const toast = ref('');
const logs = ref([]);
const history = ref({ SOUTH: [], NORTH: [] });
const winner = ref(null);
const incomingDrawOffer = ref(null);
const outgoingDrawPending = ref(false);
let unsub = null;
let aiTimer = null;
let releaseFocus = null;

const southSlot = computed(() => props.room.slots[0]);
const northSlot = computed(() => props.room.slots[1]);
const isNorthAi = computed(() => northSlot.value?.kind === 'AI');
const isMyTurn = computed(() => !props.spectator && !winner.value && turnSide.value === props.mySide);
const hasHumanOpponent = computed(() => props.room.slots.filter((s) => s.kind === 'HUMAN').length >= 2);

const selectedPiece = computed(() => pieces.value.find((p) => p.id === selectedId.value && p.alive) || null);
const legalActions = computed(() => (
  selectedPiece.value && isMyTurn.value
    ? getLegalActions(selectedPiece.value, pieces.value, boardGrid.value, history.value[selectedPiece.value.side] || [])
    : []
));
const legalByCell = computed(() => {
  const m = new Map();
  for (const a of legalActions.value) m.set(`${a.toRow},${a.toCol}`, a);
  return m;
});

const forecast = computed(() => {
  if (!selectedPiece.value || !hoveredAction.value || hoveredAction.value.kind !== 'ATTACK') return null;
  const target = pieces.value.find((p) => p.id === hoveredAction.value.targetId && p.alive);
  if (!target) return null;
  return calculateCombatPreview({
    attacker: selectedPiece.value,
    defender: target,
    grid: boardGrid.value,
    pieces: pieces.value,
    moveSteps: hoveredAction.value.steps || 1,
    viaPassenger: Boolean(hoveredAction.value.viaPassenger),
  });
});

const southInCheck = computed(() => !winner.value && isKingInCheck('SOUTH', pieces.value, boardGrid.value));
const northInCheck = computed(() => !winner.value && isKingInCheck('NORTH', pieces.value, boardGrid.value));

function broadcastChessState(useBeacon = false) {
  if (!props.isHost || props.spectator) return;
  const snapshot = {
    pieces: pieces.value,
    turnSide: turnSide.value,
    lastMove: lastMove.value,
    logs: logs.value.slice(0, 20),
    winner: winner.value,
  };
  mp.cacheSnapshot(props.room.id, 'CHESS', snapshot);
  mp.sendPacket('MP_CHESS_STATE', { roomId: props.room.id, snapshot });
  if (useBeacon) mp.persistSnapshotBeacon(props.room.id, 'CHESS', snapshot);
}

function applyChessSnapshot(snap) {
  if (!snap) return;
  if (Array.isArray(snap.pieces)) pieces.value = snap.pieces;
  if (snap.turnSide) turnSide.value = snap.turnSide;
  if (snap.lastMove !== undefined) lastMove.value = snap.lastMove;
  if (Array.isArray(snap.logs)) logs.value = snap.logs;
  if (snap.winner) winner.value = snap.winner;
}

function initBoard() {
  const sCode = southSlot.value?.regionCode || 'KINH_CHAU';
  const nCode = northSlot.value?.regionCode || 'TU_LE';
  const gen = generateUniqueBorderBoard(nCode, sCode);
  boardGrid.value = gen.grid;
  pieces.value = createInitialChessPieces({
    sideA: 'NORTH',
    sideB: 'SOUTH',
    rosterA: buildBalancedRosterSpec(nCode),
    rosterB: buildBalancedRosterSpec(sCode),
    generalsA: props.regionsByCode[nCode]?.generals || [],
    generalsB: props.regionsByCode[sCode]?.generals || [],
  });
  turnSide.value = 'SOUTH';
  toast.value = `⚔️ Online 14×12: ${southSlot.value?.displayName} (${southSlot.value?.regionName}) vs ${northSlot.value?.displayName} (${northSlot.value?.regionName})!`;
  logs.value = [{ id: 0, side: 'SYS', text: toast.value }];
  const initSnap = props.initialSnapshot?.kind === 'CHESS'
    ? props.initialSnapshot
    : mp.getCachedSnapshot(props.room.id);
  if (initSnap?.kind === 'CHESS' && initSnap.data) {
    applyChessSnapshot(initSnap.data);
  }
  playArenaSfx('drum', false);
  if (props.isHost && !props.spectator && logs.value.length > 1) broadcastChessState();
}

function concludeMatch(result) {
  if (winner.value && winner.value !== 'PENDING') return;
  winner.value = result.winnerSide || 'DRAW';
  incomingDrawOffer.value = null;
  outgoingDrawPending.value = false;
  toast.value = result.winnerSide === 'DRAW'
    ? '🤝 HAI BÊN ĐỒNG Ý HÒA — CHIA ĐÔI LÃNH THỔ 50/50!'
    : `👑 ${result.winnerName} CHIẾN THẮNG!`;
  playArenaSfx('capture', false);
  emit('match-recorded', result);
  if (props.isHost && !props.spectator) {
    mp.sendPacket('MP_MATCH_END', { roomId: props.room.id, result });
  }
  setTimeout(() => emit('match-end', result), 1600);
}

function applyMoveLocal(pieceId, action, fromRemote = false) {
  const actor = pieces.value.find((p) => p.id === pieceId && p.alive);
  if (!actor || winner.value) return;
  const fromR = actor.row;
  const fromC = actor.col;
  const actorSide = actor.side;

  const h = history.value[actorSide] || [];
  h.push({ pieceId, kind: action.kind, fromR, fromC, toR: action.toRow, toC: action.toCol });
  if (h.length > 10) h.shift();
  history.value[actorSide] = h;

  const res = applyChessAction(pieces.value, boardGrid.value, pieceId, action);
  pieces.value = res.pieces;
  lastMove.value = { fromR, fromC, toR: action.toRow, toC: action.toCol };
  impactCell.value = { r: action.toRow, c: action.toCol, kind: action.kind, seq: Date.now() };
  if (action.kind === 'ATTACK') {
    boardShake.value = false;
    window.requestAnimationFrame(() => { boardShake.value = true; });
    window.setTimeout(() => { boardShake.value = false; }, 320);
  }
  window.setTimeout(() => {
    if (impactCell.value && impactCell.value.r === action.toRow && impactCell.value.c === action.toCol) impactCell.value = null;
  }, 460);
  toast.value = res.log;
  selectedId.value = null;
  hoveredAction.value = null;
  logs.value.unshift({ id: `${Date.now()}-${Math.random()}`, side: actorSide, text: res.log });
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

  if (!fromRemote && !props.spectator) {
    mp.sendPacket('MP_CHESS_MOVE', { roomId: props.room.id, pieceId, action });
  }

  if (res.winner) {
    const winSlot = res.winner === 'SOUTH' ? southSlot.value : northSlot.value;
    concludeMatch({
      winnerSide: res.winner,
      winnerName: `${winSlot?.displayName} (${winSlot?.regionName})`,
      surrendered: false,
    });
    return;
  }

  turnSide.value = turnSide.value === 'SOUTH' ? 'NORTH' : 'SOUTH';
  if (props.isHost && !props.spectator) broadcastChessState();

  if (props.isHost && !props.spectator && isNorthAi.value && turnSide.value === 'NORTH') {
    clearTimeout(aiTimer);
    aiTimer = window.setTimeout(() => {
      const mv = chooseBestAiChessMove('NORTH', pieces.value, boardGrid.value, history.value.NORTH || []);
      if (mv) applyMoveLocal(mv.pieceId, mv.action, false);
    }, 1300);
  }
}

function onCellClick(r, c) {
  if (!isMyTurn.value || props.spectator) return;
  const act = legalByCell.value.get(`${r},${c}`);
  if (act && selectedPiece.value) {
    applyMoveLocal(selectedPiece.value.id, act, false);
    return;
  }
  const clicked = pieces.value.find((p) => p.alive && p.row === r && p.col === c);
  if (clicked && clicked.side === props.mySide) {
    selectedId.value = selectedId.value === clicked.id ? null : clicked.id;
    hoveredAction.value = null;
  } else {
    selectedId.value = null;
    hoveredAction.value = null;
  }
}

function offerDraw() {
  if (winner.value || props.spectator) return;
  if (hasHumanOpponent.value) {
    if (outgoingDrawPending.value) return;
    if (!window.confirm('Gửi đề nghị HÒA chia đôi lãnh thổ (50/50) tới đối thủ? Chỉ khi đối thủ đồng ý mới hòa!')) return;
    outgoingDrawPending.value = true;
    mp.sendPacket('MP_DRAW_OFFER', { roomId: props.room.id, fromSide: props.mySide });
    toast.value = '⏳ Đã gửi đề nghị Hòa — đang chờ đối thủ đồng ý...';
    return;
  }
  if (!window.confirm('Kết thúc ván cờ với tỷ số HÒA (chia đôi 50/50 trên Bản đồ Mùa)?')) return;
  concludeMatch({ winnerSide: 'DRAW', winnerName: 'Hòa · Chia đôi lãnh thổ' });
}

function respondDraw(accepted) {
  if (!incomingDrawOffer.value || props.spectator) return;
  incomingDrawOffer.value = null;
  mp.sendPacket('MP_DRAW_RESPONSE', { roomId: props.room.id, accepted: Boolean(accepted) });
  if (accepted) {
    concludeMatch({ winnerSide: 'DRAW', winnerName: 'Hòa · Chia đôi lãnh thổ' });
  } else {
    toast.value = '⚔️ Đã từ chối Hòa — tiếp tục giao chiến!';
  }
}

function surrender() {
  if (winner.value || props.spectator) return;
  if (!window.confirm('Bạn muốn đầu hàng ván cờ Online này? (Bản đồ Mùa Giải sẽ chia đất 50/50 bảo toàn quân)')) return;
  const winSide = props.mySide === 'SOUTH' ? 'NORTH' : 'SOUTH';
  const winSlot = winSide === 'SOUTH' ? southSlot.value : northSlot.value;
  const result = { winnerSide: winSide, winnerName: `${winSlot?.displayName} (${winSlot?.regionName})`, surrendered: true, reason: 'SURRENDER' };
  mp.sendPacket('MP_MATCH_END', { roomId: props.room.id, result });
  concludeMatch(result);
}

function pieceOn(r, c) {
  return pieces.value.find((p) => p.alive && p.row === r && p.col === c) || null;
}

async function toggleFull() {
  const el = shellRef.value;
  try {
    if (!document.fullscreenElement && !document.webkitFullscreenElement) {
      if (el?.requestFullscreen) { await el.requestFullscreen(); isFullscreen.value = true; return; }
      if (el?.webkitRequestFullscreen) { el.webkitRequestFullscreen(); isFullscreen.value = true; return; }
      isPseudoFullscreen.value = !isPseudoFullscreen.value;
    } else {
      if (document.exitFullscreen) await document.exitFullscreen();
      else if (document.webkitExitFullscreen) document.webkitExitFullscreen();
      isFullscreen.value = false;
      isPseudoFullscreen.value = false;
    }
  } catch {
    isPseudoFullscreen.value = !isPseudoFullscreen.value;
  }
}

onMounted(() => {
  releaseFocus = acquireFocusMode('CHESS_ONLINE');
  initBoard();
  mp.sendPacket('MP_SYNC_REQUEST', { roomId: props.room.id });
  unsub = mp.onPacket(({ type, payload }) => {
    if (payload?.roomId !== props.room.id) return;
    if (type === 'MP_SYNC_REQUEST' && props.isHost && !props.spectator) {
      if (logs.value.length > 1) broadcastChessState();
    } else if (type === 'MP_CHESS_STATE' && payload.snapshot && (props.spectator || !props.isHost)) {
      applyChessSnapshot(payload.snapshot);
    } else if (type === 'MP_RESUME_SNAPSHOT' && payload.snapshot?.kind === 'CHESS' && payload.snapshot.data) {
      if (!props.isHost || (payload.snapshot.data.logs?.length || 0) > logs.value.length) {
        applyChessSnapshot(payload.snapshot.data);
      }
    } else if (type === 'MP_CHESS_MOVE' && payload.pieceId && payload.action) {
      applyMoveLocal(payload.pieceId, payload.action, true);
    } else if (type === 'MP_DRAW_OFFER' && !props.spectator) {
      incomingDrawOffer.value = { fromName: payload.fromName || 'Đối thủ' };
      playArenaSfx('drum', false);
    } else if (type === 'MP_DRAW_RESPONSE' && !props.spectator) {
      outgoingDrawPending.value = false;
      if (payload.accepted) {
        concludeMatch({ winnerSide: 'DRAW', winnerName: 'Hòa · Chia đôi lãnh thổ' });
      } else {
        toast.value = `❌ ${payload.fromName || 'Đối thủ'} từ chối Hòa — tiếp tục giao chiến!`;
      }
    } else if (type === 'MP_MATCH_END' && payload.result) {
      winner.value = payload.result.winnerSide || 'DRAW';
      toast.value = payload.result.winnerSide === 'DRAW' ? '🤝 HAI BÊN HÒA NHAU!' : `👑 ${payload.result.winnerName} CHIẾN THẮNG!`;
      emit('match-recorded', payload.result);
      setTimeout(() => emit('match-end', payload.result), 1200);
    }
  });
});

onBeforeUnmount(() => {
  if (props.isHost && !props.spectator && !winner.value && logs.value.length > 1) {
    broadcastChessState(true);
  }
  clearTimeout(aiTimer);
  if (unsub) unsub();
  if (releaseFocus) releaseFocus();
});
</script>

<template>
  <Teleport to="body">
  <section ref="shellRef" class="online-chess-shell" :class="{ 'pseudo-fs': isPseudoFullscreen }" role="dialog" aria-modal="true">
    <header class="oc-topbar">
      <div class="oc-side north" :class="{ active: turnSide === 'NORTH' && !winner }">
        <b>🔵 {{ northSlot?.displayName }} · {{ northSlot?.regionName }}</b>
        <em v-if="northInCheck" class="chk">⚠️ CHIẾU</em>
      </div>
      <div class="oc-mid">
        <span v-if="spectator" class="spec-badge">👁️ KHÁN GIẢ</span>
        <span v-else class="ping-dot">🟢 ONLINE {{ mp.pingMs ? `${mp.pingMs}ms` : '' }}</span>
        <strong>{{ winner ? toast : (spectator ? `Lượt: ${turnSide === 'SOUTH' ? '🔴 Nam' : '🔵 Bắc'}` : (isMyTurn ? '✨ TỚI LƯỢT BẠN ĐI!' : '⏳ Chờ đối thủ...')) }}</strong>
      </div>
      <div class="oc-side south" :class="{ active: turnSide === 'SOUTH' && !winner }">
        <em v-if="southInCheck" class="chk">⚠️ CHIẾU</em>
        <b>🔴 {{ southSlot?.displayName }} · {{ southSlot?.regionName }}</b>
      </div>
      <div class="oc-btns">
        <button @click="showSidePanel = !showSidePanel" title="Ẩn/Hiện bảng thông tin & kỳ phổ">📜</button>
        <button @click="toggleFull"><component :is="(isFullscreen || isPseudoFullscreen) ? Minimize2 : Maximize2" :size="14" /></button>
        <button v-if="!winner && !spectator" :disabled="outgoingDrawPending" @click="offerDraw">{{ outgoingDrawPending ? '⏳ Chờ hòa' : '🤝 Hòa' }}</button>
        <button v-if="!winner && !spectator" class="danger" @click="surrender"><Flag :size="13" /> Hàng</button>
        <button @click="emit('exit')">Về phòng</button>
      </div>
    </header>

    <div v-if="incomingDrawOffer && !spectator" class="draw-bar">
      <span>🤝 <b>{{ incomingDrawOffer.fromName }}</b> đề nghị HÒA chia đôi lãnh thổ (50/50)!</span>
      <div>
        <button class="ok" @click="respondDraw(true)">✅ Đồng ý Hòa</button>
        <button class="no" @click="respondDraw(false)">❌ Từ chối</button>
      </div>
    </div>

    <div class="oc-body" :class="{ 'board-only': !showSidePanel }">
      <div class="oc-board-wrap">
        <div class="oc-grid">
          <template v-for="(row, rIdx) in boardGrid" :key="rIdx">
            <div
              v-for="(tc, cIdx) in row"
              :key="`${rIdx}-${cIdx}`"
              class="oc-cell"
              :data-terrain="tc"
              :class="{
                'is-move': legalByCell.get(`${rIdx},${cIdx}`)?.kind === 'MOVE',
                'is-attack': legalByCell.get(`${rIdx},${cIdx}`)?.kind === 'ATTACK',
                'is-boat': ['EMBARK', 'DISEMBARK'].includes(legalByCell.get(`${rIdx},${cIdx}`)?.kind),
                'is-last': lastMove && ((lastMove.fromR === rIdx && lastMove.fromC === cIdx) || (lastMove.toR === rIdx && lastMove.toC === cIdx)),
                'is-impact-atk': impactCell && impactCell.kind === 'ATTACK' && impactCell.r === rIdx && impactCell.c === cIdx,
              }"
              @click="onCellClick(rIdx, cIdx)"
              @mouseenter="hoveredAction = legalByCell.get(`${rIdx},${cIdx}`) || null"
              @mouseleave="hoveredAction = null"
            >
              <span class="ico">{{ CHESS_TERRAINS[tc]?.icon }}</span>
              <div
                v-if="pieceOn(rIdx, cIdx)"
                class="tok"
                :data-ptype="pieceOn(rIdx, cIdx).type"
                :class="[pieceOn(rIdx, cIdx).side.toLowerCase(), { selected: selectedId === pieceOn(rIdx, cIdx).id, king: pieceOn(rIdx, cIdx).type === 'CHU_CONG', ship: ['THUY_BINH', 'THUYEN_CHO'].includes(pieceOn(rIdx, cIdx).type) }]"
              >
                <span class="lv">Lv{{ pieceOn(rIdx, cIdx).level }}</span>
                <span v-if="pieceOn(rIdx, cIdx).passenger" class="pass">{{ pieceOn(rIdx, cIdx).passenger.emoji }}</span>
                <span class="emo">{{ pieceOn(rIdx, cIdx).emoji }}</span>
                <span class="lbl">{{ pieceOn(rIdx, cIdx).short }}</span>
                <span class="hp"><i :style="{ width: `${Math.max(5, Math.round((pieceOn(rIdx, cIdx).hp / pieceOn(rIdx, cIdx).maxHp) * 100))}%` }" /></span>
              </div>
              <span v-if="legalByCell.get(`${rIdx},${cIdx}`)?.kind === 'MOVE'" class="dot" />
              <span v-else-if="legalByCell.get(`${rIdx},${cIdx}`)?.kind === 'ATTACK'" class="bdg atk">{{ legalByCell.get(`${rIdx},${cIdx}`)?.viaPassenger ? '⛵🎯' : '⚔️' }}</span>
              <span v-else-if="legalByCell.get(`${rIdx},${cIdx}`)?.kind === 'EMBARK'" class="bdg boat">⛵Lên</span>
              <span v-else-if="legalByCell.get(`${rIdx},${cIdx}`)?.kind === 'DISEMBARK'" class="bdg boat">⚓Đổ</span>
            </div>
          </template>
        </div>
      </div>

      <aside v-if="showSidePanel" class="oc-sidepanel">
        <article class="card">
          <div class="card-head-row">
            <h4>{{ spectator ? '👁️ Khán giả (Chỉ xem)' : `Phe: ${mySide === 'SOUTH' ? '🔴 Nam' : '🔵 Bắc'}` }}</h4>
            <button class="oc-close-x" aria-label="Đóng bảng thông tin" @click="showSidePanel = false"><X :size="15" /></button>
          </div>
          <p class="sub">{{ toast }}</p>
          <div v-if="forecast" class="fc">
            <b>Dự báo: -{{ forecast.damage }} HP</b> · {{ forecast.killsDefender ? '💀 ĂN QUÂN NGAY!' : `Còn ${forecast.remainingHp} HP` }}
          </div>
          <div v-if="selectedPiece" class="sel">
            <b>{{ selectedPiece.emoji }} {{ selectedPiece.name }} (Lv{{ selectedPiece.level }})</b>
            <small>HP {{ selectedPiece.hp }}/{{ selectedPiece.maxHp }} · Công {{ selectedPiece.atk }} · XP {{ selectedPiece.xp || 0 }}/100</small>
            <p>{{ CHESS_PIECES[selectedPiece.type]?.rule }}</p>
          </div>
        </article>
        <article class="card logs">
          <h4>📜 Kỳ Phổ Online</h4>
          <div class="log-items">
            <p v-for="l in logs.slice(0, 18)" :key="l.id" :data-side="l.side">{{ l.text }}</p>
          </div>
        </article>
      </aside>
    </div>
  </section>
  </Teleport>
</template>

<style scoped>
.online-chess-shell{position:fixed;inset:0;z-index:99999;width:100vw;width:100dvw;height:100vh;height:100dvh;display:grid;grid-template-rows:auto minmax(0,1fr);background:#0c0a07;color:#f6e5c0;overflow:hidden;overscroll-behavior:none;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none;padding-top:env(safe-area-inset-top);padding-bottom:env(safe-area-inset-bottom)}
.online-chess-shell.pseudo-fs{z-index:99999;width:100dvw;height:100dvh}
.oc-topbar{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:nowrap;height:44px;padding:0 8px;background:linear-gradient(180deg,#1c160f,#120e09);border-bottom:1px solid #594930;overflow-x:auto;scrollbar-width:none;font-variant-numeric:tabular-nums;font-feature-settings:"tnum" 1}
.oc-topbar::-webkit-scrollbar{display:none}
.oc-side{display:inline-flex;align-items:center;gap:6px;height:32px;padding:0 10px;border-radius:8px;background:#1d1711;border:1px solid #4c402d;font-size:.76rem;white-space:nowrap;flex-shrink:0}
.oc-side.north{border-left:4px solid #3c86d4}
.oc-side.south{border-right:4px solid #d44d42}
.oc-side.active{border-color:#f2c75c;background:#352710;box-shadow:0 0 12px rgba(242,199,92,.25)}
.chk{padding:1px 6px;border-radius:5px;background:#9e241b;color:#fff2a8;font-style:normal;font-size:.66rem;font-weight:800}
.oc-mid{display:flex;align-items:center;gap:8px;font-size:.82rem;color:#ffe69e;white-space:nowrap;flex-shrink:0}
.oc-mid strong{min-width:150px;text-align:center;overflow:hidden;text-overflow:ellipsis;max-width:240px}
.ping-dot{display:inline-flex;align-items:center;justify-content:center;min-width:100px;padding:2px 7px;border-radius:999px;background:#13301f;border:1px solid #4cc47c;color:#9df5bd;font-size:.68rem;font-weight:800;font-variant-numeric:tabular-nums}
.spec-badge{padding:2px 8px;border-radius:999px;background:#1a2d45;border:1px solid #6bb6f5;color:#cfeaff;font-size:.7rem;font-weight:800}
.oc-btns{display:flex;gap:5px;flex-wrap:nowrap;flex-shrink:0}
.oc-btns button{display:inline-flex;align-items:center;gap:4px;height:32px;padding:0 9px;border-radius:7px;border:1px solid #63533a;background:#241d15;color:#eddab4;font-size:.74rem;font-weight:700;cursor:pointer;touch-action:manipulation}
.oc-btns button.danger{border-color:#8a443c;color:#f5a79e}
.draw-bar{display:flex;align-items:center;justify-content:center;gap:10px;flex-wrap:wrap;padding:8px 12px;background:#2b200e;border-bottom:2px solid #f0c254;color:#fff1b8;font-size:.84rem}
.draw-bar button{padding:5px 11px;border-radius:7px;font-weight:800;cursor:pointer;margin-left:5px}
.draw-bar .ok{background:#1d4a2b;border:1px solid #59d988;color:#c7ffda}
.draw-bar .no{background:#4f1c18;border:1px solid #e06b60;color:#ffd0ca}
.oc-body{position:relative;display:grid;grid-template-columns:minmax(0,1fr) 280px;gap:8px;padding:6px;min-height:0;overflow:hidden}
.oc-body.board-only{grid-template-columns:minmax(0,1fr)}
.oc-board-wrap{display:grid;place-items:center;min-height:0;min-width:0;overflow:auto;-webkit-overflow-scrolling:touch}
.oc-grid{display:grid;grid-template-columns:repeat(14,minmax(0,1fr));grid-template-rows:repeat(12,minmax(0,1fr));gap:2px;width:min(100%,calc((100dvh - 64px) * 14 / 12));height:min(calc(100dvh - 64px),calc((100dvw - 24px) * 12 / 14));min-width:320px;min-height:275px;padding:4px;border-radius:10px;background:#1a140e;border:2px solid #967740;touch-action:manipulation}
.oc-cell{position:relative;border-radius:4px;display:grid;place-items:center;cursor:pointer;border:1px solid rgba(255,240,200,.14);overflow:hidden;touch-action:manipulation}
.card-head-row{display:flex;align-items:center;justify-content:space-between;gap:6px}
.oc-close-x{display:inline-grid;place-items:center;width:28px;height:28px;border-radius:7px;border:1px solid #8a6e3f;background:#2b2115;color:#ffe9b5;cursor:pointer;touch-action:manipulation}
[data-terrain=DONG_BANG]{background:linear-gradient(145deg,#4f7339,#3c592a)}
[data-terrain=DOI]{background:radial-gradient(circle,#b09958,#6b5a2e)}
[data-terrain=NUI]{background:linear-gradient(155deg,#8d948d,#393f3c)}
[data-terrain=SONG]{background:repeating-linear-gradient(-15deg,#1d5f78 0,#1d5f78 8px,#267491 8px,#267491 14px)}
[data-terrain=HO]{background:#185561}
[data-terrain=BIEN]{background:repeating-linear-gradient(12deg,#134670 0,#134670 10px,#20669b 10px,#20669b 18px)}
[data-terrain=RUNG]{background:radial-gradient(circle,#386b35,#162e16)}
[data-terrain=SA_MAC]{background:#a68746}
[data-terrain=CAU_DA]{background:repeating-linear-gradient(90deg,#9c825a 0,#9c825a 6px,#6b5538 6px,#6b5538 9px);border-color:#e5c685 !important}
[data-terrain=THANH_TRI]{background:linear-gradient(180deg,#52463a 0%,#3a3026 55%,#2b221a 100%);border:2px solid #ffd96b !important;box-shadow:inset 0 4px 0 #8a7965,inset 0 -3px 0 #1f1812,inset 0 0 14px rgba(255,214,96,.35)}
[data-terrain=THANH_TRI]::before{content:'';position:absolute;top:0;left:4%;right:4%;height:5px;background:repeating-linear-gradient(90deg,#d9b86c 0,#d9b86c 6px,transparent 6px,transparent 11px);opacity:.9;pointer-events:none}
.oc-cell.is-move{box-shadow:inset 0 0 0 2.5px #6ef5a4}
.oc-cell.is-attack{box-shadow:inset 0 0 0 3px #ff5e52}
.oc-cell.is-boat{box-shadow:inset 0 0 0 3px #4ef2ff}
.oc-cell.is-last{box-shadow:inset 0 0 0 2.5px #ffe073}
.oc-cell.is-impact-atk::after{content:'';position:absolute;inset:-4px;z-index:8;pointer-events:none;background:radial-gradient(circle,rgba(255,244,170,.95) 0%,rgba(255,112,42,.75) 45%,transparent 75%);animation:chess-hit .44s ease-out forwards}
.oc-cell.is-impact-atk .tok{animation:chess-shake .3s cubic-bezier(.36,.07,.19,.97)}
@keyframes chess-shake{0%,100%{transform:translate3d(0,0,0)}20%{transform:translate3d(-5px,3px,0)}45%{transform:translate3d(5px,-3px,0)}70%{transform:translate3d(-3px,-2px,0)}85%{transform:translate3d(2px,2px,0)}}
@keyframes chess-hit{0%{transform:scale(.45);opacity:1}60%{transform:scale(1.2);opacity:.9}100%{transform:scale(1.55);opacity:0}}
@keyframes tok-king-glow{0%,100%{box-shadow:0 4px 12px rgba(255,214,74,.45),inset 0 2px 5px rgba(255,250,210,.55)}50%{box-shadow:0 0 18px rgba(255,226,105,.88),inset 0 2px 6px rgba(255,255,230,.8)}}
@keyframes tok-ship-bob{0%,100%{transform:translateY(0)}50%{transform:translateY(-2px)}}
@keyframes tok-fire-pulse{0%,100%{box-shadow:0 3px 10px rgba(255,115,36,.45)}50%{box-shadow:0 0 16px rgba(255,152,58,.9)}}
.ico{position:absolute;top:1px;left:2px;font-size:clamp(8px,.85vw,12px);opacity:.7;pointer-events:none}
.tok{position:relative;width:93%;height:93%;border-radius:50%;display:grid;justify-items:center;align-content:center;border:2.4px solid #f5dca0;z-index:2;box-shadow:0 4px 8px rgba(0,0,0,.65),inset 0 2px 4px rgba(255,245,205,.32),inset 0 -3px 6px rgba(0,0,0,.45);transition:transform .14s ease,box-shadow .14s ease}
.tok.south{background:radial-gradient(circle at 32% 24%,#eb6152,#6b1510 78%,#3b0907);border-color:#ffd08a}
.tok.north{background:radial-gradient(circle at 32% 24%,#4b99eb,#143a68 78%,#0a1e38);border-color:#9ed6ff}
.tok.king{border-width:3px;border-color:#ffe46b;animation:tok-king-glow 2.2s ease-in-out infinite}
.tok.ship{border-radius:12px;border-color:#7ce8ff;animation:tok-ship-bob 2s ease-in-out infinite}
.tok[data-ptype=PHAO_THACH]{border-color:#ff9c42;animation:tok-fire-pulse 1.9s ease-in-out infinite}
.tok[data-ptype=HO_VE]{border-color:#78d2ff}
.tok[data-ptype=QUAN_Y]{border-color:#76f5b0}
.tok[data-ptype=KY_BINH]{border-color:#ffe085}
.tok.selected{transform:scale(1.1) translateY(-2px);box-shadow:0 8px 16px rgba(0,0,0,.7),0 0 0 3px #ffe878}
.lv{position:absolute;top:-3px;right:-3px;padding:0 3px;border-radius:999px;background:#1a130b;border:1px solid #d9b86c;color:#ffe68a;font:800 .55rem sans-serif}
.pass{position:absolute;top:-4px;left:-4px;width:21px;height:21px;border-radius:50%;background:#0e384a;border:1.5px solid #7ef0ff;font-size:.8rem;display:grid;place-items:center}
.emo{font-size:clamp(16px,2.1vw,28px);line-height:1}
.lbl{padding:0 3px;border-radius:3px;background:rgba(12,9,6,.75);font:800 clamp(7px,.58vw,9px) sans-serif;color:#fff7e0}
.hp{position:absolute;bottom:2px;left:14%;right:14%;height:3px;background:#000a;border-radius:3px;overflow:hidden}
.hp i{display:block;height:100%;background:linear-gradient(90deg,#7df5a2,#ffe066)}
.dot{width:13px;height:13px;border-radius:50%;background:#80ffb0;z-index:4}
.bdg{position:absolute;bottom:1px;right:1px;padding:1px 4px;border-radius:4px;font:800 .62rem sans-serif;z-index:5}
.bdg.atk{background:#a61812;color:#fff}
.bdg.boat{background:#0c5c76;color:#c2f8ff}
.oc-sidepanel{display:grid;grid-template-rows:auto minmax(0,1fr);gap:8px;min-height:0}
.card{padding:11px;border-radius:10px;background:#16120d;border:1px solid #493d2b;display:grid;gap:6px}
.card h4{margin:0;color:#f2d896;font-size:.86rem}
.sub{margin:0;font-size:.78rem;color:#e4d5b5}
.fc{padding:6px 8px;border-radius:7px;background:#331814;border:1px solid #c95c4e;font-size:.76rem;color:#ffd8a8}
.sel{display:grid;gap:3px;padding-top:6px;border-top:1px solid #3f3526;font-size:.76rem;color:#ded0b4}
.sel p{margin:0;line-height:1.4}
.logs{grid-template-rows:auto minmax(0,1fr);min-height:0}
.log-items{display:grid;gap:4px;overflow:auto;align-content:start}
.log-items p{margin:0;padding:4px 7px;border-radius:6px;background:#1d1711;border-left:3px solid #6b5a3d;font-size:.74rem;color:#e4d5b5}
.log-items p[data-side=SOUTH]{border-left-color:#d44d42}
.log-items p[data-side=NORTH]{border-left-color:#3c86d4}
.log-items p[data-side=SYS]{border-left-color:#e5bd57;color:#ffe79c;font-weight:700}

@media(max-width:900px){
  .oc-body{grid-template-columns:1fr}
  .oc-sidepanel{position:absolute;top:8px;right:8px;bottom:8px;z-index:20;width:min(310px,calc(100dvw - 16px));background:#120e09;border:1px solid #b58d46;border-radius:12px;padding:6px;box-shadow:0 12px 30px rgba(0,0,0,.85)}
  .oc-grid{width:min(98dvw,calc((100dvh - 60px) * 14 / 12));height:min(calc(100dvh - 60px),calc(98dvw * 12 / 14))}
}
</style>
