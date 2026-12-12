<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import { Flag, Maximize2, Minimize2 } from '@lucide/vue';
import { playArenaSfx } from '../data/arenaEngine.js';
import { useMultiplayerStore } from '../stores/multiplayer.store.js';
import { acquireFocusMode } from '../utils/activityManager.js';
import {
  CHESS_BOARD,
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
  mySide: { type: String, required: true }, // 'SOUTH' | 'NORTH'
  isHost: { type: Boolean, default: false },
  regionsByCode: { type: Object, required: true },
});

const emit = defineEmits(['match-end', 'exit']);

const mp = useMultiplayerStore();
const shellRef = ref(null);
const isFullscreen = ref(false);
const boardGrid = ref([]);
const pieces = ref([]);
const turnSide = ref('SOUTH');
const selectedId = ref(null);
const hoveredAction = ref(null);
const lastMove = ref(null);
const toast = ref('');
const logs = ref([]);
const history = ref({ SOUTH: [], NORTH: [] });
const winner = ref(null);
let unsub = null;
let aiTimer = null;
let releaseFocus = null;

const southSlot = computed(() => props.room.slots[0]);
const northSlot = computed(() => props.room.slots[1]);
const isNorthAi = computed(() => northSlot.value?.kind === 'AI');
const isMyTurn = computed(() => !winner.value && turnSide.value === props.mySide);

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
  playArenaSfx('drum', false);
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
  toast.value = res.log;
  selectedId.value = null;
  hoveredAction.value = null;
  logs.value.unshift({ id: `${Date.now()}-${Math.random()}`, side: actorSide, text: res.log });
  playArenaSfx(action.kind === 'ATTACK' ? 'capture' : 'knock', false);

  if (!fromRemote) {
    mp.sendPacket('MP_CHESS_MOVE', { roomId: props.room.id, pieceId, action });
  }

  if (res.winner) {
    winner.value = res.winner;
    const winSlot = res.winner === 'SOUTH' ? southSlot.value : northSlot.value;
    toast.value = `👑 ${winSlot?.displayName} (${winSlot?.regionName}) THẮNG TRẬN ONLINE!`;
    playArenaSfx('drum', false);
    if (props.isHost) {
      mp.sendPacket('MP_MATCH_END', { roomId: props.room.id, result: { winnerSide: res.winner, winnerName: `${winSlot?.displayName} (${winSlot?.regionName})` } });
    }
    return;
  }

  turnSide.value = turnSide.value === 'SOUTH' ? 'NORTH' : 'SOUTH';

  // Nếu Bắc là Bot AI và mình là Host -> Host chạy AI rồi đồng bộ!
  if (props.isHost && isNorthAi.value && turnSide.value === 'NORTH') {
    clearTimeout(aiTimer);
    aiTimer = window.setTimeout(() => {
      const mv = chooseBestAiChessMove('NORTH', pieces.value, boardGrid.value, history.value.NORTH || []);
      if (mv) applyMoveLocal(mv.pieceId, mv.action, false);
    }, 1300);
  }
}

