import { defineStore } from 'pinia';
import api, { apiError } from '../api/axios.js';

export const usePopulationStore = defineStore('population', {
  state: () => ({ data: null, households: null, loading: false, householdsLoading: false, error: '' }),
  actions: {
    async fetch(thanhId) { this.loading = true; this.error = ''; try { const { data } = await api.get('/population', { params: thanhId ? { thanhId } : {} }); this.data = data; return data; } catch (error) { this.error = apiError(error, 'Không thể mở sổ hộ tịch.'); throw error; } finally { this.loading = false; } },
    async updatePolicy(thanhId, payload) { const { data } = await api.patch(`/population/${thanhId}/policy`, payload); await this.fetch(thanhId); return data; },
    async fetchHouseholds(thanhId, params = {}) { this.householdsLoading = true; this.error = ''; try { const { data } = await api.get('/population/households', { params: { thanhId, ...params } }); this.households = data; return data; } catch (error) { this.error = apiError(error, 'Không thể tải trang hộ dân.'); throw error; } finally { this.householdsLoading = false; } },
    async recruitHousehold(thanhId, payload) { this.error = ''; try { const { data } = await api.post(`/population/${thanhId}/household-recruit`, payload); return data; } catch (error) { this.error = apiError(error, 'Không thể tuyển người này.'); throw error; } },
    async updateOccupationPolicy(thanhId, chinhSachCaiTri) { this.error = ''; try { const { data } = await api.patch(`/population/${thanhId}/occupation-policy`, { chinhSachCaiTri }); await this.fetch(thanhId); return data; } catch (error) { this.error = apiError(error, 'Không thể đổi chính sách cai trị.'); throw error; } },
  },
});
