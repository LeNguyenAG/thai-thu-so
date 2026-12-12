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
import { unlockWarAudio } from '../data/warAudioEngine.js';
import {
  CONQUEST_WEATHER_EVENTS,
  GENERAL_GARRISON_BUFFS,
  computeBattleCalendar,
  resolveMaritimeProfile,
  rollNextWeather,
} from '../data/conquestEngine.js';
import { drawDynamicWeatherOverlay, drawGeneralUnit } from '../data/conquestRenderer.js';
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
let guestSyncWatchdog = 0;
let hostSyncHoldTimer = 0;

const shellRef = ref(null);
const canvasRef = ref(null);
const paused = ref(false);
const showHelp = ref(false);
const showHistory = ref(false);
const showControls = ref(false);
const muted = ref(false);
const isMobileDevice = ref(typeof window !== 'undefined' && (window.innerWidth <= 960 || 'ontouchstart' in window || (navigator.maxTouchPoints || 0) > 0));
const isBrowserFullscreen = ref(false);
const isPseudoFullscreen = ref(false);
const showTouchControls = ref(typeof window !== 'undefined' && (window.innerWidth <= 960 || 'ontouchstart' in window || (navigator.maxTouchPoints || 0) > 0));
const zoomLevel = ref(1);
const roundEnded = ref(false);
const bannerText = ref('');
const isFullArena = computed(() => isBrowserFullscreen.value || isPseudoFullscreen.value || isMobileDevice.value);
const primaryTouchSide = computed(() => activeHumanSides.value[0] || (isOnline.value ? (props.onlineCtx?.mySide || 'left') : 'left'));
const touchInput = { active: false, pointerId: null, mode: null, x: 1200, y: 675, fireBtnHeld: false };
let camX = 1200;
let camY = 675;

