<script setup>
import { reactive } from 'vue';
import { RouterLink, useRouter } from 'vue-router';
import { ArrowLeft, ArrowRight, Landmark } from '@lucide/vue';
import { useAuthStore } from '../stores/auth.store.js';

const auth = useAuthStore();
const router = useRouter();
const form = reactive({ displayName: '', email: '', password: '', tenThanh: '' });

async function submit() {
  try {
    await auth.register(form);
    router.push('/');
  } catch {
    // Lỗi đã được lưu trong store.
  }
}
</script>

<template>
  <main class="auth-page register-page">
    <section class="auth-story register-story">
      <div class="auth-brand"><span>泰</span> THÁI THÚ SỐ</div>
      <div class="story-copy">
        <span class="eyebrow">Chiêu hiền đãi sĩ</span>
        <h1>Nhận ấn một phương.<br><em>Gánh trách nhiệm vạn dân.</em></h1>
        <p>Mỗi tài khoản mới được giao một thành độc lập. Những thành chưa có người cai quản sẽ vận hành bởi quan lại AI với tính cách riêng.</p>
        <div class="appointment-card">
          <Landmark :size="28" />
          <div><b>Phẩm trật khởi đầu</b><span>Thái thú — toàn quyền cai quản một thành, vẫn chịu sự xét duyệt của triều đình.</span></div>
        </div>
      </div>
    </section>

    <section class="auth-form-panel">
      <form class="auth-card" @submit.prevent="submit">
        <RouterLink class="back-link" to="/dang-nhap"><ArrowLeft :size="17" /> Quay lại đăng nhập</RouterLink>
        <span class="eyebrow">Sổ bổ nhiệm</span>
        <h2>Tạo hồ sơ quan chức</h2>
        <p class="muted">Thông tin dùng để cấp quyền quản trị thành đầu tiên.</p>

        <div v-if="auth.error" class="alert alert-error">{{ auth.error }}</div>
        <label class="field"><span>Họ tên quan chức</span><input v-model.trim="form.displayName" required minlength="2" maxlength="120" placeholder="Ví dụ: Trần Văn An" /></label>
        <label class="field"><span>Email</span><input v-model.trim="form.email" type="email" autocomplete="email" required placeholder="quantri@example.com" /></label>
        <label class="field"><span>Tên thành trì</span><input v-model.trim="form.tenThanh" required minlength="2" maxlength="120" placeholder="Ví dụ: Tân Thành" /></label>
        <label class="field"><span>Mật khẩu</span><input v-model="form.password" type="password" autocomplete="new-password" required minlength="8" maxlength="72" placeholder="Tối thiểu 8 ký tự" /></label>

        <button class="button button-primary button-full" :disabled="auth.loading">
          {{ auth.loading ? 'Đang khắc ấn...' : 'Nhận chức thái thú' }} <ArrowRight :size="18" />
        </button>
        <p class="form-footnote">Hệ thống tự chọn vị trí bản đồ ban đầu. Vua có thể điều chỉnh sau.</p>
      </form>
    </section>
  </main>
</template>
