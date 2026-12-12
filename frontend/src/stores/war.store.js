import { defineStore } from 'pinia';
import api, { apiError } from '../api/axios.js';

export const useWarStore = defineStore('war-report', {
  state: () => ({ report: null, loading: false, controlLoading: false, controlLoaded: false, error: '' }),
  actions: {
    async fetch() {
      this.loading = true;
      this.error = '';
      try {
        const { data } = await api.get('/military/war-report', { params: { section: 'primary' } });
        this.report = { ...(this.report || {}), ...data, overview: { ...(this.report?.overview || {}), ...(data.overview || {}) } };
        return data;
      } catch (error) {
        this.error = apiError(error, 'Không thể tải thông tin chiến sự.');
        throw error;
      } finally {
        this.loading = false;
      }
    },
    async fetchControl(force = false) {
      if (this.controlLoading || (this.controlLoaded && !force)) return this.report;
      this.controlLoading = true;
      try {
        const { data } = await api.get('/military/war-report', { params: { section: 'control' } });
        this.report = { ...(this.report || {}), ...data, overview: { ...(this.report?.overview || {}), ...(data.overviewPatch || {}) } };
        this.controlLoaded = true;
        return this.report;
      } catch (error) { this.error = apiError(error, 'Không thể tải lịch sử kiểm soát thành.'); throw error; }
      finally { this.controlLoading = false; }
    },
  },
});
