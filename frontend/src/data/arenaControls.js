import { formatBindingLabel, isMouseBinding } from './conquestControls.js';

export { formatBindingLabel, isMouseBinding };

export const ARENA_CONTROL_STORAGE_KEY = 'tts_arena_controls_v1';

export const ARENA_CONTROL_ACTIONS = Object.freeze([
  { id: 'fire', label: 'Giữ căng thun / Thả bắn', hint: 'Giữ >80% lực để gây 2 sát thương!' },
  { id: 'mouseMove', label: 'Di chuyển theo chuột (Giữ)', hint: 'Dùng trong chế độ Chuột: giữ nút này để nòng bắn chạy mượt tới con trỏ!' },
  { id: 'skill', label: '🛡️ Kỹ năng Tướng', hint: 'Phó Tướng 2 dựng lính ngã / Phó Tướng 1 đỡ đạn' },
  { id: 'precision', label: '🎯 Điểm Bắn Chuẩn Xác 3s', hint: 'Hiện tia ngắm vàng xuyên sân & tăng tốc đạn' },
  { id: 'buildRoad', label: '🛤️ Mở Đường Đá Tiến Quân', hint: 'Tốn ~180🌾 · +38% tốc đạn & di chuyển trong 22s' },
  { id: 'buildCamp', label: '🏕️ Lập Doanh Trại Tạm', hint: 'Tốn ~260🌾 · 3 HP chắn đạn & hồi +35🌾/s trong 28s' },
  { id: 'aimUp', label: 'Xoay góc ngắm: Lên', hint: 'Chỉ cần cho bàn phím (Chuột tự ngắm theo con trỏ!)' },
  { id: 'aimDown', label: 'Xoay góc ngắm: Xuống', hint: 'Chỉ cần cho bàn phím' },
  { id: 'up', label: 'Di chuyển: Lên', hint: 'Bàn phím (hỗ trợ kết hợp với Chuột nếu muốn)' },
  { id: 'down', label: 'Di chuyển: Xuống', hint: 'Bàn phím' },
  { id: 'left', label: 'Di chuyển: Trái', hint: 'Bàn phím' },
  { id: 'right', label: 'Di chuyển: Phải', hint: 'Bàn phím' },
]);

export const ARENA_CONTROL_PRESETS = Object.freeze({
  MOUSE: {
    id: 'MOUSE',
    name: 'Chuột Toàn Năng (Ngắm chuột + Trái bắn + Phải chạy + Scroll + 2 Nút Hông)',
    short: '🖱️ Bàn Chuột',
    usesMouseAim: true,
    autoFollowMouse: false,
    summary: 'Di chuột ngắm thẳng mục tiêu · Giữ Trái căng & thả bắn · Giữ Phải (hoặc WASD) chạy tới vị trí chuột · Cuộn Lên/Xuống dùng Tướng/Chuẩn · Hông Trên/Dưới xây Đường/Trại!',
    bindings: {
      fire: 'Mouse0',
      mouseMove: 'Mouse2',
      skill: 'WheelUp',
      precision: 'WheelDown',
      buildRoad: 'Mouse4',
      buildCamp: 'Mouse3',
      aimUp: '',
      aimDown: '',
      up: 'KeyW',
      down: 'KeyS',
      left: 'KeyA',
      right: 'KeyD',
    },
    altBindings: {
      skill: ['Mouse1'],
    },
  },
  LEFT_KB: {
    id: 'LEFT_KB',
    name: 'Bàn Phím Trái (WASD)',
    short: '⌨️ Trái (WASD)',
    usesMouseAim: false,
    autoFollowMouse: false,
    summary: 'WASD đi · Q/E xoay ngắm · Space/F giữ căng & thả bắn · R Tướng · G Chuẩn 3s · C Mở Đường · V Lập Trại',
    bindings: {
      fire: 'Space',
      mouseMove: '',
      skill: 'KeyR',
      precision: 'KeyG',
      buildRoad: 'KeyC',
      buildCamp: 'KeyV',
      aimUp: 'KeyQ',
      aimDown: 'KeyE',
      up: 'KeyW',
      down: 'KeyS',
      left: 'KeyA',
      right: 'KeyD',
    },
    altBindings: {
      fire: ['KeyF'],
    },
  },
  RIGHT_KB: {
    id: 'RIGHT_KB',
    name: 'Bàn Phím Phải (↑↓←→ + Enter/Num)',
    short: '🔢 Phải (↑↓←→)',
    usesMouseAim: false,
    autoFollowMouse: false,
    summary: '↑↓←→ đi · [/] hoặc Num7/9 ngắm · Enter/Num0/Slash giữ bắn · R-Shift/Num5 Tướng · Quote/Num6 Chuẩn · Num1 Đường · Num3 Trại',
    bindings: {
      fire: 'Enter',
      mouseMove: '',
      skill: 'ShiftRight',
      precision: 'Quote',
      buildRoad: 'Numpad1',
      buildCamp: 'Numpad3',
      aimUp: 'BracketLeft',
      aimDown: 'BracketRight',
      up: 'ArrowUp',
      down: 'ArrowDown',
      left: 'ArrowLeft',
      right: 'ArrowRight',
    },
    altBindings: {
      fire: ['Numpad0', 'NumpadEnter', 'NumpadDecimal', 'Insert', 'Slash'],
      aimUp: ['Numpad7', 'Home', 'Comma'],
      aimDown: ['Numpad9', 'PageUp', 'Period'],
      skill: ['Numpad5', 'Numpad4', 'Semicolon'],
      precision: ['Numpad6', 'NumpadAdd', 'Numpad8'],
      buildRoad: ['NumpadDivide', 'Backslash'],
      buildCamp: ['NumpadMultiply', 'Minus'],
    },
  },
});

