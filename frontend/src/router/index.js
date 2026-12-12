import { createRouter, createWebHistory } from 'vue-router';

const LoginView = () => import('../views/LoginView.vue');
const RegisterView = () => import('../views/RegisterView.vue');
const DashboardView = () => import('../views/DashboardView.vue');
const MapView = () => import('../views/MapView.vue');
const MemorialsView = () => import('../views/MemorialsView.vue');
const EconomyView = () => import('../views/EconomyView.vue');
const MilitaryView = () => import('../views/MilitaryView.vue');
const AdminView = () => import('../views/AdminView.vue');
const TradeView = () => import('../views/TradeView.vue');
const TitlesView = () => import('../views/TitlesView.vue');
const CourtView = () => import('../views/CourtView.vue');
const WarfareView = () => import('../views/WarfareView.vue');
const MarketView = () => import('../views/MarketView.vue');
const RoyalTreasuryView = () => import('../views/RoyalTreasuryView.vue');
const PopulationView = () => import('../views/PopulationView.vue');
const ArenaView = () => import('../views/ArenaView.vue');
const ConquestView = () => import('../views/ConquestView.vue');
const ChessView = () => import('../views/ChessView.vue');
const OnlineArenaView = () => import('../views/OnlineArenaView.vue');

const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: '/dang-nhap', name: 'login', component: LoginView, meta: { layout: 'bare', guestOnly: true } },
    { path: '/dang-ky', name: 'register', component: RegisterView, meta: { layout: 'bare', guestOnly: true } },
    { path: '/', name: 'dashboard', component: DashboardView, meta: { requiresAuth: true } },
    { path: '/ban-do', name: 'map', component: MapView, meta: { requiresAuth: true } },
    { path: '/kinh-te', name: 'economy', component: EconomyView, meta: { requiresAuth: true, title: 'Tài nguyên & công trình' } },
    { path: '/dan-cu', name: 'population', component: PopulationView, meta: { requiresAuth: true, title: 'Dân cư & hộ tịch' } },
    { path: '/quoc-kho', name: 'royal-treasury', component: RoyalTreasuryView, meta: { requiresAuth: true, kingOnly: true, title: 'Thuế & Quốc khố' } },
    { path: '/quan-su', name: 'military', component: MilitaryView, meta: { requiresAuth: true, title: 'Quân sự & chiến trường' } },
    { path: '/dau-online', name: 'online-arena', component: OnlineArenaView, meta: { requiresAuth: true, title: 'Đấu Online · Mời Thái Thú' } },
    { path: '/dau-online/:roomId', name: 'online-room', component: OnlineArenaView, meta: { requiresAuth: true, title: 'Phòng Đấu Online' } },
    { path: '/sa-ban-rut-go', name: 'arena', component: ArenaView, meta: { requiresAuth: true, title: 'Sa Bàn Rút Gỗ · Mini-Game' } },
    { path: '/chien-the-luc', name: 'conquest', component: ConquestView, meta: { requiresAuth: true, title: 'Chiến Thế Lực 22 Vùng' } },
    { path: '/tam-quoc-dia-ky', name: 'chess', component: ChessView, meta: { requiresAuth: true, title: 'Tam Quốc Địa Kỳ · Cờ Địa Hình' } },
    { path: '/chien-su', name: 'warfare', component: WarfareView, meta: { requiresAuth: true, title: 'Thông tin chiến sự' } },
    { path: '/thuong-cuoc', name: 'trade', component: TradeView, meta: { requiresAuth: true, title: 'Thương cục & nhân tài' } },
    { path: '/cho-the-gioi', name: 'market', component: MarketView, meta: { requiresAuth: true, title: 'Chợ thế giới' } },
    { path: '/tuoc-vi', name: 'titles', component: TitlesView, meta: { requiresAuth: true, title: 'Tước vị & vương phủ' } },
    { path: '/trieu-dinh', name: 'court', component: CourtView, meta: { requiresAuth: true, title: 'Triều đình & xếp hạng' } },
    { path: '/quan-tro', name: 'admin', component: AdminView, meta: { requiresAuth: true, title: 'Bàn Quản Trò' } },
    { path: '/tau-chuong', name: 'memorials', component: MemorialsView, meta: { requiresAuth: true } },
    { path: '/:pathMatch(.*)*', redirect: '/' },
  ],
  scrollBehavior: () => ({ top: 0 }),
});

router.beforeEach((to) => {
  const token = localStorage.getItem('tts_token');
  if (to.meta.requiresAuth && !token) return { name: 'login', query: { redirect: to.fullPath } };
  if (to.meta.guestOnly && token) return { name: 'dashboard' };
  if (to.meta.kingOnly) {
    try {
      if (JSON.parse(localStorage.getItem('tts_user'))?.systemRole !== 'KING') return { name: 'dashboard' };
    } catch { return { name: 'dashboard' }; }
  }
  return true;
});

export default router;
