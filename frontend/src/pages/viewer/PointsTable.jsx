import React, { useEffect, useState, useCallback } from 'react';
import Loader from '../../components/common/Loader';
import TeamBadge from '../../components/common/TeamBadge';
import { scoreService } from '../../services/scoreService';
import { tournamentService } from '../../services/tournamentService';
import { useLiveScore } from '../../hooks/useLiveScore';
import { formatNRR } from '../../utils/formatters';

export default function PointsTable() {
  const [tournaments, setTournaments] = useState([]);
  const [tournamentId, setTournamentId] = useState('');
  const [standings, setStandings] = useState([]);
  const [completedCount, setCompletedCount] = useState(0);
  const [loading, setLoading] = useState(true);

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
    } catch {
      setStandings([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadPoints(tournamentId);
  }, [loadPoints, tournamentId]);

  useLiveScore({
    onPointsUpdate: () => loadPoints(tournamentId),
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-[#66736A]">
            TOURNAMENT STANDINGS
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-extrabold uppercase text-[#141C17]">
            POINTS TABLE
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

      <div className="bg-white rounded-2xl border border-[#E5E7E1] p-6">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-5">
          <h2 className="font-display text-lg font-extrabold uppercase text-[#141C17]">
            STANDINGS AFTER {completedCount} {completedCount === 1 ? 'MATCH' : 'MATCHES'}
          </h2>
          <span className="inline-flex px-3.5 py-1 rounded-full bg-[#E2F0E8] text-[#1A5E3B] text-xs font-semibold">
            Live updated after every result
          </span>
        </div>

        {loading ? (
          <Loader label="Loading points table..." />
        ) : !standings.length ? (
          <p className="text-sm text-[#6B776E] py-10 text-center">
            No teams added yet. Standings will appear once teams are registered.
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
                  {standings.map((row, idx) => (
                    <tr key={row.team_id} className="hover:bg-[#FAFBF8]">
                      <td className="py-3.5 pr-3 text-[#46524B] font-medium">{idx + 1}</td>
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
