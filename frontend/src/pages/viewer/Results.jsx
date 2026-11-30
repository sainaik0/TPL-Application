import React, { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import Loader from '../../components/common/Loader';
import TeamBadge from '../../components/common/TeamBadge';
import { matchService } from '../../services/matchService';
import { useLiveScore } from '../../hooks/useLiveScore';
import { formatShortDate } from '../../utils/formatters';

export default function Results() {
  const [matches, setMatches] = useState([]);
  const [loading, setLoading] = useState(true);

  const loadResults = useCallback(async () => {
    try {
      const res = await matchService.list();
      const completed = (res.matches || [])
        .filter((m) => m.status === 'Completed' || m.status === 'No Result')
        .sort((a, b) => b.match_number - a.match_number || b.id - a.id);
      setMatches(completed);
    } catch {
      setMatches([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadResults();
  }, [loadResults]);

  useLiveScore({ onStatusChange: loadResults });

  return (
    <div className="space-y-6">
      <div>
        <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-[#66736A]">
          OFFICIAL MATCH OUTCOMES
        </p>
        <h1 className="font-display text-3xl sm:text-4xl font-extrabold uppercase text-[#141C17]">
          RESULTS
        </h1>
      </div>

      {loading ? (
        <Loader label="Loading results..." />
      ) : !matches.length ? (
        <div className="bg-white rounded-2xl border border-[#E5E7E1] p-12 text-center">
          <p className="text-sm text-[#6B776E]">No completed matches yet.</p>
        </div>
      ) : (
        <div className="space-y-4">
          {matches.map((m) => {
            const inn1 = m.innings?.[0];
            const inn2 = m.innings?.[1];
            return (
              <div
                key={m.id}
                className="bg-white rounded-2xl border border-[#E5E7E1] p-6 flex flex-wrap items-center justify-between gap-5"
              >
                <div className="space-y-2 min-w-[260px] flex-1">
                  <div className="flex items-center gap-2 text-xs text-[#66736A] font-semibold uppercase tracking-wider">
                    <span>Match {m.match_number}</span>
                    <span>·</span>
                    <span>{formatShortDate(m.match_date)}</span>
                    <span>·</span>
                    <span>{m.venue}</span>
                  </div>

                  <div className="flex flex-wrap items-center gap-6 pt-1">
                    <div className="flex items-center gap-2.5">
                      <TeamBadge
                        name={m.team_a_name}
                        shortCode={m.team_a_code}
                        logoUrl={m.team_a_logo}
                        color={m.team_a_color}
                      />
                      <div>
                        <p className="text-sm font-bold text-[#141C17]">{m.team_a_name}</p>
                        {inn1 && Number(inn1.batting_team_id) === Number(m.team_a_id) && (
                          <p className="text-xs text-[#46524B] tabular-nums">
                            {inn1.total_runs}/{inn1.total_wickets} ({inn1.overs_display} ov)
                          </p>
                        )}
                        {inn2 && Number(inn2.batting_team_id) === Number(m.team_a_id) && (
                          <p className="text-xs text-[#46524B] tabular-nums">
                            {inn2.total_runs}/{inn2.total_wickets} ({inn2.overs_display} ov)
                          </p>
                        )}
                      </div>
                    </div>

                    <span className="text-xs font-bold text-[#7A877E]">VS</span>

                    <div className="flex items-center gap-2.5">
                      <TeamBadge
                        name={m.team_b_name}
                        shortCode={m.team_b_code}
                        logoUrl={m.team_b_logo}
                        color={m.team_b_color}
                      />
                      <div>
                        <p className="text-sm font-bold text-[#141C17]">{m.team_b_name}</p>
                        {inn1 && Number(inn1.batting_team_id) === Number(m.team_b_id) && (
                          <p className="text-xs text-[#46524B] tabular-nums">
                            {inn1.total_runs}/{inn1.total_wickets} ({inn1.overs_display} ov)
                          </p>
                        )}
                        {inn2 && Number(inn2.batting_team_id) === Number(m.team_b_id) && (
                          <p className="text-xs text-[#46524B] tabular-nums">
                            {inn2.total_runs}/{inn2.total_wickets} ({inn2.overs_display} ov)
                          </p>
                        )}
                      </div>
                    </div>
                  </div>

                  <p className="text-sm font-semibold text-[#144D31] pt-1">
                    {m.result_summary || m.status}
                    {m.man_of_the_match ? (
                      <span className="text-[#606D64] font-normal">
                        {' '}
                        · Man of the Match: {m.man_of_the_match}
                      </span>
                    ) : null}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <Link
                    to={`/scorecard?matchId=${m.id}`}
                    className="px-4 py-2 rounded-xl bg-[#165336] text-white text-xs font-semibold hover:bg-[#0E3B25]"
                  >
                    Full Scorecard
                  </Link>
                  <Link
                    to={`/commentary?matchId=${m.id}`}
                    className="px-4 py-2 rounded-xl border border-[#D8DDD8] text-xs font-semibold text-[#2A352F] hover:bg-[#F3F5F1]"
                  >
                    Commentary
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