export function applyArenaPreset(presetId) {
  const p = ARENA_CONTROL_PRESETS[presetId] || ARENA_CONTROL_PRESETS.MOUSE;
  return {
    preset: p.id,
    usesMouseAim: Boolean(p.usesMouseAim),
    autoFollowMouse: Boolean(p.autoFollowMouse),
    bindings: { ...p.bindings },
  };
}

export function createDefaultArenaControls(playMode = 'PVE_AI') {
  if (playMode === 'PVP_2P') {
    return {
      left: applyArenaPreset('LEFT_KB'),
      right: applyArenaPreset('RIGHT_KB'),
    };
  }
  return {
    left: applyArenaPreset('MOUSE'),
    right: applyArenaPreset('RIGHT_KB'),
  };
}

export function loadArenaControls(playMode = 'PVE_AI') {
  const defaults = createDefaultArenaControls(playMode);
  try {
    const raw = localStorage.getItem(ARENA_CONTROL_STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw);
    const out = { ...defaults };
    for (const side of ['left', 'right']) {
      if (parsed?.[side]?.bindings) {
        const base = applyArenaPreset(parsed[side].preset || defaults[side].preset);
        out[side] = {
          preset: parsed[side].preset || base.preset,
          usesMouseAim: typeof parsed[side].usesMouseAim === 'boolean' ? parsed[side].usesMouseAim : base.usesMouseAim,
          autoFollowMouse: Boolean(parsed[side].autoFollowMouse),
          bindings: { ...base.bindings, ...parsed[side].bindings },
        };
      }
    }
    return out;
  } catch {
    return defaults;
  }
}

export function saveArenaControls(profiles) {
  try {
    localStorage.setItem(ARENA_CONTROL_STORAGE_KEY, JSON.stringify(profiles));
  } catch { /* ignore */ }
}

export function resolveArenaActionForInput(profile, inputCode) {
  if (!profile || !inputCode) return null;
  const bindings = profile.bindings || {};
  for (const [actionId, code] of Object.entries(bindings)) {
    if (code && code === inputCode) return actionId;
  }
  const preset = ARENA_CONTROL_PRESETS[profile.preset];
  if (preset?.altBindings) {
    for (const [actionId, alts] of Object.entries(preset.altBindings)) {
      if (bindings[actionId] === preset.bindings[actionId] && alts.includes(inputCode)) {
        return actionId;
      }
    }
  }
  return null;
}

export function isArenaActionHeld(profile, actionId, heldSet) {
  if (!profile || !actionId || !heldSet?.size) return false;
  const main = profile.bindings?.[actionId];
  if (main && heldSet.has(main)) return true;
  const preset = ARENA_CONTROL_PRESETS[profile.preset];
  if (preset?.altBindings?.[actionId] && main === preset.bindings[actionId]) {
    for (const alt of preset.altBindings[actionId]) {
      if (heldSet.has(alt)) return true;
    }
  }
  return false;
}

export function rebindArenaAction(profile, actionId, newCode) {
  const nextBindings = { ...(profile?.bindings || {}) };
  for (const [k, v] of Object.entries(nextBindings)) {
    if (k !== actionId && v === newCode) nextBindings[k] = '';
  }
  nextBindings[actionId] = newCode;
  const hasMouse = Object.values(nextBindings).some((v) => isMouseBinding(v));
  return {
    ...profile,
    preset: 'CUSTOM',
    usesMouseAim: Boolean(profile?.usesMouseAim || hasMouse),
    bindings: nextBindings,
  };
}

export function collectArenaBoundKeys(profiles, activeSides = ['left']) {
  const set = new Set();
  for (const side of activeSides) {
    const p = profiles?.[side];
    if (!p) continue;
    for (const code of Object.values(p.bindings || {})) {
      if (code && !isMouseBinding(code)) set.add(code);
    }
    const preset = ARENA_CONTROL_PRESETS[p.preset];
    if (preset?.altBindings) {
      for (const [actionId, alts] of Object.entries(preset.altBindings)) {
        if (p.bindings?.[actionId] === preset.bindings[actionId]) {
          for (const alt of alts) if (!isMouseBinding(alt)) set.add(alt);
        }
      }
    }
  }
  return set;
}
