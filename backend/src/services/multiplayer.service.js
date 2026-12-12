import crypto from 'node:crypto';
import prisma from '../config/prisma.js';
import { ARENA_REGIONS } from './arena.rules.js';
import { getOnlineUserIds, registerWsHandlers, sendToUser, sendToUsers } from '../realtime/wsServer.js';
import { AppError } from '../utils/http.js';

export const MP_GAME_TYPES = Object.freeze({
  ARENA: { code: 'ARENA', name: 'Sa Bàn Rút Gỗ', minSlots: 2, maxSlots: 2, icon: '🪵' },
  CONQUEST: { code: 'CONQUEST', name: 'Chiến Thế Lực (2–6 Vùng)', minSlots: 2, maxSlots: 6, icon: '🚩' },
  CHESS: { code: 'CHESS', name: 'Tam Quốc Địa Kỳ', minSlots: 2, maxSlots: 2, icon: '♟️' },
});

const FACTION_COLORS = ['#d94d42', '#3a88d4', '#3aa86f', '#c99330', '#9d5bd2', '#29a8b8'];
const REGION_CODES = ARENA_REGIONS.map((r) => r.code);
const REGION_NAME_BY_CODE = Object.fromEntries(ARENA_REGIONS.map((r) => [r.code, r.name]));

const rooms = new Map(); // roomId -> Room
const invites = new Map(); // inviteId -> Invite

function makeRoomCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < 6; i += 1) out += chars[Math.floor(Math.random() * chars.length)];
  return rooms.has(out) ? makeRoomCode() : out;
}

export function extractUserIdentity(user) {
  const primaryThanh = user?.assignments?.find((a) => a.active)?.thanh || user?.assignments?.[0]?.thanh || null;
  const regionCode = primaryThanh?.chau || primaryThanh?.vungKiemSoat || 'TU_LE';
  return {
    userId: Number(user.id),
    displayName: user.displayName || user.username || `Thái thú #${user.id}`,
    systemRole: user.systemRole || 'PLAYER',
    cityId: primaryThanh?.id || null,
    cityName: primaryThanh?.ten || (user.systemRole === 'ADMIN' ? 'Đại Quản Trò' : user.systemRole === 'KING' ? 'Trung Thư Tỉnh' : 'Chưa nhận thành'),
    regionCode: REGION_NAME_BY_CODE[regionCode] ? regionCode : 'TU_LE',
  };
}

function pickUnusedRegion(usedCodes, preferred = null) {
  if (preferred && REGION_NAME_BY_CODE[preferred] && !usedCodes.has(preferred)) return preferred;
  return REGION_CODES.find((c) => !usedCodes.has(c)) || REGION_CODES[0];
}

function sanitizeRoom(room) {
  const onlineSet = new Set(getOnlineUserIds());
  return {
    id: room.id,
    gameType: room.gameType,
    gameMeta: MP_GAME_TYPES[room.gameType],
    title: room.title,
    hostUserId: room.hostUserId,
    hostName: room.hostName,
    status: room.status,
    maxSlots: room.maxSlots,
    matchSeed: room.matchSeed,
    createdAt: room.createdAt,
    startedAt: room.startedAt,
    chat: room.chat.slice(-25),
    slots: room.slots.map((s) => ({
      ...s,
      regionName: REGION_NAME_BY_CODE[s.regionCode] || s.regionCode,
      online: s.userId ? onlineSet.has(Number(s.userId)) : false,
    })),
  };
}

function getRoomUserIds(room) {
  return room.slots.filter((s) => s.kind === 'HUMAN' && s.userId).map((s) => Number(s.userId));
}

