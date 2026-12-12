import crypto from 'node:crypto';
import prisma from '../config/prisma.js';
import { ARENA_REGIONS } from './arena.rules.js';
import { broadcastAllOnline, getOnlineUserIds, registerWsHandlers, sendToUser, sendToUsers } from '../realtime/wsServer.js';
import { AppError } from '../utils/http.js';

export const MP_GAME_TYPES = Object.freeze({
  ARENA: { code: 'ARENA', name: 'Sa Bàn Rút Gỗ', minSlots: 2, maxSlots: 2, icon: '🪵' },
  CONQUEST: { code: 'CONQUEST', name: 'Chiến Thế Lực (2–6 Vùng)', minSlots: 2, maxSlots: 6, icon: '🚩' },
  CHESS: { code: 'CHESS', name: 'Tam Quốc Địa Kỳ', minSlots: 2, maxSlots: 2, icon: '♟️' },
});

export const MP_TEAMS = Object.freeze({
  FFA: { id: 'FFA', label: 'Độc Lập (Tự Do)', short: 'Tự Do', color: '#9c8f78' },
  TEAM_1: { id: 'TEAM_1', label: 'Liên Minh Đỏ (Đội 1)', short: 'Đội 1', color: '#d94d42' },
  TEAM_2: { id: 'TEAM_2', label: 'Liên Minh Xanh (Đội 2)', short: 'Đội 2', color: '#3a88d4' },
  TEAM_3: { id: 'TEAM_3', label: 'Liên Minh Lục (Đội 3)', short: 'Đội 3', color: '#3aa86f' },
});

const FACTION_COLORS = ['#d94d42', '#3a88d4', '#3aa86f', '#c99330', '#9d5bd2', '#29a8b8'];
const REGION_CODES = ARENA_REGIONS.map((r) => r.code);
const REGION_NAME_BY_CODE = Object.fromEntries(ARENA_REGIONS.map((r) => [r.code, r.name]));

const rooms = new Map(); // roomId -> Room
const invites = new Map(); // inviteId -> Invite

function uidStr(val) {
  if (val === null || val === undefined) return '';
  return String(val).trim();
}

function makeRoomCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < 6; i += 1) out += chars[Math.floor(Math.random() * chars.length)];
  return rooms.has(out) ? makeRoomCode() : out;
}

export function extractUserIdentity(user) {
  const primaryThanh = user?.assignments?.find((a) => a.active)?.thanh || user?.assignments?.[0]?.thanh || null;
  const regionCode = primaryThanh?.chau || primaryThanh?.vungKiemSoat || 'TU_LE';
  const id = uidStr(user?.id ?? user?.userId);
  return {
    userId: id,
    displayName: user?.displayName || user?.email || `Thái thú #${id.slice(-4)}`,
    systemRole: user?.systemRole || 'GOVERNOR',
    cityId: primaryThanh?.id || null,
    cityName: primaryThanh?.ten || (user?.systemRole === 'ADMIN' ? 'Đại Quản Trò' : user?.systemRole === 'KING' ? 'Trung Thư Tỉnh' : 'Chưa nhận thành'),
    regionCode: REGION_NAME_BY_CODE[regionCode] ? regionCode : 'TU_LE',
  };
}

function pickUnusedRegion(usedCodes, preferred = null) {
  if (preferred && REGION_NAME_BY_CODE[preferred] && !usedCodes.has(preferred)) return preferred;
  return REGION_CODES.find((c) => !usedCodes.has(c)) || REGION_CODES[0];
}

function defaultTeamForSlot(teamMode, slotIdx) {
  if (teamMode === 'ALLIANCE_2') return slotIdx % 2 === 0 ? 'TEAM_1' : 'TEAM_2';
  if (teamMode === 'ALLIANCE_3') return ['TEAM_1', 'TEAM_2', 'TEAM_3'][slotIdx % 3];
  return 'FFA';
}

function sanitizeRoom(room) {
  const onlineSet = new Set(getOnlineUserIds().map(uidStr));
  return {
    id: room.id,
    gameType: room.gameType,
    gameMeta: MP_GAME_TYPES[room.gameType],
    teamMode: room.teamMode || 'FFA',
    title: room.title,
    hostUserId: room.hostUserId,
    hostName: room.hostName,
    status: room.status,
    maxSlots: room.maxSlots,
    matchSeed: room.matchSeed,
    createdAt: room.createdAt,
    startedAt: room.startedAt,
    spectatorCount: (room.spectators || []).length,
    spectators: (room.spectators || []).map((sp) => ({
      userId: sp.userId,
      displayName: sp.displayName,
      cityName: sp.cityName,
    })),
    hasSnapshot: Boolean(room.lastSnapshot),
    chat: room.chat.slice(-25),
    slots: room.slots.map((s) => ({
      ...s,
      teamId: s.teamId || 'FFA',
      teamMeta: MP_TEAMS[s.teamId || 'FFA'] || MP_TEAMS.FFA,
      regionName: REGION_NAME_BY_CODE[s.regionCode] || s.regionCode,
      online: s.userId ? onlineSet.has(uidStr(s.userId)) : false,
    })),
  };
}

