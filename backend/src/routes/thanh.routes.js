import { Router } from 'express';
import { createThanhByKing, getMyThanh, getThanhById, listMapThanh, updateMapColorsByKing, updateThanhByKing, updateThueSuat } from '../controllers/thanh.controller.js';
import { requireAuth, requireSystemRole } from '../middlewares/auth.middleware.js';
import { asyncHandler } from '../utils/http.js';

const router = Router();
router.get('/map', requireAuth, asyncHandler(listMapThanh));
router.get('/me', requireAuth, asyncHandler(getMyThanh));
router.patch('/map/colors', requireAuth, requireSystemRole('KING'), asyncHandler(updateMapColorsByKing));
router.post('/', requireAuth, requireSystemRole('KING'), asyncHandler(createThanhByKing));
router.patch('/:id/admin', requireAuth, requireSystemRole('KING'), asyncHandler(updateThanhByKing));
router.get('/:id', requireAuth, asyncHandler(getThanhById));
router.patch('/:id/thue-suat', requireAuth, asyncHandler(updateThueSuat));
export default router;
