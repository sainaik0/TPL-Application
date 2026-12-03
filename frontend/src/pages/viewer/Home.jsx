import React, { useEffect, useState, useCallback } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import Loader from '../../components/common/Loader';
import TeamBadge from '../../components/common/TeamBadge';
import CricketAnimatedBg from '../../components/common/CricketAnimatedBg';
import { matchService } from '../../services/matchService';
import { scoreService } from '../../services/scoreService';
import { useLiveScore } from '../../hooks/useLiveScore';
import { formatNRR, formatShortDate, formatTime12h } from '../../utils/formatters';

export default function Home() {
  const { publicSummary } = useOutletContext();
  const [summary, setSummary] = useState(publicSummary || null);
  const [standings, setStandings] = useState([]);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);

  const loadHome = useCallback(async () => {
    try {
      const [sumRes, ptRes, stRes] = await Promise.all([
        matchService.getPublicSummary(),
        scoreService.getPointsTable(),
        scoreService.getStatistics(),
      ]);
      setSummary(sumRes);
      setStandings(ptRes.standings || []);
      setStats(stRes);
    } catch {
      // Keep graceful state
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadHome();
  }, [loadHome]);

  useLiveScore({
    onScoreUpdate: loadHome,
    onStatusChange: loadHome,
    onPointsUpdate: loadHome,
  });

  if (loading) return <Loader label="Loading Tal Premier League..." />;

  const tournament = summary?.activeTournament;
  const counts = summary?.counts || { teams: 0, players: 0, matches: 0, live: 0 };
  const liveMatch = summary?.liveMatches?.[0] || null;
  const activeInn = liveMatch?.innings?.[liveMatch.innings.length - 1] || null;
  const recentResults = summary?.recentResults || [];
  const upcomingMatches = summary?.upcomingMatches || [];

  return (
    <div className="space-y-6">
      {/* Hero Banner */}
      <section className="relative overflow-hidden bg-[#0E3B25] text-white rounded-3xl p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
        <CricketAnimatedBg variant="hero" />

        <div className="relative z-10 lg:col-span-7 space-y-4">
          <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 text-[#C8DED0] text-xs font-semibold uppercase tracking-wider">
            {tournament ? `${tournament.name} · ${tournament.format}` : 'Official Tournament Portal'}
          </span>

          <h1 className="font-display text-4xl sm:text-5xl font-extrabold uppercase tracking-tight leading-[0.98]">
            TAL PREMIER LEAGUE
          </h1>

          <p className="text-sm sm:text-base text-[#C6D9CD] max-w-xl">
            Follow live ball-by-ball scores, full match scorecards, fixtures, team squads, and
            standings updated in real time.
          </p>

          <div className="flex flex-wrap gap-8 pt-2">
            <div>
              <p className="font-display text-3xl font-extrabold tabular-nums">{counts.teams}</p>
              <p className="text-[11px] uppercase tracking-widest text-[#A7C1B2]">Teams</p>
            </div>
            <div>
              <p className="font-display text-3xl font-extrabold tabular-nums">{counts.players}</p>
              <p className="text-[11px] uppercase tracking-widest text-[#A7C1B2]">Players</p>
            </div>
            <div>
              <p className="font-display text-3xl font-extrabold tabular-nums">{counts.matches}</p>
              <p className="text-[11px] uppercase tracking-widest text-[#A7C1B2]">Matches</p>
            </div>
            <div>
              <p className="font-display text-3xl font-extrabold">
                {tournament?.format || '—'}
              </p>
              <p className="text-[11px] uppercase tracking-widest text-[#A7C1B2]">Format</p>
            </div>
          </div>
        </div>

        {/* Live Match Spotlight */}
        <div className="relative z-10 lg:col-span-5 bg-white/10 backdrop-blur-xs border border-white/15 rounded-2xl p-5">
          {liveMatch ? (
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#D63A30] text-white text-xs font-bold">
                  <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />
                  LIVE · Match {liveMatch.match_number}
                </span>
                <span className="text-xs text-[#C1D5C9]">{liveMatch.venue}</span>
              </div>

              <div className="flex items-end justify-between gap-4">
                <div>
                  <p className="font-display text-2xl font-extrabold uppercase">
                    {activeInn ? activeInn.batting_team_name : liveMatch.team_a_name}
                  </p>
                  <p className="text-xs text-[#C1D5C9] mt-0.5">
                    {activeInn
                      ? `${activeInn.overs_display} overs · RR ${activeInn.run_rate} · vs ${activeInn.bowling_team_name}`
                      : `vs ${liveMatch.team_b_name}`}
                  </p>
                </div>
                <p className="font-display text-4xl font-extrabold tabular-nums">
                  {activeInn ? `${activeInn.total_runs}/${activeInn.total_wickets}` : '0/0'}
                </p>
              </div>

              <div className="flex flex-wrap gap-2">
                <Link
                  to={`/live-score?matchId=${liveMatch.id}`}
                  className="px-4 py-2 rounded-xl bg-white text-[#0E3B25] text-xs font-bold hover:bg-[#EDF2EE]"
                >
                  Watch Live Score
                </Link>
                <Link
                  to={`/scorecard?matchId=${liveMatch.id}`}
                  className="px-4 py-2 rounded-xl border border-white/25 text-white text-xs font-semibold hover:bg-white/10"
                >
                  Full Scorecard
                </Link>
              </div>
            </div>
          ) : (
            <div className="py-4 space-y-3">
              <span className="px-3 py-1 rounded-full bg-white/15 text-xs font-semibold">
                MATCH CENTER
              </span>
              <h2 className="font-display text-2xl font-extrabold uppercase">
                No live match right now
              </h2>
              <p className="text-xs text-[#C1D5C9]">
                Check upcoming fixtures or browse completed match scorecards and standings.
              </p>
              <div className="flex flex-wrap gap-2 pt-1">
                <Link
                  to="/fixtures"
                  className="px-4 py-2 rounded-xl bg-white text-[#0E3B25] text-xs font-bold hover:bg-[#EDF2EE]"
                >
                  View Fixtures
                </Link>
                <Link
                  to="/points-table"
                  className="px-4 py-2 rounded-xl border border-white/25 text-white text-xs font-semibold hover:bg-white/10"
                >
                  Points Table
                </Link>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Main Content Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Recent Results & Upcoming */}
        <div className="lg:col-span-7 space-y-6">
          <div className="bg-white rounded-2xl border border-[#E5E7E1] p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-display text-xl font-extrabold uppercase text-[#141C17]">
                RECENT RESULTS
              </h2>
              <Link to="/results" className="text-xs font-semibold text-[#165336] hover:underline">
                All results →
              </Link>
            </div>

            {!recentResults.length ? (
              <p className="text-sm text-[#6B776E] py-6 text-center">
                No match results published yet.
              </p>
            ) : (
              <div className="divide-y divide-[#EEF0EB]">
                {recentResults.slice(0, 4).map((m) => (
                  <div
                    key={m.id}
                    className="py-3.5 first:pt-0 last:pb-0 flex flex-wrap items-center justify-between gap-3"
                  >
                    <div>
                      <p className="text-sm font-semibold text-[#141C17]">
                        Match {m.match_number} · {m.team_a_name} vs {m.team_b_name}
                      </p>
                      <p className="text-xs text-[#606D64] mt-0.5">
                        {m.result_summary || m.status}
                        {m.man_of_the_match ? ` · MotM: ${m.man_of_the_match}` : ''}
                      </p>
                    </div>
                    <Link
                      to={`/scorecard?matchId=${m.id}`}
                      className="px-3 py-1.5 rounded-lg border border-[#D8DDD8] text-xs font-semibold text-[#2A352F] hover:bg-[#F3F5F1]"
                    >
                      Scorecard
                    </Link>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="bg-white rounded-2xl border border-[#E5E7E1] p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-display text-xl font-extrabold uppercase text-[#141C17]">
                UPCOMING FIXTURES
              </h2>
              <Link to="/fixtures" className="text-xs font-semibold text-[#165336] hover:underline">
                Full schedule →
              </Link>
            </div>

            {!upcomingMatches.length ? (
              <p className="text-sm text-[#6B776E] py-6 text-center">
                No upcoming fixtures scheduled yet.
              </p>
            ) : (
              <div className="divide-y divide-[#EEF0EB]">
                {upcomingMatches.slice(0, 4).map((m) => (
                  <div
                    key={m.id}
                    className="py-3.5 first:pt-0 last:pb-0 flex flex-wrap items-center justify-between gap-2"
                  >
                    <div>
                      <p className="text-sm font-semibold text-[#141C17]">
                        {m.team_a_name} vs {m.team_b_name}
                      </p>
                      <p className="text-xs text-[#6B776E]">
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

        {/* Points Table & Leaders Preview */}
        <div className="lg:col-span-5 space-y-6">
          <div className="bg-white rounded-2xl border border-[#E5E7E1] p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-display text-xl font-extrabold uppercase text-[#141C17]">
                POINTS TABLE
              </h2>
              <Link
                to="/points-table"
                className="text-xs font-semibold text-[#165336] hover:underline"
              >
                Full table →
              </Link>
            </div>

            {!standings.length ? (
              <p className="text-sm text-[#6B776E] py-6 text-center">
                No standings available yet.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-[#EEF0EB] text-[11px] font-semibold uppercase tracking-wider text-[#6E7A72]">
                      <th className="py-2 pr-2">#</th>
                      <th className="py-2 px-2">TEAM</th>
                      <th className="py-2 px-2 text-right">P</th>
                      <th className="py-2 px-2 text-right">PTS</th>
                      <th className="py-2 pl-2 text-right">NRR</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F1F3EE] text-xs sm:text-sm tabular-nums">
                    {standings.slice(0, 6).map((row, idx) => (
                      <tr key={row.team_id}>
                        <td className="py-2.5 pr-2 text-[#606D64]">{idx + 1}</td>
                        <td className="py-2.5 px-2">
                          <div className="flex items-center gap-2">
                            <TeamBadge
                              name={row.team_name}
                              shortCode={row.short_code}
                              logoUrl={row.logo_url}
                              color={row.badge_color}
                              size="sm"
                            />
                            <span className="font-semibold text-[#141C17]">{row.team_name}</span>
                          </div>
                        </td>
                        <td className="py-2.5 px-2 text-right text-[#46524B]">{row.played}</td>
                        <td className="py-2.5 px-2 text-right font-extrabold text-[#141C17]">
                          {row.points}
                        </td>
                        <td className="py-2.5 pl-2 text-right text-[#46524B]">
                          {formatNRR(row.nrr)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="bg-white rounded-2xl border border-[#E5E7E1] p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-display text-xl font-extrabold uppercase text-[#141C17]">
                TOP PERFORMERS
              </h2>
              <Link
                to="/statistics"
                className="text-xs font-semibold text-[#165336] hover:underline"
              >
                All stats →
              </Link>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-3">
              <div className="p-3.5 rounded-xl bg-[#F7F8F4] border border-[#E7EAE2]">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#66736A]">
                  Top Run Scorer
                </p>
                {stats?.summary?.top_scorer ? (
                  <div className="mt-1 flex items-center justify-between">
                    <div>
                      <p className="text-sm font-bold text-[#141C17]">
                        {stats.summary.top_scorer.name}
                      </p>
                      <p className="text-xs text-[#606D64]">
                        {stats.summary.top_scorer.team_name}
                      </p>
                    </div>
                    <p className="font-display text-2xl font-extrabold text-[#0E3B25] tabular-nums">
                      {stats.summary.top_scorer.runs}
                    </p>
                  </div>
                ) : (
                  <p className="text-xs text-[#6B776E] mt-1">No batting stats recorded yet</p>
                )}
              </div>

              <div className="p-3.5 rounded-xl bg-[#F7F8F4] border border-[#E7EAE2]">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#66736A]">
                  Top Wicket Taker
                </p>
                {stats?.summary?.top_wicket_taker ? (
                  <div className="mt-1 flex items-center justify-between">
                    <div>
                      <p className="text-sm font-bold text-[#141C17]">
                        {stats.summary.top_wicket_taker.name}
                      </p>
                      <p className="text-xs text-[#606D64]">
                        {stats.summary.top_wicket_taker.team_name}
                      </p>
                    </div>
                    <p className="font-display text-2xl font-extrabold text-[#0E3B25] tabular-nums">
                      {stats.summary.top_wicket_taker.wickets}W
                    </p>
                  </div>
                ) : (
                  <p className="text-xs text-[#6B776E] mt-1">No bowling stats recorded yet</p>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
