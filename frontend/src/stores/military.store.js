import { defineStore } from 'pinia';
import api, { apiError } from '../api/axios.js';

export const useMilitaryStore = defineStore('military', {
  state: () => ({ data: null, logistics: null, routePlan: null, campaignSupplies: { MUOI: 0, GIA_SUC: 0, DUOC_LIEU: 0, DUNG_CU: 0, LEU_BAT: 0 }, admin: null, allianceHistory: [], allianceCityId: null, allianceLoading: false, allianceError: '', loading: false, error: '' }),
  actions: {
    async fetch(thanhId) {
      this.loading = true; this.error = '';
      try { const { data } = await api.get('/military', { params: thanhId ? { thanhId } : {} }); if (this.data?.city?.id !== data.city?.id) { this.allianceHistory = []; this.allianceCityId = null; this.routePlan = null; } this.data = data; try { this.logistics = (await api.get(`/military/${data.city.id}/logistics`)).data; } catch { this.logistics = null; } return data; }
      catch (error) { this.error = apiError(error, 'Không thể tải quân vụ.'); throw error; }
      finally { this.loading = false; }
    },
    async fetchAllianceHistory(cityId, force = false) {
      if (!force && this.allianceCityId === Number(cityId)) return this.allianceHistory;
      this.allianceLoading = true; this.allianceError = '';
      try {
        const { data } = await api.get(`/military/${cityId}/alliance-history`);
        this.allianceHistory = data.events || []; this.allianceCityId = Number(cityId);
        return this.allianceHistory;
      } catch (error) {
        this.allianceError = apiError(error, 'Không thể tải lịch sử quốc thư.');
        return [];
      } finally { this.allianceLoading = false; }
    },
    async act(url, payload, method = 'post') {
      try { const { data } = await api[method](url, payload); await this.fetch(this.data?.city?.id); return data; }
      catch (error) { this.error = apiError(error, 'Quân lệnh không thể thi hành.'); throw error; }
    },
    recruit(cityId, payload) { return this.act(`/military/${cityId}/recruit`, payload); },
    createCorps(cityId, payload) { return this.act(`/military/${cityId}/corps`, payload); },
    updateCorps(cityId, corpsId, payload) { return this.act(`/military/${cityId}/corps/${corpsId}`, payload, 'put'); },
    disbandCorps(cityId, corpsId) { return this.act(`/military/${cityId}/corps/${corpsId}`, undefined, 'delete'); },
    garrison(cityId, payload) { return this.act(`/military/${cityId}/garrison`, payload, 'patch'); },
    faction(cityId, payload) { return this.act(`/military/${cityId}/faction`, payload, 'patch'); },
    async diplomacy(cityId, payload) { const result = await this.act(`/military/${cityId}/diplomacy`, payload, 'patch'); await this.fetchAllianceHistory(cityId, true); return result; },
    scout(cityId, payload) { return this.act(`/military/${cityId}/scout`, payload); },
    march(cityId, payload) { return this.act(`/military/${cityId}/march`, { ...payload, quanNhu: payload.quanNhu || this.campaignSupplies, chienLuocTuyen: payload.chienLuocTuyen || localStorage.getItem('tts_march_strategy') || 'NHANH_NHAT' }); },
    async planRoute(cityId, payload) { const { data } = await api.get(`/military/${cityId}/route-plan`, { params: { thanhDichId: payload.thanhDichId, chienLuocTuyen: payload.chienLuocTuyen, xuLyQuaDuong: payload.xuLyQuaDuong || 'AN_TOAN', quanSo: JSON.stringify(payload.quanSo || {}), thoiGianDongQuanGio: payload.thoiGianDongQuanGio || 24 } }); this.routePlan = data; const suggested = data.logistics?.recommended || {}; this.campaignSupplies = { MUOI: suggested.MUOI || 0, GIA_SUC: suggested.GIA_SUC || 0, DUOC_LIEU: suggested.DUOC_LIEU || 0, DUNG_CU: suggested.DUNG_CU || 0, LEU_BAT: suggested.LEU_BAT || 0 }; return data; },
    produceEquipment(cityId, payload) { return this.act(`/military/${cityId}/equipment`, payload); },
    establishCamp(cityId, payload) { return this.act(`/military/${cityId}/road-camps`, payload); },
    establishDepot(cityId, payload) { return this.act(`/military/${cityId}/forward-depots`, payload); },
    dispatchConvoy(cityId, payload) { return this.act(`/military/${cityId}/supply-convoys`, payload); },
    buildRoad(cityId, payload) { return this.act(`/military/${cityId}/roads`, payload); },
    setRoad(roadId, trangThai) { return this.act(`/military/roads/${roadId}`, { trangThai }, 'patch'); },
    buildTrench(cityId) { return this.act(`/military/${cityId}/trench`, {}); },
    battle(cityId, payload) { return this.act(`/military/${cityId}/battles`, payload); },
    async planBattle(cityId, payload) { const { data } = await api.post(`/military/${cityId}/battle-plan`, payload); return data; },
    createFormation(cityId, payload) { return this.act(`/military/${cityId}/formations`, payload); },
    craftDefense(cityId, payload) { return this.act(`/military/${cityId}/defense-supplies`, payload); },
    upgradeFortress(cityId) { return this.act(`/military/${cityId}/fortress-upgrade`, {}); },
    treatWounded(cityId, payload = {}) { return this.act(`/military/${cityId}/treat-wounded`, payload); },
    commandGeneral(cityId, generalId, action) { return this.act(`/military/${cityId}/generals/${generalId}/action`, { action }); },
    async liveBattle(id) { const { data } = await api.get(`/military/battles/${id}/live`); return data; },
    commandBattle(id, payload) { return this.act(`/military/battles/${id}/command`, payload); },
    advanceRound(id, rounds = 1) { return this.act(`/military/battles/${id}/advance-round`, { rounds }); },
    requestAid(id, message) { return this.act(`/military/battles/${id}/request-aid`, { message }); },
    resolveRandom(id) { return this.act(`/military/battles/${id}/resolve-random`, {}); },
    async fetchAdmin() { this.loading = true; this.error = ''; try { const { data } = await api.get('/admin'); this.admin = data; return data; } catch (error) { this.error = apiError(error, 'Không thể mở bàn quản trò.'); throw error; } finally { this.loading = false; } },
    async adminAct(url, payload, method = 'post', config = {}) { try { const { data } = await api[method](url, payload, config); await this.fetchAdmin(); return data; } catch (error) { this.error = apiError(error, 'Lệnh quản trò thất bại.'); throw error; } },
    fastForward(hours) { return this.adminAct('/world/fast-forward', { hours }, 'post', { timeout: 15 * 60_000 }); },
  },
});
