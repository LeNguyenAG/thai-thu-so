import { z } from 'zod';
import {
  createMultiplayerRoom,
  declineInvite,
  deleteMultiplayerRoom,
  findActiveRoomForUser,
  getRoomById,
  getRoomSnapshot,
  joinMultiplayerRoom,
  leaveMultiplayerRoom,
  listGovernorsForInvite,
  listInvitesForUser,
  listOpenRooms,
  saveRoomSnapshotHttp,
  sendRoomInvite,
  spectateMultiplayerRoom,
  startMultiplayerMatch,
  togglePlayerReady,
  updateRoomSlots,
} from '../services/multiplayer.service.js';
import {
  advanceToNextSeason,
  editCurrentSeason,
  getSeasonSnapshot,
  recordSeasonBattle,
  resetCurrentSeason,
} from '../services/season.service.js';
import { validateSeasonMatchup } from '../services/season.rules.js';
import { AppError } from '../utils/http.js';

export async function getGovernors(req, res) {
  const governors = await listGovernorsForInvite(req.user.id);
  res.json({ governors });
}

export async function getRooms(req, res) {
  res.json({
    rooms: listOpenRooms(),
    myActive: findActiveRoomForUser(req.user.id),
  });
}

export async function getMyActiveRoom(req, res) {
  const active = findActiveRoomForUser(req.user.id);
  res.json(active || { room: null, spectator: false, lastSnapshot: null });
}

export async function getInvites(req, res) {
  res.json({ invites: listInvitesForUser(req.user.id) });
}

export async function getSeason(req, res) {
  const snapshot = await getSeasonSnapshot();
  res.json(snapshot);
}

const seasonBattleSchema = z.object({
  gameType: z.enum(['ARENA', 'CONQUEST', 'CHESS']).default('CONQUEST'),
  mode: z.enum(['ONLINE', 'LOCAL']).default('LOCAL'),
  outcome: z.enum(['FULL_CONQUEST', 'PARTIAL_CONQUEST', 'SURRENDER', 'DRAW']).default('FULL_CONQUEST'),
  winnerEmpireCode: z.string().nullable().optional(),
  summary: z.string().max(400).optional(),
  regionCityBreakdown: z.record(z.string(), z.record(z.string(), z.coerce.number().min(0))).optional(),
  regionCityOwners: z.record(z.string(), z.record(z.string(), z.string().min(2).max(40))).optional(),
  participants: z.array(z.object({
    regionCode: z.string().min(2).max(40),
    empireCode: z.string().min(2).max(40).optional(),
    displayName: z.string().max(120).optional(),
    teamId: z.string().max(24).optional(),
    isAi: z.boolean().optional(),
    won: z.boolean().optional(),
    surrendered: z.boolean().optional(),
    citiesHeld: z.coerce.number().min(0).optional(),
  })).min(2).max(6),
});

export async function postSeasonBattle(req, res) {
  const parsed = seasonBattleSchema.safeParse(req.body || {});
  if (!parsed.success) throw new AppError(400, 'Dữ liệu kết quả trận chiến Mùa Giải không hợp lệ.');
  const snapshot = await recordSeasonBattle(parsed.data);
  res.status(201).json(snapshot);
}

export async function postNextSeason(req, res) {
  const current = await getSeasonSnapshot();
  const isUnified = current.season?.status === 'UNIFIED';
  const isAdminOrKing = ['ADMIN', 'KING'].includes(req.user?.systemRole);
  if (!isUnified && !isAdminOrKing) {
    throw new AppError(403, 'Chỉ khi đã Thống Nhất Thiên Hạ (hoặc Admin / Vua) mới có thể mở Mùa mới sớm!');
  }
  const snapshot = await advanceToNextSeason(req.user);
  res.json(snapshot);
}

const resetSeasonSchema = z.object({
  seasonNumber: z.coerce.number().int().min(1).max(999).optional(),
  seasonName: z.string().trim().max(80).optional(),
  clearHallOfFame: z.boolean().optional(),
});

export async function postResetSeason(req, res) {
  if (!['ADMIN', 'KING'].includes(req.user?.systemRole)) {
    throw new AppError(403, 'Chỉ Admin hoặc Thiên Tử (Vua) mới có quyền Reset Mùa Giải!');
  }
  const parsed = resetSeasonSchema.safeParse(req.body || {});
  if (!parsed.success) throw new AppError(400, 'Thông số đặt lại mùa không hợp lệ.');
  const snapshot = await resetCurrentSeason(req.user, parsed.data);
  res.json(snapshot);
}

const editSeasonSchema = z.object({
  seasonNumber: z.coerce.number().int().min(1).max(999).optional(),
  seasonName: z.string().trim().max(80).optional(),
  clearBattles: z.boolean().optional(),
  deleteBattleId: z.string().max(80).optional(),
  clearHallOfFame: z.boolean().optional(),
  deleteHallOfFameIndex: z.coerce.number().int().min(0).max(50).optional(),
  regionOwnerUpdates: z.array(z.object({
    regionCode: z.string().min(2).max(40),
    ownerEmpireCode: z.string().min(2).max(40),
  })).max(22).optional(),
});

export async function patchSeason(req, res) {
  if (!['ADMIN', 'KING'].includes(req.user?.systemRole)) {
    throw new AppError(403, 'Chỉ Admin hoặc Thiên Tử (Vua) mới có quyền chỉnh sửa / xóa dữ liệu Mùa Giải!');
  }
  const parsed = editSeasonSchema.safeParse(req.body || {});
  if (!parsed.success) throw new AppError(400, 'Dữ liệu chỉnh sửa Mùa Giải không hợp lệ.');
  const snapshot = await editCurrentSeason(req.user, parsed.data);
  res.json(snapshot);
}

