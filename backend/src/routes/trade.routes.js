import { Router } from 'express';
import { getTrade, proposeTrade, respondTrade, royalAction, sendAid, setSpecialization } from '../controllers/trade.controller.js';
import { requireAuth, requireSystemRole } from '../middlewares/auth.middleware.js';
import { asyncHandler } from '../utils/http.js';

const router = Router();
router.get('/', requireAuth, asyncHandler(getTrade));
router.post('/:thanhId/proposals', requireAuth, asyncHandler(proposeTrade));
router.post('/:thanhId/aid', requireAuth, asyncHandler(sendAid));
router.post('/proposals/:tradeId/respond', requireAuth, asyncHandler(respondTrade));
router.patch('/:thanhId/specialization', requireAuth, asyncHandler(setSpecialization));
router.post('/royal/action', requireAuth, requireSystemRole('KING'), asyncHandler(royalAction));
export default router;