function getRoomPlayerIds(room) {
  return room.slots.filter((s) => s.kind === 'HUMAN' && s.userId).map((s) => uidStr(s.userId));
}

function getRoomAudienceIds(room) {
  const players = getRoomPlayerIds(room);
  const specs = (room.spectators || []).map((sp) => uidStr(sp.userId));
  return Array.from(new Set([...players, ...specs])).filter(Boolean);
}

function broadcastRoomUpdate(room) {
  sendToUsers(getRoomAudienceIds(room), 'MP_ROOM_UPDATE', { room: sanitizeRoom(room) });
}

function notifyLobbyChanged() {
  broadcastAllOnline('MP_ROOMS_CHANGED', { count: rooms.size });
}

function pruneStale() {
  const now = Date.now();
  for (const [id, inv] of invites.entries()) {
    if (now - inv.createdAt > 15 * 60_000 || !rooms.has(inv.roomId)) invites.delete(id);
  }
  for (const [id, room] of rooms.entries()) {
    if (now - room.updatedAt > 90 * 60_000) rooms.delete(id);
  }
}

export function createMultiplayerRoom({
  user,
  gameType = 'CONQUEST',
  maxSlots = 2,
  title = '',
  teamMode = 'FFA',
  regionCode = null,
  opponentRegions = [],
  fillAiOnCreate = false,
}) {
  pruneStale();
  const meta = MP_GAME_TYPES[gameType];
  if (!meta) throw new AppError(400, 'Loại mini-game không hợp lệ (ARENA / CONQUEST / CHESS).');

  const identity = extractUserIdentity(user);
  const clampedSlots = Math.max(meta.minSlots, Math.min(meta.maxSlots, Number(maxSlots || meta.minSlots)));
  const safeTeamMode = gameType === 'CONQUEST' && ['FFA', 'ALLIANCE_2', 'ALLIANCE_3'].includes(teamMode) ? teamMode : 'FFA';
  const hostRegion = regionCode && REGION_NAME_BY_CODE[regionCode] ? regionCode : identity.regionCode;

  const used = new Set([hostRegion]);
  const slots = [
    {
      slotIdx: 0,
      factionId: 'F1',
      sideKey: gameType === 'ARENA' ? 'left' : gameType === 'CHESS' ? 'SOUTH' : 'F1',
      color: FACTION_COLORS[0],
      kind: 'HUMAN',
      teamId: defaultTeamForSlot(safeTeamMode, 0),
      regionCode: hostRegion,
      userId: identity.userId,
      displayName: identity.displayName,
      cityName: identity.cityName,
      ready: true,
    },
  ];

  for (let i = 1; i < clampedSlots; i += 1) {
    const preferred = Array.isArray(opponentRegions) ? opponentRegions[i - 1] : null;
    const reg = pickUnusedRegion(used, preferred);
    used.add(reg);
    const asAi = Boolean(fillAiOnCreate);
    slots.push({
      slotIdx: i,
      factionId: `F${i + 1}`,
      sideKey: gameType === 'ARENA' ? 'right' : gameType === 'CHESS' ? 'NORTH' : `F${i + 1}`,
      color: FACTION_COLORS[i % FACTION_COLORS.length],
      kind: asAi ? 'AI' : 'OPEN',
      teamId: defaultTeamForSlot(safeTeamMode, i),
      regionCode: reg,
      userId: null,
      displayName: asAi ? `AI · ${REGION_NAME_BY_CODE[reg]}` : 'Đang chờ Thái Thú...',
      cityName: asAi ? 'Bot AI vùng đất' : '',
      ready: asAi,
    });
  }

  const room = {
    id: makeRoomCode(),
    gameType,
    teamMode: safeTeamMode,
    title: title?.trim() || `${meta.icon} ${meta.name} · ${REGION_NAME_BY_CODE[hostRegion]}`,
    hostUserId: identity.userId,
    hostName: identity.displayName,
    status: 'WAITING', // WAITING | PLAYING | FINISHED
    maxSlots: clampedSlots,
    slots,
    spectators: [],
    lastSnapshot: null,
    matchSeed: Math.floor(Math.random() * 999999) + 1,
    createdAt: Date.now(),
    updatedAt: Date.now(),
    startedAt: null,
    chat: [
      {
        id: crypto.randomUUID(),
        sender: 'Hệ thống',
        text: `${identity.displayName} (${identity.cityName} · ${REGION_NAME_BY_CODE[hostRegion]}) đã lập phòng ${meta.name}!`,
        at: Date.now(),
      },
    ],
  };

  rooms.set(room.id, room);
  notifyLobbyChanged();
  return sanitizeRoom(room);
}

