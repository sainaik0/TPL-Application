import React, { useEffect, useState, useCallback } from 'react';
import Loader from '../../components/common/Loader';
import TeamBadge from '../../components/common/TeamBadge';
import { scoreService } from '../../services/scoreService';
import { tournamentService } from '../../services/tournamentService';
import { useLiveScore } from '../../hooks/useLiveScore';

export default function Statistics() {
  const [tournaments, setTournaments] = useState([]);
  const [tournamentId, setTournamentId] = useState('');
  const [stats, setStats] = useState(null);
  const [tab, setTab] = useState('batting');
  const [loading, setLoading] = useState(true);

  const loadStats = useCallback(async (tid) => {
    try {
      const [trRes, stRes] = await Promise.all([
        tournamentService.list(),
        scoreService.getStatistics(tid ? { tournamentId: tid } : {}),
      ]);
      setTournaments(trRes.tournaments || []);
      setStats(stRes);
      if (!tid && stRes.tournament) {
        setTournamentId(String(stRes.tournament.id));
      }
    } catch {
      setStats(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadStats(tournamentId);
  }, [loadStats, tournamentId]);

  useLiveScore({
    onScoreUpdate: () => loadStats(tournamentId),
  });

  if (loading) return <Loader label="Loading tournament statistics..." />;

  const summary = stats?.summary || {
    total_runs: 0,
    total_wickets: 0,
    total_fours: 0,
    total_sixes: 0,
  };
  const batting = (stats?.batting || []).filter((b) => b.innings > 0 || b.runs > 0);
  const bowling = (stats?.bowling || []).filter((bw) => bw.innings > 0 || bw.legal_balls > 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-[#66736A]">
            SEASON LEADERBOARDS
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-extrabold uppercase text-[#141C17]">
            STATISTICS
          </h1>
        </div>

        {tournaments.length > 1 && (
          <select
            value={tournamentId}
            onChange={(e) => setTournamentId(e.target.value)}
            className="bg-white border border-[#D8DDD8] rounded-xl px-4 py-2 text-sm font-medium"
          >
            {tournaments.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
        )}
      </div>

      {/* Summary KPI Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl border border-[#E5E7E1] p-5">
          <p className="text-xs text-[#606D64]">Total Runs</p>
          <p className="font-display text-4xl font-extrabold text-[#141C17] mt-1 tabular-nums">
            {summary.total_runs}
          </p>
        </div>
        <div className="bg-white rounded-2xl border border-[#E5E7E1] p-5">
          <p className="text-xs text-[#606D64]">Total Wickets</p>
          <p className="font-display text-4xl font-extrabold text-[#141C17] mt-1 tabular-nums">
            {summary.total_wickets}
          </p>
        </div>
        <div className="bg-white rounded-2xl border border-[#E5E7E1] p-5">
          <p className="text-xs text-[#606D64]">Fours Hit</p>
          <p className="font-display text-4xl font-extrabold text-[#141C17] mt-1 tabular-nums">
            {summary.total_fours}
          </p>
        </div>
        <div className="bg-white rounded-2xl border border-[#E5E7E1] p-5">
          <p className="text-xs text-[#606D64]">Sixes Hit</p>
          <p className="font-display text-4xl font-extrabold text-[#141C17] mt-1 tabular-nums">
            {summary.total_sixes}
          </p>
        </div>
      </div>

      {/* Leaderboards */}
      <div className="bg-white rounded-2xl border border-[#E5E7E1] p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
          <h2 className="font-display text-lg font-extrabold uppercase text-[#141C17]">
            {tab === 'batting' ? 'TOP RUN SCORERS' : 'TOP WICKET TAKERS'}
          </h2>
          <div className="inline-flex rounded-xl bg-[#F2F4EF] p-1 text-xs font-semibold">
            <button
              type="button"
              onClick={() => setTab('batting')}
              className={`px-4 py-1.5 rounded-lg cursor-pointer ${
                tab === 'batting' ? 'bg-white text-[#141C17] shadow-2xs' : 'text-[#606D64]'
              }`}
            >
              Batting Leaders
            </button>
            <button
              type="button"
              onClick={() => setTab('bowling')}
              className={`px-4 py-1.5 rounded-lg cursor-pointer ${
                tab === 'bowling' ? 'bg-white text-[#141C17] shadow-2xs' : 'text-[#606D64]'
              }`}
            >
              Bowling Leaders
            </button>
          </div>
        </div>

        {tab === 'batting' ? (
          !batting.length ? (
            <p className="text-sm text-[#6B776E] py-10 text-center">
              No batting statistics recorded yet.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#EEF0EB] text-[11px] font-semibold uppercase tracking-wider text-[#6E7A72]">
                    <th className="py-3 pr-2">#</th>
                    <th className="py-3 px-3">PLAYER</th>
                    <th className="py-3 px-3">TEAM</th>
                    <th className="py-3 px-2 text-right">INN</th>
                    <th className="py-3 px-2 text-right">RUNS</th>
                    <th className="py-3 px-2 text-right">BALLS</th>
                    <th className="py-3 px-2 text-right">4S</th>
                    <th className="py-3 px-2 text-right">6S</th>
                    <th className="py-3 px-2 text-right">HS</th>
                    <th className="py-3 px-2 text-right">AVG</th>
                    <th className="py-3 pl-2 text-right">SR</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1F3EE] text-sm tabular-nums">
                  {batting.map((b, idx) => (
                    <tr key={b.player_id} className="hover:bg-[#FAFBF8]">
                      <td className="py-3 pr-2 text-[#606D64]">{idx + 1}</td>
                      <td className="py-3 px-3">
                        <div className="flex items-center gap-2.5">
                          <TeamBadge
                            name={b.name}
                            logoUrl={b.photo_url}
                            color={b.badge_color}
                            size="sm"
                          />
                          <span className="font-semibold text-[#141C17]">{b.name}</span>
                        </div>
                      </td>
                      <td className="py-3 px-3 text-[#46524B]">{b.team_name}</td>
                      <td className="py-3 px-2 text-right text-[#46524B]">{b.innings}</td>
                      <td className="py-3 px-2 text-right font-extrabold text-[#141C17]">
                        {b.runs}
                      </td>
                      <td className="py-3 px-2 text-right text-[#46524B]">{b.balls}</td>
                      <td className="py-3 px-2 text-right text-[#46524B]">{b.fours}</td>
                      <td className="py-3 px-2 text-right text-[#46524B]">{b.sixes}</td>
                      <td className="py-3 px-2 text-right text-[#46524B]">{b.high_score}</td>
                      <td className="py-3 px-2 text-right text-[#46524B]">{b.average}</td>
                      <td className="py-3 pl-2 text-right text-[#46524B]">{b.strike_rate}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        ) : !bowling.length ? (
          <p className="text-sm text-[#6B776E] py-10 text-center">
            No bowling statistics recorded yet.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#EEF0EB] text-[11px] font-semibold uppercase tracking-wider text-[#6E7A72]">
                  <th className="py-3 pr-2">#</th>
                  <th className="py-3 px-3">PLAYER</th>
                  <th className="py-3 px-3">TEAM</th>
                  <th className="py-3 px-2 text-right">INN</th>
                  <th className="py-3 px-2 text-right">OVERS</th>
                  <th className="py-3 px-2 text-right">RUNS</th>
                  <th className="py-3 px-2 text-right">WICKETS</th>
                  <th className="py-3 px-2 text-right">BEST</th>
                  <th className="py-3 pl-2 text-right">ECON</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F3EE] text-sm tabular-nums">
                {bowling.map((bw, idx) => (
                  <tr key={bw.player_id} className="hover:bg-[#FAFBF8]">
                    <td className="py-3 pr-2 text-[#606D64]">{idx + 1}</td>
                    <td className="py-3 px-3">
                      <div className="flex items-center gap-2.5">
                        <TeamBadge
                          name={bw.name}
                          logoUrl={bw.photo_url}
                          color={bw.badge_color}
                          size="sm"
                        />
                        <span className="font-semibold text-[#141C17]">{bw.name}</span>
                      </div>
                    </td>
                    <td className="py-3 px-3 text-[#46524B]">{bw.team_name}</td>
                    <td className="py-3 px-2 text-right text-[#46524B]">{bw.innings}</td>
                    <td className="py-3 px-2 text-right text-[#46524B]">{bw.overs}</td>
                    <td className="py-3 px-2 text-right text-[#46524B]">
                      {bw.runs_conceded}
                    </td>
                    <td className="py-3 px-2 text-right font-extrabold text-[#141C17]">
                      {bw.wickets}
                    </td>
                    <td className="py-3 px-2 text-right text-[#46524B]">{bw.best_bowling}</td>
                    <td className="py-3 pl-2 text-right text-[#46524B]">{bw.economy}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
