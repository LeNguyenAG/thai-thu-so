<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import { RouterLink, useRoute, useRouter } from 'vue-router';
import { Award, Bell, Crown, FileText, Flag, Gamepad2, Gavel, Globe, Grid3x3, Hammer, Handshake, Landmark, LayoutDashboard, LogOut, Map, Menu, Shield, ShoppingBag, Swords, Users, X } from '@lucide/vue';
import { useAuthStore } from '../stores/auth.store.js';
import { useWorldStore } from '../stores/world.store.js';
import { useMultiplayerStore } from '../stores/multiplayer.store.js';
import { formatDate } from '../utils/format.js';
import { canRunBackgroundWork } from '../utils/activityManager.js';

const auth = useAuthStore();
const world = useWorldStore();
const mp = useMultiplayerStore();
const route = useRoute();
const router = useRouter();
const mobileOpen = ref(false);
const aiAfterLogout = ref(false);
const notificationsOpen = ref(false);
const lastSeenEventId = ref(Number(localStorage.getItem('tts_last_seen_event_id') || 0));
let presenceTimer;

const recentEvents = computed(() => (world.dashboard?.events || []).slice(0, 12));
const unreadCount = computed(() => recentEvents.value.filter((item) => Number(item.id || 0) > lastSeenEventId.value).length + mp.inviteCount);

async function acceptGameInvite(inv) {
  try {
    await mp.joinRoom(inv.roomId);
    notificationsOpen.value = false;
    router.push(`/dau-online/${inv.roomId}`);
  } catch {
    await mp.fetchInvites();
  }
}

async function toggleNotifications() {
  notificationsOpen.value = !notificationsOpen.value;
  if (notificationsOpen.value) {
    if (!world.dashboard) await world.fetchDashboard();
    const newestId = Number(recentEvents.value[0]?.id || 0);
    if (newestId > lastSeenEventId.value) {
      lastSeenEventId.value = newestId;
      localStorage.setItem('tts_last_seen_event_id', String(newestId));
    }
  }
}

const roleLabel = computed(() => auth.user?.tuocVi?.danhXung || (auth.isAdmin ? 'Đại Quản Trò' : auth.isKing ? 'Thiên tử' : 'Thái thú'));
const cityLabel = computed(() => auth.primaryThanh?.ten || (auth.isAdmin ? 'Bàn điều hành thế giới' : auth.isKing ? 'Trung thư tỉnh' : 'Chưa nhận thành'));
const allNavItems = [
  { to: '/', label: 'Tổng quan', icon: LayoutDashboard },
  { to: '/ban-do', label: 'Bản đồ thiên hạ', icon: Map },
  { to: '/kinh-te', label: 'Tài nguyên & xây dựng', icon: Hammer },
  { to: '/dan-cu', label: 'Dân cư & hộ tịch', icon: Users },
  { to: '/quoc-kho', label: 'Thuế & Quốc khố', icon: Crown, kingOnly: true },
  { to: '/quan-su', label: 'Quân sự & chiến trường', icon: Shield },
  { to: '/dau-online', label: 'Đấu Online (Mời Thái Thú)', icon: Globe },
  { to: '/sa-ban-rut-go', label: 'Sa Bàn Rút Gỗ (2P/AI)', icon: Gamepad2 },
  { to: '/chien-the-luc', label: 'Chiến Thế Lực (22 Vùng)', icon: Flag },
  { to: '/tam-quoc-dia-ky', label: 'Tam Quốc Địa Kỳ (Cờ)', icon: Grid3x3 },
  { to: '/chien-su', label: 'Thông tin chiến sự', icon: Swords },
  { to: '/thuong-cuoc', label: 'Thương cục & nhân tài', icon: Handshake },
  { to: '/cho-the-gioi', label: 'Chợ thế giới', icon: ShoppingBag },
  { to: '/tuoc-vi', label: 'Tước vị & vương phủ', icon: Award },
  { to: '/trieu-dinh', label: 'Triều đình & xếp hạng', icon: Landmark },
  { to: '/tau-chuong', label: 'Tấu chương', icon: FileText },
  { to: '/quan-tro', label: 'Bàn Quản Trò', icon: Gavel, adminOnly: true },
];
const navItems = computed(() => allNavItems.filter((item) => (!item.adminOnly || auth.isAdmin) && (!item.kingOnly || auth.isKing)));

async function logout() {
  if (!auth.isHighAuthority && auth.primaryThanh && aiAfterLogout.value) {
    try { await auth.setCityAi(true); } catch { /* Vẫn cho phép thoát; Admin có thể bật AI sau. */ }
  }
  mp.disconnect();
  auth.logout();
  router.push('/dang-nhap');
}

onMounted(() => {
  mp.connect();
  mp.fetchInvites();
  mp.fetchMyActiveRoom().catch(() => {});
  presenceTimer = window.setInterval(() => {
    if (canRunBackgroundWork()) {
      auth.fetchMe();
      mp.fetchInvites();
    }
  }, 60_000);
});
onBeforeUnmount(() => window.clearInterval(presenceTimer));
</script>