export function listOpenRooms() {
  pruneStale();
  return Array.from(rooms.values())
    .filter((r) => r.status !== 'FINISHED')
    .sort((a, b) => b.updatedAt - a.updatedAt)
    .map(sanitizeRoom);
}

export function findActiveRoomForUser(userId) {
  pruneStale();
  const uid = uidStr(userId);
  if (!uid) return null;
  for (const room of rooms.values()) {
    if (room.status === 'FINISHED') continue;
    const seated = room.slots.some((s) => s.kind === 'HUMAN' && uidStr(s.userId) === uid);
    if (seated) {
      return { room: sanitizeRoom(room), spectator: false, lastSnapshot: room.lastSnapshot || null };
    }
  }
  return null;
}

export function getRoomById(roomId) {
  const room = rooms.get(String(roomId || '').toUpperCase());
  if (!room) throw new AppError(404, 'Không tìm thấy phòng đấu này hoặc phòng đã đóng.');
  return sanitizeRoom(room);
}

export function getRoomSnapshot(roomId) {
  const room = rooms.get(String(roomId || '').toUpperCase());
  return room?.lastSnapshot || null;
}

function snapshotProgressOf(kind, data) {
  if (!data || typeof data !== 'object') return 0;
  if (kind === 'CONQUEST') return Number(data.elapsed || 0);
  if (kind === 'ARENA') return Number(data.elapsedSeconds || 0) + (data.phase === 'FIGHT' ? 10 : 0);
  if (kind === 'CHESS') return Array.isArray(data.logs) ? data.logs.length : 0;
  return 0;
}

export function saveRoomSnapshotIfFresher(room, kind, data) {
  if (!room || !kind || !data) return { accepted: false, authoritative: room?.lastSnapshot || null };
  const prev = room.lastSnapshot;
  if (prev && prev.kind === kind && prev.data) {
    const prevProg = snapshotProgressOf(kind, prev.data);
    const nextProg = snapshotProgressOf(kind, data);
    // Chống ghi đè ngược khi Host vừa F5 / vừa vào lại trận mà chưa kịp nạp snapshot cũ!
    if (prevProg > 1.2 && nextProg + 1.2 < prevProg) {
      return { accepted: false, authoritative: prev };
    }
  }
  room.lastSnapshot = { kind, data, at: Date.now() };
  room.updatedAt = Date.now();
  return { accepted: true, authoritative: room.lastSnapshot };
}

export function saveRoomSnapshotHttp({ roomId, user, kind, data }) {
  const room = rooms.get(String(roomId || '').toUpperCase());
  if (!room || room.status !== 'PLAYING') return { ok: false, lastSnapshot: room?.lastSnapshot || null };
  const uid = uidStr(user?.id ?? user?.userId);
  if (!getRoomPlayerIds(room).includes(uid)) {
    throw new AppError(403, 'Chỉ người chơi trong trận mới được lưu trạng thái trận đấu.');
  }
  const res = saveRoomSnapshotIfFresher(room, kind, data);
  return { ok: res.accepted, lastSnapshot: res.authoritative };
}

export function joinMultiplayerRoom({ roomId, user, preferredSlotIdx = null }) {
  const room = rooms.get(String(roomId || '').toUpperCase());
  if (!room) throw new AppError(404, 'Phòng đấu không tồn tại hoặc đã kết thúc.');

  const identity = extractUserIdentity(user);
  // Nếu đã ngồi sẵn trong phòng (kể cả khi đang PLAYING — trường hợp đăng nhập từ máy mới tiếp quản trận!)
  const existing = room.slots.find((s) => s.kind === 'HUMAN' && uidStr(s.userId) === identity.userId);
  if (existing) {
    room.spectators = (room.spectators || []).filter((sp) => uidStr(sp.userId) !== identity.userId);
    broadcastRoomUpdate(room);
    return sanitizeRoom(room);
  }

  if (room.status !== 'WAITING') throw new AppError(400, 'Trận đấu đã khai chiến — hãy bấm "👁️ Vào Xem Trận" để vào vai Khán giả!');

  let targetSlot = preferredSlotIdx !== null ? room.slots[Number(preferredSlotIdx)] : null;
  if (!targetSlot || targetSlot.kind === 'HUMAN') {
    targetSlot = room.slots.find((s) => s.kind === 'OPEN') || room.slots.find((s) => s.kind === 'AI');
  }
  if (!targetSlot) throw new AppError(400, 'Phòng đã đủ người chơi!');

  const usedByHumans = new Set(room.slots.filter((s) => s.kind === 'HUMAN').map((s) => s.regionCode));
  const assignedRegion = usedByHumans.has(identity.regionCode)
    ? pickUnusedRegion(usedByHumans, targetSlot.regionCode)
    : identity.regionCode;

  for (const s of room.slots) {
    if (s.slotIdx !== targetSlot.slotIdx && s.kind !== 'HUMAN' && s.regionCode === assignedRegion) {
      const allUsed = new Set(room.slots.map((x) => x.regionCode));
      allUsed.add(assignedRegion);
      s.regionCode = pickUnusedRegion(allUsed);
      if (s.kind === 'AI') s.displayName = `AI · ${REGION_NAME_BY_CODE[s.regionCode] || s.regionCode}`;
    }
  }

  targetSlot.kind = 'HUMAN';
  targetSlot.userId = identity.userId;
  targetSlot.displayName = identity.displayName;
  targetSlot.cityName = identity.cityName;
  targetSlot.regionCode = assignedRegion;
  targetSlot.ready = false;
  room.spectators = (room.spectators || []).filter((sp) => uidStr(sp.userId) !== identity.userId);
  room.updatedAt = Date.now();
  room.chat.push({
    id: crypto.randomUUID(),
    sender: 'Hệ thống',
    text: `⚔️ ${identity.displayName} (${identity.cityName} · ${REGION_NAME_BY_CODE[assignedRegion]}) đã gia nhập phòng!`,
    at: Date.now(),
  });

  for (const [invId, inv] of invites.entries()) {
    if (inv.roomId === room.id && uidStr(inv.toUserId) === identity.userId) invites.delete(invId);
  }

  broadcastRoomUpdate(room);
  notifyLobbyChanged();
  return sanitizeRoom(room);
}