function broadcastRoomUpdate(room) {
  sendToUsers(getRoomUserIds(room), 'MP_ROOM_UPDATE', { room: sanitizeRoom(room) });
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

export function createMultiplayerRoom({ user, gameType = 'CONQUEST', maxSlots = 2, title = '' }) {
  pruneStale();
  const meta = MP_GAME_TYPES[gameType];
  if (!meta) throw new AppError(400, 'Loại mini-game không hợp lệ (ARENA / CONQUEST / CHESS).');

  const identity = extractUserIdentity(user);
  const clampedSlots = Math.max(meta.minSlots, Math.min(meta.maxSlots, Number(maxSlots || meta.minSlots)));

  const used = new Set([identity.regionCode]);
  const slots = [
    {
      slotIdx: 0,
      factionId: 'F1',
      sideKey: gameType === 'ARENA' ? 'left' : gameType === 'CHESS' ? 'SOUTH' : 'F1',
      color: FACTION_COLORS[0],
      kind: 'HUMAN',
      regionCode: identity.regionCode,
      userId: identity.userId,
      displayName: identity.displayName,
      cityName: identity.cityName,
      ready: true, // Chủ phòng mặc định sẵn sàng (có thể bấm hủy sẵn sàng nếu muốn)
    },
  ];

  for (let i = 1; i < clampedSlots; i += 1) {
    const reg = pickUnusedRegion(used);
    used.add(reg);
    slots.push({
      slotIdx: i,
      factionId: `F${i + 1}`,
      sideKey: gameType === 'ARENA' ? 'right' : gameType === 'CHESS' ? 'NORTH' : `F${i + 1}`,
      color: FACTION_COLORS[i % FACTION_COLORS.length],
      kind: 'OPEN', // OPEN | AI | HUMAN
      regionCode: reg,
      userId: null,
      displayName: 'Đang chờ Thái Thú...',
      cityName: '',
      ready: false,
    });
  }

  const room = {
    id: makeRoomCode(),
    gameType,
    title: title?.trim() || `${meta.icon} ${meta.name} · ${identity.cityName}`,
    hostUserId: identity.userId,
    hostName: identity.displayName,
    status: 'WAITING', // WAITING | PLAYING | FINISHED
    maxSlots: clampedSlots,
    slots,
    matchSeed: Math.floor(Math.random() * 999999) + 1,
    createdAt: Date.now(),
    updatedAt: Date.now(),
    startedAt: null,
    chat: [
      {
        id: crypto.randomUUID(),
        sender: 'Hệ thống',
        text: `${identity.displayName} (${identity.cityName} · ${REGION_NAME_BY_CODE[identity.regionCode]}) đã lập phòng ${meta.name}!`,
        at: Date.now(),
      },
    ],
  };

  rooms.set(room.id, room);
  return sanitizeRoom(room);
}

export function listOpenRooms() {
  pruneStale();
  return Array.from(rooms.values())
    .filter((r) => r.status !== 'FINISHED')
    .sort((a, b) => b.updatedAt - a.updatedAt)
    .map(sanitizeRoom);
}

export function getRoomById(roomId) {
  const room = rooms.get(String(roomId || '').toUpperCase());
  if (!room) throw new AppError(404, 'Không tìm thấy phòng đấu này hoặc phòng đã đóng.');
  return sanitizeRoom(room);
}

export function joinMultiplayerRoom({ roomId, user, preferredSlotIdx = null }) {
  const room = rooms.get(String(roomId || '').toUpperCase());
  if (!room) throw new AppError(404, 'Phòng đấu không tồn tại hoặc đã kết thúc.');

  const identity = extractUserIdentity(user);
  const existing = room.slots.find((s) => s.kind === 'HUMAN' && Number(s.userId) === identity.userId);
  if (existing) return sanitizeRoom(room);

  if (room.status !== 'WAITING') throw new AppError(400, 'Trận đấu đã khai chiến, không thể vào thêm.');

  let targetSlot = preferredSlotIdx !== null ? room.slots[Number(preferredSlotIdx)] : null;
  if (!targetSlot || targetSlot.kind === 'HUMAN') {
    targetSlot = room.slots.find((s) => s.kind === 'OPEN') || room.slots.find((s) => s.kind === 'AI');
  }
  if (!targetSlot) throw new AppError(400, 'Phòng đã đủ người chơi!');

  const usedByHumans = new Set(room.slots.filter((s) => s.kind === 'HUMAN').map((s) => s.regionCode));
  const assignedRegion = usedByHumans.has(identity.regionCode)
    ? pickUnusedRegion(usedByHumans, targetSlot.regionCode)
    : identity.regionCode;

  // Nếu có slot AI/OPEN nào trùng vùng đất của người mới vào, tự đổi vùng cho slot AI/OPEN đó!
  for (const s of room.slots) {
    if (s.slotIdx !== targetSlot.slotIdx && s.kind !== 'HUMAN' && s.regionCode === assignedRegion) {
      const allUsed = new Set(room.slots.map((x) => x.regionCode));
      allUsed.add(assignedRegion);
      s.regionCode = pickUnusedRegion(allUsed);
    }
  }

  targetSlot.kind = 'HUMAN';
  targetSlot.userId = identity.userId;
  targetSlot.displayName = identity.displayName;
  targetSlot.cityName = identity.cityName;
  targetSlot.regionCode = assignedRegion;
  targetSlot.ready = false;
  room.updatedAt = Date.now();
  room.chat.push({
    id: crypto.randomUUID(),
    sender: 'Hệ thống',
    text: `⚔️ ${identity.displayName} (${identity.cityName} · ${REGION_NAME_BY_CODE[assignedRegion]}) đã gia nhập phòng!`,
    at: Date.now(),
  });

  // Xóa các lời mời chờ của người này cho phòng này
  for (const [invId, inv] of invites.entries()) {
    if (inv.roomId === room.id && Number(inv.toUserId) === identity.userId) invites.delete(invId);
  }

  broadcastRoomUpdate(room);
  return sanitizeRoom(room);
}

export function updateRoomSlots({ roomId, user, slotCount = null, slotUpdates = [] }) {
  const room = rooms.get(String(roomId || '').toUpperCase());
  if (!room) throw new AppError(404, 'Không tìm thấy phòng.');
  if (Number(room.hostUserId) !== Number(user.id)) throw new AppError(403, 'Chỉ Chủ phòng mới được chỉnh số vùng & Bot AI.');
  if (room.status !== 'WAITING') throw new AppError(400, 'Không thể sửa đội hình khi trận đang diễn ra.');

  const meta = MP_GAME_TYPES[room.gameType];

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
        regionCode: reg,
        userId: null,
        displayName: `AI · ${REGION_NAME_BY_CODE[reg]}`,
        cityName: 'Tự trị AI',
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
      if (clash) clash.regionCode = slot.regionCode;
      slot.regionCode = upd.regionCode;
      if (slot.kind === 'AI') slot.displayName = `AI · ${REGION_NAME_BY_CODE[slot.regionCode]}`;
    }
  }

  room.updatedAt = Date.now();
  broadcastRoomUpdate(room);
  return sanitizeRoom(room);
}

