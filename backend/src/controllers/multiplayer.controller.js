import { z } from 'zod';
import {
  createMultiplayerRoom,
  declineInvite,
  getRoomById,
  joinMultiplayerRoom,
  leaveMultiplayerRoom,
  listGovernorsForInvite,
  listInvitesForUser,
  listOpenRooms,
  sendRoomInvite,
  startMultiplayerMatch,
  togglePlayerReady,
  updateRoomSlots,
} from '../services/multiplayer.service.js';
import { AppError } from '../utils/http.js';

export async function getGovernors(req, res) {
  const governors = await listGovernorsForInvite(req.user.id);
  res.json({ governors });
}

export async function getRooms(req, res) {
  res.json({ rooms: listOpenRooms() });
}

export async function getInvites(req, res) {
  res.json({ invites: listInvitesForUser(req.user.id) });
}

const createSchema = z.object({
  gameType: z.enum(['ARENA', 'CONQUEST', 'CHESS']).default('CONQUEST'),
  maxSlots: z.coerce.number().int().min(2).max(6).default(2),
  title: z.string().trim().max(120).optional(),
});

export async function postCreateRoom(req, res) {
  const parsed = createSchema.safeParse(req.body || {});
  if (!parsed.success) throw new AppError(400, 'Thông tin tạo phòng không hợp lệ.');
  const room = createMultiplayerRoom({ user: req.user, ...parsed.data });
  res.status(201).json({ room });
}

export async function getRoomDetail(req, res) {
  const room = getRoomById(req.params.roomId);
  res.json({ room });
}

export async function postJoinRoom(req, res) {
  const preferredSlotIdx = req.body?.slotIdx !== undefined ? Number(req.body.slotIdx) : null;
  const room = joinMultiplayerRoom({ roomId: req.params.roomId, user: req.user, preferredSlotIdx });
  res.json({ room });
}

const slotsSchema = z.object({
  slotCount: z.coerce.number().int().min(2).max(6).nullable().optional(),
  slotUpdates: z.array(z.object({
    slotIdx: z.coerce.number().int().min(0).max(5),
    kind: z.enum(['AI', 'OPEN']).optional(),
    regionCode: z.string().min(2).max(40).optional(),
  })).optional(),
});

export async function postUpdateSlots(req, res) {
  const parsed = slotsSchema.safeParse(req.body || {});
  if (!parsed.success) throw new AppError(400, 'Cấu hình vùng/Bot AI không hợp lệ.');
  const room = updateRoomSlots({
    roomId: req.params.roomId,
    user: req.user,
    slotCount: parsed.data.slotCount ?? null,
    slotUpdates: parsed.data.slotUpdates || [],
  });
  res.json({ room });
}

const inviteSchema = z.object({
  toUserId: z.coerce.number().int().positive(),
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
  const room = startMultiplayerMatch({ roomId: req.params.roomId, user: req.user });
  res.json({ room });
}

export async function postLeaveRoom(req, res) {
  const result = leaveMultiplayerRoom({ roomId: req.params.roomId, user: req.user });
  res.json(result);
}

export async function postDeclineInvite(req, res) {
  const result = declineInvite({ inviteId: req.params.inviteId, userId: req.user.id });
  res.json(result);
}
