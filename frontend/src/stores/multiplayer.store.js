import { defineStore } from 'pinia';
import api, { resolveWsUrl } from '../api/axios.js';
import { playArenaSfx } from '../data/arenaEngine.js';

let ws = null;
let reconnectTimer = null;
let pingTimer = null;
const packetListeners = new Set();

function snapProgress(snap) {
  if (!snap?.data) return 0;
  if (snap.kind === 'CONQUEST') return Number(snap.data.elapsed || 0);
  if (snap.kind === 'ARENA') return Number(snap.data.elapsedSeconds || 0) + (snap.data.phase === 'FIGHT' ? 10 : 0);
  if (snap.kind === 'CHESS') return Array.isArray(snap.data.logs) ? snap.data.logs.length : 0;
  return 0;
}

function readLocalSnap(roomId) {
  if (!roomId) return null;
  try {
    const raw = sessionStorage.getItem(`tts_mp_snap_${String(roomId).toUpperCase()}`);
    return raw ? JSON.parse(raw) : null;
  } catch { return null; }
}

function writeLocalSnap(roomId, snap) {
  if (!roomId || !snap) return;
  try {
    sessionStorage.setItem(`tts_mp_snap_${String(roomId).toUpperCase()}`, JSON.stringify(snap));
  } catch { /* ignore quota */ }
}

function clearLocalSnap(roomId) {
  if (!roomId) return;
  try {
    sessionStorage.removeItem(`tts_mp_snap_${String(roomId).toUpperCase()}`);
  } catch { /* ignore */ }
}

function pickFresherSnap(a, b) {
  if (!a) return b || null;
  if (!b) return a || null;
  if (a.kind !== b.kind) return (b.at || 0) >= (a.at || 0) ? b : a;
  return snapProgress(b) >= snapProgress(a) ? b : a;
}