<template>
  <div class="app-shell">
    <div v-if="mobileOpen" class="nav-backdrop" @click="mobileOpen = false" />
    <aside class="sidebar" :class="{ open: mobileOpen }">
      <div class="brand-row">
        <div class="brand-seal">泰</div>
        <div>
          <strong>Thái Thú Số</strong>
          <span>Giang sơn tại dữ liệu</span>
        </div>
        <button class="icon-button sidebar-close" aria-label="Đóng menu" @click="mobileOpen = false"><X :size="20" /></button>
      </div>

      <div class="ruler-card">
        <div class="avatar"><Crown :size="21" /></div>
        <div>
          <span>{{ roleLabel }}</span>
          <strong>{{ auth.user?.displayName || 'Đang tải...' }}</strong>
          <small>{{ cityLabel }}</small>
        </div>
      </div>

      <nav class="main-nav" aria-label="Điều hướng chính">
        <RouterLink
          v-for="item in navItems"
          :key="item.to"
          :to="item.to"
          :class="{ active: route.path === item.to }"
          @click="mobileOpen = false"
        >
          <component :is="item.icon" :size="19" />
          <span>{{ item.label }}</span>
        </RouterLink>
      </nav>

      <div class="sidebar-note">
        <span class="eyebrow">Quốc sách</span>
        <p>Dữ liệu truyền nhanh, quyền lực vẫn phải đi qua phẩm trật.</p>
      </div>

      <label v-if="!auth.isHighAuthority && auth.primaryThanh" class="ai-logout-option"><input v-model="aiAfterLogout" type="checkbox" /><span><b>Bật AI toàn quyền khi thoát</b><small>Không chọn vẫn có AI hộ tịch khi vắng mặt nếu chính sách thành cho phép</small></span></label>
      <button class="logout-button" @click="logout">
        <LogOut :size="18" /> Đăng xuất
      </button>
    </aside>

    <main class="main-area">
      <header class="topbar">
        <button class="icon-button menu-button" aria-label="Mở menu" @click="mobileOpen = true"><Menu :size="22" /></button>
        <div class="breadcrumb">
          <span>Đại Hán</span>
          <b>•</b>
          <strong>{{ route.meta.title || navItems.find((item) => item.to === route.path)?.label || 'Điện nghị sự' }}</strong>
        </div>
        <RouterLink
          v-if="mp.activeRoom?.status === 'PLAYING' && !route.path.startsWith('/dau-online')"
          :to="`/dau-online/${mp.activeRoom.id}`"
          class="live-resume-pill"
        >
          <Swords :size="15" /> 🔥 Đang đánh #{{ mp.activeRoom.id }} · Vào tiếp!
        </RouterLink>
        <div class="notification-anchor">
          <button class="icon-button notification-button" aria-label="Thông báo" :aria-expanded="notificationsOpen" @click="toggleNotifications">
            <Bell :size="20" />
            <span v-if="unreadCount > 0" />
          </button>
          <section v-if="notificationsOpen" class="notification-popover panel" role="dialog" aria-label="Thông báo gần nhất">
            <header class="notification-popover-head">
              <strong>Thông báo Thái Thú &amp; Lời mời đấu</strong>
              <button class="icon-button" aria-label="Đóng thông báo" @click="notificationsOpen = false"><X :size="16" /></button>
            </header>

            <!-- LỜI MỜI ĐẤU MINI-GAME ONLINE TỪ CÁC THÁI THÚ KHÁC -->
            <div v-if="mp.invites.length" class="mp-invite-block">
              <div class="mp-invite-title">⚔️ Lời mời đấu Online ({{ mp.invites.length }})</div>
              <article v-for="inv in mp.invites" :key="inv.id" class="mp-invite-card">
                <b>{{ inv.gameIcon }} {{ inv.fromName }} ({{ inv.fromCity }} · {{ inv.fromRegionName }})</b>
                <p>{{ inv.note }}</p>
                <div class="mp-invite-btns">
                  <button class="mp-btn-accept" @click="acceptGameInvite(inv)">⚔️ Nhận lời &amp; Vào phòng</button>
                  <button class="mp-btn-decline" @click="mp.declineInvite(inv.id)">Từ chối</button>
                </div>
              </article>
            </div>

            <div v-if="recentEvents.length" class="notification-popover-list">
              <article v-for="item in recentEvents" :key="item.id" class="notification-popover-item" :class="`level-${item.mucDo || 'info'}`">
                <b>{{ item.tieuDe }}</b>
                <p>{{ item.noiDung }}</p>
                <small>{{ item.thanh?.ten ? `${item.thanh.ten} · ` : '' }}Ngày {{ item.ngayTheGioi }} · {{ formatDate(item.createdAt) }}</small>
              </article>
            </div>
            <p v-else class="notification-popover-empty">Chưa có biến cố mới.</p>
          </section>
        </div>
      </header>

      <!-- POPUP NHANH KHI CÓ THÁI THÚ KHÁC MỜI ĐÁNH ONLINE -->
      <aside v-if="mp.toastInvite" class="mp-toast-banner" role="alert">
        <div class="mp-toast-body">
          <b>{{ mp.toastInvite.gameIcon }} Lời mời {{ mp.toastInvite.gameName }}!</b>
          <p><b>{{ mp.toastInvite.fromName }}</b> ({{ mp.toastInvite.fromCity }} · {{ mp.toastInvite.fromRegionName }}) mời bạn vào phòng <b>#{{ mp.toastInvite.roomId }}</b>!</p>
        </div>
        <div class="mp-toast-actions">
          <button class="mp-btn-accept" @click="acceptGameInvite(mp.toastInvite)">⚔️ Vào phòng ngay</button>
          <button class="mp-btn-decline" @click="mp.declineInvite(mp.toastInvite.id)">Từ chối</button>
        </div>
      </aside>

      <div class="page-container">
        <slot />
      </div>
    </main>
  </div>