export function togglePlayerReady({ roomId, user }) {
  const room = rooms.get(String(roomId || '').toUpperCase());
  if (!room) throw new AppError(404, 'Không tìm thấy phòng.');
  const slot = room.slots.find((s) => s.kind === 'HUMAN' && Number(s.userId) === Number(user.id));
  if (!slot) throw new AppError(403, 'Bạn chưa tham gia phòng này.');

  slot.ready = !slot.ready;
  room.updatedAt = Date.now();
  broadcastRoomUpdate(room);
  return sanitizeRoom(room);
}

export function sendRoomInvite({ roomId, fromUser, toUserId, note = '' }) {
  const room = rooms.get(String(roomId || '').toUpperCase());
  if (!room) throw new AppError(404, 'Không tìm thấy phòng để gửi lời mời.');
  if (room.status !== 'WAITING') throw new AppError(400, 'Phòng đang trong trận, không thể mời thêm.');

  const from = extractUserIdentity(fromUser);
  const targetUid = Number(toUserId);
  if (!targetUid || targetUid === from.userId) throw new AppError(400, 'Không thể tự mời chính mình.');

  // Gỡ lời mời trùng cũ nếu có
  for (const [id, inv] of invites.entries()) {
    if (inv.roomId === room.id && Number(inv.toUserId) === targetUid) invites.delete(id);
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
  const uid = Number(userId);
  return Array.from(invites.values())
    .filter((i) => Number(i.toUserId) === uid)
    .sort((a, b) => b.createdAt - a.createdAt);
}

export function declineInvite({ inviteId, userId }) {
  const inv = invites.get(inviteId);
  if (!inv || Number(inv.toUserId) !== Number(userId)) return { ok: true };
  invites.delete(inviteId);
  sendToUser(inv.fromUserId, 'MP_INVITE_DECLINED', { inviteId, roomId: inv.roomId, byUserId: Number(userId) });
  return { ok: true };
}

export function startMultiplayerMatch({ roomId, user }) {
  const room = rooms.get(String(roomId || '').toUpperCase());
  if (!room) throw new AppError(404, 'Không tìm thấy phòng.');
  if (Number(room.hostUserId) !== Number(user.id)) throw new AppError(403, 'Chỉ Chủ phòng mới có quyền bấm Khai Chiến!');
  if (room.status === 'PLAYING') return sanitizeRoom(room);

  // Tự động biến các ô còn OPEN thành Bot AI để trận đấu đủ đội hình (hoặc báo nếu chưa đủ sẵn sàng)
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

  room.status = 'PLAYING';
  room.startedAt = Date.now();
  room.matchSeed = Math.floor(Math.random() * 999999) + 1;
  room.updatedAt = Date.now();
  room.chat.push({
    id: crypto.randomUUID(),
    sender: 'Hệ thống',
    text: `🥁 TOÀN QUÂN KHAI CHIẾN ONLINE! (${room.slots.length} vùng tham chiến)`,
    at: Date.now(),
  });

  const payload = { room: sanitizeRoom(room) };
  sendToUsers(getRoomUserIds(room), 'MP_MATCH_START', payload);
  return payload.room;
}

export function leaveMultiplayerRoom({ roomId, user }) {
  const room = rooms.get(String(roomId || '').toUpperCase());
  if (!room) return { ok: true };
  const uid = Number(user.id);
  const slot = room.slots.find((s) => s.kind === 'HUMAN' && Number(s.userId) === uid);
  if (!slot) return { ok: true };

  slot.kind = room.status === 'PLAYING' ? 'AI' : 'OPEN';
  slot.userId = null;
  slot.displayName = room.status === 'PLAYING' ? `AI · ${REGION_NAME_BY_CODE[slot.regionCode]}` : 'Đang chờ Thái Thú...';
  slot.cityName = room.status === 'PLAYING' ? 'AI tiếp quản' : '';
  slot.ready = room.status === 'PLAYING';

  const remainingHumans = room.slots.filter((s) => s.kind === 'HUMAN' && s.userId);
  if (remainingHumans.length === 0) {
    rooms.delete(room.id);
    return { ok: true, closed: true };
  }
  if (Number(room.hostUserId) === uid) {
    room.hostUserId = remainingHumans[0].userId;
    room.hostName = remainingHumans[0].displayName;
    remainingHumans[0].ready = true;
  }
  room.updatedAt = Date.now();
  broadcastRoomUpdate(room);
  return { ok: true, room: sanitizeRoom(room) };
}

export async function listGovernorsForInvite(currentUserId, db = prisma) {
  const users = await db.user.findMany({
    where: { isActive: true },
    select: {
      id: true,
      username: true,
      displayName: true,
      systemRole: true,
      lastActiveAt: true,
      assignments: {
        where: { active: true },
        include: { thanh: { select: { id: true, ten: true, chau: true, vungKiemSoat: true } } },
      },
    },
    orderBy: [{ lastActiveAt: 'desc' }, { id: 'asc' }],
    take: 60,
  });

  const onlineSet = new Set(getOnlineUserIds());
  return users
    .filter((u) => Number(u.id) !== Number(currentUserId))
    .map((u) => {
      const id = extractUserIdentity(u);
      return {
        userId: id.userId,
        displayName: id.displayName,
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

      const userIds = getRoomUserIds(room);
      if (!userIds.includes(Number(client.user.userId))) return;
      room.updatedAt = Date.now();

      if (type === 'MP_CHAT') {
        const text = String(payload.text || '').trim().slice(0, 220);
        if (!text) return;
        const entry = { id: crypto.randomUUID(), sender: client.user.displayName, text, at: Date.now() };
        room.chat.push(entry);
        if (room.chat.length > 40) room.chat.shift();
        sendToUsers(userIds, 'MP_CHAT', { roomId: room.id, entry });
        return;
      }

      // Chuyển tiếp gói đồng bộ thời gian thực (siêu nhẹ, <15ms!)
      if (['MP_CHESS_MOVE', 'MP_CONQUEST_CMD', 'MP_CONQUEST_STATE', 'MP_ARENA_INPUT', 'MP_ARENA_STATE', 'MP_MATCH_END'].includes(type)) {
        if (type === 'MP_MATCH_END') room.status = 'WAITING';
        sendToUsers(
          userIds,
          type,
          { ...payload, roomId: room.id, fromUserId: client.user.userId },
          client.user.userId
        );
      }
    },
    onDisconnect(client) {
      const uid = Number(client.user.userId);
      const online = new Set(getOnlineUserIds());
      if (online.has(uid)) return; // Vẫn còn tab khác online
      for (const room of rooms.values()) {
        if (getRoomUserIds(room).includes(uid)) {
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