export const useMultiplayerStore = defineStore('multiplayer', {
  state: () => ({
    connected: false,
    pingMs: null,
    invites: [],
    toastInvite: null,
    rooms: [],
    governors: [],
    activeRoom: null,
    isSpectating: false,
    resumeSnapshot: null,
    onlineUserIds: [],
    season: null,
    empires: [],
  }),
  getters: {
    inviteCount: (state) => state.invites.length,
  },
  actions: {
    connect() {
      const token = localStorage.getItem('tts_token');
      if (!token) return;
      if (ws && (ws.readyState === WebSocket.OPEN || ws.readyState === WebSocket.CONNECTING)) return;

      clearTimeout(reconnectTimer);
      try {
        ws = new WebSocket(resolveWsUrl(token));
      } catch {
        return;
      }

      ws.onopen = () => {
        this.connected = true;
        this.fetchInvites();
        clearInterval(pingTimer);
        pingTimer = window.setInterval(() => {
          if (ws && ws.readyState === WebSocket.OPEN) {
            ws.send(JSON.stringify({ type: 'PING', payload: { clientTs: Date.now() } }));
          }
        }, 12_000);
        ws.send(JSON.stringify({ type: 'PING', payload: { clientTs: Date.now() } }));
      };

      ws.onmessage = (evt) => {
        let msg;
        try { msg = JSON.parse(evt.data); } catch { return; }
        const { type, payload } = msg || {};

        if (type === 'PONG') {
          if (payload?.clientTs) this.pingMs = Math.max(1, Date.now() - Number(payload.clientTs));
          return;
        }
        if (type === 'WS_READY') {
          this.onlineUserIds = payload?.onlineUserIds || [];
          return;
        }
        if (type === 'MP_INVITE' && payload?.invite) {
          const inv = payload.invite;
          this.invites = [inv, ...this.invites.filter((i) => i.id !== inv.id)];
          this.toastInvite = inv;
          playArenaSfx('drum', false);
          return;
        }
        if (type === 'AUTH_KICKED') {
          const reason = payload?.reason || 'Tài khoản này vừa được đăng nhập trên thiết bị khác!';
          try { sessionStorage.setItem('tts_kick_notice', reason); } catch { /* ignore */ }
          this.disconnect();
          localStorage.removeItem('tts_token');
          localStorage.removeItem('tts_user');
          if (window.location.pathname !== '/dang-nhap') window.location.href = '/dang-nhap';
          return;
        }
        if (type === 'MP_ROOM_CLOSED') {
          if (this.activeRoom?.id === payload?.roomId) {
            this.activeRoom = null;
            this.isSpectating = false;
            this.resumeSnapshot = null;
          }
          for (const fn of packetListeners) fn({ type, payload });
          this.fetchRooms().catch(() => {});
          return;
        }
        if (type === 'MP_SEASON_UPDATE' && payload?.season) {
          this.season = payload.season;
          this.empires = payload.empires || this.empires;
          return;
        }
        if (type === 'MP_ROOMS_CHANGED') {
          this.fetchRooms().catch(() => {});
          return;
        }
        if (type === 'MP_ROOM_UPDATE' && payload?.room) {
          if (this.activeRoom?.id === payload.room.id) this.activeRoom = payload.room;
          return;
        }
        if (type === 'MP_MATCH_START' && payload?.room) {
          this.activeRoom = payload.room;
          this.resumeSnapshot = null;
          clearLocalSnap(payload.room.id);
          for (const fn of packetListeners) fn({ type, payload });
          return;
        }
        if (type === 'MP_CHAT' && payload?.roomId && payload?.entry) {
          if (this.activeRoom?.id === payload.roomId) {
            this.activeRoom = {
              ...this.activeRoom,
              chat: [...(this.activeRoom.chat || []).slice(-29), payload.entry],
            };
          }
          return;
        }
        if (type === 'MP_CONQUEST_STATE' && payload?.roomId && payload?.snapshot) {
          this.cacheSnapshot(payload.roomId, 'CONQUEST', payload.snapshot);
        } else if (type === 'MP_ARENA_STATE' && payload?.roomId && payload?.snapshot) {
          this.cacheSnapshot(payload.roomId, 'ARENA', payload.snapshot);
        } else if (type === 'MP_CHESS_STATE' && payload?.roomId && payload?.snapshot) {
          this.cacheSnapshot(payload.roomId, 'CHESS', payload.snapshot);
        } else if (type === 'MP_RESUME_SNAPSHOT' && payload?.roomId && payload?.snapshot) {
          this.cacheSnapshot(payload.roomId, payload.snapshot.kind, payload.snapshot.data);
        } else if (type === 'MP_MATCH_END' && payload?.roomId) {
          this.resumeSnapshot = null;
          clearLocalSnap(payload.roomId);
        }
        if (type?.startsWith('MP_')) {
          for (const fn of packetListeners) fn({ type, payload });
        }
      };

      ws.onclose = () => {
        this.connected = false;
        clearInterval(pingTimer);
        ws = null;
        if (localStorage.getItem('tts_token')) {
          reconnectTimer = window.setTimeout(() => this.connect(), 3500);
        }
      };

      ws.onerror = () => {
        try { ws?.close(); } catch { /* ignore */ }
      };
    },

    disconnect() {
      clearTimeout(reconnectTimer);
      clearInterval(pingTimer);
      if (ws) {
        try { ws.close(); } catch { /* ignore */ }
        ws = null;
      }
      this.connected = false;
      this.activeRoom = null;
      this.invites = [];
      this.toastInvite = null;
    },

    sendPacket(type, payload) {
      if (!ws || ws.readyState !== WebSocket.OPEN) return false;
      try {
        ws.send(JSON.stringify({ type, payload }));
        return true;
      } catch {
        return false;
      }
    },

    onPacket(listener) {
      packetListeners.add(listener);
      return () => packetListeners.delete(listener);
    },

    async fetchInvites() {
      try {
        const { data } = await api.get('/multiplayer/invites');
        this.invites = data.invites || [];
      } catch { /* ignore */ }
    },

    async fetchRooms() {
      const { data } = await api.get('/multiplayer/rooms');
      this.rooms = data.rooms || [];
      return this.rooms;
    },

    cacheSnapshot(roomId, kind, data) {
      if (!roomId || !kind || !data) return;
      const incoming = { roomId: String(roomId).toUpperCase(), kind, data, at: Date.now() };
      const existing = this.resumeSnapshot?.roomId === incoming.roomId ? this.resumeSnapshot : readLocalSnap(roomId);
      const best = pickFresherSnap(existing, incoming);
      this.resumeSnapshot = best;
      writeLocalSnap(roomId, best);
    },

    getCachedSnapshot(roomId) {
      const code = String(roomId || '').toUpperCase();
      if (!code) return null;
      const mem = this.resumeSnapshot?.roomId === code ? this.resumeSnapshot : null;
      const local = readLocalSnap(code);
      return pickFresherSnap(mem, local);
    },

    clearCachedSnapshot(roomId) {
      clearLocalSnap(roomId);
      if (!roomId || this.resumeSnapshot?.roomId === String(roomId).toUpperCase()) {
        this.resumeSnapshot = null;
      }
    },

    persistSnapshotBeacon(roomId, kind, data) {
      if (!roomId || !kind || !data) return;
      this.cacheSnapshot(roomId, kind, data);
      const token = localStorage.getItem('tts_token');
      if (!token) return;
      const base = api.defaults.baseURL || '/api';
      try {
        fetch(`${base}/multiplayer/rooms/${encodeURIComponent(String(roomId).toUpperCase())}/snapshot`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
          body: JSON.stringify({ kind, snapshot: data }),
          keepalive: true,
        }).catch(() => {});
      } catch { /* ignore */ }
    },

    async fetchMyActiveRoom() {
      const { data } = await api.get('/multiplayer/my-active-room');
      if (data?.room) {
        this.activeRoom = data.room;
        this.isSpectating = Boolean(data.spectator);
        if (data.room.status === 'PLAYING') {
          const srv = data.lastSnapshot ? { ...data.lastSnapshot, roomId: data.room.id } : null;
          this.resumeSnapshot = pickFresherSnap(this.getCachedSnapshot(data.room.id), srv);
          if (this.resumeSnapshot) writeLocalSnap(data.room.id, this.resumeSnapshot);
        } else {
          this.clearCachedSnapshot(data.room.id);
        }
      }
      return data;
    },

    async fetchGovernors() {
      const { data } = await api.get('/multiplayer/governors');
      this.governors = data.governors || [];
      return this.governors;
    },

    async fetchSeason() {
      const { data } = await api.get('/multiplayer/season');
      this.season = data.season || null;
      this.empires = data.empires || [];
      return data;
    },

    async reportSeasonBattle(payload) {
      const { data } = await api.post('/multiplayer/season/battle', payload);
      this.season = data.season || this.season;
      this.empires = data.empires || this.empires;
      return data;
    },

    async advanceSeason() {
      const { data } = await api.post('/multiplayer/season/next');
      this.season = data.season || this.season;
      this.empires = data.empires || this.empires;
      return data;
    },

    async resetSeason(options = {}) {
      const { data } = await api.post('/multiplayer/season/reset', options);
      this.season = data.season || this.season;
      this.empires = data.empires || this.empires;
      return data;
    },

    async editSeason(patch = {}) {
      const { data } = await api.patch('/multiplayer/season', patch);
      this.season = data.season || this.season;
      this.empires = data.empires || this.empires;
      return data;
    },

    async createRoom({ gameType, maxSlots = 2, title = '', teamMode = 'FFA', regionCode = null, opponentRegions = [], fillAiOnCreate = false }) {
      const { data } = await api.post('/multiplayer/rooms', { gameType, maxSlots, title, teamMode, regionCode, opponentRegions, fillAiOnCreate });
      this.activeRoom = data.room;
      this.isSpectating = false;
      this.resumeSnapshot = null;
      return data.room;
    },

    async fetchRoom(roomId) {
      const { data } = await api.get(`/multiplayer/rooms/${roomId}`);
      this.activeRoom = data.room;
      if (data.room?.status === 'PLAYING') {
        const srv = data.lastSnapshot ? { ...data.lastSnapshot, roomId: data.room.id } : null;
        this.resumeSnapshot = pickFresherSnap(this.getCachedSnapshot(data.room.id), srv);
        if (this.resumeSnapshot) writeLocalSnap(data.room.id, this.resumeSnapshot);
      } else {
        this.clearCachedSnapshot(data.room?.id || roomId);
      }
      return data.room;
    },

    async joinRoom(roomId) {
      const { data } = await api.post(`/multiplayer/rooms/${roomId}/join`);
      this.activeRoom = data.room;
      this.isSpectating = false;
      if (data.room?.status === 'PLAYING') {
        const srv = data.lastSnapshot ? { ...data.lastSnapshot, roomId: data.room.id } : null;
        this.resumeSnapshot = pickFresherSnap(this.getCachedSnapshot(data.room.id), srv);
        if (this.resumeSnapshot) writeLocalSnap(data.room.id, this.resumeSnapshot);
      } else {
        this.clearCachedSnapshot(data.room?.id || roomId);
      }
      this.invites = this.invites.filter((i) => i.roomId !== data.room.id);
      if (this.toastInvite?.roomId === data.room.id) this.toastInvite = null;
      return data.room;
    },

    async spectateRoom(roomId) {
      const { data } = await api.post(`/multiplayer/rooms/${roomId}/spectate`);
      this.activeRoom = data.room;
      this.isSpectating = Boolean(data.spectator);
      if (data.room?.status === 'PLAYING') {
        const srv = data.lastSnapshot ? { ...data.lastSnapshot, roomId: data.room.id } : null;
        this.resumeSnapshot = pickFresherSnap(this.getCachedSnapshot(data.room.id), srv);
      }
      return data;
    },

    async deleteRoom(roomId) {
      await api.delete(`/multiplayer/rooms/${roomId}`);
      if (this.activeRoom?.id === roomId) {
        this.activeRoom = null;
        this.isSpectating = false;
        this.resumeSnapshot = null;
      }
      this.rooms = this.rooms.filter((r) => r.id !== roomId);
    },

    async updateSlots(roomId, payload) {
      const { data } = await api.post(`/multiplayer/rooms/${roomId}/slots`, payload);
      this.activeRoom = data.room;
      return data.room;
    },

    async inviteGovernor(roomId, toUserId, note = '') {
      const { data } = await api.post(`/multiplayer/rooms/${roomId}/invite`, { toUserId, note });
      return data;
    },

    async toggleReady(roomId) {
      const { data } = await api.post(`/multiplayer/rooms/${roomId}/ready`);
      this.activeRoom = data.room;
      return data.room;
    },

    async startMatch(roomId) {
      const { data } = await api.post(`/multiplayer/rooms/${roomId}/start`);
      this.activeRoom = data.room;
      return data.room;
    },

    async leaveRoom(roomId) {
      try {
        await api.post(`/multiplayer/rooms/${roomId}/leave`);
      } catch { /* ignore */ }
      if (this.activeRoom?.id === roomId) {
        this.activeRoom = null;
        this.isSpectating = false;
        this.resumeSnapshot = null;
      }
    },

    async declineInvite(inviteId) {
      this.invites = this.invites.filter((i) => i.id !== inviteId);
      if (this.toastInvite?.id === inviteId) this.toastInvite = null;
      try { await api.post(`/multiplayer/invites/${inviteId}/decline`); } catch { /* ignore */ }
    },

    dismissToast() {
      this.toastInvite = null;
    },
  },
});
