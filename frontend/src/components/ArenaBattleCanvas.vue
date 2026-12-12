<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import {
  BookOpen,
  Flag,
  History,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  Shield,
  Sliders,
  Sparkles,
  Swords,
  Volume2,
  VolumeX,
  Wheat,
  X,
  Zap,
} from '@lucide/vue';
import { ARENA_CONSTANTS, evaluateAiExperience, evaluateGrainStatus, playArenaSfx } from '../data/arenaEngine.js';
import { acquireFocusMode } from '../utils/activityManager.js';
import { useMultiplayerStore } from '../stores/multiplayer.store.js';
import ArenaControlModal from './ArenaControlModal.vue';
import {
  ARENA_CONTROL_ACTIONS,
  ARENA_CONTROL_PRESETS,
  collectArenaBoundKeys,
  createDefaultArenaControls,
  formatBindingLabel,
  isArenaActionHeld,
  resolveArenaActionForInput,
} from '../data/arenaControls.js';
import {
  ENGINEERING_RULES,
  createAmbientLife,
  drawAmbientLife,
  renderLivingBiomeBackground,
  resolveTheaterBiome,
  updateAmbientLife,
} from '../data/battlefieldBiomes.js';

const props = defineProps({
  matchConfig: { type: Object, required: true },
  generalsCatalog: { type: Object, required: true },
  itemsCatalog: { type: Object, required: true },
  controlProfiles: { type: Object, default: () => createDefaultArenaControls('PVE_AI') },
  onlineCtx: { type: Object, default: null }, // { roomId, mySide: 'left'|'right', isHost }
});

const emit = defineEmits(['round-end', 'round-recorded', 'exit', 'update-controls']);
const mp = useMultiplayerStore();
let unsubMp = null;
let netAccum = 0;

const shellRef = ref(null);
const canvasRef = ref(null);
const paused = ref(false);
const showHelp = ref(false);
const showHistory = ref(false);
const showControls = ref(false);
const muted = ref(false);
const isBrowserFullscreen = ref(false);
const isPseudoFullscreen = ref(false);
const roundEnded = ref(false);
const bannerText = ref('');

const hud = ref({
  phase: 'OPENING',
  openingTimer: 0,
  elapsedSeconds: 0,
  biome: null,
  leftAlive: 0,
  rightAlive: 0,
  leftTerritory: 0,
  rightTerritory: 0,
  leftGrain: ARENA_CONSTANTS.INITIAL_GRAIN,
  rightGrain: ARENA_CONSTANTS.INITIAL_GRAIN,
  leftGrainStatus: 'DU_DUNG',
  rightGrainStatus: 'DU_DUNG',
  leftStun: 0,
  rightStun: 0,
  leftPrecision: 0,
  rightPrecision: 0,
  leftSkillReady: false,
  rightSkillReady: false,
  leftSkillLabel: '',
  rightSkillLabel: '',
  leftOpeningShot: false,
  rightOpeningShot: false,
  feed: [],
});

// Đại sa bàn siêu rộng 2400×1350 (16:9) chứa lưới 6×7 (42 ô mỗi phe) + 5 Ô Trung Tuyến rộng rãi, tối ưu buffer pixelScale đạt 60fps!
const W = 2400;
const H = 1350;
const BOARD_TOP = 64;
const BOARD_BOTTOM = H - 22;
const BOARD_H = BOARD_BOTTOM - BOARD_TOP;
const COLS = ARENA_CONSTANTS.GRID_COLS; // 6
const ROWS = ARENA_CONSTANTS.GRID_ROWS; // 7
const LANE_H = BOARD_H / ROWS;
const LEFT_COL_X = [125, 270, 415, 560, 705, 850];
const RIGHT_COL_X = [W - 125, W - 270, W - 415, W - 560, W - 705, W - 850];
const CENTER_X = W / 2;
const CENTER_ZONE_W = 340;
const TERRITORY_COUNT = 5;
const TERRITORY_H = BOARD_H / TERRITORY_COUNT;

let pixelScale = 0.7;
let bufW = 1680;
let bufH = 945;
let cachedCtx = null;

const heldInputs = new Set(); // Chứa cả e.code lẫn Mouse0..4 đang giữ!
const mouseWorld = { x: W / 2, y: H / 2, active: false };
let rafId = null;
let lastFrame = 0;
let hudAccum = 0;
let releaseFocus = null;
let bgCanvas = null;
let state = null;

const isOnline = computed(() => Boolean(props.onlineCtx?.roomId));
const isSpectator = computed(() => Boolean(props.onlineCtx?.spectator));
const isOnlineGuest = computed(() => Boolean(props.onlineCtx?.roomId && (!props.onlineCtx?.isHost || props.onlineCtx?.spectator)));
const leftIsAi = computed(() => !isOnline.value && props.matchConfig.mode === 'AI_VS_AI');
const rightIsAi = computed(() => (isOnline.value ? Boolean(props.onlineCtx?.rightIsAi) : props.matchConfig.mode !== 'PVP_2P'));
const activeHumanSides = computed(() => {
  if (isSpectator.value) return [];
  if (isOnline.value) return [props.onlineCtx.mySide || 'left'];
  const out = [];
  if (!leftIsAi.value) out.push('left');
  if (!rightIsAi.value) out.push('right');
  return out;
});
function profileForSide(side) {
  if (isOnline.value) return props.controlProfiles?.left;
  return props.controlProfiles?.[side];
}
const boundKeySet = computed(() => {
  if (isOnline.value) return collectArenaBoundKeys({ left: props.controlProfiles?.left }, ['left']);
  return collectArenaBoundKeys(props.controlProfiles, activeHumanSides.value);
});
const leftAiTier = computed(() => evaluateAiExperience(props.matchConfig.left.region.aiExp));
const rightAiTier = computed(() => evaluateAiExperience(props.matchConfig.right.region.aiExp));

function isModalBlocking() {
  return paused.value || showHelp.value || showHistory.value || showControls.value || roundEnded.value;
}

