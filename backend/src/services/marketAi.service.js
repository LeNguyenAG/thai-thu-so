import prisma from '../config/prisma.js';
import { equipmentCoverage, UNIT_LOADOUTS } from './equipment.rules.js';
import { bidMarketAuction, buyFromMarket, ensureWorldMarket, processMarketDue, replenishWorldMarket, sellToMarket } from './market.service.js';
import { marketQuote } from './market.rules.js';
import { mapItemCode, REGION_MAP_CATALOG } from './market.rules.js';
import { useStrategicItem } from './strategicItems.service.js';

function inventory(rows, key = 'loai') { return Object.fromEntries((rows || []).map((row) => [row[key], Number(row.soLuong)])); }
function totalArmy(rows) { return (rows || []).reduce((sum, row) => sum + Number(row.soLuong || 0), 0); }

export async function runAiMarket(ngayTheGioi, db = prisma) {
  await ensureWorldMarket(db); const due = await processMarketDue(db); const replenishment = await replenishWorldMarket(db);
  const [cities, items, auctions] = await Promise.all([
    db.thanh.findMany({ where: { aiTuTri: true }, include: { taiNguyen: true, khoQuanKhi: true, daoQuan: true, congTrinh: true } }),
    db.matHangCho.findMany(), db.dauGiaCho.findMany({ where: { trangThai: 'DANG_DAU_GIA', ketThucAt: { gt: new Date() } }, include: { matHang: true } }),
  ]);
  const itemByCode = new Map(items.map((row) => [row.ma, row])); let bought = 0; let sold = 0; let speculated = 0; let bids = 0;
  for (const city of cities) {
    const resources = inventory(city.taiNguyen); const gear = inventory(city.khoQuanKhi, 'ma'); const troops = totalArmy(city.daoQuan); const reserveSilver = Math.max(5000, Math.floor(city.nganKho * .58));
    const needs = [
      ['LUA_GAO', Math.max(1500, Math.floor(city.danSo * .16 + troops * .8)) - Number(resources.LUA_GAO || 0)],
      ['MUOI', Math.max(180, Math.ceil(troops * .06)) - Number(resources.MUOI || 0)], ['DUOC_LIEU', Math.max(120, Math.ceil(troops * .035)) - Number(resources.DUOC_LIEU || 0)],
      ['SAT', Math.max(300, Math.ceil(troops * .12)) - Number(resources.SAT || 0)], ['GO', Math.max(500, Math.ceil(city.danSo * .04)) - Number(resources.GO || 0)],
    ].filter(([, missing]) => missing > 0).sort((a, b) => b[1] - a[1]);
    for (const army of city.daoQuan.sort((a, b) => b.soLuong - a.soLuong)) {
      const coverage = equipmentCoverage(army.binhChung, army.soLuong, gear); if (coverage.coverage >= 82) continue;
      for (const code of UNIT_LOADOUTS[army.binhChung] || []) needs.push([code, Math.min(300, Math.max(0, army.soLuong - Number(gear[code] || 0)))]);
      break;
    }
    const need = needs.find(([code, missing]) => missing > 0 && itemByCode.get(code)?.soLuong > 0);
    if (need && city.nganKho > reserveSilver) {
      const item = itemByCode.get(need[0]); const maxQty = Math.max(1, Math.min(need[1], item.soLuong, 500)); const affordable = Math.max(0, Math.floor((city.nganKho - reserveSilver) / Math.max(1, marketQuote(item).silverUnit))); const quantity = Math.min(maxQty, affordable);
      if (quantity > 0) try { await buyFromMarket({ cityId: city.id, itemCode: item.ma, quantity, automatic: true }, db); bought += quantity; continue; } catch { /* Giá hoặc tồn kho vừa đổi. */ }
    }
    const surplus = city.taiNguyen.map((row) => ({ code: row.loai, amount: row.soLuong, floor: row.loai === 'LUA_GAO' ? Math.max(4000, city.danSo * .3) : ['SAT', 'GO', 'DA'].includes(row.loai) ? 1800 : 700 })).filter((row) => row.amount > row.floor * 1.7).sort((a, b) => b.amount / b.floor - a.amount / a.floor)[0];
    if (surplus) try { const quantity = Math.min(1000, Math.floor((surplus.amount - surplus.floor) * .3)); await sellToMarket({ cityId: city.id, itemCode: surplus.code, quantity, automatic: true }, db); sold += quantity; continue; } catch { /* Kho có thể vừa bị tác vụ khác dùng. */ }
    if (['THUONG_GIA', 'THAM_VONG', 'THUC_DUNG'].includes(city.phongCachAI) && city.nganKho > reserveSilver * 1.5) {
      const bargain = items.filter((item) => item.soLuong > item.tonKhoMucTieu * 1.25 && item.giaHienTaiBac <= item.giaTruocBac && !item.chiCho).sort((a, b) => a.giaHienTaiBac - b.giaHienTaiBac)[0];
      if (bargain) { const quantity = Math.min(200, Math.max(20, Math.floor((city.nganKho - reserveSilver) / Math.max(1, bargain.giaHienTaiBac) * .05))); try { await buyFromMarket({ cityId: city.id, itemCode: bargain.ma, quantity, automatic: true }, db); speculated += quantity; } catch { /* Bỏ cơ hội đã đổi giá. */ } }
    }
    const auction = auctions.find((row) => row.thanhBanId !== city.id && row.thanhDanDauId !== city.id && ['VANG', 'DO', 'DEN', 'LAP_LANH'].includes(row.matHang.phamCap));
    if (auction) { const field = auction.donViTien === 'VANG' ? 'vang' : 'nganKho'; const next = auction.giaHienTai + auction.buocGia; if (Number(city[field]) > next * 3 && Math.random() < .18) try { await bidMarketAuction({ cityId: city.id, auctionId: auction.id, amount: next }, db); bids += 1; } catch { /* Phiên vừa có giá mới. */ } }
  }
  let strategicBuys = 0; let reroutes = 0; const foreignMaps = await db.khoQuanKhi.findMany({ where: { khuVuc: { not: null }, soLuong: { gt: 0 } }, select: { thanhId: true, khuVuc: true } });
  for (const city of cities) {
    const ownRegion = city.vungKiemSoat || city.chau; const threat = foreignMaps.some((row) => row.khuVuc === ownRegion && row.thanhId !== city.id); const counterCodes = ['LENH_TAI_LAP_QUAN_LO', 'BIA_DA_NGHI_BINH', 'MAT_LENH_PHONG_DICH_TRAM', 'HOA_HIEU_DOI_BEN']; const ownedCounter = city.khoQuanKhi.find((row) => counterCodes.includes(row.ma) && row.soLuong > 0);
    if (threat && ownedCounter && Math.random() < .38) { try { await useStrategicItem({ cityId: city.id, itemCode: ownedCounter.ma }, db); reroutes += 1; continue; } catch { /* Tuyến vừa được thay đổi bởi tác vụ khác. */ } }
    if (threat && !ownedCounter && city.nganKho > 55_000) { const counter = itemByCode.get(counterCodes[Math.floor(Math.random() * counterCodes.length)]); if (counter?.soLuong) try { await buyFromMarket({ cityId: city.id, itemCode: counter.ma, quantity: 1, automatic: true }, db); strategicBuys += 1; continue; } catch { /* Giá hoặc tiền vừa thay đổi. */ } }
    if (['THAM_VONG', 'CHIEN_LUOC', 'DOC_DOAN'].includes(city.phongCachAI) && city.nganKho > 70_000 && Math.random() < .22) { const regions = Object.keys(REGION_MAP_CATALOG).filter((region) => region !== ownRegion); const region = regions[Math.floor(Math.random() * regions.length)]; const code = mapItemCode(region); const mapItem = itemByCode.get(code); if (mapItem?.soLuong) try { await buyFromMarket({ cityId: city.id, itemCode: code, quantity: 1, automatic: true }, db); strategicBuys += 1; } catch { /* Thành đã có địa đồ hoặc lệnh đang giao. */ } }
  }
  if (bought + sold + speculated + bids + strategicBuys + reroutes > 0) await db.eventLog.create({ data: { loai: 'AI_CHO_THE_GIOI', tieuDe: 'Chợ thế giới tiếp tục vận hành', noiDung: `AI đã mua ${bought.toLocaleString('vi-VN')} nhu yếu phẩm/quân khí, bán ${sold.toLocaleString('vi-VN')} hàng dư, đầu cơ ${speculated.toLocaleString('vi-VN')} hàng giá thấp, mua ${strategicBuys} vật phẩm chiến lược, tái lập ${reroutes} mạng quan lộ và trả giá ${bids} phiên đấu giá.`, mucDo: 'info', visibility: 'PUBLIC', ngayTheGioi, metadata: { bought, sold, speculated, bids, strategicBuys, reroutes } } });
  return { ...due, replenishment, bought, sold, speculated, bids, strategicBuys, reroutes };
}
