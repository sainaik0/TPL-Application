import React, { useEffect, useState, useCallback } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import Header from '../../components/common/Header';
import Loader from '../../components/common/Loader';
import { matchService } from '../../services/matchService';
import { useLiveScore } from '../../hooks/useLiveScore';
import { formatShortDate, formatTime12h } from '../../utils/formatters';

function formatMatchHeadline(match) {
  const inn1 = match.innings?.[0];
  const inn2 = match.innings?.[1];
  if (inn1 && inn2) {
    const winnerId = match.winner_team_id;
    if (winnerId) {
      const firstIsWinner = Number(inn1.batting_team_id) === Number(winnerId);
      const wInn = firstIsWinner ? inn1 : inn2;
      const lInn = firstIsWinner ? inn2 : inn1;
      return `${wInn.batting_team_name} ${wInn.total_runs}/${wInn.total_wickets} beat ${lInn.batting_team_name} ${lInn.total_runs}/${lInn.total_wickets}`;
    }
    return `${inn1.batting_team_name} ${inn1.total_runs}/${inn1.total_wickets} vs ${inn2.batting_team_name} ${inn2.total_runs}/${inn2.total_wickets}`;
  }
  return `${match.team_a_name} vs ${match.team_b_name}`;
}

export default function Dashboard() {
  const { tournamentSubtitle, liveMatch } = useOutletContext();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadDashboard = useCallback(async () => {
    try {
      const res = await matchService.getAdminDashboard();
      setData(res);
      setError('');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  useEffect(() => {
    window.addEventListener('tpl-offline-synced', loadDashboard);
    return () => window.removeEventListener('tpl-offline-synced', loadDashboard);
  }, [loadDashboard]);

  useLiveScore({
    onScoreUpdate: loadDashboard,
    onStatusChange: loadDashboard,
  });

  if (loading) {
    return (
      <div>
        <Header subtitle={tournamentSubtitle} title="DASHBOARD" liveMatch={liveMatch} />
        <Loader label="Loading dashboard..." />
      </div>
    );
  }

  const counts = data?.counts || {
    teams: 0,
    players: 0,
    matches: 0,
    played: 0,
    upcoming: 0,
    live: 0,
  };
  const featuredLive = data?.liveMatches?.[0] || null;
  const activeInn = featuredLive?.innings?.[featuredLive.innings.length - 1] || null;
  const avgSquad = counts.teams > 0 ? Math.round(counts.players / counts.teams) : 0;

  return (
    <div>
      <Header subtitle={tournamentSubtitle} title="DASHBOARD" liveMatch={liveMatch} />

      {error && (
        <div className="mb-5 px-4 py-3 rounded-xl bg-[#FCE7E6] text-[#9E241E] text-sm">
          {error}
        </div>
      )}

      {/* Top 4 KPI Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 mb-5">
        <div className="bg-white rounded-2xl border border-[#E5E7E1] p-5">
          <p className="text-xs font-medium text-[#606D64]">Teams</p>
          <p className="font-display text-4xl font-extrabold text-[#141C17] mt-1 tabular-nums">
            {counts.teams}
          </p>
          <p className="text-xs text-[#6B776E] mt-1.5 truncate">
            {data?.activeTournament?.name || 'No tournament created'}
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-[#E5E7E1] p-5">
          <p className="text-xs font-medium text-[#606D64]">Players</p>
          <p className="font-display text-4xl font-extrabold text-[#141C17] mt-1 tabular-nums">
            {counts.players}
          </p>
          <p className="text-xs text-[#6B776E] mt-1.5">
            {counts.teams > 0 ? `${avgSquad} avg per squad` : 'Add teams & players'}
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-[#E5E7E1] p-5">
          <p className="text-xs font-medium text-[#606D64]">Matches</p>
          <p className="font-display text-4xl font-extrabold text-[#141C17] mt-1 tabular-nums">
            {counts.matches}
          </p>
          <p className="text-xs text-[#6B776E] mt-1.5">
            {counts.played} played · {counts.upcoming} upcoming
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-[#E5E7E1] p-5">
          <p className="text-xs font-medium text-[#606D64]">Live now</p>
          <p className="font-display text-4xl font-extrabold text-[#141C17] mt-1 tabular-nums">
            {counts.live}
          </p>
          <p className="text-xs text-[#6B776E] mt-1.5 truncate">
            {featuredLive
              ? `${featuredLive.team_a_code} vs ${featuredLive.team_b_code}`
              : 'No match in progress'}
          </p>
        </div>
      </div>

      {/* Middle Row: Live Card + Recent Results */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 mb-5">
        {featuredLive ? (
          <div className="bg-[#0E3B25] text-white rounded-2xl p-6 flex flex-col justify-between min-h-[215px]">
            <div className="flex items-center justify-between gap-3">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#D63A30] text-white text-xs font-bold">
                <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />
                LIVE · Match {featuredLive.match_number}
              </span>
              <span className="text-xs text-[#B9CEC1]">{featuredLive.venue}</span>
            </div>

            <div className="my-5 flex items-end justify-between gap-4">
              <div>
                <h2 className="font-display text-2xl sm:text-3xl font-extrabold uppercase leading-tight">
                  {activeInn ? activeInn.batting_team_name : featuredLive.team_a_name}
                </h2>
                <p className="text-xs sm:text-sm text-[#C1D5C9] mt-1">
                  {activeInn
                    ? `${activeInn.overs_display} overs · run rate ${activeInn.run_rate} · vs ${activeInn.bowling_team_name}`
                    : `vs ${featuredLive.team_b_name} · Ready to start innings`}
                </p>
              </div>

              <div className="text-right shrink-0">
                <p className="font-display text-4xl sm:text-5xl font-extrabold tabular-nums leading-none">
                  {activeInn ? `${activeInn.total_runs}/${activeInn.total_wickets}` : '0/0'}
                </p>
              </div>
            </div>

            <div>
              <Link
                to={`/admin/live-scoring?matchId=${featuredLive.id}`}
                className="inline-flex items-center justify-center px-5 py-2.5 rounded-xl bg-white text-[#0E3B25] text-xs font-bold hover:bg-[#EDF2EE] transition-colors"
              >
                Open live scoring
              </Link>
            </div>
          </div>
        ) : (
          <div className="bg-[#0E3B25] text-white rounded-2xl p-6 flex flex-col justify-between min-h-[215px]">
            <div className="flex items-center justify-between">
              <span className="px-3 py-1 rounded-full bg-white/15 text-[#D8E7DD] text-xs font-semibold">
                LIVE MATCH CONTROL
              </span>
            </div>
            <div className="my-4">
              <h2 className="font-display text-2xl font-extrabold uppercase">
                No match live right now
              </h2>
              <p className="text-sm text-[#C1D5C9] mt-1">
                Schedule a fixture, complete toss &amp; Playing XI, then start ball-by-ball live
                scoring.
              </p>
            </div>
            <div className="flex flex-wrap gap-2.5">
              <Link
                to="/admin/tournaments"
                className="px-4 py-2 rounded-xl bg-white text-[#0E3B25] text-xs font-bold hover:bg-[#EDF2EE]"
              >
                Manage tournaments
              </Link>
              <Link
                to="/admin/live-scoring"
                className="px-4 py-2 rounded-xl border border-white/25 text-white text-xs font-semibold hover:bg-white/10"
              >
                Open live scoring
              </Link>
            </div>
          </div>
        )}

        {/* Recent Results */}
        <div className="bg-white rounded-2xl border border-[#E5E7E1] p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-display text-lg font-extrabold uppercase tracking-wide text-[#141C17]">
              RECENT RESULTS
            </h2>
            <Link
              to="/admin/match-results"
              className="text-xs font-semibold text-[#165336] hover:underline"
            >
              View all
            </Link>
          </div>

          {!data?.recentResults?.length ? (
            <p className="text-sm text-[#6B776E] py-8 text-center">
              No completed match results yet.
            </p>
          ) : (
            <div className="divide-y divide-[#EEF0EB]">
              {data.recentResults.slice(0, 3).map((m) => (
                <div key={m.id} className="py-3 first:pt-0 last:pb-0">
                  <p className="text-sm font-semibold text-[#141C17]">
                    {formatMatchHeadline(m)}
                  </p>
                  <p className="text-xs text-[#6B776E] mt-0.5">
                    Match {m.match_number}
                    {m.result_summary ? ` · ${m.result_summary}` : ''}
                    {m.man_of_the_match ? ` · Man of the Match: ${m.man_of_the_match}` : ''}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Bottom Row: Upcoming Matches */}
      <div className="bg-white rounded-2xl border border-[#E5E7E1] p-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-display text-lg font-extrabold uppercase tracking-wide text-[#141C17]">
            UPCOMING MATCHES
          </h2>
          <Link
            to="/admin/fixtures"
            className="text-xs font-semibold text-[#165336] hover:underline"
          >
            Schedule fixture
          </Link>
        </div>

        {!data?.upcomingMatches?.length ? (
          <p className="text-sm text-[#6B776E] py-6 text-center">
            No upcoming matches scheduled yet.
          </p>
        ) : (
          <div className="divide-y divide-[#EEF0EB]">
            {data.upcomingMatches.map((m) => (
              <div
                key={m.id}
                className="py-3.5 first:pt-0 last:pb-0 flex flex-wrap items-center justify-between gap-2"
              >
                <div>
                  <p className="text-sm font-semibold text-[#141C17]">
                    {m.team_a_name} vs {m.team_b_name}
                  </p>
                  <p className="text-xs text-[#707D74]">
                    Match {m.match_number} · {m.venue}
                  </p>
                </div>
                <span className="text-xs font-medium text-[#526057] tabular-nums">
                  {formatShortDate(m.match_date)} · {formatTime12h(m.match_time)}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