function formatElapsed(sec) {
  const s = Math.max(0, Math.floor(sec));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

function createSideActors(sideKey, cfg, color) {
  const blocks = [];
  const colXs = sideKey === 'left' ? LEFT_COL_X : RIGHT_COL_X;
  const buffs = cfg.buffs || {};
  const fortBonusHp = buffs.fortBonus ? 1 : 0;
  let idCounter = 1;

  const pushBlock = ({ col, row, x, y, type, generalRole = null, name = '', hp = 1, maxHp = 1 }) => {
    const info = generalRole ? props.generalsCatalog[generalRole] : null;
    blocks.push({
      id: `${sideKey}-${idCounter++}`,
      side: sideKey,
      col,
      row,
      x: x ?? colXs[Math.min(colXs.length - 1, Math.max(0, col))],
      y: y ?? (BOARD_TOP + row * LANE_H + LANE_H / 2),
      w: type === 'FORT' ? 32 : type === 'DEPOT' ? 46 : type === 'GENERAL' ? 44 : 34,
      h: type === 'FORT' ? 98 : type === 'DEPOT' ? 62 : type === 'GENERAL' ? 66 : 50,
      type,
      generalRole,
      badge: info?.badge || '⚔️',
      titleShort: info?.title || 'Tướng',
      shortName: name ? name.split(' ').slice(-2).join(' ') : '',
      name,
      hp,
      maxHp,
      alive: true,
      fallProgress: 0,
      fallDir: sideKey === 'left' ? -1 : 1,
      shieldHp: 0,
      tempShieldTimer: 0,
      hiddenItem: null,
      flashTimer: 0,
      revivable: type === 'NORMAL' || type === 'ELITE',
    });
  };

  for (const cell of cfg.grid || []) {
    if (!cell.type) continue;
    if (cell.type === 'DEPOT') {
      pushBlock({ col: cell.col, row: cell.row, type: 'DEPOT', hp: 4, maxHp: 4, name: 'Kho Lương' });
    } else if (cell.type === 'FORT') {
      const fhp = 3 + fortBonusHp;
      pushBlock({ col: cell.col, row: cell.row, type: 'FORT', hp: fhp, maxHp: fhp, name: 'Công sự' });
    } else if (cell.type === 'ELITE') {
      pushBlock({ col: cell.col, row: cell.row, type: 'ELITE', hp: 2, maxHp: 2, name: 'Tinh nhuệ' });
    } else if (cell.type === 'NORMAL') {
      pushBlock({ col: cell.col, row: cell.row, type: 'NORMAL', hp: 1, maxHp: 1, name: 'Lính' });
    } else if (cell.type === 'GENERAL' && cell.generalRole) {
      const genMeta = (cfg.region.generals || []).find((g) => g.role === cell.generalRole);
      const isFlank = cell.generalRole === 'TIEN_PHONG';
      const customX = isFlank
        ? (sideKey === 'left' ? colXs[COLS - 1] + 68 : colXs[COLS - 1] - 68)
        : colXs[Math.min(colXs.length - 1, Math.max(0, cell.col))];
      pushBlock({
        col: cell.col,
        row: cell.row,
        x: customX,
        type: 'GENERAL',
        generalRole: cell.generalRole,
        name: genMeta?.name || props.generalsCatalog[cell.generalRole]?.title || cell.generalRole,
        hp: 2,
        maxHp: 2,
      });
    }
  }

  if (!blocks.some((b) => b.type === 'DEPOT')) {
    pushBlock({ col: 0, row: 3, type: 'DEPOT', hp: 4, maxHp: 4, name: 'Kho Lương' });
  }

  const items = new Set(cfg.items || []);
  const triggeredItems = [];

  if (items.has('TIEP_VIEN_NHANH') && cfg.canReinforce) {
    for (let k = 0; k < 2; k += 1) {
      const row = k === 0 ? 1 : 5;
      pushBlock({
        col: 3,
        row,
        x: (sideKey === 'left' ? colXs[3] + 52 : colXs[3] - 52),
        y: BOARD_TOP + row * LANE_H + LANE_H / 2 + (k === 0 ? -18 : 18),
        type: 'NORMAL',
        hp: 1,
        maxHp: 1,
        name: 'Tiếp viện',
      });
    }
    triggeredItems.push('TIEP_VIEN_NHANH');
  }

  if (items.has('BAO_HO_TUONG')) {
    const mainGen = blocks.find((b) => b.type === 'GENERAL');
    if (mainGen) {
      for (const dy of [-56, 56]) {
        pushBlock({
          col: mainGen.col,
          row: mainGen.row,
          x: mainGen.x + (sideKey === 'left' ? 24 : -24),
          y: Math.max(BOARD_TOP + 32, Math.min(BOARD_BOTTOM - 32, mainGen.y + dy)),
          type: 'NORMAL',
          hp: 1,
          maxHp: 1,
          name: 'Hộ vệ tướng',
        });
      }
      triggeredItems.push('BAO_HO_TUONG');
    }
  }

  const soldiers = blocks.filter((b) => b.type === 'NORMAL' || b.type === 'ELITE');
  const shuffled = [...soldiers].sort(() => Math.random() - 0.5);
  let cursor = 0;
  if (items.has('KHIEN_KIEN_CO') && shuffled[cursor]) {
    shuffled[cursor].shieldHp = 2;
    shuffled[cursor].hiddenItem = 'KHIEN_KIEN_CO';
    cursor += 1;
  }
  for (const trapCode of ['PHAN_KICH', 'NHIEU_LOAN', 'HOA_CONG']) {
    if (items.has(trapCode) && shuffled[cursor]) {
      shuffled[cursor].hiddenItem = trapCode;
      cursor += 1;
    }
  }

  const hasDaiTuong = blocks.some((b) => b.type === 'GENERAL' && b.generalRole === 'DAI_TUONG');
  const hasPho1 = blocks.some((b) => b.type === 'GENERAL' && b.generalRole === 'PHO_TUONG_1');
  const hasPho2 = blocks.some((b) => b.type === 'GENERAL' && b.generalRole === 'PHO_TUONG_2');
  const hasHauUng = blocks.some((b) => b.type === 'GENERAL' && b.generalRole === 'HAU_UNG');
  const isAi = sideKey === 'left' ? props.matchConfig.mode === 'AI_VS_AI' : props.matchConfig.mode !== 'PVP_2P';
  const aiTier = evaluateAiExperience(cfg.region.aiExp);
  const startGrain = Math.min(
    cfg.region.maxGrain || ARENA_CONSTANTS.MAX_GRAIN,
    Math.max(0, Number(cfg.region.grain ?? ARENA_CONSTANTS.INITIAL_GRAIN) + Number(buffs.grainBonus || 0))
  );

  const launcher = {
    side: sideKey,
    x: sideKey === 'left' ? 890 : W - 890,
    y: BOARD_TOP + BOARD_H / 2,
    vx: 0,
    vy: 0,
    aimAngle: sideKey === 'left' ? 0 : Math.PI,
    charging: false,
    charge: 0,
    cooldown: 0,
    stunTimer: 0,
    precisionTimer: 0,
    precisionUsed: false,
    hasPrecisionItem: items.has('DIEM_BAN_CHUAN_XAC'),
    openingShotLeft: hasDaiTuong ? 1 : 0,
    pho1Ready: hasPho1,
    pho2Ready: hasPho2,
    hasHauUng,
    color,
    isAi,
    aiTier,
    buffs,
    grain: startGrain,
    maxGrain: cfg.region.maxGrain || ARENA_CONSTANTS.MAX_GRAIN,
    roadCooldown: 0,
    campCooldown: 0,
    aiThinkTimer: 0.18,
    aiTargetX: sideKey === 'left' ? 980 : W - 980,
    aiTargetY: BOARD_TOP + BOARD_H / 2,
  };

  return { blocks, launcher, triggeredItems };
}

function initRound() {
  const targetW = Math.min(1920, Math.max(1280, Math.round((window.innerWidth || 1600) * Math.min(window.devicePixelRatio || 1, 1.25))));
  pixelScale = Math.min(0.8, Math.max(0.55, Math.round((targetW / W) * 40) / 40));
  bufW = Math.round(W * pixelScale);
  bufH = Math.round(H * pixelScale);

  const canvas = canvasRef.value;
  if (canvas) {
    canvas.width = bufW;
    canvas.height = bufH;
    cachedCtx = canvas.getContext('2d', { alpha: false });
  }

  const cfg = props.matchConfig;
  const biome = resolveTheaterBiome([cfg.left.region.code, cfg.right.region.code]);
  const left = createSideActors('left', cfg.left, cfg.left.region.color || '#c74352');
  const right = createSideActors('right', cfg.right, cfg.right.region.color || '#3d78c5');

  const territoryCells = Array.from({ length: TERRITORY_COUNT }, (_, row) => ({
    row,
    x: CENTER_X - CENTER_ZONE_W / 2,
    y: BOARD_TOP + row * TERRITORY_H,
    w: CENTER_ZONE_W,
    h: TERRITORY_H,
    progress: 0,
    owner: null,
  }));

  bgCanvas = renderLivingBiomeBackground({
    width: W,
    height: H,
    pixelScale,
    biome,
    mode: 'ARENA',
    seed: (cfg.left.region.code + cfg.right.region.code).split('').reduce((s, ch) => s + ch.charCodeAt(0) * 19, 2400),
  });
  const ambient = createAmbientLife(W, H, biome);

  const hasOpening = left.launcher.openingShotLeft > 0 || right.launcher.openingShotLeft > 0;
  state = {
    phase: hasOpening ? 'OPENING' : 'FIGHT',
    biome,
    ambient,
    openingTimer: hasOpening ? 6 : 0,
    elapsedSeconds: 0,
    grainTickTimer: 3,
    crateSpawnTimer: 6.5,
    grainCrates: [],
    customRoads: [],
    tempCamps: [],
    left,
    right,
    territoryCells,
    projectiles: [],
    particles: [],
    floats: [],
    shake: 0,
    feed: [],
    roundNumber: cfg.roundNumber,
  };

  pushFeed(`${biome.icon} Đại sa bàn 6×7 (${biome.name}): ${biome.summary}`);
  pushFeed('🎮 Bấm ⚙️ Phím/Chuột trên góc phải để chọn Chuột Toàn Năng / Bàn Phím Trái / Bàn Phím Phải & tự gán từng nút!');
  if (hasOpening) {
    bannerText.value = `${biome.icon} ${biome.name.toUpperCase()} · ĐẠI TƯỚNG KHAI HỎA PHỦ ĐẦU!`;
  } else {
    bannerText.value = `${biome.icon} ${biome.name.toUpperCase()} · HIỆP ${cfg.roundNumber} KHAI CHIẾN!`;
    setTimeout(() => { if (bannerText.value.includes('KHAI CHIẾN')) bannerText.value = ''; }, 2000);
  }
  playArenaSfx('drum', muted.value);
  syncHud();
}

function buildArenaRoad(sideObj) {
  const l = sideObj.launcher;
  const rules = ENGINEERING_RULES.ARENA;
  const cost = Math.round(rules.ROAD_GRAIN_COST * Number(state.biome?.modifiers?.buildCostMult || 1));
  if (l.roadCooldown > 0) {
    spawnFloat(l.x, l.y - 34, `🛤️ Chờ hồi công binh (${Math.ceil(l.roadCooldown)}s)`, '#ffd98a');
    return;
  }
  if (l.grain < cost) {
    spawnFloat(l.x, l.y - 34, `⚠ Cần ${cost} lương để mở Đường Đá!`, '#ffad99');
    return;
  }
  l.grain -= cost;
  l.roadCooldown = rules.ROAD_COOLDOWN_SEC;
  const laneY = Math.max(BOARD_TOP + 40, Math.min(BOARD_BOTTOM - 40, l.y));
  state.customRoads.push({
    side: l.side,
    y: laneY,
    h: 64,
    x1: l.side === 'left' ? 40 : CENTER_X - 130,
    x2: l.side === 'left' ? CENTER_X + 130 : W - 40,
    timer: rules.ROAD_DURATION_SEC,
    maxTimer: rules.ROAD_DURATION_SEC,
    color: l.color,
  });
  spawnParticles(l.x, laneY, '#f5d27a', 12, 160);
  spawnFloat(l.x, laneY - 26, `🛤️ MỞ ĐƯỜNG ĐÁ (+38% tốc đạn · ${rules.ROAD_DURATION_SEC}s)!`, '#ffe685');
  pushFeed(`🛤️ ${l.side === 'left' ? props.matchConfig.left.region.short : props.matchConfig.right.region.short} mở Đường Đá Tiến Quân (-${cost}🌾)!`);
  playArenaSfx('revive', muted.value);
}

function buildArenaTempCamp(sideObj) {
  const l = sideObj.launcher;
  const rules = ENGINEERING_RULES.ARENA;
  const cost = Math.round(rules.CAMP_GRAIN_COST * Number(state.biome?.modifiers?.buildCostMult || 1));
  if (l.campCooldown > 0) {
    spawnFloat(l.x, l.y - 34, `🏕️ Chờ hồi lập trại (${Math.ceil(l.campCooldown)}s)`, '#ffd98a');
    return;
  }
  if (state.tempCamps.some((c) => c.side === l.side)) {
    spawnFloat(l.x, l.y - 34, 'Mỗi phe tối đa 1 Doanh Trại Tạm trên sân!', '#ffd98a');
    return;
  }
  if (l.grain < cost) {
    spawnFloat(l.x, l.y - 34, `⚠ Cần ${cost} lương để lập Doanh Trại Tạm!`, '#ffad99');
    return;
  }
  l.grain -= cost;
  l.campCooldown = rules.CAMP_COOLDOWN_SEC;
  const cx = l.side === 'left' ? Math.min(CENTER_X - 75, l.x + 76) : Math.max(CENTER_X + 75, l.x - 76);
  const cy = Math.max(BOARD_TOP + 54, Math.min(BOARD_BOTTOM - 54, l.y));
  state.tempCamps.push({
    id: `camp-${l.side}-${Date.now()}`,
    side: l.side,
    x: cx,
    y: cy,
    w: 50,
    h: 80,
    hp: rules.CAMP_HP,
    maxHp: rules.CAMP_HP,
    timer: rules.CAMP_DURATION_SEC,
    maxTimer: rules.CAMP_DURATION_SEC,
    color: l.color,
  });
  spawnParticles(cx, cy, '#9ef5bc', 14, 170);
  spawnFloat(cx, cy - 34, `🏕️ LẬP DOANH TRẠI TẠM (3 HP · +${rules.CAMP_GRAIN_REGEN_PER_SEC}🌾/s · ${rules.CAMP_DURATION_SEC}s)!`, '#9ef5bc');
  pushFeed(`🏕️ ${l.side === 'left' ? props.matchConfig.left.region.short : props.matchConfig.right.region.short} lập Doanh Trại Tạm chắn đạn & tiếp lương!`);
  playArenaSfx('shield', muted.value);
}

function pushFeed(text) {
  if (!state) return;
  state.feed.unshift({ id: `${Date.now()}-${Math.random()}`, time: formatElapsed(state.elapsedSeconds), text });
  if (state.feed.length > 32) state.feed.length = 32;
}

function spawnParticles(x, y, color, count = 12, speed = 190) {
  if (state.particles.length > 90) return;
  const allow = Math.min(count, 95 - state.particles.length);
  for (let i = 0; i < allow; i += 1) {
    const angle = Math.random() * Math.PI * 2;
    const spd = (0.3 + Math.random() * 0.85) * speed;
    state.particles.push({
      x, y,
      vx: Math.cos(angle) * spd,
      vy: Math.sin(angle) * spd,
      life: 0.32 + Math.random() * 0.4,
      maxLife: 0.72,
      size: 3 + Math.random() * 4.5,
      color,
    });
  }
}

function spawnFloat(x, y, text, color = '#ffe59c') {
  if (state.floats.length > 22) state.floats.shift();
  state.floats.push({ x, y, text, color, life: 1.45, maxLife: 1.45 });
}

function fireSlingshot(sideObj, powerRatio = 0.75) {
  const l = sideObj.launcher;
  if (l.stunTimer > 0) return false;
  if (state.phase === 'OPENING') {
    if (l.openingShotLeft <= 0) return false;
    l.openingShotLeft -= 1;
    pushFeed(`⚔️ Đại Tướng ${l.side === 'left' ? props.matchConfig.left.region.short : props.matchConfig.right.region.short} Khai Hỏa Phủ Đầu!`);
  } else if (l.cooldown > 0) {
    return false;
  }

  const grainState = evaluateGrainStatus(l.grain, l.maxGrain);
  const capturedCount = state.territoryCells.filter((c) => c.owner === l.side).length;
  const reloadBoost = (1 + capturedCount * 0.1) * grainState.reloadFactor;
  const isPrecision = l.precisionTimer > 0;
  const speedBonus = 1 + Number(l.buffs?.speedBonus || 0);
  const speed = (820 + powerRatio * 460) * (isPrecision ? 1.35 : 1) * speedBonus;
  const spread = isPrecision ? 0.004 : l.isAi ? l.aiTier.aimSpread : 0.01;
  const angle = l.aimAngle + (Math.random() - 0.5) * spread;

  state.projectiles.push({
    side: l.side,
    x: l.x + Math.cos(angle) * 32,
    y: l.y + Math.sin(angle) * 32,
    vx: Math.cos(angle) * speed,
    vy: Math.sin(angle) * speed,
    radius: isPrecision ? 9 : 8,
    damage: powerRatio >= 0.8 || isPrecision ? 2 : 1,
    precision: isPrecision,
    color: isPrecision ? '#ffe26a' : l.color,
    trail: [],
  });

  l.cooldown = Math.max(0.24, 0.62 / reloadBoost);
  l.charging = false;
  l.charge = 0;
  playArenaSfx('shoot', muted.value);

  if (state.phase === 'OPENING' && state.left.launcher.openingShotLeft <= 0 && state.right.launcher.openingShotLeft <= 0) {
    state.phase = 'FIGHT';
    bannerText.value = '🥁 TOÀN QUÂN XUNG PHONG!';
    playArenaSfx('drum', muted.value);
    setTimeout(() => { if (bannerText.value.includes('XUNG PHONG')) bannerText.value = ''; }, 1400);
  }
  return true;
}

function triggerGeneralSkill(sideObj) {
  const l = sideObj.launcher;
  if (state.phase !== 'FIGHT') return;
  const sideShort = l.side === 'left' ? props.matchConfig.left.region.short : props.matchConfig.right.region.short;

  const fallenSoldier = [...sideObj.blocks].reverse().find((b) => !b.alive && b.revivable);
  if (l.pho2Ready && fallenSoldier) {
    l.pho2Ready = false;
    fallenSoldier.alive = true;
    fallenSoldier.hp = fallenSoldier.maxHp;
    fallenSoldier.fallProgress = 0;
    fallenSoldier.flashTimer = 0.6;
    spawnParticles(fallenSoldier.x, fallenSoldier.y, '#64e89b', 16, 170);
    spawnFloat(fallenSoldier.x, fallenSoldier.y - 28, '♻️ TÁI ĐỊNH VỊ!', '#7ef2ae');
    pushFeed(`♻️ Phó Tướng 2 (${sideShort}) dựng đứng lại 1 lính vừa ngã!`);
    playArenaSfx('revive', muted.value);
    return;
  }

  if (l.pho1Ready) {
    const vip = sideObj.blocks.find((b) => b.alive && b.type === 'ELITE')
      || sideObj.blocks.find((b) => b.alive && b.type === 'GENERAL')
      || sideObj.blocks.find((b) => b.alive && b.type === 'DEPOT')
      || sideObj.blocks.find((b) => b.alive && b.type === 'NORMAL');
    if (vip) {
      l.pho1Ready = false;
      vip.tempShieldTimer = 4.5;
      vip.shieldHp = Math.max(vip.shieldHp, 2);
      spawnParticles(vip.x, vip.y, '#59b8ee', 16, 160);
      spawnFloat(vip.x, vip.y - 30, '🛡️ PHÓ TƯỚNG ĐỠ ĐẠN!', '#8ad4ff');
      pushFeed(`🛡️ Phó Tướng 1 (${sideShort}) lao ra đỡ đạn vật lý cho ${vip.name}!`);
      playArenaSfx('shield', muted.value);
    }
  }
}

function triggerPrecisionAim(sideObj) {
  const l = sideObj.launcher;
  if (!l.hasPrecisionItem || l.precisionUsed || l.stunTimer > 0) return;
  l.precisionUsed = true;
  l.precisionTimer = ARENA_CONSTANTS.PRECISION_AIM_SECONDS;
  sideObj.triggeredItems.push('DIEM_BAN_CHUAN_XAC');
  spawnFloat(l.x, l.y - 38, '🎯 ĐIỂM BẮN CHUẨN XÁC (3s)!', '#ffe573');
  pushFeed(`🎯 ${l.side === 'left' ? props.matchConfig.left.region.short : props.matchConfig.right.region.short} kích hoạt Điểm Bắn Chuẩn Xác 3s!`);
  playArenaSfx('revive', muted.value);
}

function triggerInstantAction(sideKey, actionId) {
  if (isOnlineGuest.value && sideKey === props.onlineCtx?.mySide) {
    if (['skill', 'precision', 'buildRoad', 'buildCamp'].includes(actionId)) {
      mp.sendPacket('MP_ARENA_INPUT', { roomId: props.onlineCtx.roomId, instantAction: actionId });
    }
    return;
  }
  const sideObj = sideKey === 'left' ? state?.left : state?.right;
  if (!sideObj || sideObj.launcher.isAi) return;
  if (actionId === 'skill') triggerGeneralSkill(sideObj);
  else if (actionId === 'precision') triggerPrecisionAim(sideObj);
  else if (actionId === 'buildRoad') buildArenaRoad(sideObj);
  else if (actionId === 'buildCamp') buildArenaTempCamp(sideObj);
}

function handleBlockFall(block, victimSide, attackerSide) {
  block.alive = false;
  block.hp = 0;
  state.shake = Math.min(13, state.shake + (block.type === 'GENERAL' || block.type === 'DEPOT' ? 9.5 : 4.5));
  spawnParticles(block.x, block.y, block.type === 'DEPOT' ? '#f5cf5e' : block.type === 'GENERAL' ? '#f58841' : '#d6a468', 14, 210);
  playArenaSfx(block.type === 'DEPOT' ? 'fire' : 'knock', muted.value);

  const victimShort = victimSide.launcher.side === 'left' ? props.matchConfig.left.region.short : props.matchConfig.right.region.short;
  const attShort = attackerSide.launcher.side === 'left' ? props.matchConfig.left.region.short : props.matchConfig.right.region.short;

  if (block.type === 'DEPOT') {
    const loot = ARENA_CONSTANTS.DEPOT_RAID_GRAIN;
    victimSide.launcher.grain = Math.max(0, victimSide.launcher.grain - loot);
    attackerSide.launcher.grain = Math.min(attackerSide.launcher.maxGrain, attackerSide.launcher.grain + loot);
    spawnFloat(block.x, block.y - 26, `🔥 PHÁ KHO LƯƠNG! CƯỚP +${loot} 🌾`, '#ffe073');
    pushFeed(`🌾 ${attShort} bắn vỡ Kho Lương ${victimShort}, cướp ngay +${loot} lương thực!`);
    return;
  }

  if (block.type === 'GENERAL') {
    spawnFloat(block.x, block.y - 26, `💥 ${block.name} TRÚNG ĐẠN!`, '#ff9b85');
    pushFeed(`⚔️ Tướng ${block.name} (${victimShort}) bị bắn ngã trên chiến trường!`);
  } else if (block.type === 'FORT') {
    spawnFloat(block.x, block.y - 20, '🧱 VỠ CÔNG SỰ!', '#d8c3a5');
  } else {
    spawnFloat(block.x, block.y - 20, block.type === 'ELITE' ? '⭐ HẠ TINH NHUỆ!' : '🪵 NGÃ LÍNH', '#f6d69a');
  }

  if (block.hiddenItem === 'PHAN_KICH') {
    victimSide.triggeredItems.push('PHAN_KICH');
    const enemyTarget = attackerSide.blocks.find((b) => b.alive && (b.type === 'NORMAL' || b.type === 'ELITE'));
    if (enemyTarget) {
      spawnFloat(block.x, block.y - 42, '💥 BẪY PHẢN KÍCH!', '#ff6b6b');
      pushFeed(`💥 Bẫy Phản Kích (${victimShort}) hất ngã ngay 1 lính ${attShort}!`);
      playArenaSfx('trap', muted.value);
      enemyTarget.hiddenItem = null;
      handleBlockFall(enemyTarget, attackerSide, victimSide);
    }
  } else if (block.hiddenItem === 'NHIEU_LOAN') {
    victimSide.triggeredItems.push('NHIEU_LOAN');
    attackerSide.launcher.stunTimer = ARENA_CONSTANTS.NHIEU_LOAN_SECONDS;
    attackerSide.launcher.charging = false;
    attackerSide.launcher.charge = 0;
    spawnFloat(attackerSide.launcher.x, attackerSide.launcher.y - 38, '⚡ NHIỄU LOẠN! CẤM BẮN 5s', '#d59bff');
    pushFeed(`⚡ Bẫy Nhiễu Loạn (${victimShort}) khóa hỏa lực ${attShort} trong 5 giây!`);
    playArenaSfx('stun', muted.value);
  } else if (block.hiddenItem === 'HOA_CONG') {
    victimSide.triggeredItems.push('HOA_CONG');
    const neighbor = victimSide.blocks
      .filter((b) => b.alive && b.id !== block.id && (b.type === 'NORMAL' || b.type === 'ELITE'))
      .sort((a, b) => Math.hypot(a.x - block.x, a.y - block.y) - Math.hypot(b.x - block.x, b.y - block.y))[0];
    if (neighbor && Math.hypot(neighbor.x - block.x, neighbor.y - block.y) < 205) {
      spawnParticles(neighbor.x, neighbor.y, '#ff7733', 16, 230);
      spawnFloat(neighbor.x, neighbor.y - 28, '🔥 HỎA CÔNG LAN!', '#ff964f');
      pushFeed('🔥 Hỏa Công va chạm lan làm đổ thêm 1 lính đứng cạnh!');
      playArenaSfx('fire', muted.value);
      neighbor.hiddenItem = null;
      handleBlockFall(neighbor, victimSide, attackerSide);
    }
  }
}

function updateLauncherInput(sideObj, enemyObj, dt) {
  const l = sideObj.launcher;
  if (l.cooldown > 0) l.cooldown = Math.max(0, l.cooldown - dt);
  if (l.stunTimer > 0) l.stunTimer = Math.max(0, l.stunTimer - dt);
  if (l.precisionTimer > 0) l.precisionTimer = Math.max(0, l.precisionTimer - dt);

  const grainState = evaluateGrainStatus(l.grain, l.maxGrain);
  const onOwnRoad = state.customRoads.some((rd) => rd.side === l.side && Math.abs(l.y - rd.y) <= rd.h / 2 && l.x >= rd.x1 && l.x <= rd.x2);
  const biomeSpeedMult = 1 + Number(state.biome?.modifiers?.marchSpeedPct || 0);
  const maxSpeed = 435 * grainState.speedFactor * (1 + Number(l.buffs?.speedBonus || 0)) * biomeSpeedMult * (onOwnRoad ? 1.35 : 1);
  if (l.roadCooldown > 0) l.roadCooldown = Math.max(0, l.roadCooldown - dt);
  if (l.campCooldown > 0) l.campCooldown = Math.max(0, l.campCooldown - dt);
  const chargeSpeed = 1.48 * (1 + Number(l.buffs?.chargeBonus || 0));
  const minX = l.side === 'left' ? 85 : CENTER_X - CENTER_ZONE_W / 2 + 18;
  const maxX = l.side === 'left' ? CENTER_X + CENTER_ZONE_W / 2 - 18 : W - 85;

  if (l.isAi) {
    updateAiLauncher(sideObj, enemyObj, dt, minX, maxX, maxSpeed, chargeSpeed);
    return;
  }
  // Trên Host khi đấu Online 2P: nòng bên phải (right) nhận tọa độ trực tiếp từ máy khách qua WebSocket!
  if (isOnline.value && props.onlineCtx?.isHost && !rightIsAi.value && l.side === 'right') {
    return;
  }

  const profile = profileForSide(l.side);
  let dx = 0;
  let dy = 0;
  let aimDelta = 0;

  if (isArenaActionHeld(profile, 'up', heldInputs)) dy -= 1;
  if (isArenaActionHeld(profile, 'down', heldInputs)) dy += 1;
  if (isArenaActionHeld(profile, 'left', heldInputs)) dx -= 1;
  if (isArenaActionHeld(profile, 'right', heldInputs)) dx += 1;
  if (isArenaActionHeld(profile, 'aimUp', heldInputs)) aimDelta -= 1;
  if (isArenaActionHeld(profile, 'aimDown', heldInputs)) aimDelta += 1;

  const fireHeld = isArenaActionHeld(profile, 'fire', heldInputs);
  const mouseMoveHeld = isArenaActionHeld(profile, 'mouseMove', heldInputs);

  // Di chuyển bằng chuột mượt (khi giữ Chuột Phải hoặc bật Rê chuột tự chạy theo!)
  if (dx === 0 && dy === 0 && mouseWorld.active && (mouseMoveHeld || profile?.autoFollowMouse)) {
    const tx = Math.max(minX, Math.min(maxX, mouseWorld.x));
    const ty = Math.max(BOARD_TOP + 28, Math.min(BOARD_BOTTOM - 28, mouseWorld.y));
    const mdx = tx - l.x;
    const mdy = ty - l.y;
    const mdist = Math.hypot(mdx, mdy);
    if (mdist > 12) {
      dx = mdx / mdist;
      dy = mdy / mdist;
    }
  }

  let targetVx = 0;
  let targetVy = 0;
  if (dx || dy) {
    const len = Math.hypot(dx, dy);
    targetVx = (dx / len) * maxSpeed;
    targetVy = (dy / len) * maxSpeed;
  }
  const smooth = Math.min(1, dt * 18);
  l.vx += (targetVx - l.vx) * smooth;
  l.vy += (targetVy - l.vy) * smooth;
  if (Math.abs(l.vx) < 1) l.vx = 0;
  if (Math.abs(l.vy) < 1) l.vy = 0;

  l.x = Math.max(minX, Math.min(maxX, l.x + l.vx * dt));
  l.y = Math.max(BOARD_TOP + 28, Math.min(BOARD_BOTTOM - 28, l.y + l.vy * dt));

  const baseAngle = l.side === 'left' ? 0 : Math.PI;
  if (profile?.usesMouseAim && mouseWorld.active) {
    const desired = Math.atan2(mouseWorld.y - l.y, mouseWorld.x - l.x);
    let diff = desired - baseAngle;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    const clamped = baseAngle + Math.max(-0.92, Math.min(0.92, diff));
    l.aimAngle = clamped;
  } else if (aimDelta) {
    const sign = l.side === 'left' ? 1 : -1;
    l.aimAngle = Math.max(baseAngle - 0.92, Math.min(baseAngle + 0.92, l.aimAngle + aimDelta * sign * 1.65 * dt));
  }

  const canShoot = l.stunTimer <= 0 && (state.phase === 'FIGHT' ? l.cooldown <= 0 : l.openingShotLeft > 0);
  if (fireHeld && canShoot) {
    l.charging = true;
    l.charge = Math.min(1, l.charge + dt * chargeSpeed);
  } else if (l.charging) {
    const pwr = Math.max(0.32, l.charge);
    if (isOnlineGuest.value) {
      l.charging = false;
      l.charge = 0;
      mp.sendPacket('MP_ARENA_INPUT', {
        roomId: props.onlineCtx.roomId,
        x: Math.round(l.x),
        y: Math.round(l.y),
        aimAngle: Number(l.aimAngle.toFixed(3)),
        charging: false,
        charge: 0,
        firePower: pwr,
      });
      playArenaSfx('shoot', muted.value);
    } else {
      fireSlingshot(sideObj, pwr);
    }
  }
}

function updateAiLauncher(sideObj, enemyObj, dt, minX, maxX, maxSpeed, chargeSpeed) {
  const l = sideObj.launcher;
  l.aiThinkTimer -= dt;

  const enemyAlive = enemyObj.blocks.filter((b) => b.alive);
  const grainSt = evaluateGrainStatus(l.grain, l.maxGrain);
  const nearestCrate = state.grainCrates[0] || null;
  const enemyDepot = enemyAlive.find((b) => b.type === 'DEPOT');
  const priorityTarget = (grainSt.code === 'THIEU_LUONG' && enemyDepot && l.aiTier.level >= 2)
    ? enemyDepot
    : enemyAlive.find((b) => b.type === 'GENERAL')
      || enemyAlive.find((b) => b.type === 'ELITE')
      || enemyAlive.find((b) => b.type === 'NORMAL')
      || enemyDepot
      || enemyAlive[0];

  if (l.aiThinkTimer <= 0) {
    l.aiThinkTimer = Math.max(0.14, 0.34 - l.aiTier.level * 0.04) + Math.random() * 0.14;

    if (state.phase === 'FIGHT') {
      const fallen = sideObj.blocks.some((b) => !b.alive && b.revivable);
      if (l.pho2Ready && fallen) triggerGeneralSkill(sideObj);
      else if (l.pho1Ready && state.projectiles.some((p) => p.side !== l.side && Math.abs(p.x - l.x) < 380)) triggerGeneralSkill(sideObj);
      if (l.hasPrecisionItem && !l.precisionUsed && priorityTarget?.type === 'GENERAL') triggerPrecisionAim(sideObj);
    }

    if (state.phase === 'FIGHT' && nearestCrate && (grainSt.code === 'THIEU_LUONG' || Math.random() < 0.4 + l.aiTier.level * 0.12)) {
      l.aiTargetX = Math.max(minX, Math.min(maxX, nearestCrate.x));
      l.aiTargetY = nearestCrate.y;
    } else {
      const uncapturedLane = state.territoryCells.find((c) => c.owner !== l.side);
      if (state.phase === 'FIGHT' && uncapturedLane && Math.random() < 0.45) {
        l.aiTargetX = l.side === 'left' ? CENTER_X - 55 : CENTER_X + 55;
        l.aiTargetY = uncapturedLane.y + uncapturedLane.h / 2;
      } else if (priorityTarget) {
        l.aiTargetX = l.side === 'left' ? 880 + (Math.random() - 0.5) * 140 : W - 880 + (Math.random() - 0.5) * 140;
        l.aiTargetY = Math.max(BOARD_TOP + 36, Math.min(BOARD_BOTTOM - 36, priorityTarget.y + (Math.random() - 0.5) * 90));
      }
    }
  }

  const threat = state.projectiles.find((p) => p.side !== l.side && Math.hypot(p.x - l.x, p.y - l.y) < 180);
  if (threat && Math.random() < l.aiTier.dodgeSkill) {
    l.aiTargetY = Math.max(BOARD_TOP + 36, Math.min(BOARD_BOTTOM - 36, l.y + (l.y > threat.y ? 95 : -95)));
  }

  const dx = l.aiTargetX - l.x;
  const dy = l.aiTargetY - l.y;
  const dist = Math.hypot(dx, dy);
  if (dist > 8) {
    const moveScale = 0.78 + l.aiTier.level * 0.05;
    l.x = Math.max(minX, Math.min(maxX, l.x + (dx / dist) * maxSpeed * moveScale * dt));
    l.y = Math.max(BOARD_TOP + 28, Math.min(BOARD_BOTTOM - 28, l.y + (dy / dist) * maxSpeed * moveScale * dt));
  }

  const aimTarget = (nearestCrate && Math.random() < 0.15) ? nearestCrate : priorityTarget;
  if (aimTarget) {
    const desiredAngle = Math.atan2(aimTarget.y - l.y, aimTarget.x - l.x);
    const baseAngle = l.side === 'left' ? 0 : Math.PI;
    let diff = desiredAngle - baseAngle;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    const clamped = baseAngle + Math.max(-0.92, Math.min(0.92, diff));
    l.aimAngle += (clamped - l.aimAngle) * Math.min(1, dt * (5 + l.aiTier.level * 1.4));
  }

  const canShoot = l.stunTimer <= 0 && (state.phase === 'FIGHT' ? l.cooldown <= 0 : l.openingShotLeft > 0);
  if (canShoot && aimTarget) {
    l.charging = true;
    l.charge = Math.min(1, l.charge + dt * chargeSpeed);
    if (l.charge >= 0.74) fireSlingshot(sideObj, l.charge);
  }
}

function broadcastArenaState() {
  if (!state || !props.onlineCtx?.isHost || !props.onlineCtx?.roomId) return;
  const packBlocks = (arr) => arr.map((b) => ({
    id: b.id, hp: b.hp, alive: b.alive, fallProgress: Number(b.fallProgress.toFixed(2)), shieldHp: b.shieldHp,
  }));
  const packL = (l) => ({
    x: Math.round(l.x), y: Math.round(l.y), aimAngle: Number(l.aimAngle.toFixed(3)),
    charging: l.charging, charge: Number(l.charge.toFixed(2)), grain: Math.round(l.grain),
    stunTimer: Number(l.stunTimer.toFixed(1)), precisionTimer: Number(l.precisionTimer.toFixed(1)),
    openingShotLeft: l.openingShotLeft, pho1Ready: l.pho1Ready, pho2Ready: l.pho2Ready,
  });
  mp.sendPacket('MP_ARENA_STATE', {
    roomId: props.onlineCtx.roomId,
    snapshot: {
      phase: state.phase,
      openingTimer: state.openingTimer,
      elapsedSeconds: state.elapsedSeconds,
      leftL: packL(state.left.launcher),
      rightL: packL(state.right.launcher),
      leftBlocks: packBlocks(state.left.blocks),
      rightBlocks: packBlocks(state.right.blocks),
      territoryCells: state.territoryCells.map((c) => ({ row: c.row, progress: Math.round(c.progress), owner: c.owner })),
      grainCrates: state.grainCrates,
      customRoads: state.customRoads,
      tempCamps: state.tempCamps,
      projectiles: state.projectiles.map((p) => ({
        side: p.side, x: Math.round(p.x), y: Math.round(p.y), vx: Math.round(p.vx), vy: Math.round(p.vy),
        radius: p.radius, precision: p.precision, color: p.color, trail: p.trail.slice(-3),
      })),
      feed: state.feed.slice(0, 10),
    },
  });
}

function applyArenaState(snap) {
  if (!state || !snap) return;
  state.phase = snap.phase;
  state.openingTimer = snap.openingTimer;
  state.elapsedSeconds = snap.elapsedSeconds;
  Object.assign(state.left.launcher, snap.leftL);
  // Giữ vị trí & góc ngắm cục bộ của máy khách (bên phải) mượt 0ms lag, chỉ đồng bộ grain/stun/skill từ Host!
  state.right.launcher.grain = snap.rightL.grain;
  state.right.launcher.stunTimer = snap.rightL.stunTimer;
  state.right.launcher.precisionTimer = snap.rightL.precisionTimer;
  state.right.launcher.openingShotLeft = snap.rightL.openingShotLeft;
  state.right.launcher.pho1Ready = snap.rightL.pho1Ready;
  state.right.launcher.pho2Ready = snap.rightL.pho2Ready;

  const syncBlocks = (targetArr, incArr) => {
    const byId = Object.fromEntries((incArr || []).map((x) => [x.id, x]));
    for (const b of targetArr) {
      const s = byId[b.id];
      if (s) { b.hp = s.hp; b.alive = s.alive; b.fallProgress = s.fallProgress; b.shieldHp = s.shieldHp; }
    }
  };
  syncBlocks(state.left.blocks, snap.leftBlocks);
  syncBlocks(state.right.blocks, snap.rightBlocks);
  for (const tc of snap.territoryCells || []) {
    if (state.territoryCells[tc.row]) {
      state.territoryCells[tc.row].progress = tc.progress;
      state.territoryCells[tc.row].owner = tc.owner;
    }
  }
  state.grainCrates = snap.grainCrates || [];
  state.customRoads = snap.customRoads || [];
  state.tempCamps = snap.tempCamps || [];
  state.projectiles = snap.projectiles || [];
  if (snap.feed) state.feed = snap.feed;
  syncHud();
}

function updatePhysics(dt) {
  if (!state || isModalBlocking()) return;
  if (isOnlineGuest.value) {
    updateLauncherInput(state.right, state.left, dt);
    updateAmbientLife(state.ambient, W, H, state.elapsedSeconds, dt);
    for (let i = 0; i < state.projectiles.length; i += 1) {
      state.projectiles[i].x += state.projectiles[i].vx * dt;
      state.projectiles[i].y += state.projectiles[i].vy * dt;
    }
    netAccum += dt;
    if (netAccum >= 0.05) {
      netAccum = 0;
      const rl = state.right.launcher;
      mp.sendPacket('MP_ARENA_INPUT', {
        roomId: props.onlineCtx.roomId,
        x: Math.round(rl.x),
        y: Math.round(rl.y),
        aimAngle: Number(rl.aimAngle.toFixed(3)),
        charging: rl.charging,
        charge: Number(rl.charge.toFixed(2)),
      });
    }
    return;
  }
  if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 26);

  if (state.phase === 'OPENING') {
    state.openingTimer = Math.max(0, state.openingTimer - dt);
    if (state.openingTimer <= 0) {
      state.phase = 'FIGHT';
      bannerText.value = '🥁 TOÀN QUÂN XUNG PHONG!';
      playArenaSfx('drum', muted.value);
      setTimeout(() => { if (bannerText.value.includes('XUNG PHONG')) bannerText.value = ''; }, 1400);
    }
  } else if (state.phase === 'FIGHT') {
    state.elapsedSeconds += dt;

    state.grainTickTimer -= dt;
    if (state.grainTickTimer <= 0) {
      state.grainTickTimer = 3;
      const leftCombat = state.left.blocks.filter((b) => b.alive && !['FORT', 'DEPOT'].includes(b.type)).length;
      const rightCombat = state.right.blocks.filter((b) => b.alive && !['FORT', 'DEPOT'].includes(b.type)).length;
      state.left.launcher.grain = Math.max(0, Math.round(state.left.launcher.grain - leftCombat * 1.3));
      state.right.launcher.grain = Math.max(0, Math.round(state.right.launcher.grain - rightCombat * 1.3));
    }

    state.crateSpawnTimer -= dt;
    if (state.crateSpawnTimer <= 0) {
      state.crateSpawnTimer = 9;
      if (state.grainCrates.length < 2) {
        const lane = Math.floor(Math.random() * TERRITORY_COUNT);
        state.grainCrates.push({
          id: `${Date.now()}-${Math.random()}`,
          x: CENTER_X + (Math.random() - 0.5) * (CENTER_ZONE_W - 95),
          y: BOARD_TOP + lane * TERRITORY_H + TERRITORY_H / 2,
          radius: 23,
          pulse: 0,
        });
        pushFeed(`🌾 Xe lương thả +${ARENA_CONSTANTS.CRATE_GRAIN_VALUE}🌾 tại Ô Trung Tuyến ${lane + 1}!`);
      }
    }
  }

  updateLauncherInput(state.left, state.right, dt);
  updateLauncherInput(state.right, state.left, dt);

  for (let i = state.grainCrates.length - 1; i >= 0; i -= 1) {
    const cr = state.grainCrates[i];
    cr.pulse += dt * 4;
    let pickedSide = null;
    if (Math.hypot(state.left.launcher.x - cr.x, state.left.launcher.y - cr.y) < cr.radius + 24) pickedSide = state.left;
    else if (Math.hypot(state.right.launcher.x - cr.x, state.right.launcher.y - cr.y) < cr.radius + 24) pickedSide = state.right;
    if (pickedSide) {
      pickedSide.launcher.grain = Math.min(pickedSide.launcher.maxGrain, pickedSide.launcher.grain + ARENA_CONSTANTS.CRATE_GRAIN_VALUE);
      const who = pickedSide.launcher.side === 'left' ? props.matchConfig.left.region.short : props.matchConfig.right.region.short;
      spawnParticles(cr.x, cr.y, '#ffe473', 14, 160);
      spawnFloat(cr.x, cr.y - 20, `🌾 ${who} +${ARENA_CONSTANTS.CRATE_GRAIN_VALUE} LƯƠNG!`, '#ffe985');
      pushFeed(`🌾 ${who} thu hoạch Hòm Lương (+${ARENA_CONSTANTS.CRATE_GRAIN_VALUE}🌾)!`);
      playArenaSfx('crate', muted.value);
      state.grainCrates.splice(i, 1);
    }
  }

  for (const sideObj of [state.left, state.right]) {
    for (let i = 0; i < sideObj.blocks.length; i += 1) {
      const b = sideObj.blocks[i];
      if (!b.alive && b.fallProgress < 1) b.fallProgress = Math.min(1, b.fallProgress + dt * 4.2);
      if (b.flashTimer > 0) b.flashTimer = Math.max(0, b.flashTimer - dt);
      if (b.tempShieldTimer > 0) {
        b.tempShieldTimer = Math.max(0, b.tempShieldTimer - dt);
        if (b.tempShieldTimer <= 0 && b.hiddenItem !== 'KHIEN_KIEN_CO') b.shieldHp = 0;
      }
    }
  }

  if (state.phase === 'FIGHT') {
    const leftCapRate = 60 * (1 + Number(state.left.launcher.buffs?.captureBonus || 0));
    const rightCapRate = 60 * (1 + Number(state.right.launcher.buffs?.captureBonus || 0));
    for (let i = 0; i < state.territoryCells.length; i += 1) {
      const cell = state.territoryCells[i];
      const leftIn = state.left.launcher.x >= cell.x && state.left.launcher.x <= cell.x + cell.w && state.left.launcher.y >= cell.y && state.left.launcher.y <= cell.y + cell.h;
      const rightIn = state.right.launcher.x >= cell.x && state.right.launcher.x <= cell.x + cell.w && state.right.launcher.y >= cell.y && state.right.launcher.y <= cell.y + cell.h;
      const prevOwner = cell.owner;
      if (leftIn && !rightIn) cell.progress = Math.max(-100, cell.progress - dt * leftCapRate);
      else if (rightIn && !leftIn) cell.progress = Math.min(100, cell.progress + dt * rightCapRate);
      if (cell.progress <= -95) cell.owner = 'left';
      else if (cell.progress >= 95) cell.owner = 'right';
      if (cell.owner && cell.owner !== prevOwner) {
        const who = cell.owner === 'left' ? props.matchConfig.left.region.short : props.matchConfig.right.region.short;
        spawnFloat(CENTER_X, cell.y + cell.h / 2, `🚩 ${who} CHIẾM Ô ${cell.row + 1}!`, '#ffe38c');
        playArenaSfx('capture', muted.value);
      }
    }
  }

  updateAmbientLife(state.ambient, W, H, state.elapsedSeconds, dt);
  for (let i = state.customRoads.length - 1; i >= 0; i -= 1) {
    state.customRoads[i].timer -= dt;
    if (state.customRoads[i].timer <= 0) state.customRoads.splice(i, 1);
  }
  for (let i = state.tempCamps.length - 1; i >= 0; i -= 1) {
    const camp = state.tempCamps[i];
    camp.timer -= dt;
    const ownerSide = camp.side === 'left' ? state.left : state.right;
    ownerSide.launcher.grain = Math.min(ownerSide.launcher.maxGrain, ownerSide.launcher.grain + ENGINEERING_RULES.ARENA.CAMP_GRAIN_REGEN_PER_SEC * dt);
    if (camp.timer <= 0 || camp.hp <= 0) {
      spawnParticles(camp.x, camp.y, '#d8b472', 12, 150);
      state.tempCamps.splice(i, 1);
    }
  }

  for (let i = state.projectiles.length - 1; i >= 0; i -= 1) {
    const p = state.projectiles[i];
    p.trail.push({ x: p.x, y: p.y });
    if (p.trail.length > 6) p.trail.shift();
    const onRoad = state.customRoads.some((rd) => rd.side === p.side && Math.abs(p.y - rd.y) <= rd.h / 2 && p.x >= rd.x1 && p.x <= rd.x2);
    const speedBoost = onRoad ? (1 + ENGINEERING_RULES.ARENA.ROAD_SPEED_BOOST) : 1;
    p.x += p.vx * speedBoost * dt;
    p.y += p.vy * speedBoost * dt;

    if (p.x < 12 || p.x > W - 12 || p.y < BOARD_TOP || p.y > BOARD_BOTTOM) {
      state.projectiles.splice(i, 1);
      continue;
    }

    const attackerSide = p.side === 'left' ? state.left : state.right;
    const victimSide = p.side === 'left' ? state.right : state.left;

    let hitCamp = false;
    for (let k = state.tempCamps.length - 1; k >= 0; k -= 1) {
      const camp = state.tempCamps[k];
      if (camp.side === p.side) continue;
      if (Math.abs(p.x - camp.x) <= camp.w / 2 + p.radius && Math.abs(p.y - camp.y) <= camp.h / 2 + p.radius) {
        hitCamp = true;
        camp.hp -= p.damage;
        spawnParticles(camp.x, camp.y, '#f2c97a', 12, 160);
        spawnFloat(camp.x, camp.y - 26, camp.hp <= 0 ? '💥 SẬP DOANH TRẠI TẠM!' : `🏕️ Chắn đạn (${camp.hp} HP)`, '#ffd885');
        playArenaSfx('shield', muted.value);
        break;
      }
    }
    if (hitCamp) { state.projectiles.splice(i, 1); continue; }

    let hitCrate = false;
    for (let c = state.grainCrates.length - 1; c >= 0; c -= 1) {
      const cr = state.grainCrates[c];
      if (Math.hypot(p.x - cr.x, p.y - cr.y) <= cr.radius + p.radius) {
        hitCrate = true;
        attackerSide.launcher.grain = Math.min(attackerSide.launcher.maxGrain, attackerSide.launcher.grain + ARENA_CONSTANTS.CRATE_GRAIN_VALUE);
        const who = attackerSide.launcher.side === 'left' ? props.matchConfig.left.region.short : props.matchConfig.right.region.short;
        spawnParticles(cr.x, cr.y, '#ffe473', 14, 170);
        spawnFloat(cr.x, cr.y - 20, `🎯 ${who} BẮN CƯỚP +${ARENA_CONSTANTS.CRATE_GRAIN_VALUE} 🌾!`, '#ffe985');
        playArenaSfx('crate', muted.value);
        state.grainCrates.splice(c, 1);
        break;
      }
    }
    if (hitCrate) { state.projectiles.splice(i, 1); continue; }

    let hit = false;
    for (let bi = 0; bi < victimSide.blocks.length; bi += 1) {
      const b = victimSide.blocks[bi];
      if (!b.alive) continue;
      if (Math.abs(p.x - b.x) <= b.w / 2 + p.radius && Math.abs(p.y - b.y) <= b.h / 2 + p.radius) {
        hit = true;
        b.flashTimer = 0.22;
        if (b.shieldHp > 0) {
          b.shieldHp = Math.max(0, b.shieldHp - p.damage);
          spawnParticles(b.x + (b.side === 'left' ? 16 : -16), b.y, '#7fd1ff', 8, 140);
          spawnFloat(b.x, b.y - 24, b.shieldHp <= 0 ? '🛡️ VỠ KHIÊN!' : '🛡️ CHẮN ĐẠN!', '#8ad8ff');
          playArenaSfx('shield', muted.value);
          if (b.shieldHp <= 0 && b.hiddenItem === 'KHIEN_KIEN_CO') victimSide.triggeredItems.push('KHIEN_KIEN_CO');
        } else {
          b.hp -= p.damage;
          if (b.hp <= 0) handleBlockFall(b, victimSide, attackerSide);
          else {
            spawnParticles(b.x, b.y, '#e8c488', 7, 120);
            spawnFloat(b.x, b.y - 20, `-${p.damage} HP`, '#ffd4a3');
            playArenaSfx('shield', muted.value);
          }
        }
        break;
      }
    }
    if (hit) state.projectiles.splice(i, 1);
  }

  for (let i = state.particles.length - 1; i >= 0; i -= 1) {
    const pt = state.particles[i];
    pt.x += pt.vx * dt; pt.y += pt.vy * dt; pt.vx *= 0.94; pt.vy *= 0.94; pt.life -= dt;
    if (pt.life <= 0) state.particles.splice(i, 1);
  }
  for (let i = state.floats.length - 1; i >= 0; i -= 1) {
    const fl = state.floats[i];
    fl.y -= 32 * dt; fl.life -= dt;
    if (fl.life <= 0) state.floats.splice(i, 1);
  }

  const leftCombatAlive = state.left.blocks.filter((b) => b.alive && !['FORT', 'DEPOT'].includes(b.type)).length;
  const rightCombatAlive = state.right.blocks.filter((b) => b.alive && !['FORT', 'DEPOT'].includes(b.type)).length;
  if (state.phase === 'FIGHT' && (leftCombatAlive <= 0 || rightCombatAlive <= 0)) {
    finishRound(leftCombatAlive > 0 ? 'left' : 'right', false);
  }
  hudAccum += dt;
  if (hudAccum >= 0.2 || roundEnded.value) {
    hudAccum = 0;
    syncHud();
  }
  if (isOnline.value && props.onlineCtx?.isHost) {
    netAccum += dt;
    if (netAccum >= 0.065) {
      netAccum = 0;
      broadcastArenaState();
    }
  }
}

