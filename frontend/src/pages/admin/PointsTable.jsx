import React, { useEffect, useState, useCallback } from 'react';
import { useOutletContext } from 'react-router-dom';
import Header from '../../components/common/Header';
import Loader from '../../components/common/Loader';
import TeamBadge from '../../components/common/TeamBadge';
import { scoreService } from '../../services/scoreService';
import { tournamentService } from '../../services/tournamentService';
import { useLiveScore } from '../../hooks/useLiveScore';
import { formatNRR } from '../../utils/formatters';

export default function PointsTable() {
  const { tournamentSubtitle, liveMatch } = useOutletContext();
  const [tournaments, setTournaments] = useState([]);
  const [tournamentId, setTournamentId] = useState('');
  const [standings, setStandings] = useState([]);
  const [completedCount, setCompletedCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [recalculating, setRecalculating] = useState(false);
  const [error, setError] = useState('');

  const loadPoints = useCallback(async (tid) => {
    try {
      const [trRes, ptRes] = await Promise.all([
        tournamentService.list(),
        scoreService.getPointsTable(tid ? { tournamentId: tid } : {}),
      ]);
      setTournaments(trRes.tournaments || []);
      setStandings(ptRes.standings || []);
      setCompletedCount(ptRes.completedMatchesCount || 0);
      if (!tid && ptRes.tournament) {
        setTournamentId(String(ptRes.tournament.id));
      }
      setError('');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadPoints(tournamentId);
  }, [loadPoints, tournamentId]);

  useEffect(() => {
    const onSynced = () => loadPoints(tournamentId);
    window.addEventListener('tpl-offline-synced', onSynced);
    return () => window.removeEventListener('tpl-offline-synced', onSynced);
  }, [loadPoints, tournamentId]);

  useLiveScore({
    onPointsUpdate: () => loadPoints(tournamentId),
  });

  const handleRecalculate = async () => {
    setRecalculating(true);
    try {
      const res = await scoreService.recalculatePointsTable(tournamentId || undefined);
      setStandings(res.standings || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setRecalculating(false);
    }
  };

  return (
    <div>
      <Header subtitle={tournamentSubtitle} title="POINTS TABLE" liveMatch={liveMatch} />

      {error && (
        <div className="mb-4 px-4 py-3 rounded-xl bg-[#FCE7E6] text-[#9E241E] text-sm">
          {error}
        </div>
      )}

      <div className="bg-white rounded-2xl border border-[#E5E7E1] p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
          <h2 className="font-display text-lg sm:text-xl font-extrabold uppercase tracking-wide text-[#141C17]">
            STANDINGS AFTER {completedCount} {completedCount === 1 ? 'MATCH' : 'MATCHES'}
          </h2>

          <div className="flex flex-wrap items-center gap-2.5">
            {tournaments.length > 1 && (
              <select
                value={tournamentId}
                onChange={(e) => setTournamentId(e.target.value)}
                className="bg-white border border-[#D8DDD8] rounded-xl px-3 py-1.5 text-xs font-medium"
              >
                {tournaments.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            )}

            <span className="inline-flex px-3.5 py-1.5 rounded-full bg-[#E2F0E8] text-[#1A5E3B] text-xs font-semibold">
              Updates automatically after each result
            </span>

            <button
              type="button"
              disabled={recalculating || !standings.length}
              onClick={handleRecalculate}
              className="px-4 py-1.5 rounded-xl border border-[#D8DDD8] text-xs font-semibold text-[#2A352F] hover:bg-[#F3F5F1] disabled:opacity-50 cursor-pointer"
            >
              {recalculating ? 'Recalculating...' : 'Recalculate'}
            </button>
          </div>
        </div>

        {loading ? (
          <Loader />
        ) : !standings.length ? (
          <p className="text-sm text-[#6B776E] py-10 text-center">
            No teams in this tournament yet. Add teams to view standings.
          </p>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#EEF0EB] text-[11px] font-semibold uppercase tracking-wider text-[#6E7A72]">
                    <th className="py-3 pr-3">#</th>
                    <th className="py-3 px-3">TEAM</th>
                    <th className="py-3 px-3 text-right">P</th>
                    <th className="py-3 px-3 text-right">W</th>
                    <th className="py-3 px-3 text-right">L</th>
                    <th className="py-3 px-3 text-right">NR</th>
                    <th className="py-3 px-3 text-right">PTS</th>
                    <th className="py-3 pl-3 text-right">NRR</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1F3EE] text-sm tabular-nums">
                  {standings.map((row, index) => (
                    <tr key={row.team_id} className="hover:bg-[#FAFBF8]">
                      <td className="py-3.5 pr-3 text-[#46524B] font-medium">{index + 1}</td>
                      <td className="py-3.5 px-3">
                        <div className="flex items-center gap-3">
                          <TeamBadge
                            name={row.team_name}
                            shortCode={row.short_code}
                            logoUrl={row.logo_url}
                            color={row.badge_color}
                          />
                          <span className="font-semibold text-[#141C17]">{row.team_name}</span>
                        </div>
                      </td>
                      <td className="py-3.5 px-3 text-right text-[#46524B]">{row.played}</td>
                      <td className="py-3.5 px-3 text-right text-[#46524B]">{row.won}</td>
                      <td className="py-3.5 px-3 text-right text-[#46524B]">{row.lost}</td>
                      <td className="py-3.5 px-3 text-right text-[#46524B]">{row.no_result}</td>
                      <td className="py-3.5 px-3 text-right font-extrabold text-[#141C17]">
                        {row.points}
                      </td>
                      <td className="py-3.5 pl-3 text-right font-medium text-[#141C17]">
                        {formatNRR(row.nrr)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <p className="mt-5 text-xs text-[#6B776E]">
              Win = 2 points, no result = 1 point. NRR = (runs scored ÷ overs faced) - (runs
              conceded ÷ overs bowled).
            </p>
          </>
        )}
      </div>
    </div>
  );
}