export function spectateMultiplayerRoom({ roomId, user }) {
  const room = rooms.get(String(roomId || '').toUpperCase());
  if (!room) throw new AppError(404, 'Phòng đấu không tồn tại hoặc đã đóng.');

  const identity = extractUserIdentity(user);
  const existingPlayer = room.slots.find((s) => s.kind === 'HUMAN' && uidStr(s.userId) === identity.userId);
  if (existingPlayer) {
    // Nếu đang ở phòng chờ WAITING và KHÔNG phải Chủ phòng -> cho phép nhả ghế chuyển sang vai Người Quan Sát!
    if (room.status === 'WAITING' && uidStr(room.hostUserId) !== identity.userId) {
      existingPlayer.kind = 'OPEN';
      existingPlayer.userId = null;
      existingPlayer.displayName = 'Đang chờ Thái Thú...';
      existingPlayer.cityName = '';
      existingPlayer.ready = false;
    } else {
      return { room: sanitizeRoom(room), spectator: false, lastSnapshot: room.lastSnapshot || null };
    }
  }

  room.spectators = room.spectators || [];
  if (!room.spectators.some((sp) => uidStr(sp.userId) === identity.userId)) {
    room.spectators.push({
      userId: identity.userId,
      displayName: identity.displayName,
      cityName: identity.cityName,
    });
    room.chat.push({
      id: crypto.randomUUID(),
      sender: 'Hệ thống',
      text: `👁️ ${identity.displayName} đã vào vai Người Quan Sát (Thấy toàn cảnh 100%, không bị sương mù che).`,
      at: Date.now(),
    });
  }
  room.updatedAt = Date.now();
  broadcastRoomUpdate(room);
  notifyLobbyChanged();
  return { room: sanitizeRoom(room), spectator: true, lastSnapshot: room.lastSnapshot || null };
}

