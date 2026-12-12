import { Router } from 'express';
import { danhSachTauChuong, guiTauChuong } from '../controllers/tauChuong.controller.js';
import { requireAuth } from '../middlewares/auth.middleware.js';
import { asyncHandler } from '../utils/http.js';

const router = Router();
router.use(requireAuth);
router.get('/', asyncHandler(danhSachTauChuong));
router.post('/', asyncHandler(guiTauChuong));
export default router;