</template>

<style scoped>
.notification-anchor { position: relative; }
.notification-popover {
  position: absolute;
  right: 0;
  top: calc(100% + 10px);
  width: min(380px, 88vw);
  max-height: 440px;
  overflow: auto;
  z-index: 60;
  padding: 12px;
  box-shadow: 0 18px 40px rgba(0, 0, 0, 0.45);
}
.notification-popover-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding-bottom: 8px;
  margin-bottom: 8px;
  border-bottom: 1px solid rgba(255, 255, 255, 0.08);
}
.notification-popover-list { display: grid; gap: 8px; }
.notification-popover-item {
  padding: 8px 10px;
  border-radius: 8px;
  background: rgba(255, 255, 255, 0.03);
  border-left: 3px solid #6b8eb5;
  display: grid;
  gap: 3px;
}
.notification-popover-item.level-success { border-left-color: #39c982; }
.notification-popover-item.level-warning { border-left-color: #ffb44c; }
.notification-popover-item.level-danger { border-left-color: #ff5d66; }
.notification-popover-item p { margin: 0; font-size: 0.84rem; opacity: 0.9; line-height: 1.4; }
.notification-popover-item small { opacity: 0.68; font-size: 0.74rem; }
.notification-popover-empty { margin: 12px 0; opacity: 0.75; text-align: center; }
.mp-invite-block { display: grid; gap: 7px; padding-bottom: 10px; margin-bottom: 10px; border-bottom: 1px solid rgba(255, 214, 102, 0.25); }
.mp-invite-title { font-size: 0.76rem; font-weight: 800; color: #ffe388; text-transform: uppercase; letter-spacing: 0.04em; }
.mp-invite-card { display: grid; gap: 5px; padding: 9px 10px; border-radius: 9px; background: rgba(212, 160, 58, 0.14); border: 1px solid rgba(235, 192, 92, 0.55); }
.mp-invite-card b { font-size: 0.8rem; color: #fff0bd; }
.mp-invite-card p { margin: 0; font-size: 0.76rem; color: #e2d5b8; line-height: 1.38; }
.mp-invite-btns { display: flex; gap: 6px; margin-top: 2px; }
.mp-btn-accept { padding: 5px 10px; border-radius: 7px; border: 1px solid #f0c75c; background: #4a350f; color: #fff2be; font-size: 0.74rem; font-weight: 800; cursor: pointer; }
.mp-btn-accept:hover { background: #664915; }
.mp-btn-decline { padding: 5px 9px; border-radius: 7px; border: 1px solid #6e4842; background: #261614; color: #e8b4ab; font-size: 0.73rem; cursor: pointer; }
.mp-toast-banner { position: fixed; right: 16px; top: 68px; z-index: 190; width: min(370px, 92vw); padding: 12px 14px; border-radius: 12px; background: #1d160e; border: 1.5px solid #ebbf57; box-shadow: 0 14px 36px rgba(0,0,0,0.65); display: grid; gap: 8px; }
.mp-toast-body b { color: #ffe694; font-size: 0.86rem; }
.mp-toast-body p { margin: 3px 0 0; color: #e4d6b8; font-size: 0.78rem; line-height: 1.4; }
.mp-toast-actions { display: flex; gap: 7px; }
.live-resume-pill { display: inline-flex; align-items: center; gap: 6px; padding: 6px 12px; border-radius: 999px; background: linear-gradient(120deg, #523209, #2d1c08); border: 1.5px solid #f5ca52; color: #fff2b8; font-size: 0.78rem; font-weight: 800; text-decoration: none; white-space: nowrap; box-shadow: 0 0 12px rgba(245, 202, 82, 0.3); }
.live-resume-pill:hover { background: #663e0c; }
</style>
