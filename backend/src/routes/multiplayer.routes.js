import { Router } from 'express';
import {
  deleteRoom,
  getGovernors,
  getInvites,
  getMyActiveRoom,
  getRoomDetail,
  getRooms,
  getSeason,
  patchSeason,
  postCreateRoom,
  postDeclineInvite,
  postJoinRoom,
  postLeaveRoom,
  postNextSeason,
  postResetSeason,
  postRoomSnapshot,
  postSeasonBattle,
  postSendInvite,
  postSpectateRoom,
  postStartRoom,
  postToggleReady,
  postUpdateSlots,
} from '../controllers/multiplayer.controller.js';
import { requireAuth } from '../middlewares/auth.middleware.js';
import { asyncHandler } from '../utils/http.js';

const router = Router();
router.use(requireAuth);

router.get('/season', asyncHandler(getSeason));
router.post('/season/battle', asyncHandler(postSeasonBattle));
router.post('/season/next', asyncHandler(postNextSeason));
router.post('/season/reset', asyncHandler(postResetSeason));
router.patch('/season', asyncHandler(patchSeason));

router.get('/governors', asyncHandler(getGovernors));
router.get('/rooms', asyncHandler(getRooms));
router.get('/my-active-room', asyncHandler(getMyActiveRoom));
router.get('/invites', asyncHandler(getInvites));
router.post('/rooms', asyncHandler(postCreateRoom));
router.get('/rooms/:roomId', asyncHandler(getRoomDetail));
router.delete('/rooms/:roomId', asyncHandler(deleteRoom));
router.post('/rooms/:roomId/join', asyncHandler(postJoinRoom));
router.post('/rooms/:roomId/spectate', asyncHandler(postSpectateRoom));
router.post('/rooms/:roomId/slots', asyncHandler(postUpdateSlots));
router.post('/rooms/:roomId/invite', asyncHandler(postSendInvite));
router.post('/rooms/:roomId/ready', asyncHandler(postToggleReady));
router.post('/rooms/:roomId/start', asyncHandler(postStartRoom));
router.post('/rooms/:roomId/snapshot', asyncHandler(postRoomSnapshot));
router.post('/rooms/:roomId/leave', asyncHandler(postLeaveRoom));
router.post('/invites/:inviteId/decline', asyncHandler(postDeclineInvite));

export default router;
