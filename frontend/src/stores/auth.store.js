import { defineStore } from 'pinia';
import api, { apiError } from '../api/axios.js';

function loadUser() {
  try {
    return JSON.parse(localStorage.getItem('tts_user'));
  } catch {
    return null;
  }
}

export const useAuthStore = defineStore('auth', {
  state: () => ({
    token: localStorage.getItem('tts_token'),
    user: loadUser(),
    loading: false,
    error: '',
  }),
  getters: {
    isAuthenticated: (state) => Boolean(state.token),
    isKing: (state) => state.user?.systemRole === 'KING',
    isAdmin: (state) => state.user?.systemRole === 'ADMIN',
    isHighAuthority: (state) => ['KING', 'ADMIN'].includes(state.user?.systemRole),
    primaryThanh: (state) => state.user?.assignments?.[0]?.thanh || null,
  },
  actions: {
    persist(token, user) {
      this.token = token;
      this.user = user;
      localStorage.setItem('tts_token', token);
      localStorage.setItem('tts_user', JSON.stringify(user));
    },
    async login(credentials) {
      this.loading = true;
      this.error = '';
      try {
        const { data } = await api.post('/auth/login', credentials);
        this.persist(data.token, data.user);
        return data.user;
      } catch (error) {
        this.error = apiError(error, 'Đăng nhập không thành công.');
        throw error;
      } finally {
        this.loading = false;
      }
    },
    async register(payload) {
      this.loading = true;
      this.error = '';
      try {
        const { data } = await api.post('/auth/register', payload);
        this.persist(data.token, data.user);
        return data.user;
      } catch (error) {
        this.error = apiError(error, 'Đăng ký không thành công.');
        throw error;
      } finally {
        this.loading = false;
      }
    },
    async fetchMe() {
      try {
        const { data } = await api.get('/auth/me');
        this.user = data.user;
        localStorage.setItem('tts_user', JSON.stringify(data.user));
      } catch {
        this.logout();
      }
    },
    async setCityAi(enabled) {
      const { data } = await api.patch('/auth/city-ai', { enabled });
      if (this.user?.assignments?.[0]?.thanh) this.user.assignments[0].thanh.aiTuTri = enabled;
      return data;
    },
    logout() {
      this.token = null;
      this.user = null;
      this.error = '';
      localStorage.removeItem('tts_token');
      localStorage.removeItem('tts_user');
    },
  },
});