export function updateRoomSlots({ roomId, user, slotCount = null, teamMode = null, fillAi = false, slotUpdates = [] }) {
  const room = rooms.get(String(roomId || '').toUpperCase());
  if (!room) throw new AppError(404, 'Không tìm thấy phòng.');
  if (room.status !== 'WAITING') throw new AppError(400, 'Không thể sửa đội hình khi trận đang diễn ra.');

  const actorUid = uidStr(user?.id ?? user?.userId);
  const isHost = uidStr(room.hostUserId) === actorUid;
  const mySlot = room.slots.find((s) => s.kind === 'HUMAN' && uidStr(s.userId) === actorUid);
  if (!isHost && !mySlot) throw new AppError(403, 'Bạn chưa tham gia phòng này.');

  if (!isHost) {
    if (slotCount !== null || teamMode !== null || fillAi) {
      throw new AppError(403, 'Chỉ Chủ phòng mới được chỉnh số vùng, chế độ Liên Minh hoặc Bot AI.');
    }
    for (const upd of slotUpdates || []) {
      if (Number(upd.slotIdx) !== mySlot.slotIdx) {
        throw new AppError(403, 'Bạn chỉ có thể đổi vùng đất hoặc tổ đội cho ô của chính mình.');
      }
      if (upd.regionCode && REGION_NAME_BY_CODE[upd.regionCode]) {
        const clash = room.slots.find((s) => s.slotIdx !== mySlot.slotIdx && s.regionCode === upd.regionCode);
        if (clash) {
          if (clash.kind === 'HUMAN') throw new AppError(400, `Vùng ${REGION_NAME_BY_CODE[upd.regionCode]} đã có người chơi khác chọn!`);
          clash.regionCode = mySlot.regionCode;
          if (clash.kind === 'AI') clash.displayName = `AI · ${REGION_NAME_BY_CODE[clash.regionCode]}`;
        }
        mySlot.regionCode = upd.regionCode;
      }
      if (upd.teamId && MP_TEAMS[upd.teamId] && room.gameType === 'CONQUEST') {
        mySlot.teamId = upd.teamId;
      }
    }
    room.updatedAt = Date.now();
    broadcastRoomUpdate(room);
    return sanitizeRoom(room);
  }

  const meta = MP_GAME_TYPES[room.gameType];

  if (teamMode && room.gameType === 'CONQUEST' && ['FFA', 'ALLIANCE_2', 'ALLIANCE_3'].includes(teamMode)) {
    room.teamMode = teamMode;
    room.slots.forEach((s, idx) => {
      s.teamId = defaultTeamForSlot(teamMode, idx);
    });
  }

  if (slotCount !== null && room.gameType === 'CONQUEST') {
    const nextCount = Math.max(meta.minSlots, Math.min(meta.maxSlots, Number(slotCount)));
    const used = new Set(room.slots.map((s) => s.regionCode));
    while (room.slots.length < nextCount) {
      const idx = room.slots.length;
      const reg = pickUnusedRegion(used);
      used.add(reg);
      room.slots.push({
        slotIdx: idx,
        factionId: `F${idx + 1}`,
        sideKey: `F${idx + 1}`,
        color: FACTION_COLORS[idx % FACTION_COLORS.length],
        kind: 'AI',
        teamId: defaultTeamForSlot(room.teamMode || 'FFA', idx),
        regionCode: reg,
        userId: null,
        displayName: `AI · ${REGION_NAME_BY_CODE[reg]}`,
        cityName: 'Bot AI vùng đất',
        ready: true,
      });
    }
    while (room.slots.length > nextCount) {
      const removed = room.slots[room.slots.length - 1];
      if (removed.kind === 'HUMAN') throw new AppError(400, 'Không thể cắt ô đang có người chơi ngồi.');
      room.slots.pop();
    }
    room.maxSlots = room.slots.length;
  }

  if (fillAi) {
    for (const s of room.slots) {
      if (s.kind === 'OPEN') {
        s.kind = 'AI';
        s.userId = null;
        s.displayName = `AI · ${REGION_NAME_BY_CODE[s.regionCode] || s.regionCode}`;
        s.cityName = 'Bot AI lấp vùng';
        s.ready = true;
      }
    }
  }

  for (const upd of slotUpdates || []) {
    const slot = room.slots[Number(upd.slotIdx)];
    if (!slot) continue;
    if (upd.kind && slot.slotIdx > 0 && slot.kind !== 'HUMAN') {
      if (upd.kind === 'AI') {
        slot.kind = 'AI';
        slot.userId = null;
        slot.displayName = `AI · ${REGION_NAME_BY_CODE[slot.regionCode] || slot.regionCode}`;
        slot.cityName = 'Bot AI vùng đất';
        slot.ready = true;
      } else if (upd.kind === 'OPEN') {
        slot.kind = 'OPEN';
        slot.userId = null;
        slot.displayName = 'Đang chờ Thái Thú...';
        slot.cityName = '';
        slot.ready = false;
      }
    }
    if (upd.regionCode && REGION_NAME_BY_CODE[upd.regionCode]) {
      const clash = room.slots.find((s) => s.slotIdx !== slot.slotIdx && s.regionCode === upd.regionCode);
      if (clash) {
        clash.regionCode = slot.regionCode;
        if (clash.kind === 'AI') clash.displayName = `AI · ${REGION_NAME_BY_CODE[clash.regionCode]}`;
      }
      slot.regionCode = upd.regionCode;
      if (slot.kind === 'AI') slot.displayName = `AI · ${REGION_NAME_BY_CODE[slot.regionCode]}`;
    }
    if (upd.teamId && MP_TEAMS[upd.teamId] && room.gameType === 'CONQUEST') {
      slot.teamId = upd.teamId;
    }
  }

  room.updatedAt = Date.now();
  broadcastRoomUpdate(room);
  notifyLobbyChanged();
  return sanitizeRoom(room);
}

export function togglePlayerReady({ roomId, user }) {
  const room = rooms.get(String(roomId || '').toUpperCase());
  if (!room) throw new AppError(404, 'Không tìm thấy phòng.');
  const uid = uidStr(user?.id ?? user?.userId);
  const slot = room.slots.find((s) => s.kind === 'HUMAN' && uidStr(s.userId) === uid);
  if (!slot) throw new AppError(403, 'Bạn chưa tham gia phòng này.');

  slot.ready = !slot.ready;
  room.updatedAt = Date.now();
  room.chat.push({
    id: crypto.randomUUID(),
    sender: 'Hệ thống',
    text: slot.ready ? `✅ ${slot.displayName} đã Sẵn Sàng khai chiến!` : `⌛ ${slot.displayName} tạm hủy Sẵn Sàng.`,
    at: Date.now(),
  });
  broadcastRoomUpdate(room);
  return sanitizeRoom(room);
}

