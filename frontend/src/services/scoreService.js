import api from './api';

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
    const { data } = await api.get(`/scores/${matchId}`);
    return data;
  },
  async startInnings(matchId, payload) {
    const { data } = await api.post(`/scores/${matchId}/start-innings`, payload);
    return data;
  },
  async recordBall(matchId, payload) {
    const { data } = await api.post(`/scores/${matchId}/ball`, payload);
    return data;
  },
  async undoBall(matchId) {
    const { data } = await api.post(`/scores/${matchId}/undo`);
    return data;
  },
  async changeBowler(matchId, bowlerId) {
    const { data } = await api.put(`/scores/${matchId}/bowler`, { bowlerId });
    return data;
  },
  async setBatters(matchId, payload) {
    const { data } = await api.put(`/scores/${matchId}/batters`, payload);
    return data;
  },
  async swapStrike(matchId) {
    const { data } = await api.post(`/scores/${matchId}/swap-strike`);
    return data;
  },
  async endInnings(matchId) {
    const { data } = await api.post(`/scores/${matchId}/end-innings`);
    return data;
  },
  async getPointsTable(params = {}) {
    const { data } = await api.get('/reports/points-table', { params });
    return data;
  },
  async recalculatePointsTable(tournamentId) {
    const { data } = await api.post('/reports/points-table/recalculate', { tournamentId });
    return data;
  },
  async getStatistics(params = {}) {
    const { data } = await api.get('/reports/statistics', { params });
    return data;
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
