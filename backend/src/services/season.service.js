import prisma from '../config/prisma.js';
import { broadcastAllOnline } from '../realtime/wsServer.js';
import {
  applySeasonBattleResult,
  computeSeasonEmpires,
  createFreshSeason,
  patchSeasonState,
  resetSeasonState,
  startNextSeasonState,
} from './season.rules.js';

const SEASON_EVENT_TYPE = 'MINI_SEASON_STATE';
let cachedSeason = null;
let cachedRowId = null;

async function ensureSeasonLoaded(db = prisma) {
  if (cachedSeason) return cachedSeason;
  try {
    const existing = await db.eventLog.findFirst({
      where: { loai: SEASON_EVENT_TYPE },
      orderBy: { id: 'desc' },
    });
    if (existing?.metadata && typeof existing.metadata === 'object' && existing.metadata.territories) {
      cachedSeason = existing.metadata;
      cachedRowId = existing.id;
      return cachedSeason;
    }
  } catch {
    // Fallback in-memory nếu DB đang khởi động
  }

  cachedSeason = createFreshSeason(1);
  await persistSeason(cachedSeason, db);
  return cachedSeason;
}

async function persistSeason(season, db = prisma) {
  cachedSeason = season;
  try {
    const payload = {
      tieuDe: `Bản đồ Mùa ${season.seasonNumber} (${season.status === 'UNIFIED' ? 'Đã Thống Nhất' : 'Đang Tranh Hùng'})`,
      noiDung: season.champion
        ? `Vô địch Mùa ${season.seasonNumber}: ${season.champion.empireName} (${season.battles?.length || 0} trận).`
        : `Mùa ${season.seasonNumber} đang diễn ra với ${season.battles?.length || 0} trận giao tranh.`,
      metadata: season,
    };

    if (cachedRowId) {
      await db.eventLog.update({
        where: { id: cachedRowId },
        data: payload,
      });
    } else {
      const created = await db.eventLog.create({
        data: {
          thanhId: null,
          loai: SEASON_EVENT_TYPE,
          mucDo: 'info',
          visibility: 'PUBLIC',
          ngayTheGioi: 1,
          ...payload,
        },
      });
      cachedRowId = created.id;
    }
  } catch (err) {
    console.warn('[SeasonService] Không ghi được EventLog season:', err?.message || err);
  }
}

export async function getSeasonSnapshot(db = prisma) {
  const season = await ensureSeasonLoaded(db);
  return {
    season,
    empires: computeSeasonEmpires(season),
  };
}

export async function recordSeasonBattle(payload, db = prisma) {
  const current = await ensureSeasonLoaded(db);
  const { season, changedRegions, unifiedNow, empires } = applySeasonBattleResult(current, payload);
  await persistSeason(season, db);

  const snapshot = { season, empires, changedRegions, unifiedNow };
  broadcastAllOnline('MP_SEASON_UPDATE', snapshot);
  return snapshot;
}

export async function resetCurrentSeason(user, options = {}, db = prisma) {
  const current = await ensureSeasonLoaded(db);
  const next = resetSeasonState(current, options);
  await persistSeason(next, db);

  const snapshot = {
    season: next,
    empires: computeSeasonEmpires(next),
    resetBy: user?.displayName || 'Quản Trị',
  };
  broadcastAllOnline('MP_SEASON_UPDATE', snapshot);
  return snapshot;
}

export async function editCurrentSeason(user, patch = {}, db = prisma) {
  const current = await ensureSeasonLoaded(db);
  const { season, empires } = patchSeasonState(current, patch);
  await persistSeason(season, db);

  const snapshot = {
    season,
    empires,
    editedBy: user?.displayName || 'Quản Trị',
  };
  broadcastAllOnline('MP_SEASON_UPDATE', snapshot);
  return snapshot;
}

export async function advanceToNextSeason(user, db = prisma) {
  const current = await ensureSeasonLoaded(db);
  const next = startNextSeasonState(current);
  await persistSeason(next, db);

  const snapshot = {
    season: next,
    empires: computeSeasonEmpires(next),
    startedBy: user?.displayName || 'Hệ thống',
  };
  broadcastAllOnline('MP_SEASON_UPDATE', snapshot);
  return snapshot;
}

export function __resetSeasonCacheForTests() {
  cachedSeason = null;
  cachedRowId = null;
}
