import api, { isNetworkError } from './api';
import { offlineStore } from '../utils/offlineStore';
import { applyTossAndXIOffline } from '../utils/offlineScoringEngine';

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

export const matchService = {
  async getPublicSummary(params = {}) {
    const key = `matches:public:${JSON.stringify(params)}`;
    return cachedGet(key, () => api.get('/matches/public/summary', { params }));
  },
  async getAdminDashboard(params = {}) {
    const key = `matches:dashboard:${JSON.stringify(params)}`;
    return cachedGet(key, () => api.get('/matches/admin/dashboard', { params }));
  },
  async list(params = {}) {
    const key = `matches:list:${JSON.stringify(params)}`;
    return cachedGet(key, () => api.get('/matches', { params }));
  },
  async getById(id) {
    return cachedGet(`matches:${id}`, () => api.get(`/matches/${id}`));
  },
  async create(payload) {
    const { data } = await api.post('/matches', payload);
    return data;
  },
  async update(id, payload) {
    const { data } = await api.put(`/matches/${id}`, payload);
    return data;
  },
  async remove(id) {
    const { data } = await api.delete(`/matches/${id}`);
    return data;
  },
  async getTossAndXI(id) {
    return cachedGet(`matches:toss-xi:${id}`, () => api.get(`/matches/${id}/toss-xi`));
  },
  async saveTossAndXI(id, payload) {
    try {
      const { data } = await api.put(`/matches/${id}/toss-xi`, payload);
      const cached = await offlineStore.getCache(`matches:toss-xi:${id}`);
      if (cached) {
        await offlineStore.setCache(`matches:toss-xi:${id}`, {
          ...cached,
          match: data.match,
          playingXI: data.playingXI,
        });
      }
      return data;
    } catch (err) {
      if (!isNetworkError(err)) throw err;

      const cachedToss = await offlineStore.getCache(`matches:toss-xi:${id}`);
      if (!cachedToss) {
        throw new Error('Offline mode: open this match once while online to cache team rosters first.');
      }

      const updatedToss = applyTossAndXIOffline(cachedToss, payload);
      await offlineStore.setCache(`matches:toss-xi:${id}`, updatedToss);

      // Keep Live Scoring offline state in sync with newly chosen Toss & Playing XI
      const cachedScore = await offlineStore.getCache(`scores:state:${id}`);
      const teamAXI = updatedToss.playingXI.filter(
        (x) => Number(x.team_id) === Number(updatedToss.match.team_a_id)
      );
      const teamBXI = updatedToss.playingXI.filter(
        (x) => Number(x.team_id) === Number(updatedToss.match.team_b_id)
      );
      await offlineStore.setCache(`scores:state:${id}`, {
        match: updatedToss.match,
        playing_xi: { team_a: teamAXI, team_b: teamBXI },
        squads: cachedScore?.squads || {
          team_a: updatedToss.teamAPlayers || [],
          team_b: updatedToss.teamBPlayers || [],
        },
        innings: cachedScore?.innings || [],
        active_innings: cachedScore?.active_innings || null,
        auto_motm: cachedScore?.auto_motm || null,
      });

      await offlineStore.enqueueAction({
        type: 'SAVE_TOSS_XI',
        matchId: Number(id),
        method: 'put',
        url: `/matches/${id}/toss-xi`,
        payload,
        label: `Save Toss & Playing XI (Match ${updatedToss.match.match_number})`,
      });

      return { ...updatedToss, _offlineQueued: true };
    }
  },
  async declareResult(id, payload) {
    try {
      const { data } = await api.post(`/matches/${id}/result`, payload);
      return data;
    } catch (err) {
      if (!isNetworkError(err)) throw err;

      const listCache = await offlineStore.getCache('matches:list:{}');
      const cachedScore = await offlineStore.getCache(`scores:state:${id}`);
      const matchObj =
        listCache?.matches?.find((m) => Number(m.id) === Number(id)) || cachedScore?.match;

      if (!matchObj) {
        throw new Error('Offline mode: open Match Results once while online first.');
      }

      const { winnerTeamId = null, resultMargin = null, resultType = 'runs' } = payload;
      let status = 'Completed';
      let summary = '';
      if (resultType === 'no_result') {
        status = 'No Result';
        summary = 'Match abandoned / No result';
      } else if (resultType === 'tie') {
        summary = 'Match tied';
      } else {
        const winnerName =
          Number(winnerTeamId) === Number(matchObj.team_a_id)
            ? matchObj.team_a_name
            : matchObj.team_b_name;
        summary =
          resultType === 'super_over'
            ? `${winnerName} won via Super Over`
            : `${winnerName} won by ${resultMargin ?? 0} ${resultType}`;
      }

      const updatedMatch = {
        ...matchObj,
        status,
        winner_team_id: ['tie', 'no_result'].includes(resultType) ? null : Number(winnerTeamId),
        result_margin: resultMargin,
        result_type: resultType,
        result_summary: summary,
        man_of_the_match:
          resultType === 'no_result'
            ? null
            : cachedScore?.auto_motm?.name || matchObj.man_of_the_match || 'Auto on sync',
      };

      if (listCache?.matches) {
        await offlineStore.setCache('matches:list:{}', {
          ...listCache,
          matches: listCache.matches.map((m) =>
            Number(m.id) === Number(id) ? updatedMatch : m
          ),
        });
      }

      await offlineStore.enqueueAction({
        type: 'DECLARE_RESULT',
        matchId: Number(id),
        method: 'post',
        url: `/matches/${id}/result`,
        payload,
        label: `Declare Result (Match ${matchObj.match_number})`,
      });

      return { match: updatedMatch, standings: [], _offlineQueued: true };
    }
  },
};
