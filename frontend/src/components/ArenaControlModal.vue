<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import { Gamepad2, Keyboard, Mouse, RotateCcw, X } from '@lucide/vue';
import {
  ARENA_CONTROL_ACTIONS,
  ARENA_CONTROL_PRESETS,
  applyArenaPreset,
  formatBindingLabel,
  rebindArenaAction,
} from '../data/arenaControls.js';

const props = defineProps({
  profiles: { type: Object, required: true },
  showP2: { type: Boolean, default: false },
});

const emit = defineEmits(['update', 'close']);

const activeSide = ref('left');
const listeningAction = ref(null);

const currentProfile = computed(() => props.profiles[activeSide.value] || applyArenaPreset('MOUSE'));
const presetList = Object.values(ARENA_CONTROL_PRESETS);

function cloneProfiles() {
  return {
    left: { ...props.profiles.left, bindings: { ...(props.profiles.left?.bindings || {}) } },
    right: { ...props.profiles.right, bindings: { ...(props.profiles.right?.bindings || {}) } },
  };
}

function selectPreset(presetId) {
  listeningAction.value = null;
  const next = cloneProfiles();
  next[activeSide.value] = applyArenaPreset(presetId);
  emit('update', next);
}

function toggleOption(key) {
  const next = cloneProfiles();
  next[activeSide.value][key] = !next[activeSide.value][key];
  if (key === 'autoFollowMouse' && next[activeSide.value][key]) next[activeSide.value].usesMouseAim = true;
  emit('update', next);
}

function clearBinding(actionId) {
  listeningAction.value = null;
  const next = cloneProfiles();
  next[activeSide.value].bindings[actionId] = '';
  next[activeSide.value].preset = 'CUSTOM';
  emit('update', next);
}

function commitBinding(code) {
  if (!listeningAction.value) return;
  const next = cloneProfiles();
  next[activeSide.value] = rebindArenaAction(next[activeSide.value], listeningAction.value, code);
  listeningAction.value = null;
  emit('update', next);
}

function resetSideDefault() {
  listeningAction.value = null;
  const targetPreset = activeSide.value === 'right' ? 'RIGHT_KB' : (props.showP2 ? 'LEFT_KB' : 'MOUSE');
  selectPreset(targetPreset);
}

function onCapKeyDown(e) {
  if (!listeningAction.value) return;
  e.preventDefault();
  e.stopPropagation();
  if (e.code === 'Escape') { listeningAction.value = null; return; }
  commitBinding(e.code);
}

function onCapMouseDown(e) {
  if (!listeningAction.value) return;
  if (e.target?.closest?.('.cancel-btn')) return;
  e.preventDefault();
  e.stopPropagation();
  commitBinding(`Mouse${e.button}`);
}

function onCapBlock(e) {
  if (!listeningAction.value) return;
  e.preventDefault();
  e.stopPropagation();
}

function onCapWheel(e) {
  if (!listeningAction.value) return;
  e.preventDefault();
  e.stopPropagation();
  commitBinding(e.deltaY < 0 ? 'WheelUp' : 'WheelDown');
}

onMounted(() => {
  window.addEventListener('keydown', onCapKeyDown, { capture: true, passive: false });
  window.addEventListener('mousedown', onCapMouseDown, { capture: true, passive: false });
  window.addEventListener('auxclick', onCapBlock, { capture: true, passive: false });
  window.addEventListener('contextmenu', onCapBlock, { capture: true, passive: false });
  window.addEventListener('wheel', onCapWheel, { capture: true, passive: false });
});

onBeforeUnmount(() => {
  window.removeEventListener('keydown', onCapKeyDown, { capture: true });
  window.removeEventListener('mousedown', onCapMouseDown, { capture: true });
  window.removeEventListener('auxclick', onCapBlock, { capture: true });
  window.removeEventListener('contextmenu', onCapBlock, { capture: true });
  window.removeEventListener('wheel', onCapWheel, { capture: true });
});
</script>