export function sendRoomInvite({ roomId, fromUser, toUserId, note = '' }) {
  const room = rooms.get(String(roomId || '').toUpperCase());
  if (!room) throw new AppError(404, 'Không tìm thấy phòng để gửi lời mời.');
  if (room.status !== 'WAITING') throw new AppError(400, 'Phòng đang trong trận, không thể mời thêm.');

  const from = extractUserIdentity(fromUser);
  const targetUid = uidStr(toUserId);
  if (!targetUid || targetUid === from.userId) throw new AppError(400, 'Không thể tự mời chính mình.');

  for (const [id, inv] of invites.entries()) {
    if (inv.roomId === room.id && uidStr(inv.toUserId) === targetUid) invites.delete(id);
  }

  const inv = {
    id: crypto.randomUUID(),
    roomId: room.id,
    gameType: room.gameType,
    gameName: MP_GAME_TYPES[room.gameType].name,
    gameIcon: MP_GAME_TYPES[room.gameType].icon,
    roomTitle: room.title,
    fromUserId: from.userId,
    fromName: from.displayName,
    fromCity: from.cityName,
    fromRegionCode: from.regionCode,
    fromRegionName: REGION_NAME_BY_CODE[from.regionCode] || from.regionCode,
    toUserId: targetUid,
    note: note?.trim() || `Mời bạn đại diện vùng đất vào đấu ${MP_GAME_TYPES[room.gameType].name}!`,
    createdAt: Date.now(),
  };

  invites.set(inv.id, inv);
  sendToUser(targetUid, 'MP_INVITE', { invite: inv });
  return inv;
}

export function listInvitesForUser(userId) {
  pruneStale();
  const uid = uidStr(userId);
  return Array.from(invites.values())
    .filter((i) => uidStr(i.toUserId) === uid)
    .sort((a, b) => b.createdAt - a.createdAt);
}

export function declineInvite({ inviteId, userId }) {
  const inv = invites.get(inviteId);
  const uid = uidStr(userId);
  if (!inv || uidStr(inv.toUserId) !== uid) return { ok: true };
  invites.delete(inviteId);
  sendToUser(inv.fromUserId, 'MP_INVITE_DECLINED', { inviteId, roomId: inv.roomId, byUserId: uid });
  return { ok: true };
}

export function startMultiplayerMatch({ roomId, user }) {
  const room = rooms.get(String(roomId || '').toUpperCase());
  if (!room) throw new AppError(404, 'Không tìm thấy phòng.');
  if (uidStr(room.hostUserId) !== uidStr(user?.id ?? user?.userId)) {
    throw new AppError(403, 'Chỉ Chủ phòng mới có quyền bấm Khai Chiến!');
  }
  if (room.status === 'PLAYING') return sanitizeRoom(room);

  const humanSlots = room.slots.filter((s) => s.kind === 'HUMAN');
  const notReady = humanSlots.filter((s) => !s.ready);
  if (notReady.length > 0) {
    throw new AppError(400, `Còn ${notReady.map((s) => s.displayName).join(', ')} chưa bấm Sẵn Sàng!`);
  }

  for (const s of room.slots) {
    if (s.kind === 'OPEN') {
      s.kind = 'AI';
      s.displayName = `AI · ${REGION_NAME_BY_CODE[s.regionCode] || s.regionCode}`;
      s.cityName = 'Bot AI lấp vùng';
      s.ready = true;
    }
  }

  if (room.gameType === 'CONQUEST') {
    const distinctSides = new Set(room.slots.map((s) => (s.teamId && s.teamId !== 'FFA' ? s.teamId : s.factionId)));
    if (distinctSides.size < 2) {
      throw new AppError(400, 'Tất cả các vùng đang chung 1 Đội Liên Minh! Hãy chia ít nhất 2 đội đối đầu nhau.');
    }
  }

  room.status = 'PLAYING';
  room.startedAt = Date.now();
  room.lastSnapshot = null;
  room.matchSeed = Math.floor(Math.random() * 999999) + 1;
  room.updatedAt = Date.now();
  room.chat.push({
    id: crypto.randomUUID(),
    sender: 'Hệ thống',
    text: `🥁 TOÀN QUÂN KHAI CHIẾN ONLINE! (${room.slots.length} vùng tham chiến)`,
    at: Date.now(),
  });

  const payload = { room: sanitizeRoom(room) };
  sendToUsers(getRoomAudienceIds(room), 'MP_MATCH_START', payload);
  notifyLobbyChanged();
  return payload.room;
}

