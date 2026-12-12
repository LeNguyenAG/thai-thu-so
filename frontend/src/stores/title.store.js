import { defineStore } from 'pinia';
import api, { apiError } from '../api/axios.js';

export const useTitleStore = defineStore('titles', {
  state: () => ({ data: null, loading: false, evaluationLoading: false, error: '' }),
  actions: {
    async fetch() {
      this.loading = true; this.error = '';
      try { const { data } = await api.get('/titles'); this.data = { ...(this.data || {}), ...data }; return data; }
      catch (error) { this.error = apiError(error, 'Không thể mở sổ tước vị.'); throw error; }
      finally { this.loading = false; }
    },
    async fetchEvaluation() {
      this.evaluationLoading = true;
      try { const { data } = await api.get('/titles/evaluation'); this.data = { ...(this.data || {}), ...data }; return data; }
      catch (error) { this.error = apiError(error, 'Không thể tính tiến độ tước vị.'); throw error; }
      finally { this.evaluationLoading = false; }
    },
  },
});
