import api, { isNetworkError } from './api';
import { offlineStore } from '../utils/offlineStore';
import {
  applyChangeBowlerOffline,
  applyEndInningsOffline,
  applyRecordBallOffline,
  applySetBattersOffline,
  applyStartInningsOffline,
  applySwapStrikeOffline,
  applyUndoBallOffline,
} from '../utils/offlineScoringEngine';

async function cachedGet(cacheKey, requestFn) {
  try {
    const { data } = await requestFn();
    await offlineStore.setCache(cacheKey, data);
    return data;
  } catch (err) {
    if (isNetworkError(err)) {
      const cached = await offlineStore.getCache(cacheKey);
      if (cached !== null) return cached;
    }
    throw err;
  }
}

async function runOfflineScoreMutation({ matchId, method, url, payload, label, applyFn }) {
  try {
    const { data } = await api.request({ method, url, data: payload });
    await offlineStore.setCache(`scores:state:${matchId}`, data);
    return data;
  } catch (err) {
    if (!isNetworkError(err)) throw err;

    const cached = await offlineStore.getCache(`scores:state:${matchId}`);
    if (!cached) {
      throw new Error('Offline mode: open this match once while online to cache squads first.');
    }

    const updated = applyFn(cached, payload);
    await offlineStore.setCache(`scores:state:${matchId}`, updated);

    // Keep cached match list status synced locally
    const listCache = await offlineStore.getCache('matches:list:{}');
    if (listCache?.matches && updated?.match) {
      await offlineStore.setCache('matches:list:{}', {
        ...listCache,
        matches: listCache.matches.map((m) =>
          Number(m.id) === Number(matchId) ? { ...m, ...updated.match } : m
        ),
      });
    }

    await offlineStore.enqueueAction({
      type: label,
      matchId: Number(matchId),
      method,
      url,
      payload,
      label,
    });

    return { ...updated, _offlineQueued: true };
  }
}

async function downloadFile(url, filename) {
  const response = await api.get(url, { responseType: 'blob' });
  const blobUrl = window.URL.createObjectURL(new Blob([response.data]));
  const link = document.createElement('a');
  link.href = blobUrl;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(blobUrl);
}

export const scoreService = {
  async getMatchState(matchId) {
    return cachedGet(`scores:state:${matchId}`, () => api.get(`/scores/${matchId}`));
  },
  async startInnings(matchId, payload) {
    return runOfflineScoreMutation({
      matchId,
      method: 'post',
      url: `/scores/${matchId}/start-innings`,
      payload,
      label: `Start Innings (Match #${matchId})`,
      applyFn: applyStartInningsOffline,
    });
  },
  async recordBall(matchId, payload) {
    return runOfflineScoreMutation({
      matchId,
      method: 'post',
      url: `/scores/${matchId}/ball`,
      payload,
      label: `Ball (${payload.isWicket ? 'Wicket' : payload.extraType !== 'none' ? payload.extraType : `${payload.runsOffBat} runs`})`,
      applyFn: applyRecordBallOffline,
    });
  },
  async undoBall(matchId) {
    return runOfflineScoreMutation({
      matchId,
      method: 'post',
      url: `/scores/${matchId}/undo`,
      payload: {},
      label: `Undo Last Ball (Match #${matchId})`,
      applyFn: applyUndoBallOffline,
    });
  },
  async changeBowler(matchId, bowlerId) {
    return runOfflineScoreMutation({
      matchId,
      method: 'put',
      url: `/scores/${matchId}/bowler`,
      payload: { bowlerId },
      label: `Change Bowler (Match #${matchId})`,
      applyFn: (state, body) => applyChangeBowlerOffline(state, body.bowlerId),
    });
  },
  async setBatters(matchId, payload) {
    return runOfflineScoreMutation({
      matchId,
      method: 'put',
      url: `/scores/${matchId}/batters`,
      payload,
      label: `Assign Batter (Match #${matchId})`,
      applyFn: applySetBattersOffline,
    });
  },
  async swapStrike(matchId) {
    return runOfflineScoreMutation({
      matchId,
      method: 'post',
      url: `/scores/${matchId}/swap-strike`,
      payload: {},
      label: `Swap Strike (Match #${matchId})`,
      applyFn: applySwapStrikeOffline,
    });
  },
  async endInnings(matchId) {
    return runOfflineScoreMutation({
      matchId,
      method: 'post',
      url: `/scores/${matchId}/end-innings`,
      payload: {},
      label: `End Innings (Match #${matchId})`,
      applyFn: applyEndInningsOffline,
    });
  },
  async getPointsTable(params = {}) {
    const key = `reports:points:${JSON.stringify(params)}`;
    return cachedGet(key, () => api.get('/reports/points-table', { params }));
  },
  async recalculatePointsTable(tournamentId) {
    const { data } = await api.post('/reports/points-table/recalculate', { tournamentId });
    return data;
  },
  async getStatistics(params = {}) {
    const key = `reports:stats:${JSON.stringify(params)}`;
    return cachedGet(key, () => api.get('/reports/statistics', { params }));
  },
  exportScorecardPdf(matchId, matchNumber) {
    return downloadFile(
      `/reports/export/scorecard/${matchId}`,
      `tpl-match-${matchNumber || matchId}-scorecard.pdf`
    );
  },
  exportTournamentSummaryPdf(tournamentId) {
    const query = tournamentId ? `?tournamentId=${tournamentId}` : '';
    return downloadFile(
      `/reports/export/tournament-summary${query}`,
      `tpl-tournament-summary.pdf`
    );
  },
  exportPointsTableExcel(tournamentId) {
    const query = tournamentId ? `?tournamentId=${tournamentId}` : '';
    return downloadFile(
      `/reports/export/points-table${query}`,
      `tpl-points-table.xlsx`
    );
  },
  exportPlayerStatsExcel(tournamentId) {
    const query = tournamentId ? `?tournamentId=${tournamentId}` : '';
    return downloadFile(
      `/reports/export/player-stats${query}`,
      `tpl-player-statistics.xlsx`
    );
  },
};