export function leaveMultiplayerRoom({ roomId, user }) {
  const room = rooms.get(String(roomId || '').toUpperCase());
  if (!room) return { ok: true };
  const uid = uidStr(user?.id ?? user?.userId);

  // Nếu là Khán giả rời phòng -> gỡ khỏi danh sách spectator
  const wasSpec = (room.spectators || []).some((sp) => uidStr(sp.userId) === uid);
  if (wasSpec) {
    room.spectators = room.spectators.filter((sp) => uidStr(sp.userId) !== uid);
    broadcastRoomUpdate(room);
    return { ok: true, room: sanitizeRoom(room) };
  }

  const slot = room.slots.find((s) => s.kind === 'HUMAN' && uidStr(s.userId) === uid);
  if (!slot) return { ok: true };

  slot.kind = room.status === 'PLAYING' ? 'AI' : 'OPEN';
  slot.userId = null;
  slot.displayName = room.status === 'PLAYING' ? `AI · ${REGION_NAME_BY_CODE[slot.regionCode]}` : 'Đang chờ Thái Thú...';
  slot.cityName = room.status === 'PLAYING' ? 'AI tiếp quản' : '';
  slot.ready = room.status === 'PLAYING';

  const remainingHumans = room.slots.filter((s) => s.kind === 'HUMAN' && s.userId);
  if (remainingHumans.length === 0) {
    const specs = (room.spectators || []).map((sp) => uidStr(sp.userId));
    rooms.delete(room.id);
    if (specs.length) sendToUsers(specs, 'MP_ROOM_CLOSED', { roomId: room.id, reason: 'Phòng đã đóng vì không còn người chơi.' });
    notifyLobbyChanged();
    return { ok: true, closed: true };
  }
  if (uidStr(room.hostUserId) === uid) {
    room.hostUserId = remainingHumans[0].userId;
    room.hostName = remainingHumans[0].displayName;
    remainingHumans[0].ready = true;
  }
  room.updatedAt = Date.now();
  broadcastRoomUpdate(room);
  notifyLobbyChanged();
  return { ok: true, room: sanitizeRoom(room) };
}

export function deleteMultiplayerRoom({ roomId, user }) {
  const code = String(roomId || '').toUpperCase();
  const room = rooms.get(code);
  if (!room) throw new AppError(404, 'Không tìm thấy phòng hoặc phòng đã bị xóa.');

  const actorUid = uidStr(user?.id ?? user?.userId);
  const isAdmin = user?.systemRole === 'ADMIN';
  const isHost = uidStr(room.hostUserId) === actorUid;
  if (!isAdmin && !isHost) {
    throw new AppError(403, 'Chỉ Admin hoặc Chủ phòng mới được xóa phòng này.');
  }

  const audience = getRoomAudienceIds(room);
  rooms.delete(code);
  for (const [invId, inv] of invites.entries()) {
    if (inv.roomId === code) invites.delete(invId);
  }
  sendToUsers(audience, 'MP_ROOM_CLOSED', {
    roomId: code,
    reason: isAdmin ? `Admin (${user.displayName}) đã đóng và xóa phòng #${code}.` : `Chủ phòng đã giải tán phòng #${code}.`,
  });
  notifyLobbyChanged();
  return { ok: true, deletedRoomId: code };
}

export async function listGovernorsForInvite(currentUserId, db = prisma) {
  const users = await db.user.findMany({
    where: { isActive: true },
    select: {
      id: true,
      email: true,
      displayName: true,
      systemRole: true,
      lastActiveAt: true,
      assignments: {
        where: { active: true },
        include: { thanh: { select: { id: true, ten: true, chau: true, vungKiemSoat: true } } },
      },
    },
    orderBy: [{ lastActiveAt: 'desc' }, { createdAt: 'asc' }],
    take: 80,
  });

  const meUid = uidStr(currentUserId);
  const onlineSet = new Set(getOnlineUserIds().map(uidStr));
  return users
    .filter((u) => uidStr(u.id) !== meUid)
    .map((u) => {
      const id = extractUserIdentity(u);
      return {
        userId: id.userId,
        displayName: id.displayName,
        email: u.email,
        systemRole: id.systemRole,
        cityName: id.cityName,
        regionCode: id.regionCode,
        regionName: REGION_NAME_BY_CODE[id.regionCode] || id.regionCode,
        online: onlineSet.has(id.userId),
        lastActiveAt: u.lastActiveAt,
      };
    })
    .sort((a, b) => Number(b.online) - Number(a.online));
}

