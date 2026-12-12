import { Router } from 'express';
import { bootstrapArena, saveArenaMatchLog, simulateParallelArena } from '../controllers/arena.controller.js';
import { requireAuth } from '../middlewares/auth.middleware.js';
import { asyncHandler } from '../utils/http.js';

const router = Router();
router.use(requireAuth);
router.get('/bootstrap', asyncHandler(bootstrapArena));
router.post('/simulate-parallel', asyncHandler(simulateParallelArena));
router.post('/record', asyncHandler(saveArenaMatchLog));
export default router;