const createSchema = z.object({
  gameType: z.enum(['ARENA', 'CONQUEST', 'CHESS']).default('CONQUEST'),
  maxSlots: z.coerce.number().int().min(2).max(6).default(2),
  teamMode: z.enum(['FFA', 'ALLIANCE_2', 'ALLIANCE_3']).default('FFA'),
  regionCode: z.string().min(2).max(40).nullable().optional(),
  opponentRegions: z.array(z.string().min(2).max(40)).max(5).optional(),
  fillAiOnCreate: z.boolean().optional(),
  title: z.string().trim().max(120).optional(),
});

export async function postCreateRoom(req, res) {
  const parsed = createSchema.safeParse(req.body || {});
  if (!parsed.success) throw new AppError(400, 'Thông tin tạo phòng không hợp lệ.');
  if (parsed.data.regionCode && parsed.data.opponentRegions?.length) {
    const snap = await getSeasonSnapshot();
    const check = validateSeasonMatchup(snap.season, [parsed.data.regionCode, ...parsed.data.opponentRegions.slice(0, Math.max(1, (parsed.data.maxSlots || 2) - 1))]);
    if (!check.ok) throw new AppError(400, check.reason);
  }
  const room = createMultiplayerRoom({ user: req.user, ...parsed.data });
  res.status(201).json({ room });
}

export async function getRoomDetail(req, res) {
  const room = getRoomById(req.params.roomId);
  res.json({ room, lastSnapshot: getRoomSnapshot(req.params.roomId) });
}

export async function postJoinRoom(req, res) {
  const preferredSlotIdx = req.body?.slotIdx !== undefined ? Number(req.body.slotIdx) : null;
  const room = joinMultiplayerRoom({ roomId: req.params.roomId, user: req.user, preferredSlotIdx });
  res.json({ room, lastSnapshot: getRoomSnapshot(req.params.roomId) });
}

export async function postSpectateRoom(req, res) {
  const result = spectateMultiplayerRoom({ roomId: req.params.roomId, user: req.user });
  res.json(result);
}

export async function deleteRoom(req, res) {
  const result = deleteMultiplayerRoom({ roomId: req.params.roomId, user: req.user });
  res.json(result);
}

const slotsSchema = z.object({
  slotCount: z.coerce.number().int().min(2).max(6).nullable().optional(),
  teamMode: z.enum(['FFA', 'ALLIANCE_2', 'ALLIANCE_3']).nullable().optional(),
  fillAi: z.boolean().optional(),
  slotUpdates: z.array(z.object({
    slotIdx: z.coerce.number().int().min(0).max(5),
    kind: z.enum(['AI', 'OPEN']).optional(),
    regionCode: z.string().min(2).max(40).optional(),
    teamId: z.enum(['FFA', 'TEAM_1', 'TEAM_2', 'TEAM_3']).optional(),
  })).optional(),
});

export async function postUpdateSlots(req, res) {
  const parsed = slotsSchema.safeParse(req.body || {});
  if (!parsed.success) throw new AppError(400, 'Cấu hình vùng / Tổ đội / Bot AI không hợp lệ.');
  const room = updateRoomSlots({
    roomId: req.params.roomId,
    user: req.user,
    slotCount: parsed.data.slotCount ?? null,
    teamMode: parsed.data.teamMode ?? null,
    fillAi: Boolean(parsed.data.fillAi),
    slotUpdates: parsed.data.slotUpdates || [],
  });
  res.json({ room });
}

const inviteSchema = z.object({
  toUserId: z.union([z.string().min(1), z.number().int().positive()]).transform((v) => String(v)),
  note: z.string().trim().max(200).optional(),
});

export async function postSendInvite(req, res) {
  const parsed = inviteSchema.safeParse(req.body || {});
  if (!parsed.success) throw new AppError(400, 'Người nhận lời mời không hợp lệ.');
  const invite = sendRoomInvite({ roomId: req.params.roomId, fromUser: req.user, ...parsed.data });
  res.status(201).json({ invite, message: 'Đã gửi lời mời đến Thông báo Thái Thú của đối thủ!' });
}

export async function postToggleReady(req, res) {
  const room = togglePlayerReady({ roomId: req.params.roomId, user: req.user });
  res.json({ room });
}

export async function postStartRoom(req, res) {
  const existing = getRoomById(req.params.roomId);
  const slotRegions = (existing?.slots || []).map((s) => s.regionCode).filter(Boolean);
  if (slotRegions.length >= 2) {
    const snap = await getSeasonSnapshot();
    const check = validateSeasonMatchup(snap.season, slotRegions);
    if (!check.ok) throw new AppError(400, check.reason);
  }
  const room = startMultiplayerMatch({ roomId: req.params.roomId, user: req.user });
  res.json({ room });
}

export async function postLeaveRoom(req, res) {
  const result = leaveMultiplayerRoom({ roomId: req.params.roomId, user: req.user });
  res.json(result);
}

export async function postRoomSnapshot(req, res) {
  const { kind, snapshot } = req.body || {};
  if (!['CONQUEST', 'ARENA', 'CHESS'].includes(kind) || !snapshot || typeof snapshot !== 'object') {
    throw new AppError(400, 'Snapshot trận đấu không hợp lệ.');
  }
  const result = saveRoomSnapshotHttp({
    roomId: req.params.roomId,
    user: req.user,
    kind,
    data: snapshot,
  });
  res.json(result);
}

export async function postDeclineInvite(req, res) {
  const result = declineInvite({ inviteId: req.params.inviteId, userId: req.user.id });
  res.json(result);
}
