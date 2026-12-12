import { defineStore } from 'pinia';
import api, { apiError } from '../api/axios.js';

export const useRoyalTreasuryStore = defineStore('royalTreasury', {
  state: () => ({ data: null, loading: false, error: '' }),
  actions: {
    async fetch() {
      this.loading = true;
      this.error = '';
      try {
        const { data } = await api.get('/economy/royal-treasury');
        this.data = data;
        return data;
      } catch (error) {
        this.error = apiError(error, 'Không thể mở quốc khố hoàng gia.');
        throw error;
      } finally {
        this.loading = false;
      }
    },
    async updatePolicy(payload) {
      const { data } = await api.patch('/economy/royal-tax-policy', payload);
      await this.fetch();
      return data;
    },
    async collectTaxes(year) {
      const { data } = await api.post(`/economy/taxes/${year}/collect`);
      await this.fetch();
      return data;
    },
    async executeOrder(payload) {
      const { data } = await api.post('/trade/royal/action', payload);
      await this.fetch();
      return data;
    },
    async deleteHistory(id) {
      const { data } = await api.delete(`/economy/royal-treasury/history/${id}`);
      if (this.data) this.data.history = this.data.history.filter((row) => row.id !== id);
      return data;
    },
    async deleteHistories(ids) {
      const { data } = await api.post('/economy/royal-treasury/history/delete-many', { ids });
      const removed = new Set(data.deletedIds || ids);
      if (this.data) this.data.history = this.data.history.filter((row) => !removed.has(row.id));
      return data;
    },
  },
});