function concedeRound(concedingSide) {
  if (roundEnded.value) return;
  const who = concedingSide === 'left' ? props.matchConfig.left.region.name : props.matchConfig.right.region.name;
  if (!window.confirm(`${who} rút lui đầu hàng Hiệp ${state.roundNumber}? Quân còn sống trên bàn sẽ được giữ lại an toàn cho hiệp sau!`)) return;
  finishRound(concedingSide === 'left' ? 'right' : 'left', true);
}

function finishRound(winner, conceded = false) {
  if (roundEnded.value) return;
  roundEnded.value = true;
  state.phase = 'ENDED';

  const leftTerritory = state.territoryCells.filter((c) => c.owner === 'left').length;
  const rightTerritory = state.territoryCells.filter((c) => c.owner === 'right').length;

  const summarizeSide = (sideObj) => {
    const fallenNormal = sideObj.blocks.filter((b) => !b.alive && b.type === 'NORMAL' && b.name !== 'Hộ vệ tướng').length;
    const fallenElite = sideObj.blocks.filter((b) => !b.alive && b.type === 'ELITE').length;
    const fallenGenerals = sideObj.blocks.filter((b) => !b.alive && b.type === 'GENERAL').map((b) => b.generalRole);
    const aliveCombat = sideObj.blocks.filter((b) => b.alive && !['FORT', 'DEPOT'].includes(b.type)).length;
    return { fallenNormal, fallenElite, fallenGenerals, aliveCombat, hasHauUng: sideObj.launcher.hasHauUng, triggeredItems: [...new Set(sideObj.triggeredItems)] };
  };

  const leftSum = summarizeSide(state.left);
  const rightSum = summarizeSide(state.right);

  const leftLossNormal = winner === 'right' && leftSum.hasHauUng ? Math.ceil(leftSum.fallenNormal * 0.5) : leftSum.fallenNormal;
  const leftLossElite = winner === 'right' && leftSum.hasHauUng ? Math.floor(leftSum.fallenElite * 0.5) : leftSum.fallenElite;
  const rightLossNormal = winner === 'left' && rightSum.hasHauUng ? Math.ceil(rightSum.fallenNormal * 0.5) : rightSum.fallenNormal;
  const rightLossElite = winner === 'left' && rightSum.hasHauUng ? Math.floor(rightSum.fallenElite * 0.5) : rightSum.fallenElite;

  bannerText.value = conceded
    ? `🏳️ ${winner === 'left' ? props.matchConfig.left.region.name : props.matchConfig.right.region.name} THẮNG HIỆP ${state.roundNumber} (ĐỐI THỦ RÚT LUI)!`
    : `🏆 ${winner === 'left' ? props.matchConfig.left.region.name : props.matchConfig.right.region.name} QUÉT SẠCH HIỆP ${state.roundNumber}!`;
  playArenaSfx('drum', muted.value);

  const report = {
    roundNumber: state.roundNumber,
    winner,
    conceded,
    leftTerritory,
    rightTerritory,
    leftGrainAfter: Math.round(state.left.launcher.grain),
    rightGrainAfter: Math.round(state.right.launcher.grain),
    leftLosses: { normal: leftLossNormal, elite: leftLossElite, generals: leftSum.fallenGenerals, hauUngSaved: winner === 'right' && leftSum.hasHauUng },
    rightLosses: { normal: rightLossNormal, elite: rightLossElite, generals: rightSum.fallenGenerals, hauUngSaved: winner === 'left' && rightSum.hasHauUng },
    leftKnockedEnemy: rightSum.fallenNormal + rightSum.fallenElite + rightSum.fallenGenerals.length,
    rightKnockedEnemy: leftSum.fallenNormal + leftSum.fallenElite + leftSum.fallenGenerals.length,
    triggeredItems: { left: leftSum.triggeredItems, right: rightSum.triggeredItems },
  };
  emit('round-recorded', report);
  if (isOnline.value && props.onlineCtx?.isHost && !isSpectator.value) {
    mp.sendPacket('MP_MATCH_END', { roomId: props.onlineCtx.roomId, result: report });
  }
  setTimeout(() => {
    emit('round-end', report);
  }, 1500);
}

