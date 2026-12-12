import { Router } from 'express';
import { getOwnTitleEvaluation, getTitles, proclaimOwnEmpire, updateTitleName } from '../controllers/title.controller.js';
import { requireAuth } from '../middlewares/auth.middleware.js';
import { asyncHandler } from '../utils/http.js';

const router = Router();
router.use(requireAuth);
router.get('/evaluation', asyncHandler(getOwnTitleEvaluation));
router.post('/proclaim-emperor', asyncHandler(proclaimOwnEmpire));
router.patch('/:titleId/name', asyncHandler(updateTitleName));
router.get('/', asyncHandler(getTitles));
export default router;
