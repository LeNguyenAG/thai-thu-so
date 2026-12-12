import { Router } from 'express';
import { login, me, register, setCityAiControl } from '../controllers/auth.controller.js';
import { requireAuth } from '../middlewares/auth.middleware.js';
import { asyncHandler } from '../utils/http.js';

const router = Router();
router.post('/register', asyncHandler(register));
router.post('/login', asyncHandler(login));
router.get('/me', requireAuth, asyncHandler(me));
router.patch('/city-ai', requireAuth, asyncHandler(setCityAiControl));
export default router;
