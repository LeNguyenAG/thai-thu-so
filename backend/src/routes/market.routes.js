import { Router } from 'express';
import { bidAuction, buyMarket, createAuction, getMarket, quoteMarket, sellMarket, useMarketItem } from '../controllers/market.controller.js';
import { requireAuth } from '../middlewares/auth.middleware.js';
import { asyncHandler } from '../utils/http.js';

const router = Router(); router.use(requireAuth);
router.get('/', asyncHandler(getMarket));
router.post('/quote', asyncHandler(quoteMarket));
router.post('/:thanhId/buy', asyncHandler(buyMarket));
router.post('/:thanhId/sell', asyncHandler(sellMarket));
router.post('/:thanhId/use', asyncHandler(useMarketItem));
router.post('/:thanhId/auctions', asyncHandler(createAuction));
router.post('/auctions/:auctionId/bid', asyncHandler(bidAuction));
export default router;
