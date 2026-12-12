import { defineStore } from 'pinia';
import api, { apiError } from '../api/axios.js';

export const useTradeStore = defineStore('trade', {
  state: () => ({ data: null, loading: false, error: '' }),
  actions: {
    async fetch(thanhId) { this.loading = true; this.error = ''; try { const { data } = await api.get('/trade', { params: thanhId ? { thanhId } : {} }); this.data = data; return data; } catch (error) { this.error = apiError(error, 'Không thể mở thương cục.'); throw error; } finally { this.loading = false; } },
    async act(url, payload, method = 'post') { try { const { data } = await api[method](url, payload); await this.fetch(this.data?.city?.id); return data; } catch (error) { this.error = apiError(error, 'Không thể thi hành giao dịch.'); throw error; } },
    propose(cityId, payload) { return this.act(`/trade/${cityId}/proposals`, payload); },
    aid(cityId, payload) { return this.act(`/trade/${cityId}/aid`, payload); },
    respond(id, accept) { return this.act(`/trade/proposals/${id}/respond`, { accept }); },
    specialize(cityId, chuyenMon) { return this.act(`/trade/${cityId}/specialization`, { chuyenMon }, 'patch'); },
    train(cityId, payload) { return this.act(`/military/${cityId}/train`, payload); },
    rename(cityId, kind, personId, payload) { return this.act(`/military/${cityId}/people/${kind}/${personId}`, payload, 'patch'); },
  },
});