function onCellClick(r, c) {
  if (!isMyTurn.value) return;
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

function surrender() {
  if (winner.value) return;
  if (!window.confirm('Bạn muốn đầu hàng ván cờ Online này?')) return;
  const winSide = props.mySide === 'SOUTH' ? 'NORTH' : 'SOUTH';
  winner.value = winSide;
  const winSlot = winSide === 'SOUTH' ? southSlot.value : northSlot.value;
  toast.value = `🏳️ Đầu hàng! ${winSlot?.displayName} chiến thắng!`;
  mp.sendPacket('MP_MATCH_END', { roomId: props.room.id, result: { winnerSide: winSide, winnerName: `${winSlot?.displayName} (${winSlot?.regionName})` } });
}

function pieceOn(r, c) {
  return pieces.value.find((p) => p.alive && p.row === r && p.col === c) || null;
}

async function toggleFull() {
  try {
    if (!document.fullscreenElement && shellRef.value?.requestFullscreen) await shellRef.value.requestFullscreen();
    else if (document.fullscreenElement && document.exitFullscreen) await document.exitFullscreen();
    isFullscreen.value = Boolean(document.fullscreenElement);
  } catch { /* ignore */ }
}

onMounted(() => {
  releaseFocus = acquireFocusMode('CHESS_ONLINE');
  initBoard();
  unsub = mp.onPacket(({ type, payload }) => {
    if (payload?.roomId !== props.room.id) return;
    if (type === 'MP_CHESS_MOVE' && payload.pieceId && payload.action) {
      applyMoveLocal(payload.pieceId, payload.action, true);
    } else if (type === 'MP_MATCH_END' && payload.result) {
      winner.value = payload.result.winnerSide;
      toast.value = `👑 ${payload.result.winnerName} CHIẾN THẮNG!`;
    }
  });
});

onBeforeUnmount(() => {
  clearTimeout(aiTimer);
  if (unsub) unsub();
  if (releaseFocus) releaseFocus();
});
</script>

<template>
  <section ref="shellRef" class="online-chess-shell" role="dialog" aria-modal="true">
    <header class="oc-topbar">
      <div class="oc-side north" :class="{ active: turnSide === 'NORTH' && !winner }">
        <b>🔵 {{ northSlot?.displayName }} · {{ northSlot?.regionName }}</b>
        <em v-if="northInCheck" class="chk">⚠️ CHIẾU</em>
      </div>
      <div class="oc-mid">
        <span class="ping-dot">🟢 ONLINE {{ mp.pingMs ? `${mp.pingMs}ms` : '' }}</span>
        <strong>{{ winner ? toast : (isMyTurn ? '✨ TỚI LƯỢT BẠN ĐI!' : '⏳ Đang chờ đối thủ đi...') }}</strong>
      </div>
      <div class="oc-side south" :class="{ active: turnSide === 'SOUTH' && !winner }">
        <em v-if="southInCheck" class="chk">⚠️ CHIẾU</em>
        <b>🔴 {{ southSlot?.displayName }} · {{ southSlot?.regionName }}</b>
      </div>
      <div class="oc-btns">
        <button @click="toggleFull"><component :is="isFullscreen ? Minimize2 : Maximize2" :size="13" /></button>
        <button v-if="!winner" class="danger" @click="surrender"><Flag :size="13" /> Hàng</button>
        <button @click="emit('exit')">Về phòng</button>
      </div>
    </header>

    <div class="oc-body">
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
              }"
              @click="onCellClick(rIdx, cIdx)"
              @mouseenter="hoveredAction = legalByCell.get(`${rIdx},${cIdx}`) || null"
              @mouseleave="hoveredAction = null"
            >
              <span class="ico">{{ CHESS_TERRAINS[tc]?.icon }}</span>
              <div
                v-if="pieceOn(rIdx, cIdx)"
                class="tok"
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

      <aside class="oc-sidepanel">
        <article class="card">
          <h4>Phe của bạn: {{ mySide === 'SOUTH' ? '🔴 Nam (Đi trước)' : '🔵 Bắc' }}</h4>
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
</template>