function syncHud() {
  if (!state) return;
  const l = state.left.launcher;
  const r = state.right.launcher;
  const lSkillKey = formatBindingLabel(props.controlProfiles?.left?.bindings?.skill);
  const rSkillKey = formatBindingLabel(props.controlProfiles?.right?.bindings?.skill);
  hud.value = {
    phase: state.phase,
    openingTimer: Math.ceil(state.openingTimer),
    elapsedSeconds: Math.floor(state.elapsedSeconds),
    biome: state.biome ? { icon: state.biome.icon, name: state.biome.name, summary: state.biome.summary } : null,
    leftAlive: state.left.blocks.filter((b) => b.alive && !['FORT', 'DEPOT'].includes(b.type)).length,
    rightAlive: state.right.blocks.filter((b) => b.alive && !['FORT', 'DEPOT'].includes(b.type)).length,
    leftTerritory: state.territoryCells.filter((c) => c.owner === 'left').length,
    rightTerritory: state.territoryCells.filter((c) => c.owner === 'right').length,
    leftGrain: Math.round(l.grain),
    rightGrain: Math.round(r.grain),
    leftGrainStatus: evaluateGrainStatus(l.grain, l.maxGrain).code,
    rightGrainStatus: evaluateGrainStatus(r.grain, r.maxGrain).code,
    leftStun: Number(l.stunTimer.toFixed(1)),
    rightStun: Number(r.stunTimer.toFixed(1)),
    leftPrecision: Number(l.precisionTimer.toFixed(1)),
    rightPrecision: Number(r.precisionTimer.toFixed(1)),
    leftSkillReady: l.pho2Ready || l.pho1Ready,
    rightSkillReady: r.pho2Ready || r.pho1Ready,
    leftSkillLabel: l.pho2Ready ? `Tái Định (${lSkillKey})` : l.pho1Ready ? `Đỡ Đạn (${lSkillKey})` : 'Đã dùng',
    rightSkillLabel: r.pho2Ready ? `Tái Định (${rSkillKey})` : r.pho1Ready ? `Đỡ Đạn (${rSkillKey})` : 'Đã dùng',
    leftOpeningShot: l.openingShotLeft > 0,
    rightOpeningShot: r.openingShotLeft > 0,
    feed: state.feed.slice(0, 24),
  };
}