<template>
  <div class="ctrl-backdrop" @click.self="!listeningAction && $emit('close')">
    <section class="ctrl-modal" role="dialog" aria-modal="true">
      <header class="ctrl-head">
        <div>
          <span class="eyebrow">Sa Bàn Rút Gỗ · 3 Kiểu Điều Khiển (Chuột / Trái / Phải) &amp; Tự Gán Từng Nút</span>
          <h3><Gamepad2 :size="18" /> Cài Đặt Điều Khiển Sa Bàn Rút Gỗ</h3>
        </div>
        <button class="icon-btn" @click="$emit('close')"><X :size="16" /> Xong</button>
      </header>

      <div class="player-tabs">
        <button :class="{ active: activeSide === 'left' }" @click="activeSide = 'left'; listeningAction = null">
          🔴 Phe Trái (P1) — {{ ARENA_CONTROL_PRESETS[profiles.left?.preset]?.short || '⚙️ Tùy chỉnh' }}
        </button>
        <button v-if="showP2" :class="{ active: activeSide === 'right' }" @click="activeSide = 'right'; listeningAction = null">
          🔵 Phe Phải (P2) — {{ ARENA_CONTROL_PRESETS[profiles.right?.preset]?.short || '⚙️ Tùy chỉnh' }}
        </button>
      </div>

      <div class="preset-grid">
        <button
          v-for="p in presetList"
          :key="p.id"
          class="preset-card"
          :class="{ active: currentProfile.preset === p.id }"
          @click="selectPreset(p.id)"
        >
          <div class="preset-top">
            <component :is="p.id === 'MOUSE' ? Mouse : Keyboard" :size="16" />
            <b>{{ p.name }}</b>
          </div>
          <small>{{ p.summary }}</small>
        </button>
      </div>

      <div class="aim-row">
        <div class="aim-checks">
          <label class="aim-toggle">
            <input type="checkbox" :checked="currentProfile.usesMouseAim" @change="toggleOption('usesMouseAim')" />
            <span><b>🎯 Ngắm thẳng theo con trỏ chuột</b> (rê chuột tới đâu, dây thun ngắm chuẩn tới đó!)</span>
          </label>
          <label class="aim-toggle">
            <input type="checkbox" :checked="currentProfile.autoFollowMouse" @change="toggleOption('autoFollowMouse')" />
            <span><b>🖱️ Rê chuột tự chạy theo</b> (không cần giữ Chuột Phải — chỉ cần rê chuột + bấm Chuột Trái bắn!)</span>
          </label>
        </div>
        <button class="reset-btn" @click="resetSideDefault"><RotateCcw :size="13" /> Mặc định</button>
      </div>

      <div v-if="listeningAction" class="listen-banner">
        <span>⏳ Nhấn <b>phím bất kỳ</b>, <b>Chuột Trái/Phải/Giữa</b>, <b>Cuộn Lên/Xuống</b> hoặc <b>2 Nút Hông Chuột</b> để gán cho <b>{{ ARENA_CONTROL_ACTIONS.find((a) => a.id === listeningAction)?.label }}</b>!</span>
        <button class="cancel-btn" @click.stop="listeningAction = null">Hủy (Esc)</button>
      </div>

      <div class="bind-grid">
        <div v-for="act in ARENA_CONTROL_ACTIONS" :key="act.id" class="bind-row" :class="{ listening: listeningAction === act.id }">
          <div class="bind-info">
            <b>{{ act.label }}</b>
            <small>{{ act.hint }}</small>
          </div>
          <div class="bind-controls">
            <button
              class="key-btn"
              :class="{ active: listeningAction === act.id, empty: !currentProfile.bindings?.[act.id] }"
              @click.stop="listeningAction = act.id"
            >
              {{ listeningAction === act.id ? '⏳ Nhấn phím / chuột...' : formatBindingLabel(currentProfile.bindings?.[act.id]) }}
            </button>
            <button v-if="currentProfile.bindings?.[act.id]" class="clear-btn" title="Xóa nút" @click.stop="clearBinding(act.id)">×</button>
          </div>
        </div>
      </div>

      <p class="ctrl-tip">
        💡 <b>Mẹo chơi Rút Gỗ cực sướng:</b> Chọn <b>🖱️ Bàn Chuột</b> — di chuột ngắm thẳng mục tiêu, giữ <b>Chuột Trái</b> căng lực &amp; thả bắn, giữ <b>Chuột Phải</b> (hoặc bật <i>Rê chuột tự chạy</i>) để chạy chiếm 5 Ô Trung Tuyến &amp; nhặt Hòm Lương! Chơi 2P có thể cho 1 người dùng Chuột đấu 1 người dùng Bàn Phím Trái hoặc Phải!
      </p>
    </section>
  </div>
</template>

