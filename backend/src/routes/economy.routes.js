import { Router } from 'express';
import { collectAnnualTaxes, exchangeCurrency, getEconomy, getRoyalTreasury, patchRoyalTaxPolicy, removeRoyalTreasuryHistories, removeRoyalTreasuryHistory, upgradeBuilding } from '../controllers/economy.controller.js';
import { requireAuth, requireSystemRole } from '../middlewares/auth.middleware.js';
import { asyncHandler } from '../utils/http.js';

const router = Router();
router.get('/', requireAuth, asyncHandler(getEconomy));
router.post('/:thanhId/buildings/upgrade', requireAuth, asyncHandler(upgradeBuilding));
router.post('/:thanhId/currency/exchange', requireAuth, asyncHandler(exchangeCurrency));
router.post('/taxes/:year/collect', requireAuth, requireSystemRole('KING', 'ADMIN'), asyncHandler(collectAnnualTaxes));
router.get('/royal-treasury', requireAuth, requireSystemRole('KING'), asyncHandler(getRoyalTreasury));
router.patch('/royal-tax-policy', requireAuth, requireSystemRole('KING'), asyncHandler(patchRoyalTaxPolicy));
router.post('/royal-treasury/history/delete-many', requireAuth, requireSystemRole('KING'), asyncHandler(removeRoyalTreasuryHistories));
router.delete('/royal-treasury/history/:historyId', requireAuth, requireSystemRole('KING'), asyncHandler(removeRoyalTreasuryHistory));
export default router;
