import { defineStore } from 'pinia';
import api, { apiError } from '../api/axios.js';

export const useWorldStore = defineStore('world', {
  state: () => ({
    dashboard: null,
    cities: [],
    memorials: [],
    economy: null,
    mapActivity: { marches: [], caravans: [], battles: [], roads: [] },
    mapColors: {},
    regionInsights: [],
    strengthLabels: {},
    climatePeriod: null,
    regionalGovernance: [],
    strategicSites: [],
    strategicSiteRules: {},
    loading: false,
    error: '',
  }),
  actions: {
    async fetchDashboard() {
      this.loading = true;
      this.error = '';
      try {
        const { data } = await api.get('/dashboard');
        this.dashboard = data;
        this.memorials = data.tauChuong || [];
      } catch (error) {
        this.error = apiError(error, 'Không thể tải tình hình thành trì.');
      } finally {
        this.loading = false;
      }
    },
    async fetchCities() {
      this.loading = true;
      try {
        const { data } = await api.get('/thanh/map');
        this.cities = data.thanhList;
        this.mapColors = data.mapColors || {};
        this.regionInsights = data.regionInsights || [];
        this.strengthLabels = data.strengthLabels || {};
        this.climatePeriod = data.climatePeriod || null;
        this.regionalGovernance = data.regionalGovernance || [];
      } catch (error) {
        this.error = apiError(error, 'Không thể tải bản đồ thiên hạ.');
      } finally {
        this.loading = false;
      }
    },
    async createCity(payload) {
      const { data } = await api.post('/thanh', payload);
      this.cities.push(data.thanh);
      return data;
    },
    async updateCity(thanhId, payload) {
      const { data } = await api.patch(`/thanh/${thanhId}/admin`, payload);
      const index = this.cities.findIndex((city) => city.id === thanhId);
      if (index >= 0) this.cities[index] = data.thanh;
      return data;
    },
    async updateMapColors(colors) {
      const { data } = await api.patch('/thanh/map/colors', { colors });
      this.mapColors = data.mapColors || {};
      return data;
    },
    async fetchCity(thanhId) {
      const { data } = await api.get(`/thanh/${thanhId}`);
      return data.thanh;
    },
    async updateTax(thanhId, thueSuat) {
      const { data } = await api.patch(`/thanh/${thanhId}/thue-suat`, { thueSuat });
      if (this.dashboard) this.dashboard.thanh = data.thanh;
      return data;
    },
    async createMemorial(payload) {
      const { data } = await api.post('/tau-chuong', payload);
      this.memorials.unshift(data.tauChuong);
      if (this.dashboard) this.dashboard.tauChuong = this.memorials;
      return data;
    },
    async fetchMemorials() {
      this.loading = true;
      try {
        const { data } = await api.get('/tau-chuong');
        this.memorials = data.tauChuong;
      } catch (error) {
        this.error = apiError(error, 'Không thể tải tấu chương.');
      } finally {
        this.loading = false;
      }
    },
    async triggerTick() {
      const { data } = await api.post('/world/tick');
      await this.fetchDashboard();
      return data;
    },
    async fetchEconomy(thanhId) {
      this.loading = true;
      this.error = '';
      try {
        const { data } = await api.get('/economy', { params: thanhId ? { thanhId } : {} });
        this.economy = data;
        return data;
      } catch (error) {
        this.error = apiError(error, 'Không thể tải kinh tế thành trì.');
        throw error;
      } finally {
        this.loading = false;
      }
    },
    async upgradeBuilding(thanhId, loai, donViTien = 'BAC') {
      const { data } = await api.post(`/economy/${thanhId}/buildings/upgrade`, { loai, donViTien });
      await this.fetchEconomy(thanhId);
      return data;
    },
    async exchangeCurrency(thanhId, direction, goldAmount) {
      const { data } = await api.post(`/economy/${thanhId}/currency/exchange`, { direction, goldAmount });
      await this.fetchEconomy(thanhId);
      return data;
    },
    async collectAnnualTaxes(year, thanhId) {
      const { data } = await api.post(`/economy/taxes/${year}/collect`);
      await this.fetchEconomy(thanhId);
      return data;
    },
    async fetchMapActivity() {
      try { const { data } = await api.get('/military/map-activity'); this.mapActivity = data; return data; }
      catch (error) { this.error = apiError(error, 'Không thể tải hành quân trên bản đồ.'); throw error; }
    },
    async fetchStrategicSites() {
      try {
        const { data } = await api.get('/imperial/sites');
        this.strategicSites = data.sites || [];
        this.strategicSiteRules = data.rules || {};
        if (data.regions) this.regionalGovernance = data.regions;
        return data;
      } catch (error) {
        this.error = apiError(error, 'Không thể tải các điểm tài nguyên chiến lược.');
        throw error;
      }
    },
  },
});