<style scoped>
.ctrl-backdrop{position:fixed;inset:0;z-index:220;background:rgba(8,6,4,.84);display:grid;place-items:center;padding:14px}
.ctrl-modal{width:min(960px,100%);max-height:92vh;overflow:auto;display:grid;gap:12px;padding:18px 20px;border:1.5px solid #c29b4d;border-radius:14px;background:#17130e;color:#f5e5c2;box-shadow:0 20px 48px #000d}
.ctrl-head{display:flex;justify-content:space-between;align-items:center;gap:10px}
.ctrl-head h3{margin:2px 0 0;display:inline-flex;align-items:center;gap:7px;color:#f7e4b8;font:700 1.15rem Georgia,serif}
.icon-btn{display:inline-flex;align-items:center;gap:5px;padding:7px 12px;border-radius:8px;border:1px solid #8a7040;background:#2a2116;color:#ffeab5;font-weight:700;font-size:.78rem;cursor:pointer}
.icon-btn:hover{border-color:#f0c75e;background:#3a2d1b}
.player-tabs{display:flex;gap:8px;flex-wrap:wrap}
.player-tabs button{flex:1;min-width:220px;padding:9px 12px;border-radius:9px;border:1px solid #594b34;background:#1f1912;color:#d6c7aa;font-weight:700;font-size:.8rem;cursor:pointer;text-align:left}
.player-tabs button.active{border-color:#f2c75c;background:#382910;color:#fff2bd}
.preset-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}
.preset-card{display:grid;gap:5px;padding:11px 12px;border-radius:10px;border:1.5px solid #52442e;background:#1b1610;color:#dfd1b6;text-align:left;cursor:pointer}
.preset-card:hover{border-color:#b8944a}
.preset-card.active{border-color:#f2c75c;background:#352710;color:#fff3c4;box-shadow:0 0 12px #f2c75c33}
.preset-top{display:flex;align-items:center;gap:6px;font-size:.82rem}
.preset-card small{font-size:.7rem;color:#bfb093;line-height:1.38}
.aim-row{display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;padding:9px 12px;border-radius:9px;background:#13100c;border:1px solid #443928}
.aim-checks{display:grid;gap:5px}
.aim-toggle{display:inline-flex;align-items:center;gap:8px;font-size:.76rem;color:#e8d9bb;cursor:pointer}
.aim-toggle input{width:16px;height:16px;accent-color:#e5bd57}
.reset-btn{display:inline-flex;align-items:center;gap:5px;padding:5px 10px;border-radius:7px;border:1px solid #69573a;background:#261e15;color:#edd9b0;font-size:.74rem;font-weight:700;cursor:pointer}
.listen-banner{display:flex;justify-content:space-between;align-items:center;gap:10px;padding:10px 13px;border-radius:9px;background:#3b270b;border:1.5px solid #ffd561;color:#fff0b5;font-size:.8rem}
.cancel-btn{padding:5px 10px;border-radius:7px;border:1px solid #ffd561;background:#21170a;color:#ffe699;font-weight:700;font-size:.74rem;cursor:pointer;white-space:nowrap}
.bind-grid{display:grid;grid-template-columns:1fr 1fr;gap:7px}
.bind-row{display:flex;justify-content:space-between;align-items:center;gap:8px;padding:8px 10px;border-radius:9px;background:#14110d;border:1px solid #423726}
.bind-row.listening{border-color:#ffd561;background:#2d200b}
.bind-info{display:grid;gap:2px;min-width:0}
.bind-info b{font-size:.78rem;color:#f5e3ba}
.bind-info small{font-size:.67rem;color:#a89a82;line-height:1.25}
.bind-controls{display:inline-flex;align-items:center;gap:4px;flex-shrink:0}
.key-btn{min-width:118px;padding:6px 10px;border-radius:7px;border:1px solid #75613e;background:#261f16;color:#ffebb3;font:700 .73rem monospace;cursor:pointer;text-align:center}
.key-btn:hover{border-color:#ebbf57;color:#fff6d1}
.key-btn.active{border-color:#ffd866;background:#4d360d;color:#fff4be}
.key-btn.empty{color:#8f826d;border-style:dashed}
.clear-btn{width:24px;height:28px;border-radius:6px;border:1px solid #594a34;background:#1e1812;color:#d49e94;font-weight:800;cursor:pointer}
.ctrl-tip{margin:0;padding:8px 11px;border-radius:8px;background:#121814;border:1px solid #3c5442;color:#c7dec9;font-size:.74rem;line-height:1.45}
@media(max-width:780px){.preset-grid,.bind-grid{grid-template-columns:1fr}}
</style>
