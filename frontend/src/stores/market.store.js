import { defineStore } from 'pinia';
import api, { apiError } from '../api/axios.js';

export const useMarketStore = defineStore('market', {
  state: () => ({ data: null, quote: null, loading: false, error: '' }),
  actions: {
    async fetch(thanhId) { this.loading = true; this.error = ''; try { const { data } = await api.get('/market', { params: thanhId ? { thanhId } : {} }); this.data = data; return data; } catch (error) { this.error = apiError(error, 'Không thể kết nối Chợ thế giới.'); throw error; } finally { this.loading = false; } },
    async getQuote(payload) { try { const { data } = await api.post('/market/quote', payload); this.quote = data; return data; } catch (error) { this.error = apiError(error, 'Không thể định giá mặt hàng.'); throw error; } },
    async act(url, payload) { try { const { data } = await api.post(url, payload); await this.fetch(this.data?.city?.id); return data; } catch (error) { this.error = apiError(error, 'Giao dịch không thể thực hiện.'); throw error; } },
    buy(cityId, payload) { return this.act(`/market/${cityId}/buy`, payload); },
    sell(cityId, payload) { return this.act(`/market/${cityId}/sell`, payload); },
    auction(cityId, payload) { return this.act(`/market/${cityId}/auctions`, payload); },
    useItem(cityId, ma) { return this.act(`/market/${cityId}/use`, { ma }); },
    bid(auctionId, cityId, gia) { return this.act(`/market/auctions/${auctionId}/bid`, { thanhId: cityId, gia }); },
  },
});
