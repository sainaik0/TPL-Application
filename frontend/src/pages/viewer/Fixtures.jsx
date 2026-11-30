import React, { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import Loader from '../../components/common/Loader';
import TeamBadge from '../../components/common/TeamBadge';
import { matchService } from '../../services/matchService';
import { useLiveScore } from '../../hooks/useLiveScore';
import { formatShortDate, formatTime12h } from '../../utils/formatters';

const STATUS_BADGE = {
  Live: 'bg-[#FCE7E6] text-[#B92D26]',
  Upcoming: 'bg-[#FDF0D5] text-[#9A6B16]',
  Completed: 'bg-[#E2F0E8] text-[#1A5E3B]',
  'No Result': 'bg-[#EEF0EB] text-[#4A524D]',
};

export default function Fixtures() {
  const [matches, setMatches] = useState([]);
  const [filter, setFilter] = useState('ALL');
  const [loading, setLoading] = useState(true);

  const loadFixtures = useCallback(async () => {
    try {
      const res = await matchService.list();
      setMatches(res.matches || []);
    } catch {
      setMatches([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadFixtures();
  }, [loadFixtures]);

  useLiveScore({ onStatusChange: loadFixtures });

  const filtered = matches.filter((m) => (filter === 'ALL' ? true : m.status === filter));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-[#66736A]">
            TOURNAMENT SCHEDULE
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-extrabold uppercase text-[#141C17]">
            FIXTURES
          </h1>
        </div>

        <div className="flex flex-wrap gap-1.5 bg-white border border-[#E5E7E1] p-1 rounded-xl">
          {['ALL', 'Live', 'Upcoming', 'Completed'].map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setFilter(tab)}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                filter === tab
                  ? 'bg-[#0E3B25] text-white'
                  : 'text-[#546159] hover:bg-[#F3F5F1]'
              }`}
            >
              {tab === 'ALL' ? 'All Matches' : tab}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <Loader label="Loading fixtures..." />
      ) : !filtered.length ? (
        <div className="bg-white rounded-2xl border border-[#E5E7E1] p-12 text-center">
          <p className="text-sm text-[#6B776E]">No matches scheduled yet.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filtered.map((m) => (
            <div
              key={m.id}
              className="bg-white rounded-2xl border border-[#E5E7E1] p-5 flex flex-col justify-between gap-4"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold uppercase tracking-wider text-[#66736A]">
                  Match {m.match_number} · {m.overs} Overs
                </span>
                <span
                  className={`inline-flex px-3 py-0.5 rounded-full text-xs font-semibold ${
                    STATUS_BADGE[m.status] || STATUS_BADGE.Upcoming
                  }`}
                >
                  {m.status}
                </span>
              </div>

              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <TeamBadge
                    name={m.team_a_name}
                    shortCode={m.team_a_code}
                    logoUrl={m.team_a_logo}
                    color={m.team_a_color}
                  />
                  <span className="font-semibold text-sm text-[#141C17] truncate">
                    {m.team_a_name}
                  </span>
                </div>
                <span className="text-xs font-bold text-[#7A877E]">VS</span>
                <div className="flex items-center gap-2.5 min-w-0 justify-end">
                  <span className="font-semibold text-sm text-[#141C17] truncate text-right">
                    {m.team_b_name}
                  </span>
                  <TeamBadge
                    name={m.team_b_name}
                    shortCode={m.team_b_code}
                    logoUrl={m.team_b_logo}
                    color={m.team_b_color}
                  />
                </div>
              </div>

              <div className="pt-3 border-t border-[#F1F3EE] flex flex-wrap items-center justify-between gap-2 text-xs text-[#606D64]">
                <span>
                  {formatShortDate(m.match_date)} · {formatTime12h(m.match_time)} · {m.venue}
                </span>
                {m.status === 'Live' ? (
                  <Link
                    to={`/live-score?matchId=${m.id}`}
                    className="font-semibold text-[#B92D26] hover:underline"
                  >
                    Watch live →
                  </Link>
                ) : m.status === 'Completed' ? (
                  <Link
                    to={`/scorecard?matchId=${m.id}`}
                    className="font-semibold text-[#165336] hover:underline"
                  >
                    Scorecard →
                  </Link>
                ) : null}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