export function initMultiplayerWsBridge() {
  registerWsHandlers({
    onMessage(client, msg) {
      const type = msg?.type;
      const payload = msg?.payload || {};
      const roomId = String(payload.roomId || '').toUpperCase();
      const room = rooms.get(roomId);
      if (!room) return;

      const senderUid = uidStr(client.user?.userId);
      const playerIds = getRoomPlayerIds(room);
      const audienceIds = getRoomAudienceIds(room);
      const isPlayer = playerIds.includes(senderUid);
      const isAudience = audienceIds.includes(senderUid);
      if (!isAudience) return;

      room.updatedAt = Date.now();

      if (type === 'MP_CHAT') {
        const text = String(payload.text || '').trim().slice(0, 220);
        if (!text) return;
        const entry = {
          id: crypto.randomUUID(),
          sender: isPlayer ? client.user.displayName : `👁️ ${client.user.displayName}`,
          text,
          at: Date.now(),
        };
        room.chat.push(entry);
        if (room.chat.length > 40) room.chat.shift();
        sendToUsers(audienceIds, 'MP_CHAT', { roomId: room.id, entry });
        return;
      }

      // Yêu cầu đồng bộ ảnh trận ngay lập tức (khi Khán giả mới vào xem HOẶC thiết bị mới tiếp quản tài khoản!)
      if (type === 'MP_SYNC_REQUEST') {
        if (room.lastSnapshot) {
          sendToUser(senderUid, 'MP_RESUME_SNAPSHOT', { roomId: room.id, gameType: room.gameType, snapshot: room.lastSnapshot });
        }
        if (room.hostUserId && uidStr(room.hostUserId) !== senderUid) {
          sendToUser(room.hostUserId, 'MP_SYNC_REQUEST', { roomId: room.id, requesterUserId: senderUid });
        }
        return;
      }

      // CHẶN TUYỆT ĐỐI Khán giả gửi lệnh điều khiển trận đấu ("chỉ xem chứ không làm gì")!
      if (!isPlayer) return;

      // Lưu snapshot mới nhất của trận với chống ghi đè ngược (anti-rollback khi Host F5/vào lại)!
      if (type === 'MP_CONQUEST_STATE' && payload.snapshot) {
        const saved = saveRoomSnapshotIfFresher(room, 'CONQUEST', payload.snapshot);
        if (!saved.accepted && saved.authoritative) {
          sendToUser(senderUid, 'MP_RESUME_SNAPSHOT', { roomId: room.id, gameType: room.gameType, snapshot: saved.authoritative });
          return;
        }
      } else if (type === 'MP_ARENA_STATE' && payload.snapshot) {
        const saved = saveRoomSnapshotIfFresher(room, 'ARENA', payload.snapshot);
        if (!saved.accepted && saved.authoritative) {
          sendToUser(senderUid, 'MP_RESUME_SNAPSHOT', { roomId: room.id, gameType: room.gameType, snapshot: saved.authoritative });
          return;
        }
      } else if (type === 'MP_CHESS_STATE' && payload.snapshot) {
        const saved = saveRoomSnapshotIfFresher(room, 'CHESS', payload.snapshot);
        if (!saved.accepted && saved.authoritative) {
          sendToUser(senderUid, 'MP_RESUME_SNAPSHOT', { roomId: room.id, gameType: room.gameType, snapshot: saved.authoritative });
          return;
        }
      }

      // Hòa đồng thuận 2 bên: chỉ chuyển tiếp giữa người chơi (không gửi cho khán giả)
      if (type === 'MP_DRAW_OFFER' || type === 'MP_DRAW_RESPONSE') {
        sendToUsers(
          playerIds,
          type,
          { ...payload, roomId: room.id, fromUserId: senderUid, fromName: client.user.displayName },
          senderUid
        );
        return;
      }

      // Lệnh input chỉ gửi tới người chơi (Host xử lý)
      if (type === 'MP_CONQUEST_CMD' || type === 'MP_ARENA_INPUT') {
        sendToUsers(
          playerIds,
          type,
          { ...payload, roomId: room.id, fromUserId: senderUid },
          senderUid
        );
        return;
      }

      // Trạng thái trận đấu & kết thúc gửi tới CẢ người chơi LẪN khán giả!
      if (['MP_CHESS_MOVE', 'MP_CHESS_STATE', 'MP_CONQUEST_STATE', 'MP_ARENA_STATE', 'MP_MATCH_END'].includes(type)) {
        if (type === 'MP_MATCH_END') {
          room.status = 'WAITING';
          room.lastSnapshot = null;
          notifyLobbyChanged();
        }
        sendToUsers(
          audienceIds,
          type,
          { ...payload, roomId: room.id, fromUserId: senderUid },
          senderUid
        );
      }
    },
    onDisconnect(client) {
      const uid = uidStr(client.user?.userId);
      const online = new Set(getOnlineUserIds().map(uidStr));
      if (online.has(uid)) return;
      // Quan trọng: KHÔNG đá người chơi khỏi ô khi mất kết nối tạm thời hoặc bị thiết bị mới tiếp quản!
      for (const room of rooms.values()) {
        if (getRoomAudienceIds(room).includes(uid)) {
          broadcastRoomUpdate(room);
        }
      }
    },
  });
}

export function __resetMultiplayerForTests() {
  rooms.clear();
  invites.clear();
}
