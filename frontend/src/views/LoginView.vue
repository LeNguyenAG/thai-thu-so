<script setup>
import { onMounted, reactive, ref } from 'vue';
import { RouterLink, useRoute, useRouter } from 'vue-router';
import { ArrowRight, Castle, Eye, EyeOff, ScrollText, ShieldCheck } from '@lucide/vue';
import api from '../api/axios.js';
import { useAuthStore } from '../stores/auth.store.js';

const auth = useAuthStore();
const router = useRouter();
const route = useRoute();
const showPassword = ref(false);
const kickNotice = ref('');
const form = reactive({ email: 'thaithu@thaithuso.local', password: 'TamQuoc@2026' });

onMounted(() => {
  try {
    const saved = sessionStorage.getItem('tts_kick_notice');
    if (saved) {
      kickNotice.value = saved;
      sessionStorage.removeItem('tts_kick_notice');
    }
  } catch { /* ignore */ }
});

async function submit() {
  kickNotice.value = '';
  try {
    await auth.login(form);
    // Nếu tài khoản này đang có trận Online đang đánh dở ở máy trước -> đưa thẳng vào tiếp tục trận ngay!
    try {
      const { data } = await api.get('/multiplayer/my-active-room');
      if (data?.room?.id && data.room.status === 'PLAYING') {
        router.push(`/dau-online/${data.room.id}`);
        return;
      }
    } catch { /* ignore */ }
    router.push(route.query.redirect || '/');
  } catch {
    // Lỗi đã được lưu trong store.
  }
}

function useDemo(type) {
  form.email = type === 'king' ? 'hoangde@thaithuso.local' : 'thaithu@thaithuso.local';
  form.password = 'TamQuoc@2026';
}
</script>

<template>
  <main class="auth-page">
    <section class="auth-story">
      <div class="auth-brand"><span>泰</span> THÁI THÚ SỐ</div>
      <div class="story-copy">
        <span class="eyebrow">Thiên hạ trong một màn hình</span>
        <h1>Công nghệ tiến xa.<br><em>Quyền lực vẫn có độ trễ.</em></h1>
        <p>Cai quản dân hộ, kho lương và tấu chương trong một thế giới Tam Quốc có mạng lưới số — nhưng mọi chiếu chỉ vẫn phải đi qua triều đình.</p>
        <div class="story-features">
          <div><Castle /><span><b>100 thành trì</b><small>Thế giới sống liên tục</small></span></div>
          <div><ScrollText /><span><b>Tấu chương có độ trễ</b><small>Không có đường tắt quyền lực</small></span></div>
          <div><ShieldCheck /><span><b>Dữ liệu có thể bị khai gian</b><small>Minh bạch không đồng nghĩa công bằng</small></span></div>
        </div>
      </div>
      <footer>“Trị đại quốc nhược phanh tiểu tiên”</footer>
    </section>

    <section class="auth-form-panel">
      <form class="auth-card" @submit.prevent="submit">
        <div class="mobile-auth-brand"><span>泰</span> THÁI THÚ SỐ</div>
        <span class="eyebrow">Vào điện nghị sự</span>
        <h2>Đăng nhập</h2>
        <p class="muted">Dùng ấn tín số đã được triều đình cấp.</p>

        <div v-if="kickNotice" class="alert alert-error">{{ kickNotice }}</div>
        <div v-if="auth.error" class="alert alert-error">{{ auth.error }}</div>

        <label class="field">
          <span>Email</span>
          <input v-model.trim="form.email" type="email" autocomplete="email" required placeholder="tenquan@thaithuso.local" />
        </label>
        <label class="field">
          <span>Mật khẩu</span>
          <div class="password-field">
            <input v-model="form.password" :type="showPassword ? 'text' : 'password'" autocomplete="current-password" required />
            <button type="button" :aria-label="showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'" @click="showPassword = !showPassword">
              <EyeOff v-if="showPassword" :size="18" /><Eye v-else :size="18" />
            </button>
          </div>
        </label>

        <button class="button button-primary button-full" :disabled="auth.loading">
          {{ auth.loading ? 'Đang kiểm tra ấn tín...' : 'Vào điện nghị sự' }} <ArrowRight :size="18" />
        </button>

        <div class="demo-accounts">
          <span>Tài khoản dùng thử</span>
          <button type="button" @click="useDemo('governor')">Thái thú Hứa Đô</button>
          <button type="button" @click="useDemo('king')">Hán Đế</button>
        </div>

        <p class="auth-switch">Chưa nhận chức? <RouterLink to="/dang-ky">Tạo thành trì mới</RouterLink></p>
      </form>
    </section>
  </main>
</template>