<style scoped>
.online-chess-shell{position:fixed;inset:0;z-index:150;width:100vw;height:100vh;display:grid;grid-template-rows:44px minmax(0,1fr);background:#0c0a07;color:#f6e5c0;overflow:hidden}
.oc-topbar{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:0 10px;background:#16120d;border-bottom:1px solid #594930}
.oc-side{display:inline-flex;align-items:center;gap:6px;height:30px;padding:0 10px;border-radius:8px;background:#1d1711;border:1px solid #4c402d;font-size:.74rem;white-space:nowrap}
.oc-side.north{border-left:4px solid #3c86d4}
.oc-side.south{border-right:4px solid #d44d42}
.oc-side.active{border-color:#f2c75c;background:#352710}
.chk{padding:1px 6px;border-radius:5px;background:#9e241b;color:#fff2a8;font-style:normal;font-size:.66rem;font-weight:800}
.oc-mid{display:flex;align-items:center;gap:8px;font-size:.8rem;color:#ffe69e;overflow:hidden;white-space:nowrap}
.ping-dot{padding:2px 7px;border-radius:999px;background:#13301f;border:1px solid #4cc47c;color:#9df5bd;font-size:.68rem;font-weight:800}
.oc-btns{display:flex;gap:5px}
.oc-btns button{display:inline-flex;align-items:center;gap:4px;height:30px;padding:0 9px;border-radius:7px;border:1px solid #63533a;background:#241d15;color:#eddab4;font-size:.73rem;font-weight:700;cursor:pointer}
.oc-btns button.danger{border-color:#8a443c;color:#f5a79e}
.oc-body{display:grid;grid-template-columns:minmax(0,1fr) 280px;gap:8px;padding:8px;min-height:0}
.oc-board-wrap{display:grid;place-items:center;min-height:0;min-width:0}
.oc-grid{display:grid;grid-template-columns:repeat(14,minmax(0,1fr));grid-template-rows:repeat(12,minmax(0,1fr));gap:2px;width:min(100%,calc((100vh - 60px) * 14 / 12));height:min(calc(100vh - 60px),calc((100vw - 310px) * 12 / 14));padding:5px;border-radius:10px;background:#1a140e;border:2px solid #967740}
.oc-cell{position:relative;border-radius:4px;display:grid;place-items:center;cursor:pointer;border:1px solid rgba(255,240,200,.14);overflow:hidden}
[data-terrain=DONG_BANG]{background:linear-gradient(145deg,#4f7339,#3c592a)}
[data-terrain=DOI]{background:radial-gradient(circle,#b09958,#6b5a2e)}
[data-terrain=NUI]{background:linear-gradient(155deg,#8d948d,#393f3c)}
[data-terrain=SONG]{background:repeating-linear-gradient(-15deg,#1d5f78 0,#1d5f78 8px,#267491 8px,#267491 14px)}
[data-terrain=HO]{background:#185561}
[data-terrain=BIEN]{background:repeating-linear-gradient(12deg,#134670 0,#134670 10px,#20669b 10px,#20669b 18px)}
[data-terrain=RUNG]{background:radial-gradient(circle,#386b35,#162e16)}
[data-terrain=SA_MAC]{background:#a68746}
[data-terrain=CAU_DA]{background:#8c744e;border-color:#e5c685 !important}
[data-terrain=THANH_TRI]{background:#8f5520;border:2px solid #ffd96b !important}
.oc-cell.is-move{box-shadow:inset 0 0 0 2.5px #6ef5a4}
.oc-cell.is-attack{box-shadow:inset 0 0 0 3px #ff5e52}
.oc-cell.is-boat{box-shadow:inset 0 0 0 3px #4ef2ff}
.oc-cell.is-last{box-shadow:inset 0 0 0 2.5px #ffe073}
.ico{position:absolute;top:1px;left:2px;font-size:clamp(8px,.85vw,12px);opacity:.7;pointer-events:none}
.tok{position:relative;width:93%;height:93%;border-radius:50%;display:grid;justify-items:center;align-content:center;border:2.2px solid #f5dca0;z-index:2}
.tok.south{background:radial-gradient(circle at 35% 28%,#db5246,#731a15);border-color:#ffd08a}
.tok.north{background:radial-gradient(circle at 35% 28%,#3c88d6,#143a68);border-color:#9ed6ff}
.tok.king{border-width:3px;border-color:#ffe46b}
.tok.ship{border-radius:12px;border-color:#7ce8ff}
.tok.selected{transform:scale(1.09);box-shadow:0 0 0 3px #ffe878}
.lv{position:absolute;top:-3px;right:-3px;padding:0 3px;border-radius:999px;background:#1a130b;border:1px solid #d9b86c;color:#ffe68a;font:800 .52rem sans-serif}
.pass{position:absolute;top:-4px;left:-4px;width:21px;height:21px;border-radius:50%;background:#0e384a;border:1.5px solid #7ef0ff;font-size:.8rem;display:grid;place-items:center}
.emo{font-size:clamp(18px,2.05vw,28px);line-height:1}
.lbl{padding:0 3px;border-radius:3px;background:rgba(12,9,6,.7);font:800 clamp(6.5px,.55vw,8.4px) sans-serif;color:#fff7e0}
.hp{position:absolute;bottom:2px;left:14%;right:14%;height:3px;background:#000a;border-radius:3px;overflow:hidden}
.hp i{display:block;height:100%;background:linear-gradient(90deg,#7df5a2,#ffe066)}
.dot{width:13px;height:13px;border-radius:50%;background:#80ffb0;z-index:4}
.bdg{position:absolute;bottom:1px;right:1px;padding:1px 4px;border-radius:4px;font:800 .62rem sans-serif;z-index:5}
.bdg.atk{background:#a61812;color:#fff}
.bdg.boat{background:#0c5c76;color:#c2f8ff}
.oc-sidepanel{display:grid;grid-template-rows:auto minmax(0,1fr);gap:8px;min-height:0}
.card{padding:11px;border-radius:10px;background:#16120d;border:1px solid #493d2b;display:grid;gap:6px}
.card h4{margin:0;color:#f2d896;font-size:.84rem}
.sub{margin:0;font-size:.76rem;color:#e4d5b5}
.fc{padding:6px 8px;border-radius:7px;background:#331814;border:1px solid #c95c4e;font-size:.74rem;color:#ffd8a8}
.sel{display:grid;gap:3px;padding-top:6px;border-top:1px solid #3f3526;font-size:.74rem;color:#ded0b4}
.sel p{margin:0;line-height:1.4}
.logs{grid-template-rows:auto minmax(0,1fr);min-height:0}
.log-items{display:grid;gap:4px;overflow:auto;align-content:start}
.log-items p{margin:0;padding:4px 7px;border-radius:6px;background:#1d1711;border-left:3px solid #6b5a3d;font-size:.71rem;color:#e4d5b5}
.log-items p[data-side=SOUTH]{border-left-color:#d44d42}
.log-items p[data-side=NORTH]{border-left-color:#3c86d4}
.log-items p[data-side=SYS]{border-left-color:#e5bd57;color:#ffe79c;font-weight:700}
</style>
