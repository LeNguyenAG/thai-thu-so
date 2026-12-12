import { Router } from 'express';
import { adminCreateBattle, adminCreateCityAccount, adminDeleteBattle, adminResolveBattle, adminSetCityAI, adminUpdateCity, getAdminConsole } from '../controllers/admin.controller.js';
import { requireAuth, requireSystemRole } from '../middlewares/auth.middleware.js';
import { asyncHandler } from '../utils/http.js';

const router = Router();
router.use(requireAuth, requireSystemRole('ADMIN'));
router.get('/', asyncHandler(getAdminConsole));
router.post('/battles', asyncHandler(adminCreateBattle));
router.post('/battles/:battleId/resolve', asyncHandler(adminResolveBattle));
router.delete('/battles/:battleId', asyncHandler(adminDeleteBattle));
router.patch('/cities/:thanhId', asyncHandler(adminUpdateCity));
router.post('/city-accounts', asyncHandler(adminCreateCityAccount));
router.patch('/cities/:thanhId/ai', asyncHandler(adminSetCityAI));
export default router;