const hud = ref({
  phase: 'OPENING',
  openingTimer: 0,
  elapsedSeconds: 0,
  calendar: null,
  weather: null,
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
      hitShake: 0,
      regenDelay: 0,
      regenFrac: 0,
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
    recoil: 0,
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
  const mobile = isMobileDevice.value;
  const dprCap = mobile ? 1.15 : 1.25;
  const maxW = mobile ? 1360 : 1880;
  const minW = mobile ? 960 : 1280;
  const targetW = Math.min(maxW, Math.max(minW, Math.round((window.innerWidth || 1440) * Math.min(window.devicePixelRatio || 1, dprCap))));
  pixelScale = Math.min(mobile ? 0.58 : 0.78, Math.max(0.42, Math.round((targetW / W) * 40) / 40));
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

  const maritime = resolveMaritimeProfile([cfg.left.region.code, cfg.right.region.code]);
  const hasOpening = left.launcher.openingShotLeft > 0 || right.launcher.openingShotLeft > 0;
  state = {
    phase: hasOpening ? 'OPENING' : 'FIGHT',
    biome,
    maritime,
    weather: CONQUEST_WEATHER_EVENTS.QUANG_DANG,
    weatherTimer: 16,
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
    rings: [],
    muzzleFlashes: [],
    scorchMarks: [],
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

function spawnParticles(x, y, color, count = 14, speed = 220, debris = false) {
  const maxP = isMobileDevice.value ? 66 : 130;
  if (state.particles.length > maxP) return;
  const effCount = isMobileDevice.value ? Math.max(4, Math.ceil(count * 0.6)) : count;
  const allow = Math.min(effCount, maxP + 6 - state.particles.length);
  for (let i = 0; i < allow; i += 1) {
    const angle = Math.random() * Math.PI * 2;
    const spd = (0.35 + Math.random() * 0.95) * speed;
    const isSpark = !debris && Math.random() < 0.5;
    state.particles.push({
      x, y,
      vx: Math.cos(angle) * spd,
      vy: Math.sin(angle) * spd - (debris ? 75 : 0),
      life: 0.3 + Math.random() * 0.44,
      maxLife: 0.74,
      size: debris ? 5 + Math.random() * 6 : 3 + Math.random() * 4.5,
      color: isSpark ? '#fff1ad' : color,
      spark: isSpark,
      debris,
      gravity: debris ? 380 : 0,
      rot: Math.random() * Math.PI * 2,
      vrot: (Math.random() - 0.5) * 16,
    });
  }
}

function spawnRing(x, y, color, maxR = 64) {
  if (state.rings.length > 20) state.rings.shift();
  state.rings.push({ x, y, r: 10, maxR, color, life: 0.36, maxLife: 0.36 });
}

function spawnMuzzleFlash(x, y, angle) {
  if (state.muzzleFlashes.length > 14) state.muzzleFlashes.shift();
  state.muzzleFlashes.push({ x, y, angle, life: 0.13, maxLife: 0.13 });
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

  const muzzleX = l.x + Math.cos(angle) * 34;
  const muzzleY = l.y + Math.sin(angle) * 34;
  state.projectiles.push({
    side: l.side,
    x: muzzleX,
    y: muzzleY,
    vx: Math.cos(angle) * speed,
    vy: Math.sin(angle) * speed,
    radius: isPrecision ? 17 : powerRatio >= 0.8 ? 19 : 14,
    damage: powerRatio >= 0.8 || isPrecision ? 2 : 1,
    precision: isPrecision,
    heavy: powerRatio >= 0.8 || isPrecision,
    color: isPrecision ? '#ffe26a' : l.color,
    trail: [{ x: muzzleX, y: muzzleY }],
  });

  l.recoil = 1;
  spawnMuzzleFlash(muzzleX, muzzleY, angle);
  spawnParticles(muzzleX, muzzleY, '#ffcf6b', 7, 150, false);
  l.cooldown = Math.max(0.24, 0.62 / reloadBoost);
  l.charging = false;
  l.charge = 0;
  playArenaSfx(powerRatio >= 0.8 || isPrecision ? 'cannon' : 'shoot', muted.value);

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
  block.hitShake = 1.25;
  const big = block.type === 'GENERAL' || block.type === 'DEPOT';
  spawnRing(block.x, block.y, block.type === 'DEPOT' ? '#ff9436' : block.type === 'GENERAL' ? '#ffcf5c' : '#e0b370', big ? 84 : 52);
  if (big) {
    spawnRing(block.x, block.y, '#fff2b0', 48);
    if (state.scorchMarks.length > 22) state.scorchMarks.shift();
    state.scorchMarks.push({ x: block.x, y: block.y, r: 34, life: 16, maxLife: 16 });
  }
  spawnParticles(block.x, block.y, block.type === 'DEPOT' ? '#ff9130' : block.type === 'GENERAL' ? '#f58841' : '#a8763e', big ? 20 : 14, big ? 280 : 220, true);
  spawnParticles(block.x, block.y, '#ffe68a', big ? 12 : 6, 200, false);
  playArenaSfx(
    block.type === 'DEPOT' ? 'fire' : block.type === 'FORT' ? 'wall_break' : block.type === 'GENERAL' ? 'clash' : 'knock',
    muted.value
  );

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
  if (l.recoil > 0) l.recoil = Math.max(0, l.recoil - dt * 6.5);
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

  const fireHeld = isArenaActionHeld(profile, 'fire', heldInputs)
    || (l.side === primaryTouchSide.value && (touchInput.fireBtnHeld || (touchInput.active && touchInput.mode === 'AIM_FIRE')));
  const mouseMoveHeld = isArenaActionHeld(profile, 'mouseMove', heldInputs);

  // Di chuyển bằng CẢM ỨNG ĐIỆN THOẠI (chạm & kéo bên sân mình) hoặc bằng chuột mượt!
  if (dx === 0 && dy === 0 && l.side === primaryTouchSide.value && touchInput.active && touchInput.mode === 'MOVE') {
    const tx = Math.max(minX, Math.min(maxX, touchInput.x));
    const ty = Math.max(BOARD_TOP + 28, Math.min(BOARD_BOTTOM - 28, touchInput.y));
    const mdx = tx - l.x;
    const mdy = ty - l.y;
    const mdist = Math.hypot(mdx, mdy);
    if (mdist > 10) {
      dx = mdx / mdist;
      dy = mdy / mdist;
    }
  } else if (dx === 0 && dy === 0 && mouseWorld.active && (mouseMoveHeld || profile?.autoFollowMouse)) {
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
  if (l.side === primaryTouchSide.value && touchInput.active && touchInput.mode === 'AIM_FIRE') {
    const desired = Math.atan2(touchInput.y - l.y, touchInput.x - l.x);
    let diff = desired - baseAngle;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    l.aimAngle = baseAngle + Math.max(-0.92, Math.min(0.92, diff));
  } else if (profile?.usesMouseAim && mouseWorld.active) {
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

function buildArenaSnapshot() {
  if (!state) return null;
  const packBlocks = (arr) => arr.map((b) => ({
    id: b.id, hp: b.hp, alive: b.alive, fallProgress: Number(b.fallProgress.toFixed(2)), shieldHp: b.shieldHp,
  }));
  const packL = (l) => ({
    x: Math.round(l.x), y: Math.round(l.y), aimAngle: Number(l.aimAngle.toFixed(3)),
    charging: l.charging, charge: Number(l.charge.toFixed(2)), grain: Math.round(l.grain),
    stunTimer: Number(l.stunTimer.toFixed(1)), precisionTimer: Number(l.precisionTimer.toFixed(1)),
    openingShotLeft: l.openingShotLeft, pho1Ready: l.pho1Ready, pho2Ready: l.pho2Ready,
  });
  return {
    phase: state.phase,
    openingTimer: state.openingTimer,
    elapsedSeconds: state.elapsedSeconds,
    weather: state.weather ? { code: state.weather.code, timer: Math.ceil(state.weatherTimer || 0) } : null,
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
      radius: p.radius, precision: p.precision, heavy: Boolean(p.heavy), color: p.color,
      trail: (p.trail || []).slice(-10),
    })),
    feed: state.feed.slice(0, 10),
  };
}

function broadcastArenaState(useBeacon = false) {
  if (!state || !props.onlineCtx?.isHost || !props.onlineCtx?.roomId) return;
  if (!useBeacon && hostSyncHoldTimer > 0 && state.elapsedSeconds < 1.5) return;
  const snapshot = buildArenaSnapshot();
  if (!snapshot) return;
  mp.cacheSnapshot(props.onlineCtx.roomId, 'ARENA', snapshot);
  mp.sendPacket('MP_ARENA_STATE', {
    roomId: props.onlineCtx.roomId,
    snapshot,
  });
  if (useBeacon) mp.persistSnapshotBeacon(props.onlineCtx.roomId, 'ARENA', snapshot);
}

function applyArenaState(snap) {
  if (!state || !snap) return;
  hostSyncHoldTimer = 0;
  guestSyncWatchdog = 0;
  state.phase = snap.phase;
  state.openingTimer = snap.openingTimer;
  state.elapsedSeconds = snap.elapsedSeconds;
  if (snap.weather?.code && CONQUEST_WEATHER_EVENTS[snap.weather.code]) {
    state.weather = CONQUEST_WEATHER_EVENTS[snap.weather.code];
    state.weatherTimer = snap.weather.timer ?? state.weatherTimer;
  }
  Object.assign(state.left.launcher, snap.leftL);
  if (isOnlineGuest.value) {
    state.right.launcher.grain = snap.rightL.grain;
    state.right.launcher.stunTimer = snap.rightL.stunTimer;
    state.right.launcher.precisionTimer = snap.rightL.precisionTimer;
    state.right.launcher.openingShotLeft = snap.rightL.openingShotLeft;
    state.right.launcher.pho1Ready = snap.rightL.pho1Ready;
    state.right.launcher.pho2Ready = snap.rightL.pho2Ready;
  } else {
    Object.assign(state.right.launcher, snap.rightL);
  }

  const syncBlocks = (targetArr, incArr) => {
    const byId = Object.fromEntries((incArr || []).map((x) => [x.id, x]));
    for (const b of targetArr) {
      const s = byId[b.id];
      if (!s) continue;
      const justFell = b.alive && !s.alive;
      const justHit = b.alive && s.alive && s.hp < b.hp;
      b.hp = s.hp;
      b.alive = s.alive;
      b.fallProgress = justFell ? 0.05 : s.fallProgress;
      b.shieldHp = s.shieldHp;
      if (justFell) {
        b.hitShake = 1.25;
        b.flashTimer = 0.25;
        const big = b.type === 'GENERAL' || b.type === 'DEPOT';
        spawnRing(b.x, b.y, b.type === 'DEPOT' ? '#ff9436' : b.type === 'GENERAL' ? '#ffcf5c' : '#ffcf88', big ? 84 : 56);
        spawnParticles(b.x, b.y, b.type === 'DEPOT' ? '#ff9130' : '#d6a45c', big ? 16 : 10, big ? 250 : 200, true);
        spawnFloat(b.x, b.y - 22, b.type === 'GENERAL' ? `💥 ${b.shortName || 'TƯỚNG'} NGÃ!` : b.type === 'FORT' ? '🧱 VỠ TƯỜNG!' : '🪵 NGÃ LÍNH!', '#ffe4a8');
        playArenaSfx(b.type === 'DEPOT' ? 'fire' : b.type === 'FORT' ? 'wall_break' : b.type === 'GENERAL' ? 'clash' : 'knock', muted.value);
      } else if (justHit) {
        b.hitShake = 0.9;
        b.flashTimer = 0.2;
        spawnParticles(b.x, b.y, '#ffd178', 6, 150, true);
      }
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
  state.projectiles = (snap.projectiles || []).map((p) => ({
    ...p,
    radius: Math.max(13, Number(p.radius || 14)),
    trail: Array.isArray(p.trail) ? p.trail : [{ x: p.x, y: p.y }],
  }));
  if (snap.feed) state.feed = snap.feed;
  syncHud();
}

function updatePhysics(dt) {
  if (!state || isModalBlocking()) return;
  if (isOnlineGuest.value) {
    guestSyncWatchdog += dt;
    if (guestSyncWatchdog >= 2.2 && props.onlineCtx?.roomId) {
      guestSyncWatchdog = 0;
      mp.sendPacket('MP_SYNC_REQUEST', { roomId: props.onlineCtx.roomId });
    }
    updateLauncherInput(state.right, state.left, dt);
    updateAmbientLife(state.ambient, W, H, state.elapsedSeconds, dt);
    for (const sideObj of [state.left, state.right]) {
      for (let i = 0; i < sideObj.blocks.length; i += 1) {
        const b = sideObj.blocks[i];
        if (!b.alive && b.fallProgress < 1) b.fallProgress = Math.min(1, b.fallProgress + dt * 3.4);
        if (b.hitShake > 0) b.hitShake = Math.max(0, b.hitShake - dt * 5.5);
        if (b.flashTimer > 0) b.flashTimer = Math.max(0, b.flashTimer - dt);
      }
    }
    for (let i = 0; i < state.projectiles.length; i += 1) {
      const p = state.projectiles[i];
      if (!p.trail) p.trail = [];
      p.trail.push({ x: p.x, y: p.y });
      if (p.trail.length > 14) p.trail.shift();
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
    for (let i = state.rings.length - 1; i >= 0; i -= 1) {
      const r = state.rings[i];
      r.life -= dt;
      r.r += (r.maxR - r.r) * Math.min(1, dt * 11);
      if (r.life <= 0) state.rings.splice(i, 1);
    }
    for (let i = state.particles.length - 1; i >= 0; i -= 1) {
      const pt = state.particles[i];
      pt.x += pt.vx * dt; pt.y += pt.vy * dt;
      if (pt.gravity) pt.vy += pt.gravity * dt;
      pt.vx *= 0.93; pt.vy *= 0.93; pt.life -= dt;
      if (pt.life <= 0) state.particles.splice(i, 1);
    }
    for (let i = state.floats.length - 1; i >= 0; i -= 1) {
      const fl = state.floats[i];
      fl.y -= 32 * dt; fl.life -= dt;
      if (fl.life <= 0) state.floats.splice(i, 1);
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
  if (hostSyncHoldTimer > 0) hostSyncHoldTimer = Math.max(0, hostSyncHoldTimer - dt);
  // Hồi máu Công Sự tường thành & Tướng theo thời gian (đồng bộ luật Chiến Thế Lực!)
  for (const side of [state.left, state.right]) {
    const hasMedic = side.blocks.some((b) => b.alive && b.type === 'GENERAL' && b.generalRole === 'PHO_TUONG_2');
    for (let i = 0; i < side.blocks.length; i += 1) {
      const b = side.blocks[i];
      if (b.hitShake > 0) b.hitShake = Math.max(0, b.hitShake - dt * 5.5);
      if (b.regenDelay > 0) b.regenDelay = Math.max(0, b.regenDelay - dt);
      if (b.alive && b.hp < b.maxHp && b.regenDelay <= 0) {
        const rate = b.type === 'FORT' ? 0.14 : (b.type === 'GENERAL' && hasMedic ? 0.12 : 0);
        if (rate > 0) {
          b.regenFrac = (b.regenFrac || 0) + rate * dt;
          if (b.regenFrac >= 1) {
            b.regenFrac -= 1;
            b.hp = Math.min(b.maxHp, b.hp + 1);
            spawnFloat(b.x, b.y - 26, b.type === 'FORT' ? '🧱 +1 Sửa tường' : '🩺 +1 Hồi máu', '#9ef5bc');
          }
        }
      }
    }
  }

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
    state.weatherTimer = (state.weatherTimer ?? 16) - dt;
    if (state.weatherTimer <= 0) {
      const cal = computeBattleCalendar(state.elapsedSeconds);
      const nextW = rollNextWeather(state.weather?.code, state.biome?.id, cal.season.code);
      state.weather = nextW;
      state.weatherTimer = nextW.durationSec;
      spawnFloat(CENTER_X, BOARD_TOP + 90, `${nextW.icon} ${nextW.name.toUpperCase()} (${cal.shortLabel})!`, nextW.color);
      pushFeed(`${nextW.icon} Thiên thời (${cal.shortLabel}): ${nextW.name} — ${nextW.summary}`);
    }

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
    if (p.trail.length > 14) p.trail.shift();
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
        b.hitShake = 1;
        b.regenDelay = 6.5;
        if (b.shieldHp > 0) {
          b.shieldHp = Math.max(0, b.shieldHp - p.damage);
          spawnRing(b.x + (b.side === 'left' ? 14 : -14), b.y, '#7fd1ff', 38);
          spawnParticles(b.x + (b.side === 'left' ? 16 : -16), b.y, '#7fd1ff', 12, 180);
          spawnFloat(b.x, b.y - 24, b.shieldHp <= 0 ? '🛡️ VỠ KHIÊN!' : '🛡️ CHẮN ĐẠN!', '#8ad8ff');
          playArenaSfx('shield', muted.value);
          if (b.shieldHp <= 0 && b.hiddenItem === 'KHIEN_KIEN_CO') victimSide.triggeredItems.push('KHIEN_KIEN_CO');
        } else {
          b.hp -= p.damage;
          if (b.hp <= 0) handleBlockFall(b, victimSide, attackerSide);
          else {
            spawnRing(b.x, b.y, '#ffcf70', 34);
            spawnParticles(b.x, b.y, '#b5844a', 10, 165, true);
            spawnFloat(b.x, b.y - 20, `-${p.damage} HP`, '#ffd4a3');
            playArenaSfx(b.type === 'FORT' ? 'wall_hit' : 'clash', muted.value);
          }
        }
        break;
      }
    }
    if (hit) state.projectiles.splice(i, 1);
  }

  for (let i = state.rings.length - 1; i >= 0; i -= 1) {
    const r = state.rings[i];
    r.life -= dt;
    r.r += (r.maxR - r.r) * Math.min(1, dt * 11);
    if (r.life <= 0) state.rings.splice(i, 1);
  }
  for (let i = state.muzzleFlashes.length - 1; i >= 0; i -= 1) {
    state.muzzleFlashes[i].life -= dt;
    if (state.muzzleFlashes[i].life <= 0) state.muzzleFlashes.splice(i, 1);
  }
  for (let i = state.scorchMarks.length - 1; i >= 0; i -= 1) {
    state.scorchMarks[i].life -= dt;
    if (state.scorchMarks[i].life <= 0) state.scorchMarks.splice(i, 1);
  }
  for (let i = state.particles.length - 1; i >= 0; i -= 1) {
    const pt = state.particles[i];
    pt.x += pt.vx * dt; pt.y += pt.vy * dt;
    if (pt.gravity) pt.vy += pt.gravity * dt;
    if (pt.vrot) pt.rot = (pt.rot || 0) + pt.vrot * dt;
    pt.vx *= 0.93; pt.vy *= 0.93; pt.life -= dt;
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
    calendar: computeBattleCalendar(state.elapsedSeconds),
    weather: state.weather ? { icon: state.weather.icon, name: state.weather.name, color: state.weather.color } : null,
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

// Vẽ Tường Thành & Tháp Canh Chủ Căn Cứ 2 bên cánh Sa Bàn kèm tên Kinh Đô thật từ DB!
function drawSideCitadelBackdrop(ctx, sideKey, region) {
  const isLeft = sideKey === 'left';
  const wallX = isLeft ? 28 : W - 62;
  const col = region?.color || (isLeft ? '#c94b3b' : '#3c86d4');
  const capital = region?.capitalName || region?.name || (isLeft ? 'Phe Trái' : 'Phe Phải');

  // Tường thành đá dọc 2 biên sa bàn
  ctx.fillStyle = '#383027';
  ctx.strokeStyle = '#c9a65a';
  ctx.lineWidth = 2.6;
  ctx.fillRect(wallX, BOARD_TOP + 8, 34, BOARD_H - 16);
  ctx.strokeRect(wallX, BOARD_TOP + 8, 34, BOARD_H - 16);

  // Lỗ châu mai đá dọc tường
  ctx.fillStyle = '#6b6052';
  for (let ty = BOARD_TOP + 24; ty < BOARD_BOTTOM - 32; ty += 38) {
    ctx.fillRect(isLeft ? wallX + 26 : wallX - 4, ty, 12, 18);
  }

  // 2 Tháp Canh mái cong 2 đầu tường thành + Cờ Quân Kỳ
  for (const ty of [BOARD_TOP + 42, BOARD_BOTTOM - 46]) {
    const cx = wallX + 17;
    ctx.fillStyle = '#2a2118';
    ctx.fillRect(cx - 22, ty - 22, 44, 44);
    ctx.fillStyle = col;
    ctx.strokeStyle = '#ffe599';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(cx - 28, ty + 4);
    ctx.lineTo(cx, ty - 28);
    ctx.lineTo(cx + 28, ty + 4);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
  }

  // Biển tên Kinh Đô thật từ DB ở giữa tường thành
  ctx.save();
  ctx.translate(wallX + 17, BOARD_TOP + BOARD_H / 2);
  ctx.rotate(isLeft ? -Math.PI / 2 : Math.PI / 2);
  ctx.font = '900 18px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 4;
  ctx.strokeStyle = '#000e';
  ctx.strokeText(`🏛️ ${capital.toUpperCase()}`, 0, 0);
  ctx.fillStyle = '#ffeab0';
  ctx.fillText(`🏛️ ${capital.toUpperCase()}`, 0, 0);
  if (!b.alive && b.fallProgress > 0.25) {
    // Vẽ dấu ✖ đỏ gọn nổi bật trên lính/tướng vừa ngã để nhìn rõ trên cả màn hình iPhone!
    ctx.save();
    ctx.globalAlpha = 0.92;
    ctx.strokeStyle = '#ff4d42';
    ctx.lineWidth = 4.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-12, -12); ctx.lineTo(12, 12);
    ctx.moveTo(12, -12); ctx.lineTo(-12, 12);
    ctx.stroke();
    ctx.restore();
  }

  ctx.restore();
}

// Vẽ Công Sự Tường Thành 3D, Kho Lương mái ngói, Lính có chân tay & 6 Animation Tướng đồng bộ với Chiến Thế Lực!
function drawWoodBlock(ctx, b) {
  ctx.save();
  const hsx = b.hitShake > 0 ? Math.sin(state.elapsedSeconds * 78 + b.x) * b.hitShake * 7 : 0;
  const hsy = b.hitShake > 0 ? Math.cos(state.elapsedSeconds * 68 + b.y) * b.hitShake * 5 : 0;
  ctx.translate(b.x + hsx, b.y + hsy);
  if (!b.alive) {
    // Hoạt ảnh Lính Ngã RÕ RÀNG: bật lùi parabol -> ngã rạp xuống đất + đám bụi + dấu ✖ đỏ!
    const fp = Math.min(1, Math.max(0, b.fallProgress || 0));
    const arcLift = Math.sin(fp * Math.PI) * 26;
    const knockX = b.fallDir * fp * 30;
    const knockY = fp * 16 - arcLift;
    // Bụi đất dưới vị trí ngã
    ctx.fillStyle = `rgba(215, 190, 145, ${0.38 * (1 - fp * 0.45)})`;
    ctx.beginPath();
    ctx.ellipse(knockX, 18, 22 + fp * 14, 9 + fp * 4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.translate(knockX, knockY);
    ctx.rotate(b.fallDir * fp * 1.52);
    ctx.globalAlpha = Math.max(0.62, 1 - fp * 0.34);
  }

  const sideCol = b.side === 'left' ? props.matchConfig.left.region.color : props.matchConfig.right.region.color;
  const facing = b.side === 'left' ? 1 : -1;

  if (b.type === 'GENERAL') {
    // DÙNG CHÍNH 6 ANIMATION TƯỚNG CỦA CHIẾN THẾ LỰC!
    drawGeneralUnit(
      ctx,
      { role: b.generalRole, name: b.name, hp: b.hp * 60, maxHp: b.maxHp * 60, recovering: false },
      0,
      4,
      facing,
      0,
      b.flashTimer > 0 ? '#fff6d8' : sideCol,
      state.elapsedSeconds,
      1.35,
      b.alive
    );
    const prof = GENERAL_GARRISON_BUFFS[b.generalRole];
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '800 13px system-ui, sans-serif';
    ctx.lineWidth = 3.5;
    ctx.strokeStyle = '#000e';
    const gLabel = `${prof?.auraTag || b.badge} ${b.shortName || b.titleShort}`;
    ctx.strokeText(gLabel, 0, 34);
    ctx.fillStyle = '#fff0b3';
    ctx.fillText(gLabel, 0, 34);
  } else if (b.type === 'FORT') {
    // CÔNG SỰ TƯỜNG THÀNH ĐÁ CÓ LỖ CHÂU MAI + VẾT NỨT + THANH MÁU TƯỜNG!
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillRect(-b.w / 2 + 5, -b.h / 2 + 7, b.w, b.h);
    ctx.fillStyle = b.flashTimer > 0 ? '#fff6d8' : '#574d42';
    ctx.strokeStyle = '#d4b572';
    ctx.lineWidth = 2.4;
    ctx.fillRect(-b.w / 2, -b.h / 2, b.w, b.h);
    ctx.strokeRect(-b.w / 2, -b.h / 2, b.w, b.h);
    // Hàng lỗ châu mai mặt hướng địch
    ctx.fillStyle = '#7c7060';
    for (let my = -b.h / 2 + 6; my < b.h / 2 - 12; my += 20) {
      ctx.fillRect(facing > 0 ? b.w / 2 - 4 : -b.w / 2 - 4, my, 8, 12);
    }
    if (b.alive && b.hp < b.maxHp) {
      ctx.strokeStyle = '#180e07';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(-b.w * 0.35, -20); ctx.lineTo(2, -4); ctx.lineTo(-b.w * 0.25, 18);
      ctx.stroke();
    }
    // Thanh máu tường trên đỉnh công sự
    const ratio = Math.max(0, b.hp / Math.max(1, b.maxHp));
    ctx.fillStyle = '#000c';
    ctx.fillRect(-18, -b.h / 2 - 11, 36, 7);
    ctx.fillStyle = ratio > 0.5 ? '#66ed9c' : '#ff8c42';
    ctx.fillRect(-17, -b.h / 2 - 10, 34 * ratio, 5);
    ctx.font = '900 13px system-ui, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = '#fff0cc';
    ctx.fillText(`🧱${b.hp}`, 0, 0);
  } else if (b.type === 'DEPOT') {
    // KHO LƯƠNG MÁI NGÓI VÀNG + BAO THÓC LÚA!
    ctx.fillStyle = 'rgba(0,0,0,0.48)';
    ctx.fillRect(-b.w / 2 + 5, -b.h / 2 + 6, b.w, b.h);
    ctx.fillStyle = b.flashTimer > 0 ? '#fff6d8' : '#4a3518';
    ctx.strokeStyle = '#ffe484';
    ctx.lineWidth = 2.6;
    ctx.fillRect(-b.w / 2, -b.h / 2 + 8, b.w, b.h - 8);
    ctx.strokeRect(-b.w / 2, -b.h / 2 + 8, b.w, b.h - 8);
    ctx.fillStyle = '#c9962c';
    ctx.beginPath();
    ctx.moveTo(-b.w * 0.62, -b.h / 2 + 12);
    ctx.lineTo(0, -b.h / 2 - 14);
    ctx.lineTo(b.w * 0.62, -b.h / 2 + 12);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = '22px Segoe UI Emoji, sans-serif';
    ctx.fillText('🌾', 0, 4);
    ctx.font = '900 12px system-ui, sans-serif';
    ctx.fillStyle = '#fff3bf';
    ctx.fillText(`KHO ${b.hp}/${b.maxHp}`, 0, 23);
  } else {
    // CHIẾN BINH TAM QUỐC THỰC THỤ (LÍNH THƯỜNG & TINH NHUỆ CÓ MŨ, GIÁP, KHIÊN, GIÁO & CHÂN NHÚN THỞ!)
    const isElite = b.type === 'ELITE';
    const breathe = b.alive ? Math.sin(state.elapsedSeconds * 5 + b.x * 0.1 + b.y * 0.1) * 1.8 : 0;
    const armorCol = b.flashTimer > 0 ? '#fff6d8' : isElite ? '#1f7a58' : sideCol;
    // Bóng đổ chạm đất
    ctx.fillStyle = 'rgba(0,0,0,0.48)';
    ctx.beginPath(); ctx.ellipse(0, 20, 14, 6, 0, 0, Math.PI * 2); ctx.fill();
    // 2 chân đứng tấn vững chắc
    ctx.strokeStyle = '#1f1914';
    ctx.lineWidth = 4.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-4, 8 - breathe); ctx.lineTo(-8, 20);
    ctx.moveTo(4, 8 - breathe); ctx.lineTo(8, 20);
    ctx.stroke();
    ctx.lineCap = 'butt';
    // Giáo / Đao dài hướng về địch
    ctx.strokeStyle = '#bfa062';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-facing * 12, -2 - breathe);
    ctx.lineTo(facing * 24, -8 - breathe);
    ctx.stroke();
    ctx.fillStyle = '#f2f7ff';
    ctx.beginPath();
    ctx.moveTo(facing * 24, -8 - breathe);
    ctx.lineTo(facing * 33, -10 - breathe);
    ctx.lineTo(facing * 23, -13 - breathe);
    ctx.closePath();
    ctx.fill();
    // Thân chiến bào giáp
    ctx.fillStyle = armorCol;
    ctx.strokeStyle = isElite ? '#9ef5cb' : '#f2d99b';
    ctx.lineWidth = isElite ? 2.4 : 1.6;
    ctx.fillRect(-10, -10 - breathe, 20, 20);
    ctx.strokeRect(-10, -10 - breathe, 20, 20);
    // Khiên tròn bọc đồng phía trước
    ctx.fillStyle = isElite ? '#244d3c' : '#3a2b1c';
    ctx.strokeStyle = isElite ? '#ffe678' : '#e2be74';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(facing * 10, -1 - breathe, 8.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    // Đầu + Mũ sắt + Chỏm lông
    ctx.fillStyle = '#f2cfb0';
    ctx.beginPath(); ctx.arc(0, -17 - breathe, 6.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = isElite ? '#ffe066' : '#4a5361';
    ctx.beginPath(); ctx.arc(0, -19 - breathe, 7.2, Math.PI, Math.PI * 2); ctx.fill();
    if (isElite) {
      ctx.font = '900 13px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#fff3a8';
      ctx.fillText('★', 0, -29 - breathe);
    }
  }

  if (b.alive && b.maxHp > 1 && b.type !== 'FORT' && b.type !== 'DEPOT' && b.type !== 'GENERAL') {
    for (let h = 0; h < b.maxHp; h += 1) {
      ctx.fillStyle = h < b.hp ? '#7cf09d' : '#3a2b1d';
      ctx.beginPath();
      ctx.arc(-5 + h * 10, -b.h / 2 - 12, 4, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  if (b.alive && b.shieldHp > 0) {
    const sx = b.side === 'left' ? b.w / 2 + 6 : -b.w / 2 - 14;
    ctx.fillStyle = b.tempShieldTimer > 0 ? '#5ec2ff' : '#d8b56c';
    ctx.strokeStyle = '#fff3c9';
    ctx.lineWidth = 2;
    ctx.fillRect(sx, -b.h / 2 - 4, 8, b.h + 8);
    ctx.strokeRect(sx, -b.h / 2 - 4, 8, b.h + 8);
  }

  if (!b.alive && b.fallProgress > 0.25) {
    // Vẽ dấu ✖ đỏ gọn nổi bật trên lính/tướng vừa ngã để nhìn rõ trên cả màn hình iPhone!
    ctx.save();
    ctx.globalAlpha = 0.92;
    ctx.strokeStyle = '#ff4d42';
    ctx.lineWidth = 4.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-12, -12); ctx.lineTo(12, 12);
    ctx.moveTo(12, -12); ctx.lineTo(-12, 12);
    ctx.stroke();
    ctx.restore();
  }

  ctx.restore();
}

function drawLauncher(ctx, l) {
  ctx.save();
  ctx.translate(l.x, l.y);

  if (l.stunTimer > 0) {
    ctx.strokeStyle = '#c978ff';
    ctx.lineWidth = 4;
    ctx.setLineDash([7, 4]);
    ctx.beginPath();
    ctx.arc(0, 0, 40, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#ebd0ff';
    ctx.font = '900 15px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`⚡ CHOÁNG ${l.stunTimer.toFixed(1)}s`, 0, -46);
  }

  const aimLen = l.precisionTimer > 0 ? 960 : 210 + l.charge * 180;
  ctx.strokeStyle = l.precisionTimer > 0 ? 'rgba(255,226,106,0.92)' : l.charge >= 0.8 ? 'rgba(255,140,70,0.65)' : 'rgba(246,231,195,0.44)';
  ctx.lineWidth = l.precisionTimer > 0 ? 3.2 : 2.2;
  if (l.precisionTimer <= 0) ctx.setLineDash([9, 8]);
  ctx.beginPath();
  ctx.moveTo(Math.cos(l.aimAngle) * 28, Math.sin(l.aimAngle) * 28);
  ctx.lineTo(Math.cos(l.aimAngle) * aimLen, Math.sin(l.aimAngle) * aimLen);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.rotate(l.aimAngle);
  // Giật lùi cỗ xe nỏ theo trục bắn
  const kick = -(l.recoil || 0) * 14;
  ctx.translate(kick, 0);

  // Bóng đổ cỗ xe bắn đá
  ctx.fillStyle = 'rgba(0,0,0,0.48)';
  ctx.beginPath(); ctx.ellipse(2, 6, 26, 20, 0, 0, Math.PI * 2); ctx.fill();

  // 2 bánh xe gỗ bọc sắt
  ctx.fillStyle = '#3b2412';
  ctx.strokeStyle = '#c9a054';
  ctx.lineWidth = 2;
  ctx.fillRect(-16, -24, 24, 7); ctx.strokeRect(-16, -24, 24, 7);
  ctx.fillRect(-16, 17, 24, 7); ctx.strokeRect(-16, 17, 24, 7);

  // Cánh cung đồng uốn cong mạnh theo lực kéo
  const bend = l.charge * 10;
  const pullBack = -12 - l.charge * 26;
  ctx.strokeStyle = '#d4a652';
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(14 - bend * 0.4, -24);
  ctx.quadraticCurveTo(22, 0, 14 - bend * 0.4, 24);
  ctx.stroke();
  ctx.lineCap = 'butt';

  // Dây cung căng lửa
  ctx.strokeStyle = l.charge >= 0.8 ? '#ff7c36' : l.precisionTimer > 0 ? '#ffe673' : '#f2c97d';
  ctx.lineWidth = l.charge >= 0.8 ? 4 : 3;
  ctx.beginPath();
  ctx.moveTo(14 - bend * 0.4, -24);
  ctx.lineTo(pullBack, 0);
  ctx.lineTo(14 - bend * 0.4, 24);
  ctx.stroke();

  // Thân xe bọc giáp màu phe
  ctx.fillStyle = l.color;
  ctx.strokeStyle = '#f8e4ba';
  ctx.lineWidth = 2.6;
  ctx.fillRect(-18, -13, 36, 26);
  ctx.strokeRect(-18, -13, 36, 26);
  // Rãnh bắn bằng sắt đen
  ctx.fillStyle = '#1f1812';
  ctx.fillRect(-14, -4, 34, 8);

  if (l.charging) {
    if (l.charge >= 0.8) {
      ctx.fillStyle = 'rgba(255, 118, 34, 0.45)';
      ctx.beginPath(); ctx.arc(pullBack, 0, 14, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = l.charge >= 0.8 ? '#ff9436' : '#fff2b8';
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(pullBack, 0, 8 + l.charge * 2.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();

  const pTag = l.isAi
    ? `AI (${l.aiTier.rank.split(' ')[0]})`
    : `${l.side === 'left' ? 'P1' : 'P2'} (${ARENA_CONTROL_PRESETS[props.controlProfiles?.[l.side]?.preset]?.short || 'Tùy chỉnh'})`;
  ctx.font = '800 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.lineWidth = 3.5;
  ctx.strokeStyle = '#000c';
  ctx.strokeText(pTag, l.x, l.y - 34);
  ctx.fillStyle = '#ffeab8';
  ctx.fillText(pTag, l.x, l.y - 34);

  if (l.charging) {
    ctx.fillStyle = 'rgba(0,0,0,0.82)';
    ctx.fillRect(l.x - 34, l.y + 30, 68, 9);
    ctx.fillStyle = l.charge >= 0.8 ? '#ff5936' : '#f0c659';
    ctx.fillRect(l.x - 34, l.y + 30, 68 * l.charge, 9);
  }
}

function cycleArenaZoom() {
  zoomLevel.value = zoomLevel.value >= 1.7 ? 1 : zoomLevel.value >= 1.3 ? 1.75 : 1.38;
}

function getArenaCameraTransform() {
  const z = Math.max(1, zoomLevel.value);
  if (z <= 1.001) {
    camX = W / 2;
    camY = H / 2;
    return { z: 1, tx: 0, ty: 0 };
  }
  const focusSide = primaryTouchSide.value === 'right' ? state?.right : state?.left;
  const targetX = focusSide?.launcher ? focusSide.launcher.x + (primaryTouchSide.value === 'right' ? -240 : 240) : W / 2;
  const targetY = focusSide?.launcher ? focusSide.launcher.y : H / 2;
  camX += (targetX - camX) * 0.14;
  camY += (targetY - camY) * 0.14;
  const halfW = W / (2 * z);
  const halfH = H / (2 * z);
  camX = Math.max(halfW, Math.min(W - halfW, camX));
  camY = Math.max(halfH, Math.min(H - halfH, camY));
  return {
    z,
    tx: bufW / 2 - camX * pixelScale * z,
    ty: bufH / 2 - camY * pixelScale * z,
  };
}

function render() {
  const ctx = cachedCtx;
  if (!ctx || !state) return;
  const { z, tx, ty } = getArenaCameraTransform();

  // Blit nền 1:1 pixel (hoặc phóng to mượt theo camera zoom cho iPhone!)
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  if (z <= 1.001) {
    if (bgCanvas) ctx.drawImage(bgCanvas, 0, 0);
  } else {
    ctx.fillStyle = '#0c0a07';
    ctx.fillRect(0, 0, bufW, bufH);
    ctx.setTransform(z, 0, 0, z, tx, ty);
    if (bgCanvas) ctx.drawImage(bgCanvas, 0, 0);
  }
  ctx.setTransform(pixelScale * z, 0, 0, pixelScale * z, tx, ty);

  ctx.save();
  // Bỏ rung cả sa bàn — chỉ rung cục bộ đúng khối quân/công sự bị bắn trúng!

  ctx.fillStyle = 'rgba(20, 15, 10, 0.42)';
  ctx.fillRect(24, BOARD_TOP - 8, W - 48, BOARD_H + 16);
  ctx.strokeStyle = '#c49d56';
  ctx.lineWidth = 3.5;
  ctx.strokeRect(24, BOARD_TOP - 8, W - 48, BOARD_H + 16);

  // Vẽ Thành Trì & Tháp Canh Căn Cứ 2 bên cánh Sa Bàn + dải Sóng Biển nếu có vùng duyên hải/hải đảo!
  if (state.maritime?.coastal) {
    ctx.save();
    ctx.fillStyle = 'rgba(18, 92, 138, 0.36)';
    ctx.fillRect(CENTER_X - CENTER_ZONE_W / 2, BOARD_TOP, CENTER_ZONE_W, BOARD_H);
    ctx.strokeStyle = 'rgba(188, 240, 255, 0.42)';
    ctx.lineWidth = 3;
    ctx.setLineDash([18, 16]);
    ctx.lineDashOffset = -state.elapsedSeconds * 42;
    ctx.beginPath();
    ctx.moveTo(CENTER_X - CENTER_ZONE_W / 2 + 8, BOARD_TOP); ctx.lineTo(CENTER_X - CENTER_ZONE_W / 2 + 8, BOARD_BOTTOM);
    ctx.moveTo(CENTER_X + CENTER_ZONE_W / 2 - 8, BOARD_TOP); ctx.lineTo(CENTER_X + CENTER_ZONE_W / 2 - 8, BOARD_BOTTOM);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }
  drawSideCitadelBackdrop(ctx, 'left', props.matchConfig.left.region);
  drawSideCitadelBackdrop(ctx, 'right', props.matchConfig.right.region);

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

  // Doanh Trại Tạm (Lều Trung Quân 3D + Tháp Cung gỗ!)
  for (let i = 0; i < state.tempCamps.length; i += 1) {
    const camp = state.tempCamps[i];
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.beginPath(); ctx.ellipse(camp.x + 3, camp.y + 24, 30, 12, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#2d2318';
    ctx.strokeStyle = '#ffe585';
    ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.ellipse(camp.x, camp.y + 4, 30, 38, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = camp.color;
    ctx.beginPath();
    ctx.moveTo(camp.x - 22, camp.y + 16);
    ctx.lineTo(camp.x, camp.y - 26);
    ctx.lineTo(camp.x + 22, camp.y + 16);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.font = '900 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#fff3be';
    ctx.fillText(`🏕️ ${camp.hp}HP · ${Math.ceil(camp.timer)}s`, camp.x, camp.y + 28);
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

  // Hố cháy xém sau khi phá kho lương / hạ tướng
  for (let i = 0; i < state.scorchMarks.length; i += 1) {
    const sm = state.scorchMarks[i];
    ctx.globalAlpha = Math.min(0.42, (sm.life / sm.maxLife) * 0.45);
    ctx.fillStyle = '#18100a';
    ctx.beginPath(); ctx.arc(sm.x, sm.y, sm.r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;

  // ĐẠN BAY SIÊU NỔI BẬT (dải lửa + khói trắng + hào quang + mũi tên xé gió, rõ nét cả trên iPhone!)
  for (let i = 0; i < state.projectiles.length; i += 1) {
    const p = state.projectiles[i];
    const r = Math.max(13, p.radius || 14);
    const trail = p.trail || [];
    if (trail.length >= 2) {
      ctx.save();
      ctx.lineCap = 'round';
      // Dải khói sáng ngoài cùng
      ctx.strokeStyle = p.precision ? 'rgba(255,244,155,0.45)' : p.heavy ? 'rgba(255,148,48,0.48)' : 'rgba(255,232,186,0.42)';
      ctx.lineWidth = r * 1.45;
      ctx.beginPath();
      ctx.moveTo(trail[0].x, trail[0].y);
      for (let t = 1; t < trail.length; t += 1) ctx.lineTo(trail[t].x, trail[t].y);
      ctx.lineTo(p.x, p.y);
      ctx.stroke();
      // Dải lõi lửa rực bên trong
      ctx.strokeStyle = p.precision ? '#fff8b8' : p.heavy ? '#ff7c24' : '#ffe399';
      ctx.lineWidth = r * 0.72;
      ctx.beginPath();
      const midIdx = Math.floor(trail.length / 2);
      ctx.moveTo(trail[midIdx].x, trail[midIdx].y);
      for (let t = midIdx + 1; t < trail.length; t += 1) ctx.lineTo(trail[t].x, trail[t].y);
      ctx.lineTo(p.x, p.y);
      ctx.stroke();
      ctx.restore();
    }
    const ang = Math.atan2(p.vy || 0, p.vx || 1);
    // Hào quang phát sáng xung quanh viên đạn
    ctx.fillStyle = p.precision ? 'rgba(255, 232, 110, 0.42)' : p.heavy ? 'rgba(255, 112, 30, 0.48)' : 'rgba(255, 212, 128, 0.36)';
    ctx.beginPath(); ctx.arc(p.x, p.y, r * 1.65, 0, Math.PI * 2); ctx.fill();
    // Vệt gió xé không khí hình chữ V phía đầu đạn
    ctx.strokeStyle = 'rgba(255, 248, 200, 0.88)';
    ctx.lineWidth = p.heavy ? 4 : 3;
    ctx.beginPath();
    ctx.moveTo(p.x + Math.cos(ang + 2.45) * (r * 1.55), p.y + Math.sin(ang + 2.45) * (r * 1.55));
    ctx.lineTo(p.x + Math.cos(ang) * (r * 1.25), p.y + Math.sin(ang) * (r * 1.25));
    ctx.lineTo(p.x + Math.cos(ang - 2.45) * (r * 1.55), p.y + Math.sin(ang - 2.45) * (r * 1.55));
    ctx.stroke();
    // Thân đạn đá lửa / pháo gang viền vàng sáng rực
    ctx.fillStyle = p.heavy ? '#28170e' : p.color;
    ctx.strokeStyle = p.precision ? '#fff9c4' : p.heavy ? '#ffd25a' : '#ffffff';
    ctx.lineWidth = p.heavy ? 4 : 3;
    ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#fff9d6';
    ctx.beginPath(); ctx.arc(p.x - r * 0.25, p.y - r * 0.25, r * 0.4, 0, Math.PI * 2); ctx.fill();
  }

  // Chớp lửa đầu nòng xe bắn đá
  for (let i = 0; i < state.muzzleFlashes.length; i += 1) {
    const mf = state.muzzleFlashes[i];
    const ratio = mf.life / mf.maxLife;
    ctx.save();
    ctx.translate(mf.x, mf.y);
    ctx.rotate(mf.angle);
    ctx.globalAlpha = ratio;
    ctx.fillStyle = '#ff8a2b';
    ctx.beginPath();
    ctx.moveTo(0, -12 * ratio);
    ctx.lineTo(28 * ratio, 0);
    ctx.lineTo(0, 12 * ratio);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#fff8c2';
    ctx.beginPath();
    ctx.moveTo(0, -6 * ratio);
    ctx.lineTo(16 * ratio, 0);
    ctx.lineTo(0, 6 * ratio);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // Sóng xung kích va chạm
  for (let i = 0; i < state.rings.length; i += 1) {
    const r = state.rings[i];
    ctx.globalAlpha = Math.max(0, r.life / r.maxLife);
    ctx.strokeStyle = r.color;
    ctx.lineWidth = 4.5;
    ctx.beginPath(); ctx.arc(r.x, r.y, r.r, 0, Math.PI * 2); ctx.stroke();
  }

  for (let i = 0; i < state.particles.length; i += 1) {
    const pt = state.particles[i];
    ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
    ctx.fillStyle = pt.color;
    if (pt.spark) {
      ctx.strokeStyle = pt.color;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(pt.x, pt.y);
      ctx.lineTo(pt.x - pt.vx * 0.04, pt.y - pt.vy * 0.04);
      ctx.stroke();
    } else if (pt.debris) {
      ctx.save();
      ctx.translate(pt.x, pt.y);
      ctx.rotate(pt.rot || 0);
      ctx.fillRect(-pt.size * 0.65, -pt.size * 0.35, pt.size * 1.3, pt.size * 0.7);
      ctx.restore();
    } else {
      ctx.fillRect(pt.x - pt.size / 2, pt.y - pt.size / 2, pt.size, pt.size);
    }
  }
  ctx.globalAlpha = 1;
  drawAmbientLife(ctx, state.ambient, state.elapsedSeconds);
  drawDynamicWeatherOverlay(ctx, W, H, state.weather, state.elapsedSeconds, isMobileDevice.value);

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
  if (!b.alive && b.fallProgress > 0.25) {
    // Vẽ dấu ✖ đỏ gọn nổi bật trên lính/tướng vừa ngã để nhìn rõ trên cả màn hình iPhone!
    ctx.save();
    ctx.globalAlpha = 0.92;
    ctx.strokeStyle = '#ff4d42';
    ctx.lineWidth = 4.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-12, -12); ctx.lineTo(12, 12);
    ctx.moveTo(12, -12); ctx.lineTo(-12, 12);
    ctx.stroke();
    ctx.restore();
  }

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
  const z = Math.max(1, zoomLevel.value);
  const nx = (e.clientX - rect.left - offX) / Math.max(1, drawW);
  const ny = (e.clientY - rect.top - offY) / Math.max(1, drawH);
  return {
    x: camX + (nx - 0.5) * (W / z),
    y: camY + (ny - 0.5) * (H / z),
  };
}

function onPointerMove(e) {
  if (!canvasRef.value) return;
  const isTouch = e.pointerType === 'touch' || e.pointerType === 'pen';
  if (isTouch) e.preventDefault();
  const pt = canvasCoords(e);
  mouseWorld.x = pt.x;
  mouseWorld.y = pt.y;
  mouseWorld.active = true;
  if (isTouch && touchInput.active && touchInput.pointerId === e.pointerId) {
    touchInput.x = pt.x;
    touchInput.y = pt.y;
  }
}

function onPointerDown(e) {
  unlockWarAudio();
  if (!state || isModalBlocking()) return;
  const isTouch = e.pointerType === 'touch' || e.pointerType === 'pen';
  if (isTouch || e.button >= 1) e.preventDefault();
  try { canvasRef.value?.setPointerCapture?.(e.pointerId); } catch {}
  const pt = canvasCoords(e);
  mouseWorld.x = pt.x;
  mouseWorld.y = pt.y;
  mouseWorld.active = true;

  // CẢM ỨNG IPHONE/MOBILE TRỰC TIẾP: Chạm sân mình = di chuyển xe bắn đá; Chạm sân địch = ngắm + tụ lực & thả ra là BẮN!
  if (isTouch && !isSpectator.value) {
    const mySide = primaryTouchSide.value;
    const isOwnHalf = mySide === 'left' ? pt.x < CENTER_X + 120 : pt.x > CENTER_X - 120;
    touchInput.active = true;
    touchInput.pointerId = e.pointerId;
    touchInput.x = pt.x;
    touchInput.y = pt.y;
    touchInput.mode = isOwnHalf ? 'MOVE' : 'AIM_FIRE';
    return;
  }

  const mouseCode = `Mouse${e.button}`;
  heldInputs.add(mouseCode);

  for (const side of activeHumanSides.value) {
    const actionId = resolveArenaActionForInput(profileForSide(side), mouseCode);
    if (actionId) triggerInstantAction(side, actionId);
  }
}

function onPointerUp(e) {
  try { canvasRef.value?.releasePointerCapture?.(e.pointerId); } catch {}
  if (touchInput.active && touchInput.pointerId === e.pointerId) {
    touchInput.active = false;
    touchInput.pointerId = null;
    touchInput.mode = null;
  }
  heldInputs.delete(`Mouse${e.button}`);
}

function onPointerCancel(e) {
  if (touchInput.active && touchInput.pointerId === e.pointerId) {
    touchInput.active = false;
    touchInput.pointerId = null;
    touchInput.mode = null;
  }
  touchInput.fireBtnHeld = false;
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

function flushArenaBeforeUnload() {
  if (isOnline.value && props.onlineCtx?.isHost && !isSpectator.value && !roundEnded.value && state) {
    broadcastArenaState(true);
  }
}

onMounted(() => {
  releaseFocus = acquireFocusMode('ARENA_BATTLE');
  initRound();
  const initSnap = props.onlineCtx?.initialSnapshot?.kind === 'ARENA'
    ? props.onlineCtx.initialSnapshot
    : (isOnline.value ? mp.getCachedSnapshot(props.onlineCtx.roomId) : null);
  if (initSnap?.kind === 'ARENA' && initSnap.data) {
    applyArenaState(initSnap.data);
  } else if (isOnline.value && props.onlineCtx?.isHost && !isSpectator.value) {
    hostSyncHoldTimer = 1.2;
  }
  if (isOnline.value) {
    mp.sendPacket('MP_SYNC_REQUEST', { roomId: props.onlineCtx.roomId });
    unsubMp = mp.onPacket(({ type, payload }) => {
      const pRid = String(payload?.roomId || '').toUpperCase();
      const myRid = String(props.onlineCtx?.roomId || '').toUpperCase();
      if (!state || !pRid || pRid !== myRid) return;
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
      } else if (type === 'MP_RESUME_SNAPSHOT' && payload.snapshot?.kind === 'ARENA' && payload.snapshot.data) {
        if (isOnlineGuest.value || Number(payload.snapshot.data.elapsedSeconds || 0) > state.elapsedSeconds + 0.5) {
          applyArenaState(payload.snapshot.data);
        }
      } else if (isOnlineGuest.value && type === 'MP_ARENA_STATE' && payload.snapshot) {
        applyArenaState(payload.snapshot);
      } else if (type === 'MP_MATCH_END' && payload?.result) {
        roundEnded.value = true;
        emit('round-end', payload.result);
      }
    });
  }
  window.addEventListener('beforeunload', flushArenaBeforeUnload);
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
  flushArenaBeforeUnload();
  if (unsubMp) { unsubMp(); unsubMp = null; }
  if (releaseFocus) { releaseFocus(); releaseFocus = null; }
  if (rafId) window.cancelAnimationFrame(rafId);
  if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {});
  window.removeEventListener('beforeunload', flushArenaBeforeUnload);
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
  <section ref="shellRef" class="arena-fullscreen" :class="{ 'pseudo-fs': isPseudoFullscreen, 'immersive-arena': isFullArena }" role="dialog" aria-modal="true">
    <!-- CHẾ ĐỘ THƯỜNG TRÊN PC: THANH HUD TÁCH BIỆT Ở HÀNG 1 (ẨN KHI BẬT FULL SCREEN HOẶC TRÊN IPHONE!) -->
    <header v-if="!isFullArena" class="floating-topbar">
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
        <button class="ctrl-btn" tabindex="-1" title="Phóng to / thu nhỏ sa bàn" @click="cycleArenaZoom">🔍{{ Math.round(zoomLevel * 100) }}%</button>
        <button class="ctrl-btn gold" tabindex="-1" title="Toàn màn hình 100%" @click="toggleFullscreen"><component :is="(isBrowserFullscreen || isPseudoFullscreen) ? Minimize2 : Maximize2" :size="12" /></button>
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
        @pointercancel="onPointerCancel"
        @wheel="onCanvasWheel"
        @auxclick.prevent
        @contextmenu.prevent
      />

      <!-- HUD NỔI SIÊU MẢNH TRONG SUỐT KHI FULL SCREEN / IPHONE (SA BÀN RỘNG TỐI ĐA 100%!) -->
      <div v-if="isFullArena" class="arena-fs-overlay">
        <div class="afs-score left" :style="{ '--sc': matchConfig.left.region.color }">
          <b>{{ matchConfig.left.region.short }}</b>
          <span>⚔️{{ hud.leftAlive }}</span>
          <span>🚩{{ hud.leftTerritory }}</span>
          <span>🌾{{ hud.leftGrain }}</span>
        </div>
        <div class="afs-mid">
          <span v-if="hud.calendar" class="afs-time">{{ hud.calendar.shortLabel }} {{ hud.weather?.icon || '' }}</span>
          <span class="afs-time">{{ hud.phase === 'OPENING' ? `⚔️${hud.openingTimer}s` : formatElapsed(hud.elapsedSeconds) }}</span>
          <button class="afs-btn" tabindex="-1" @click="cycleArenaZoom">🔍{{ Math.round(zoomLevel * 100) }}%</button>
          <button v-if="!isSpectator" class="afs-btn" :class="{ gold: showTouchControls }" tabindex="-1" @click="showTouchControls = !showTouchControls">🎛️</button>
          <button class="afs-btn" tabindex="-1" @click="showHelp = !showHelp"><BookOpen :size="12" /></button>
          <button class="afs-btn" tabindex="-1" @click="muted = !muted"><component :is="muted ? VolumeX : Volume2" :size="12" /></button>
          <button v-if="!isMobileDevice" class="afs-btn" tabindex="-1" @click="toggleFullscreen"><Minimize2 :size="12" /></button>
          <button class="afs-btn danger" tabindex="-1" @click="$emit('exit')">✕</button>
        </div>
        <div class="afs-score right" :style="{ '--sc': matchConfig.right.region.color }">
          <span>🌾{{ hud.rightGrain }}</span>
          <span>🚩{{ hud.rightTerritory }}</span>
          <span>⚔️{{ hud.rightAlive }}</span>
          <b>{{ matchConfig.right.region.short }}</b>
        </div>
      </div>

      <!-- CỤM NÚT CẢM ỨNG IPHONE SIÊU GỌN GÓC DƯỚI (GIỮ BẮN + KỸ NĂNG + CÔNG BINH, CÓ NÚT ✕ TẮT!) -->
      <div v-if="showTouchControls && !isSpectator && !roundEnded" class="arena-touch-bar">
        <button
          class="fire-hold-btn"
          @pointerdown.prevent="touchInput.fireBtnHeld = true"
          @pointerup.prevent="touchInput.fireBtnHeld = false"
          @pointercancel.prevent="touchInput.fireBtnHeld = false"
          @pointerleave="touchInput.fireBtnHeld = false"
        >🔥 GIỮ BẮN</button>
        <button @click="triggerInstantAction(primaryTouchSide, 'skill')">🛡️ Kỹ năng</button>
        <button @click="triggerInstantAction(primaryTouchSide, 'precision')">🎯 Chuẩn</button>
        <button @click="triggerInstantAction(primaryTouchSide, 'buildRoad')">🛤️ Đường</button>
        <button @click="triggerInstantAction(primaryTouchSide, 'buildCamp')">🏕️ Trại</button>
        <button class="t-close" @click="showTouchControls = false"><X :size="14" /></button>
      </div>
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
.arena-fullscreen{position:fixed;inset:0;z-index:99999;width:100vw;width:100dvw;height:100vh;height:100dvh;display:grid;grid-template-rows:auto minmax(0,1fr);background:#0c0a07;color:#f6e6c2;overflow:hidden;overscroll-behavior:none;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none}
.arena-fullscreen.immersive-arena{grid-template-rows:minmax(0,1fr)}
.arena-viewport{position:relative;width:100%;height:100%;min-height:0;overflow:hidden;background:#0c0a07}
.arena-canvas{position:absolute;inset:0;width:100%;height:100%;object-fit:contain;display:block;touch-action:none}
.arena-fs-overlay{position:absolute;top:calc(5px + env(safe-area-inset-top));left:calc(6px + env(safe-area-inset-left));right:calc(6px + env(safe-area-inset-right));z-index:22;display:flex;align-items:center;justify-content:space-between;gap:5px;pointer-events:none;font-variant-numeric:tabular-nums}
.afs-score{display:inline-flex;align-items:center;gap:5px;padding:3px 7px;border-radius:8px;background:rgba(16,12,8,.76);border:1px solid color-mix(in srgb,var(--sc) 65%,#524430);border-left:3px solid var(--sc);font-size:.72rem;color:#fff0c8;white-space:nowrap}
.afs-score.right{border-left-width:1px;border-right:3px solid var(--sc)}
.afs-mid{display:inline-flex;align-items:center;gap:3px;padding:2px 4px;border-radius:8px;background:rgba(16,12,8,.78);border:1px solid rgba(196,158,86,.45);pointer-events:auto;overflow-x:auto;scrollbar-width:none}
.afs-time{padding:0 5px;color:#ffe69e;font-weight:800;font-size:.74rem;white-space:nowrap}
.afs-btn{display:inline-flex;align-items:center;justify-content:center;min-width:28px;height:28px;padding:0 6px;border-radius:6px;border:1px solid #63543a;background:rgba(30,23,16,.92);color:#f3e1bc;font-size:.72rem;font-weight:800;cursor:pointer;touch-action:manipulation;white-space:nowrap}
.afs-btn.gold{border-color:#e5bd57;background:#3a2a10;color:#fff0ad}
.afs-btn.danger{border-color:#9e443b;background:#361613;color:#ffb4aa}
.arena-touch-bar{position:absolute;left:50%;bottom:calc(6px + env(safe-area-inset-bottom));transform:translateX(-50%);z-index:22;display:flex;align-items:center;gap:5px;max-width:calc(100dvw - 12px);overflow-x:auto;scrollbar-width:none;padding:4px 6px;border-radius:12px;background:rgba(16,12,8,.84);border:1px solid rgba(196,158,86,.5)}
.arena-touch-bar button{min-height:36px;padding:4px 10px;border-radius:8px;border:1px solid #63533a;background:#231c14;color:#f5e5c2;font-size:.78rem;font-weight:800;cursor:pointer;white-space:nowrap;touch-action:manipulation;display:inline-flex;align-items:center;justify-content:center}
.arena-touch-bar .fire-hold-btn{border-color:#ff9436;background:linear-gradient(180deg,#8c2c16,#5c190c);color:#fff2b8;padding:4px 14px}
.arena-touch-bar .fire-hold-btn:active{background:#b5381b;transform:scale(.97)}
.arena-touch-bar .t-close{border-color:#8a443c;background:#2e1613;color:#f7b0a6;padding:4px 8px}
@media(max-width:640px){.afs-score b{display:none}}

.floating-topbar{position:relative;z-index:20;display:grid;grid-template-columns:minmax(0,1fr) auto minmax(0,1fr);align-items:center;gap:6px;height:44px;padding:0 8px;background:linear-gradient(180deg,#1a140d,#110d08);border-bottom:1px solid #59472e;font-variant-numeric:tabular-nums;font-feature-settings:"tnum" 1;overflow:hidden}
.side-pill{display:inline-flex;align-items:center;gap:6px;height:32px;padding:0 8px;border-radius:8px;border:1px solid color-mix(in srgb,var(--sc) 60%,#4a3e2c);border-left:4px solid var(--sc);background:rgba(18,14,10,.92);font-size:.74rem;white-space:nowrap;pointer-events:auto;min-width:0;overflow-x:auto;scrollbar-width:none;font-variant-numeric:tabular-nums}
.side-pill::-webkit-scrollbar{display:none}
.side-pill.left{justify-self:start;max-width:100%}
.side-pill.right{justify-self:end;max-width:100%;border-left-width:1px;border-right:4px solid var(--sc)}
.side-pill b{color:#f7e4b8;font-size:.78rem;flex-shrink:0}
.side-pill span{display:inline-flex;align-items:center;justify-content:center;gap:2px;color:#e5d7ba;font-weight:800;font-variant-numeric:tabular-nums;min-width:38px;flex-shrink:0}
.side-pill .grain-du_luong,.side-pill .grain-du_dung,.side-pill .grain-thieu_luong{min-width:52px}
.side-pill .grain-du_luong{color:#9cf0be}
.side-pill .grain-thieu_luong{color:#ff9b8f}
.side-pill .p-stun,.side-pill .p-gold,.side-pill .p-skill{min-width:78px;text-align:center}
.side-pill .p-stun{color:#e7c2ff}
.side-pill .p-gold{color:#ffea9e}
.side-pill .p-skill{color:#9b8e78}
.side-pill .p-skill.ready{color:#9cf0be}
.mini-eng{padding:1px 5px;border-radius:5px;border:1px solid #6f8f5c;background:#1f301b;color:#d8f5c4;font-size:.72rem;cursor:pointer;line-height:1.2;flex-shrink:0}
.mini-eng:hover{border-color:#b4e88e;background:#2c4526}
.concede-ico{display:inline-grid;place-items:center;padding:3px;border:1px solid #8a443c;border-radius:5px;background:#2b1512;color:#f4b0a4;cursor:pointer;flex-shrink:0}

.center-pill{display:inline-flex;align-items:center;gap:4px;height:32px;padding:0 6px;border-radius:8px;background:rgba(20,16,11,.92);border:1px solid #665436;pointer-events:auto;flex-shrink:0;font-variant-numeric:tabular-nums}
.round-tag{padding:1px 6px;border-radius:5px;background:#322611;color:#ffd975;font-size:.69rem;font-weight:800;min-width:42px;text-align:center}
.center-pill b{font:800 .86rem Georgia,serif;color:#f8e6bd;padding:0 4px;min-width:92px;text-align:center;font-variant-numeric:tabular-nums}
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