// Không tạo LinearGradient mỗi frame => giảm 90% rác bộ nhớ GPU, giữ 60fps kể cả khi có 80 quân trên sân!
function drawWoodBlock(ctx, b) {
  ctx.save();
  ctx.translate(b.x, b.y);
  if (!b.alive) {
    ctx.globalAlpha = Math.max(0.2, 1 - b.fallProgress * 0.72);
    ctx.rotate(b.fallDir * b.fallProgress * 1.38);
    ctx.translate(b.fallDir * b.fallProgress * 14, b.fallProgress * 9);
  }

  ctx.fillStyle = 'rgba(0,0,0,0.42)';
  ctx.fillRect(-b.w / 2 + 4, -b.h / 2 + 5, b.w, b.h);

  let fillCol = '#cfa668';
  if (b.flashTimer > 0) fillCol = '#fff6d8';
  else if (b.type === 'DEPOT') fillCol = '#b88b2e';
  else if (b.type === 'FORT') fillCol = '#7a6042';
  else if (b.type === 'GENERAL') fillCol = b.side === 'left' ? '#c24034' : '#2f72b8';
  else if (b.type === 'ELITE') fillCol = '#359e72';

  ctx.fillStyle = fillCol;
  ctx.strokeStyle = b.type === 'DEPOT' ? '#ffe484' : b.type === 'GENERAL' ? '#f7d26f' : b.type === 'ELITE' ? '#aef2d2' : '#4a351d';
  ctx.lineWidth = b.type === 'GENERAL' || b.type === 'DEPOT' ? 2.6 : 1.6;
  ctx.fillRect(-b.w / 2, -b.h / 2, b.w, b.h);
  ctx.strokeRect(-b.w / 2, -b.h / 2, b.w, b.h);

  // Vệt sáng cạnh trên khối gỗ (tạo khối 3D siêu nhẹ thay cho gradient!)
  ctx.fillStyle = 'rgba(255,250,230,0.16)';
  ctx.fillRect(-b.w / 2 + 2, -b.h / 2 + 2, b.w - 4, 6);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  if (b.type === 'DEPOT') {
    ctx.font = '22px Segoe UI Emoji, sans-serif';
    ctx.fillText('🌾', 0, -7);
    ctx.font = 'bold 11px sans-serif';
    ctx.fillStyle = '#fff0b3';
    ctx.fillText(`KHO ${b.hp}/${b.maxHp}`, 0, 17);
  } else if (b.type === 'GENERAL') {
    ctx.font = '22px Segoe UI Emoji, sans-serif';
    ctx.fillStyle = '#fff';
    ctx.fillText(b.badge, 0, -11);
    ctx.font = 'bold 10.5px sans-serif';
    ctx.fillStyle = '#ffebb3';
    ctx.fillText(b.titleShort, 0, 10);
    ctx.font = '9px sans-serif';
    ctx.fillStyle = '#e5d4b3';
    ctx.fillText(b.shortName, 0, 23);
  } else if (b.type === 'ELITE') {
    ctx.font = 'bold 17px sans-serif';
    ctx.fillStyle = '#fff6bd';
    ctx.fillText('★', 0, -5);
    ctx.font = 'bold 10px sans-serif';
    ctx.fillStyle = '#d4ffe8';
    ctx.fillText('TINH', 0, 13);
  } else if (b.type === 'FORT') {
    ctx.font = 'bold 12px sans-serif';
    ctx.fillStyle = '#f2deb8';
    ctx.fillText(`🧱${b.hp}`, 0, 0);
  } else {
    ctx.font = 'bold 10px sans-serif';
    ctx.fillStyle = '#332210';
    ctx.fillText('LÍNH', 0, 0);
  }

  if (b.alive && b.maxHp > 1 && b.type !== 'FORT' && b.type !== 'DEPOT') {
    for (let h = 0; h < b.maxHp; h += 1) {
      ctx.fillStyle = h < b.hp ? '#7cf09d' : '#3a2b1d';
      ctx.beginPath();
      ctx.arc(-5 + h * 10, -b.h / 2 - 8, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  if (b.alive && b.shieldHp > 0) {
    const sx = b.side === 'left' ? b.w / 2 + 5 : -b.w / 2 - 12;
    ctx.fillStyle = b.tempShieldTimer > 0 ? '#69c9ff' : '#d8b56c';
    ctx.strokeStyle = '#fff3c9';
    ctx.lineWidth = 1.6;
    ctx.fillRect(sx, -b.h / 2 - 3, 7, b.h + 6);
    ctx.strokeRect(sx, -b.h / 2 - 3, 7, b.h + 6);
  }

  ctx.restore();
}

function drawLauncher(ctx, l) {
  ctx.save();
  ctx.translate(l.x, l.y);

  if (l.stunTimer > 0) {
    ctx.strokeStyle = '#c978ff';
    ctx.lineWidth = 3.5;
    ctx.setLineDash([7, 4]);
    ctx.beginPath();
    ctx.arc(0, 0, 36, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#ebd0ff';
    ctx.font = 'bold 14px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`⚡ CHOÁNG ${l.stunTimer.toFixed(1)}s`, 0, -42);
  }

  const aimLen = l.precisionTimer > 0 ? 950 : 190 + l.charge * 160;
  ctx.strokeStyle = l.precisionTimer > 0 ? 'rgba(255,226,106,0.92)' : 'rgba(246,231,195,0.44)';
  ctx.lineWidth = l.precisionTimer > 0 ? 3 : 2;
  if (l.precisionTimer <= 0) ctx.setLineDash([8, 8]);
  ctx.beginPath();
  ctx.moveTo(Math.cos(l.aimAngle) * 24, Math.sin(l.aimAngle) * 24);
  ctx.lineTo(Math.cos(l.aimAngle) * aimLen, Math.sin(l.aimAngle) * aimLen);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.rotate(l.aimAngle);
  const pullBack = -12 - l.charge * 24;
  ctx.strokeStyle = l.precisionTimer > 0 ? '#ffe673' : '#f2c97d';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(14, -18);
  ctx.lineTo(pullBack, 0);
  ctx.lineTo(14, 18);
  ctx.stroke();

  ctx.fillStyle = l.color;
  ctx.strokeStyle = '#f8e4ba';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.arc(0, 0, 21, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.strokeStyle = '#e8c488';
  ctx.lineWidth = 4.6;
  ctx.beginPath();
  ctx.moveTo(6, -8); ctx.lineTo(19, -19);
  ctx.moveTo(6, 8); ctx.lineTo(19, 19);
  ctx.stroke();

  if (l.charging) {
    ctx.fillStyle = '#fff2b8';
    ctx.beginPath();
    ctx.arc(pullBack, 0, 7.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  const pTag = l.isAi
    ? `AI (${l.aiTier.rank.split(' ')[0]})`
    : `${l.side === 'left' ? 'P1' : 'P2'} (${ARENA_CONTROL_PRESETS[props.controlProfiles?.[l.side]?.preset]?.short || 'Tùy chỉnh'})`;
  ctx.font = 'bold 12px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffeab8';
  ctx.fillText(pTag, l.x, l.y - 29);

  if (l.charging) {
    ctx.fillStyle = 'rgba(0,0,0,0.7)';
    ctx.fillRect(l.x - 30, l.y + 28, 60, 8);
    ctx.fillStyle = l.charge >= 0.8 ? '#ff6f59' : '#f0c659';
    ctx.fillRect(l.x - 30, l.y + 28, 60 * l.charge, 8);
  }
}

function render() {
  const ctx = cachedCtx;
  if (!ctx || !state) return;

  // Blit nền 1:1 pixel (0 downscale, 60fps tuyệt đối!)
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  if (bgCanvas) ctx.drawImage(bgCanvas, 0, 0);
  ctx.setTransform(pixelScale, 0, 0, pixelScale, 0, 0);

  ctx.save();
  if (state.shake > 0) ctx.translate((Math.random() - 0.5) * state.shake, (Math.random() - 0.5) * state.shake);

  ctx.fillStyle = 'rgba(20, 15, 10, 0.42)';
  ctx.fillRect(24, BOARD_TOP - 8, W - 48, BOARD_H + 16);
  ctx.strokeStyle = '#c49d56';
  ctx.lineWidth = 3.5;
  ctx.strokeRect(24, BOARD_TOP - 8, W - 48, BOARD_H + 16);

  // Đường Đá Tiến Quân
  for (let i = 0; i < state.customRoads.length; i += 1) {
    const rd = state.customRoads[i];
    ctx.fillStyle = 'rgba(196, 150, 74, 0.28)';
    ctx.strokeStyle = rd.color;
    ctx.lineWidth = 2.6;
    ctx.fillRect(rd.x1, rd.y - rd.h / 2, rd.x2 - rd.x1, rd.h);
    ctx.strokeRect(rd.x1, rd.y - rd.h / 2, rd.x2 - rd.x1, rd.h);

    ctx.strokeStyle = 'rgba(255, 232, 156, 0.55)';
    ctx.lineWidth = 2.2;
    ctx.setLineDash([14, 10]);
    ctx.beginPath(); ctx.moveTo(rd.x1 + 12, rd.y); ctx.lineTo(rd.x2 - 12, rd.y); ctx.stroke();
    ctx.setLineDash([]);

    ctx.font = 'bold 13px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fff0aa';
    ctx.fillText(`🛤️ ĐƯỜNG ĐÁ +38% TỐC (${Math.ceil(rd.timer)}s)`, (rd.x1 + rd.x2) / 2, rd.y - rd.h / 2 - 8);
  }

  // Doanh Trại Tạm
  for (let i = 0; i < state.tempCamps.length; i += 1) {
    const camp = state.tempCamps[i];
    ctx.fillStyle = camp.color;
    ctx.strokeStyle = '#ffe585';
    ctx.lineWidth = 3;
    ctx.fillRect(camp.x - camp.w / 2, camp.y - camp.h / 2, camp.w, camp.h);
    ctx.strokeRect(camp.x - camp.w / 2, camp.y - camp.h / 2, camp.w, camp.h);
    ctx.font = '22px Segoe UI Emoji, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('🏕️', camp.x, camp.y - 8);
    ctx.font = 'bold 12px sans-serif';
    ctx.fillStyle = '#fff';
    ctx.fillText(`${camp.hp}HP · ${Math.ceil(camp.timer)}s`, camp.x, camp.y + 20);
  }

  // Lưới 6×7 siêu rộng 2 bên
  ctx.strokeStyle = 'rgba(232, 200, 121, 0.1)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  for (let row = 0; row < ROWS; row += 1) {
    const y = BOARD_TOP + row * LANE_H;
    ctx.moveTo(28, y); ctx.lineTo(W - 28, y);
  }
  ctx.stroke();
  for (let row = 0; row < ROWS; row += 1) {
    const y = BOARD_TOP + row * LANE_H;
    for (let c = 0; c < COLS; c += 1) {
      ctx.strokeRect(LEFT_COL_X[c] - 54, y + 8, 108, LANE_H - 16);
      ctx.strokeRect(RIGHT_COL_X[c] - 54, y + 8, 108, LANE_H - 16);
    }
  }

  // 5 Ô Lãnh Thổ Trung Tuyến
  for (let i = 0; i < state.territoryCells.length; i += 1) {
    const cell = state.territoryCells[i];
    ctx.fillStyle = cell.owner === 'left'
      ? `${props.matchConfig.left.region.color}3a`
      : cell.owner === 'right'
        ? `${props.matchConfig.right.region.color}3a`
        : 'rgba(232, 200, 121, 0.05)';
    ctx.fillRect(cell.x, cell.y + 3, cell.w, cell.h - 6);
    ctx.strokeStyle = cell.owner === 'left'
      ? props.matchConfig.left.region.color
      : cell.owner === 'right'
        ? props.matchConfig.right.region.color
        : 'rgba(232, 200, 121, 0.28)';
    ctx.lineWidth = cell.owner ? 2.6 : 1.2;
    ctx.strokeRect(cell.x + 2, cell.y + 5, cell.w - 4, cell.h - 10);

    const cx = cell.x + cell.w / 2;
    const cy = cell.y + cell.h / 2;
    ctx.strokeStyle = 'rgba(255,255,255,0.18)';
    ctx.lineWidth = 4.5;
    ctx.beginPath(); ctx.arc(cx, cy, 28, 0, Math.PI * 2); ctx.stroke();

    if (Math.abs(cell.progress) > 2) {
      ctx.strokeStyle = cell.progress < 0 ? props.matchConfig.left.region.color : props.matchConfig.right.region.color;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(cx, cy, 28, -Math.PI / 2, -Math.PI / 2 + (Math.abs(cell.progress) / 100) * Math.PI * 2);
      ctx.stroke();
    }
    ctx.fillStyle = '#f5e2ba';
    ctx.font = 'bold 14px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(
      cell.owner === 'left' ? `🚩 ${props.matchConfig.left.region.short}` : cell.owner === 'right' ? `🚩 ${props.matchConfig.right.region.short}` : `Ô ${cell.row + 1}`,
      cx, cy
    );
  }

  // Hòm Lương Trung Tuyến
  for (let i = 0; i < state.grainCrates.length; i += 1) {
    const cr = state.grainCrates[i];
    const glow = 28 + Math.sin(cr.pulse) * 5;
    ctx.fillStyle = 'rgba(255, 224, 110, 0.24)';
    ctx.beginPath(); ctx.arc(cr.x, cr.y, glow, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#c9972e';
    ctx.strokeStyle = '#fff0a8';
    ctx.lineWidth = 2.5;
    ctx.fillRect(cr.x - 20, cr.y - 20, 40, 40);
    ctx.strokeRect(cr.x - 20, cr.y - 20, 40, 40);
    ctx.font = '21px Segoe UI Emoji, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('🌾', cr.x, cr.y - 2);
    ctx.font = 'bold 11px sans-serif';
    ctx.fillStyle = '#fff5be';
    ctx.fillText(`+${ARENA_CONSTANTS.CRATE_GRAIN_VALUE}`, cr.x, cr.y + 29);
  }

  for (let i = 0; i < state.left.blocks.length; i += 1) if (!state.left.blocks[i].alive) drawWoodBlock(ctx, state.left.blocks[i]);
  for (let i = 0; i < state.right.blocks.length; i += 1) if (!state.right.blocks[i].alive) drawWoodBlock(ctx, state.right.blocks[i]);
  for (let i = 0; i < state.left.blocks.length; i += 1) if (state.left.blocks[i].alive) drawWoodBlock(ctx, state.left.blocks[i]);
  for (let i = 0; i < state.right.blocks.length; i += 1) if (state.right.blocks[i].alive) drawWoodBlock(ctx, state.right.blocks[i]);

  drawLauncher(ctx, state.left.launcher);
  drawLauncher(ctx, state.right.launcher);

  // Tâm ngắm chuột trực quan khi có người chơi dùng chế độ Chuột!
  const anyMouseUser = activeHumanSides.value.some((s) => profileForSide(s)?.usesMouseAim);
  if (anyMouseUser && mouseWorld.active && !isModalBlocking()) {
    ctx.strokeStyle = 'rgba(255, 232, 130, 0.82)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(mouseWorld.x, mouseWorld.y, 14, 0, Math.PI * 2);
    ctx.moveTo(mouseWorld.x - 22, mouseWorld.y); ctx.lineTo(mouseWorld.x - 8, mouseWorld.y);
    ctx.moveTo(mouseWorld.x + 8, mouseWorld.y); ctx.lineTo(mouseWorld.x + 22, mouseWorld.y);
    ctx.moveTo(mouseWorld.x, mouseWorld.y - 22); ctx.lineTo(mouseWorld.x, mouseWorld.y - 8);
    ctx.moveTo(mouseWorld.x, mouseWorld.y + 8); ctx.lineTo(mouseWorld.x, mouseWorld.y + 22);
    ctx.stroke();
  }

  for (let i = 0; i < state.projectiles.length; i += 1) {
    const p = state.projectiles[i];
    for (let t = 0; t < p.trail.length; t += 1) {
      const pt = p.trail[t];
      ctx.fillStyle = p.precision ? `rgba(255,226,106,${(t + 1) / 9})` : `rgba(246,214,154,${(t + 1) / 11})`;
      ctx.beginPath(); ctx.arc(pt.x, pt.y, p.radius * ((t + 2) / (p.trail.length + 2)), 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = p.color;
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  }

  for (let i = 0; i < state.particles.length; i += 1) {
    const pt = state.particles[i];
    ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
    ctx.fillStyle = pt.color;
    ctx.fillRect(pt.x - pt.size / 2, pt.y - pt.size / 2, pt.size, pt.size);
  }
  ctx.globalAlpha = 1;
  drawAmbientLife(ctx, state.ambient, state.elapsedSeconds);

  for (let i = 0; i < state.floats.length; i += 1) {
    const fl = state.floats[i];
    ctx.globalAlpha = Math.min(1, fl.life / 0.45);
    ctx.font = 'bold 16px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#000';
    ctx.fillText(fl.text, fl.x + 1.5, fl.y + 1.5);
    ctx.fillStyle = fl.color;
    ctx.fillText(fl.text, fl.x, fl.y);
  }
  ctx.globalAlpha = 1;
  ctx.restore();
}

function loop(timestamp) {
  if (document.visibilityState !== 'visible') {
    rafId = null;
    return;
  }
  const dt = Math.min(0.05, Math.max(0.001, (timestamp - lastFrame) / 1000));
  lastFrame = timestamp;
  updatePhysics(dt);
  render();
  rafId = window.requestAnimationFrame(loop);
}

function clearInputs() {
  heldInputs.clear();
}

function handleVisibilitySleep() {
  clearInputs();
  if (document.visibilityState === 'visible') {
    lastFrame = performance.now();
    if (!rafId) rafId = window.requestAnimationFrame(loop);
  } else if (rafId) {
    window.cancelAnimationFrame(rafId);
    rafId = null;
  }
}

function onKeyDown(e) {
  if (showControls.value) return;
  if (boundKeySet.value.has(e.code)) {
    e.preventDefault();
    e.stopPropagation();
    if (document.activeElement?.tagName === 'BUTTON') document.activeElement.blur();
  }
  heldInputs.add(e.code);
  if (!state || isModalBlocking() || e.repeat) return;

  for (const side of activeHumanSides.value) {
    const actionId = resolveArenaActionForInput(profileForSide(side), e.code);
    if (actionId) triggerInstantAction(side, actionId);
  }
}

function onKeyUp(e) {
  heldInputs.delete(e.code);
}

function canvasCoords(e) {
  const rect = canvasRef.value.getBoundingClientRect();
  const canvasRatio = W / H;
  const boxRatio = rect.width / Math.max(1, rect.height);
  let drawW = rect.width;
  let drawH = rect.height;
  let offX = 0;
  let offY = 0;
  if (boxRatio > canvasRatio) {
    drawW = rect.height * canvasRatio;
    offX = (rect.width - drawW) / 2;
  } else {
    drawH = rect.width / canvasRatio;
    offY = (rect.height - drawH) / 2;
  }
  return {
    x: ((e.clientX - rect.left - offX) / Math.max(1, drawW)) * W,
    y: ((e.clientY - rect.top - offY) / Math.max(1, drawH)) * H,
  };
}

function onPointerMove(e) {
  if (!canvasRef.value) return;
  const pt = canvasCoords(e);
  mouseWorld.x = pt.x;
  mouseWorld.y = pt.y;
  mouseWorld.active = true;
}

function onPointerDown(e) {
  if (!state || isModalBlocking()) return;
  if (e.button >= 1) e.preventDefault();
  const pt = canvasCoords(e);
  mouseWorld.x = pt.x;
  mouseWorld.y = pt.y;
  mouseWorld.active = true;

  const mouseCode = `Mouse${e.button}`;
  heldInputs.add(mouseCode);

  for (const side of activeHumanSides.value) {
    const actionId = resolveArenaActionForInput(profileForSide(side), mouseCode);
    if (actionId) triggerInstantAction(side, actionId);
  }
}

function onPointerUp(e) {
  heldInputs.delete(`Mouse${e.button}`);
}

function onCanvasWheel(e) {
  if (!state || isModalBlocking()) return;
  const wheelCode = e.deltaY < 0 ? 'WheelUp' : 'WheelDown';
  for (const side of activeHumanSides.value) {
    const actionId = resolveArenaActionForInput(profileForSide(side), wheelCode);
    if (actionId) {
      e.preventDefault();
      triggerInstantAction(side, actionId);
      return;
    }
  }
}

function blockSideBrowserNav(e) {
  if (e.button === 3 || e.button === 4) {
    e.preventDefault();
    e.stopPropagation();
  }
}

async function toggleFullscreen() {
  const el = shellRef.value;
  try {
    if (!document.fullscreenElement && !document.webkitFullscreenElement) {
      if (el?.requestFullscreen) { await el.requestFullscreen(); isBrowserFullscreen.value = true; return; }
      if (el?.webkitRequestFullscreen) { el.webkitRequestFullscreen(); isBrowserFullscreen.value = true; return; }
      isPseudoFullscreen.value = !isPseudoFullscreen.value;
    } else {
      if (document.exitFullscreen) await document.exitFullscreen();
      else if (document.webkitExitFullscreen) document.webkitExitFullscreen();
      isBrowserFullscreen.value = false;
      isPseudoFullscreen.value = false;
    }
  } catch {
    isPseudoFullscreen.value = !isPseudoFullscreen.value;
  }
  document.activeElement?.blur?.();
}

function onFullscreenChange() {
  isBrowserFullscreen.value = Boolean(document.fullscreenElement || document.webkitFullscreenElement);
}

onMounted(() => {
  releaseFocus = acquireFocusMode('ARENA_BATTLE');
  initRound();
  if (props.onlineCtx?.initialSnapshot?.kind === 'ARENA' && props.onlineCtx.initialSnapshot.data) {
    applyArenaState(props.onlineCtx.initialSnapshot.data);
  }
  if (isOnline.value) {
    if (isOnlineGuest.value) mp.sendPacket('MP_SYNC_REQUEST', { roomId: props.onlineCtx.roomId });
    unsubMp = mp.onPacket(({ type, payload }) => {
      if (!state || payload?.roomId !== props.onlineCtx?.roomId) return;
      if (props.onlineCtx.isHost && !isSpectator.value && type === 'MP_SYNC_REQUEST') {
        broadcastArenaState();
      } else if (props.onlineCtx.isHost && !isSpectator.value && type === 'MP_ARENA_INPUT') {
        const rl = state.right.launcher;
        if (typeof payload.x === 'number') rl.x = payload.x;
        if (typeof payload.y === 'number') rl.y = payload.y;
        if (typeof payload.aimAngle === 'number') rl.aimAngle = payload.aimAngle;
        if (typeof payload.charging === 'boolean') rl.charging = payload.charging;
        if (typeof payload.charge === 'number') rl.charge = payload.charge;
        if (typeof payload.firePower === 'number') fireSlingshot(state.right, payload.firePower);
        if (payload.instantAction) triggerInstantAction('right', payload.instantAction);
      } else if (isOnlineGuest.value && (type === 'MP_ARENA_STATE' || (type === 'MP_RESUME_SNAPSHOT' && payload.snapshot?.kind === 'ARENA'))) {
        applyArenaState(type === 'MP_RESUME_SNAPSHOT' ? payload.snapshot.data : payload.snapshot);
      } else if (type === 'MP_MATCH_END' && payload?.result) {
        roundEnded.value = true;
        emit('round-end', payload.result);
      }
    });
  }
  window.addEventListener('keydown', onKeyDown, { capture: true, passive: false });
  window.addEventListener('keyup', onKeyUp, { capture: true });
  window.addEventListener('mouseup', onPointerUp, { capture: true });
  window.addEventListener('mouseup', blockSideBrowserNav, { capture: true, passive: false });
  window.addEventListener('auxclick', blockSideBrowserNav, { capture: true, passive: false });
  window.addEventListener('blur', clearInputs);
  document.addEventListener('visibilitychange', handleVisibilitySleep);
  document.addEventListener('fullscreenchange', onFullscreenChange);
  lastFrame = performance.now();
  rafId = window.requestAnimationFrame(loop);
});

onBeforeUnmount(() => {
  if (unsubMp) { unsubMp(); unsubMp = null; }
  if (releaseFocus) { releaseFocus(); releaseFocus = null; }
  if (rafId) window.cancelAnimationFrame(rafId);
  if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {});
  window.removeEventListener('keydown', onKeyDown, { capture: true });
  window.removeEventListener('keyup', onKeyUp, { capture: true });
  window.removeEventListener('mouseup', onPointerUp, { capture: true });
  window.removeEventListener('mouseup', blockSideBrowserNav, { capture: true });
  window.removeEventListener('auxclick', blockSideBrowserNav, { capture: true });
  window.removeEventListener('blur', clearInputs);
  document.removeEventListener('visibilitychange', handleVisibilitySleep);
  document.removeEventListener('fullscreenchange', onFullscreenChange);
  clearInputs();
  bgCanvas = null;
  cachedCtx = null;
});
</script>

<template>
  <Teleport to="body">
  <section ref="shellRef" class="arena-fullscreen" :class="{ 'pseudo-fs': isPseudoFullscreen }" role="dialog" aria-modal="true">
    <!-- THANH HUD TÁCH BIỆT Ở HÀNG 1 (KHÔNG BAO GIỜ CHE CANVAS!) -->
    <header class="floating-topbar">
      <div class="side-pill left" :style="{ '--sc': matchConfig.left.region.color }">
        <b>{{ matchConfig.left.region.short }}</b>
        <span><Swords :size="11" />{{ hud.leftAlive }}</span>
        <span>🚩{{ hud.leftTerritory }}/5</span>
        <span :class="`grain-${hud.leftGrainStatus.toLowerCase()}`"><Wheat :size="11" />{{ hud.leftGrain }}</span>
        <span v-if="hud.leftStun > 0" class="p-stun"><Zap :size="11" />{{ hud.leftStun }}s</span>
        <span v-else-if="hud.leftPrecision > 0" class="p-gold"><Sparkles :size="11" />{{ hud.leftPrecision }}s</span>
        <span v-else-if="hud.leftOpeningShot" class="p-gold">⚔️Phủ Đầu</span>
        <span v-else class="p-skill" :class="{ ready: hud.leftSkillReady }"><Shield :size="11" />{{ hud.leftSkillLabel }}</span>
        <button v-if="!leftIsAi" class="mini-eng" tabindex="-1" title="Mở Đường Đá Tiến Quân" @click="buildArenaRoad(state.left)">🛤️</button>
        <button v-if="!leftIsAi" class="mini-eng" tabindex="-1" title="Lập Doanh Trại Tạm" @click="buildArenaTempCamp(state.left)">🏕️</button>
        <button class="concede-ico" tabindex="-1" title="Rút lui hiệp này" @click="concedeRound('left')"><Flag :size="11" /></button>
      </div>

      <div class="center-pill">
        <span v-if="isSpectator" class="round-tag">👁️ KHÁN GIẢ</span>
        <span v-else class="round-tag">H{{ matchConfig.roundNumber }}/3</span>
        <b :class="{ opening: hud.phase === 'OPENING' }">
          {{ hud.phase === 'OPENING' ? `PHỦ ĐẦU ${hud.openingTimer}s` : formatElapsed(hud.elapsedSeconds) }}
        </b>
        <button class="ctrl-btn gold" tabindex="-1" title="Đổi kiểu điều khiển (Chuột / Trái / Phải) & Tự gán nút" @click="showControls = true; showHelp = false; showHistory = false">
          <Sliders :size="12" /> Phím/Chuột
        </button>
        <button class="ctrl-btn" tabindex="-1" @click="paused = !paused"><component :is="paused ? Play : Pause" :size="12" /></button>
        <button class="ctrl-btn" tabindex="-1" title="Chiến báo trực tiếp" @click="showHistory = !showHistory; showHelp = false; showControls = false"><History :size="12" /></button>
        <button class="ctrl-btn" tabindex="-1" title="Phím đang dùng & Luật" @click="showHelp = !showHelp; showHistory = false; showControls = false"><BookOpen :size="12" /></button>
        <button class="ctrl-btn" tabindex="-1" title="Toàn màn hình" @click="toggleFullscreen"><component :is="isBrowserFullscreen ? Minimize2 : Maximize2" :size="12" /></button>
        <button class="ctrl-btn" tabindex="-1" @click="muted = !muted"><component :is="muted ? VolumeX : Volume2" :size="12" /></button>
        <button class="ctrl-btn danger" tabindex="-1" @click="$emit('exit')">Thoát</button>
      </div>

      <div class="side-pill right" :style="{ '--sc': matchConfig.right.region.color }">
        <button class="concede-ico" tabindex="-1" title="Rút lui hiệp này" @click="concedeRound('right')"><Flag :size="11" /></button>
        <button v-if="!rightIsAi" class="mini-eng" tabindex="-1" title="Lập Doanh Trại Tạm" @click="buildArenaTempCamp(state.right)">🏕️</button>
        <button v-if="!rightIsAi" class="mini-eng" tabindex="-1" title="Mở Đường Đá Tiến Quân" @click="buildArenaRoad(state.right)">🛤️</button>
        <span v-if="hud.rightStun > 0" class="p-stun"><Zap :size="11" />{{ hud.rightStun }}s</span>
        <span v-else-if="hud.rightPrecision > 0" class="p-gold"><Sparkles :size="11" />{{ hud.rightPrecision }}s</span>
        <span v-else-if="hud.rightOpeningShot" class="p-gold">⚔️Phủ Đầu</span>
        <span v-else class="p-skill" :class="{ ready: hud.rightSkillReady }"><Shield :size="11" />{{ hud.rightSkillLabel }}</span>
        <span :class="`grain-${hud.rightGrainStatus.toLowerCase()}`"><Wheat :size="11" />{{ hud.rightGrain }}</span>
        <span>🚩{{ hud.rightTerritory }}/5</span>
        <span><Swords :size="11" />{{ hud.rightAlive }}</span>
        <b>{{ matchConfig.right.region.short }}</b>
      </div>
    </header>

    <div class="arena-viewport">
      <canvas
        ref="canvasRef"
        class="arena-canvas"
        @pointermove="onPointerMove"
        @pointerdown="onPointerDown"
        @pointerup="onPointerUp"
        @wheel="onCanvasWheel"
        @auxclick.prevent
        @contextmenu.prevent
      />
    </div>

    <div v-if="bannerText" class="canvas-banner">{{ bannerText }}</div>

    <!-- MODAL CÀI ĐẶT 3 KIỂU ĐIỀU KHIỂN & GÁN TỪNG NÚT -->
    <ArenaControlModal
      v-if="showControls"
      :profiles="controlProfiles"
      :show-p2="!rightIsAi"
      @update="(next) => emit('update-controls', next)"
      @close="showControls = false"
    />

    <!-- MODAL CHIẾN BÁO TRẬN ĐÁNH -->
    <div v-if="showHistory" class="help-modal" @click.self="showHistory = false">
      <div class="help-card history-card">
        <header>
          <h3>📜 Chiến Báo Trận Rút Gỗ (Trực tiếp)</h3>
          <button class="ctrl-btn" @click="showHistory = false"><X :size="13" /> Đóng</button>
        </header>
        <div class="feed-list">
          <p v-for="item in hud.feed" :key="item.id"><small>{{ item.time }}</small> {{ item.text }}</p>
          <p v-if="!hud.feed.length" class="empty-msg">Chưa có biến cố nào.</p>
        </div>
      </div>
    </div>

    <!-- MODAL PHÍM ĐANG DÙNG & LUẬT CHƠI -->
    <div v-if="showHelp" class="help-modal" @click.self="showHelp = false">
      <div class="help-card">
        <header>
          <h3>📖 Phím / Chuột Đang Dùng &amp; Vật Thể Trên Sa Bàn 6×7</h3>
          <div style="display:flex;gap:6px">
            <button class="ctrl-btn gold" @click="showHelp = false; showControls = true"><Sliders :size="12" /> Đổi Chuột / Phím</button>
            <button class="ctrl-btn" @click="showHelp = false"><X :size="13" /> Đóng</button>
          </div>
        </header>
        <div class="help-grid">
          <section v-for="side in activeHumanSides.length ? activeHumanSides : ['left']" :key="side">
            <h4>{{ side === 'left' ? '🔴 Phe Trái (P1)' : '🔵 Phe Phải (P2)' }} — {{ ARENA_CONTROL_PRESETS[controlProfiles[side]?.preset]?.name || '⚙️ Tùy chỉnh' }}</h4>
            <p v-if="controlProfiles[side]?.usesMouseAim" class="mouse-note">
              🖱️ Rê chuột ngắm thẳng mục tiêu · Giữ <b>{{ formatBindingLabel(controlProfiles[side].bindings?.fire) }}</b> căng &amp; thả bắn ·
              {{ controlProfiles[side].autoFollowMouse ? 'Rê chuột tự chạy theo!' : `Giữ ${formatBindingLabel(controlProfiles[side].bindings?.mouseMove)} chạy tới chuột!` }}
            </p>
            <div class="bind-chips">
              <span v-for="act in ARENA_CONTROL_ACTIONS.filter((a) => controlProfiles[side]?.bindings?.[a.id])" :key="act.id">
                {{ act.label }}: <kbd>{{ formatBindingLabel(controlProfiles[side].bindings[act.id]) }}</kbd>
              </span>
            </div>
          </section>
        </div>
        <div class="help-objects">
          <span><b>🪵 Lính Thường:</b> 1 HP — quân chủ lực đông đảo (xếp tối đa tới 36 lính!)</span>
          <span><b>★ Tinh Nhuệ:</b> 2 HP — giáp dày chịu 2 phát nhẹ.</span>
          <span><b>🧱 Công Sự:</b> 3–4 HP — tường chắn vật lý phía trước.</span>
          <span><b>🌾 KHO LƯƠNG:</b> Phá kho địch cướp +260🌾!</span>
          <span><b>🌾 Hòm Giữa Sân:</b> Chạy nhặt hoặc bắn lấy +180🌾!</span>
          <span><b>🛤️ Đường Đá &amp; 🏕️ Trại Tạm:</b> Tăng +38% tốc đạn &amp; dựng trại 3 HP hồi +35🌾/s!</span>
        </div>
      </div>
    </div>
  </section>
  </Teleport>
</template>

<style scoped>
.arena-fullscreen{position:fixed;inset:0;z-index:99999;width:100vw;width:100dvw;height:100vh;height:100dvh;display:grid;grid-template-rows:auto minmax(0,1fr);background:#0c0a07;color:#f6e6c2;overflow:hidden;user-select:none;-webkit-user-select:none}
.arena-fullscreen.pseudo-fs{z-index:99999;width:100dvw;height:100dvh}
.arena-viewport{position:relative;width:100%;height:100%;min-height:0;overflow:hidden}
.arena-canvas{position:absolute;inset:0;width:100%;height:100%;object-fit:contain;display:block;touch-action:none}

.floating-topbar{position:relative;z-index:20;display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap;padding:5px 8px;background:#14100b;border-bottom:1px solid #4a3d29}
.side-pill{display:inline-flex;align-items:center;gap:5px;height:32px;padding:0 8px;border-radius:8px;border:1px solid color-mix(in srgb,var(--sc) 60%,#4a3e2c);border-left:4px solid var(--sc);background:rgba(18,14,10,.92);font-size:.72rem;white-space:nowrap;pointer-events:auto;min-width:0}
.side-pill.right{border-left-width:1px;border-right:4px solid var(--sc)}
.side-pill b{color:#f7e4b8;font-size:.76rem}
.side-pill span{display:inline-flex;align-items:center;gap:2px;color:#e5d7ba;font-weight:700}
.side-pill .grain-du_luong{color:#9cf0be}
.side-pill .grain-thieu_luong{color:#ff9b8f}
.side-pill .p-stun{color:#e7c2ff}
.side-pill .p-gold{color:#ffea9e}
.side-pill .p-skill{color:#9b8e78}
.side-pill .p-skill.ready{color:#9cf0be}
.mini-eng{padding:1px 5px;border-radius:5px;border:1px solid #6f8f5c;background:#1f301b;color:#d8f5c4;font-size:.72rem;cursor:pointer;line-height:1.2}
.mini-eng:hover{border-color:#b4e88e;background:#2c4526}
.concede-ico{display:inline-grid;place-items:center;padding:3px;border:1px solid #8a443c;border-radius:5px;background:#2b1512;color:#f4b0a4;cursor:pointer}

.center-pill{display:inline-flex;align-items:center;gap:4px;height:32px;padding:0 6px;border-radius:8px;background:rgba(20,16,11,.92);border:1px solid #665436;pointer-events:auto;flex-shrink:0}
.round-tag{padding:1px 6px;border-radius:5px;background:#322611;color:#ffd975;font-size:.69rem;font-weight:800}
.center-pill b{font:800 .86rem Georgia,serif;color:#f8e6bd;padding:0 4px}
.center-pill b.opening{color:#ffca6b}
.ctrl-btn{display:inline-flex;align-items:center;justify-content:center;gap:3px;height:26px;min-width:26px;padding:0 7px;border:1px solid #63543a;border-radius:6px;background:#231d15;color:#ecd9b3;font-size:.7rem;font-weight:700;cursor:pointer;white-space:nowrap}
.ctrl-btn:hover{border-color:#e5bd57;color:#fff4cc}
.ctrl-btn.gold{border-color:#d4ab48;background:#38290f;color:#ffeba6}
.ctrl-btn.danger{border-color:#8a443c;color:#f2a69c}

.canvas-banner{position:absolute;left:50%;top:46px;transform:translateX(-50%);z-index:18;padding:7px 20px;border:1px solid #e8c36b;border-radius:999px;background:rgba(24,18,10,.92);color:#ffe69e;font:800 .9rem Georgia,serif;pointer-events:none;white-space:nowrap}

.help-modal{position:absolute;inset:0;z-index:30;background:rgba(8,6,4,.84);display:grid;place-items:center;padding:16px}
.help-card{width:min(940px,100%);max-height:90vh;overflow:auto;display:grid;gap:12px;padding:18px 20px;border:1px solid #a88645;border-radius:14px;background:#1a1510}
.history-card{width:min(680px,100%)}
.help-card>header{display:flex;justify-content:space-between;align-items:center;gap:8px}
.help-card h3{margin:0;color:#f6e2b5;font:700 1.12rem Georgia,serif}
.help-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:12px}
.help-grid section{padding:12px;border:1px solid #4c402d;border-radius:12px;background:#13100c;display:grid;gap:6px}
.help-grid h4{margin:0;color:#eed291;font-size:.86rem}
.mouse-note{margin:0;color:#9cf2bc;font-size:.76rem;line-height:1.4}
.bind-chips{display:flex;flex-wrap:wrap;gap:5px;font-size:.73rem;color:#d6c8ad}
.bind-chips span{padding:3px 7px;border-radius:6px;background:#1e1812;border:1px solid #443928}
.help-objects{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;padding:10px;border-radius:10px;background:#211a12;border:1px solid #594932;font-size:.76rem;color:#e6d8bc}
.help-objects b{color:#f5d98e}
.feed-list{display:grid;gap:6px;max-height:60vh;overflow:auto}
.feed-list p{margin:0;padding:7px 10px;border-radius:8px;background:#14100c;border-left:3px solid #d4aa5a;color:#e6d6b5;font-size:.8rem}
.feed-list small{color:#a89678;margin-right:8px;font-weight:700}
.empty-msg{color:#9c8d74}
kbd{display:inline-block;padding:1px 6px;margin:0 1px;border:1px solid #7d6842;border-bottom-width:2px;border-radius:5px;background:#2a2217;color:#ffebb3;font:700 .7rem monospace}
</style>
