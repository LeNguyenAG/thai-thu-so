import { Router } from 'express';
import { getHouseholds, getPopulation, patchOccupationPolicy, patchPopulationPolicy, recruitFromHousehold } from '../controllers/population.controller.js';
import { requireAuth } from '../middlewares/auth.middleware.js';
import { asyncHandler } from '../utils/http.js';

const router = Router();
router.use(requireAuth);
router.get('/', asyncHandler(getPopulation));
router.get('/households', asyncHandler(getHouseholds));
router.patch('/:thanhId/policy', asyncHandler(patchPopulationPolicy));
router.patch('/:thanhId/occupation-policy', asyncHandler(patchOccupationPolicy));
router.post('/:thanhId/household-recruit', asyncHandler(recruitFromHousehold));
export default router;
