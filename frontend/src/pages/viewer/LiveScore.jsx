import React, { useEffect, useState, useCallback } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import Loader from '../../components/common/Loader';
import { matchService } from '../../services/matchService';
import { scoreService } from '../../services/scoreService';
import { useLiveScore } from '../../hooks/useLiveScore';

const BALL_BADGE_STYLE = {
  FOUR: 'bg-[#E2F0E8] text-[#1A5E3B]',
  SIX: 'bg-[#144D31] text-white',
  WICKET: 'bg-[#FCE7E6] text-[#B92D26]',
  WIDE: 'bg-[#FDF0D5] text-[#9A6B16]',
  NO_BALL: 'bg-[#FDF0D5] text-[#9A6B16]',
  BYE: 'bg-[#FDF0D5] text-[#9A6B16]',
  RUN: 'bg-[#EEF0EB] text-[#4A524D]',
};

export default function LiveScore() {
  const [searchParams, setSearchParams] = useSearchParams();
  const queryMatchId = searchParams.get('matchId');

  const [matches, setMatches] = useState([]);
  const [selectedMatchId, setSelectedMatchId] = useState(queryMatchId || '');
  const [matchState, setMatchState] = useState(null);
  const [loading, setLoading] = useState(true);

  const loadMatches = useCallback(async () => {
    try {
      const res = await matchService.list();
      const list = res.matches || [];
      setMatches(list);
      if (queryMatchId) {
        setSelectedMatchId(queryMatchId);
      } else if (list.length) {
        const live = list.find((m) => m.status === 'Live') || list[0];
        setSelectedMatchId((prev) => prev || String(live.id));
      } else {
        setLoading(false);
      }
    } catch {
      setLoading(false);
    }
  }, [queryMatchId]);

  useEffect(() => {
    loadMatches();
  }, [loadMatches]);

  const loadMatchState = useCallback(async (id) => {
    if (!id) return;
    setLoading(true);
    try {
      const state = await scoreService.getMatchState(id);
      setMatchState(state);
    } catch {
      setMatchState(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (selectedMatchId) loadMatchState(selectedMatchId);
  }, [selectedMatchId, loadMatchState]);

  useLiveScore({
    matchId: selectedMatchId,
    onScoreUpdate: (payload) => {
      if (payload?.match && Number(payload.match.id) === Number(selectedMatchId)) {
        setMatchState(payload);
      }
    },
    onStatusChange: loadMatches,
  });

  if (loading) return <Loader label="Loading live score..." />;

  const match = matchState?.match;
  const activeInn = matchState?.active_innings;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-[#66736A]">
            REAL-TIME MATCH CENTER
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-extrabold uppercase text-[#141C17]">
            LIVE SCORE
          </h1>
        </div>

        {matches.length > 0 && (
          <select
            value={selectedMatchId}
            onChange={(e) => {
              setSelectedMatchId(e.target.value);
              setSearchParams({ matchId: e.target.value });
            }}
            className="bg-white border border-[#D8DDD8] rounded-xl px-4 py-2 text-sm font-medium"
          >
            {matches.map((m) => (
              <option key={m.id} value={m.id}>
                Match {m.match_number} · {m.team_a_name} vs {m.team_b_name} ({m.status})
              </option>
            ))}
          </select>
        )}
      </div>

      {!match ? (
        <div className="bg-white rounded-2xl border border-[#E5E7E1] p-12 text-center">
          <p className="text-sm text-[#6B776E]">No matches available to display yet.</p>
        </div>
      ) : !activeInn ? (
        <div className="bg-white rounded-2xl border border-[#E5E7E1] p-10 text-center space-y-2">
          <h2 className="font-display text-2xl font-extrabold uppercase text-[#141C17]">
            {match.team_a_name} vs {match.team_b_name}
          </h2>
          <p className="text-sm text-[#606D64]">
            Match {match.match_number} · {match.venue} · Status: {match.status}
          </p>
          <p className="text-xs text-[#6B776E] pt-2">
            Scoring has not started yet. Check back once play begins!
          </p>
        </div>
      ) : (
        <>
          {/* Live Hero Card */}
          <div className="bg-[#0E3B25] text-white rounded-3xl p-6 sm:p-8">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#D63A30] text-white text-xs font-bold">
                <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />
                {match.status === 'Live'
                  ? `LIVE · ${activeInn.innings_number === 1 ? '1st' : '2nd'} innings`
                  : match.status.toUpperCase()}
              </span>
              <span className="text-xs text-[#C1D5C9]">
                Match {match.match_number} · {match.venue}
                {match.toss_winner_name
                  ? ` · Toss: ${match.toss_winner_name} (${match.toss_decision} first)`
                  : ''}
              </span>
            </div>

            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <h2 className="font-display text-3xl sm:text-4xl font-extrabold uppercase">
                  {activeInn.batting_team_name}
                </h2>
                <p className="text-sm text-[#C6D9CD] mt-1">
                  vs {activeInn.bowling_team_name} · {match.tournament_format}
                </p>
              </div>
              <div className="text-right">
                <p className="font-display text-5xl sm:text-6xl font-extrabold tabular-nums leading-none">
                  {activeInn.total_runs}/{activeInn.total_wickets}
                </p>
                <p className="text-sm text-[#C6D9CD] mt-1 tabular-nums">
                  {activeInn.overs_display} / {match.overs} overs · CRR {activeInn.run_rate}
                </p>
              </div>
            </div>

            {activeInn.target_runs && (
              <div className="mt-4 px-4 py-2.5 rounded-xl bg-white/10 text-sm font-semibold text-[#F8E28C] flex flex-wrap justify-between gap-2">
                <span>Target: {activeInn.target_runs}</span>
                <span>
                  Need {activeInn.runs_needed} runs from {activeInn.balls_remaining} balls (RRR{' '}
                  {activeInn.required_run_rate})
                </span>
              </div>
            )}

            {match.result_summary && (
              <div className="mt-4 px-4 py-2.5 rounded-xl bg-white/15 text-sm font-bold text-white">
                {match.result_summary}
                {match.man_of_the_match ? ` · Man of the Match: ${match.man_of_the_match}` : ''}
              </div>
            )}

            <div className="mt-5 pt-4 border-t border-white/15 flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-xs text-[#AFC6B8] mr-1">This over</span>
                {activeInn.this_over?.length ? (
                  activeInn.this_over.map((ball) => (
                    <span
                      key={ball.id}
                      className={`w-8 h-8 rounded-full inline-flex items-center justify-center text-xs font-bold ${
                        ball.badgeType === 'WICKET'
                          ? 'bg-[#D63A30] text-white'
                          : ball.badgeType === 'FOUR' || ball.badgeType === 'SIX'
                          ? 'bg-[#1F6A44] text-white border border-white/30'
                          : 'bg-white text-[#141C17]'
                      }`}
                    >
                      {ball.label}
                    </span>
                  ))
                ) : (
                  <span className="text-xs text-[#AFC6B8]">Over starting</span>
                )}
              </div>

              <div className="flex gap-2">
                <Link
                  to={`/scorecard?matchId=${match.id}`}
                  className="px-4 py-2 rounded-xl bg-white text-[#0E3B25] text-xs font-bold hover:bg-[#EDF2EE]"
                >
                  Full Scorecard
                </Link>
                <Link
                  to={`/commentary?matchId=${match.id}`}
                  className="px-4 py-2 rounded-xl border border-white/25 text-white text-xs font-semibold hover:bg-white/10"
                >
                  Ball Commentary
                </Link>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Batters & Bowler Snapshot */}
            <div className="lg:col-span-6 space-y-6">
              <div className="bg-white rounded-2xl border border-[#E5E7E1] p-6">
                <h3 className="font-display text-lg font-extrabold uppercase text-[#141C17] mb-3">
                  CURRENT BATTERS
                </h3>
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-[#EEF0EB] text-[11px] font-semibold uppercase tracking-wider text-[#6E7A72]">
                      <th className="py-2 pr-3">BATTER</th>
                      <th className="py-2 px-2 text-right">R</th>
                      <th className="py-2 px-2 text-right">B</th>
                      <th className="py-2 px-2 text-right">4S</th>
                      <th className="py-2 px-2 text-right">6S</th>
                      <th className="py-2 pl-2 text-right">SR</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F1F3EE] text-sm tabular-nums">
                    {activeInn.batting_card
                      .filter((b) => !b.is_out)
                      .map((b) => (
                        <tr key={b.player_id}>
                          <td className="py-3 pr-3 font-semibold text-[#141C17]">
                            {b.name}
                            {b.is_striker ? ' *' : ''}
                          </td>
                          <td className="py-3 px-2 text-right font-bold">{b.runs}</td>
                          <td className="py-3 px-2 text-right text-[#46524B]">{b.balls}</td>
                          <td className="py-3 px-2 text-right text-[#46524B]">{b.fours}</td>
                          <td className="py-3 px-2 text-right text-[#46524B]">{b.sixes}</td>
                          <td className="py-3 pl-2 text-right text-[#46524B]">{b.strike_rate}</td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>

              <div className="bg-white rounded-2xl border border-[#E5E7E1] p-6">
                <h3 className="font-display text-lg font-extrabold uppercase text-[#141C17] mb-3">
                  BOWLING ATTACK
                </h3>
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-[#EEF0EB] text-[11px] font-semibold uppercase tracking-wider text-[#6E7A72]">
                      <th className="py-2 pr-3">BOWLER</th>
                      <th className="py-2 px-2 text-right">O</th>
                      <th className="py-2 px-2 text-right">M</th>
                      <th className="py-2 px-2 text-right">R</th>
                      <th className="py-2 px-2 text-right">W</th>
                      <th className="py-2 pl-2 text-right">ECON</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F1F3EE] text-sm tabular-nums">
                    {activeInn.bowling_card.map((bw) => (
                      <tr key={bw.player_id}>
                        <td className="py-3 pr-3 font-semibold text-[#141C17]">
                          {bw.name}
                          {bw.is_current ? ' *' : ''}
                        </td>
                        <td className="py-3 px-2 text-right text-[#46524B]">{bw.overs}</td>
                        <td className="py-3 px-2 text-right text-[#46524B]">{bw.maidens}</td>
                        <td className="py-3 px-2 text-right text-[#46524B]">{bw.runs}</td>
                        <td className="py-3 px-2 text-right font-bold">{bw.wickets}</td>
                        <td className="py-3 pl-2 text-right text-[#46524B]">{bw.economy}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Live Ball-by-Ball */}
            <div className="lg:col-span-6 bg-white rounded-2xl border border-[#E5E7E1] p-6">
              <h3 className="font-display text-lg font-extrabold uppercase text-[#141C17] mb-4">
                RECENT DELIVERIES
              </h3>
              {!activeInn.ball_by_ball?.length ? (
                <p className="text-sm text-[#6B776E] py-8 text-center">
                  No balls bowled yet in this innings.
                </p>
              ) : (
                <div className="divide-y divide-[#F1F3EE] max-h-[420px] overflow-y-auto pr-1">
                  {activeInn.ball_by_ball.slice(0, 24).map((ball) => (
                    <div
                      key={ball.id}
                      className="py-3 first:pt-0 last:pb-0 flex items-center justify-between gap-3"
                    >
                      <p className="text-sm text-[#141C17]">
                        <span className="font-semibold text-[#606D64] mr-2 tabular-nums">
                          {ball.over_display}
                        </span>
                        {ball.commentary_text}
                      </p>
                      <span
                        className={`inline-flex px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase shrink-0 ${
                          BALL_BADGE_STYLE[ball.badgeType] || BALL_BADGE_STYLE.RUN
                        }`}
                      >
                        {ball.badgeType === 'NO_BALL' ? 'NB' : ball.badgeType}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
