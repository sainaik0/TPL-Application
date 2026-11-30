import React, { useEffect, useState, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import Loader from '../../components/common/Loader';
import { matchService } from '../../services/matchService';
import { scoreService } from '../../services/scoreService';
import { useLiveScore } from '../../hooks/useLiveScore';
import { formatShortDate, formatTime12h } from '../../utils/formatters';

export default function Scorecard() {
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
        const preferred =
          list.find((m) => m.status === 'Live') ||
          list.find((m) => m.status === 'Completed') ||
          list[0];
        setSelectedMatchId((prev) => prev || String(preferred.id));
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

  const loadScorecard = useCallback(async (id) => {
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
    if (selectedMatchId) loadScorecard(selectedMatchId);
  }, [selectedMatchId, loadScorecard]);

  useLiveScore({
    matchId: selectedMatchId,
    onScoreUpdate: (payload) => {
      if (payload?.match && Number(payload.match.id) === Number(selectedMatchId)) {
        setMatchState(payload);
      }
    },
  });

  if (loading) return <Loader label="Loading match scorecard..." />;

  const match = matchState?.match;
  const inningsList = matchState?.innings || [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-[#66736A]">
            COMPLETE BATTING &amp; BOWLING FIGURES
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-extrabold uppercase text-[#141C17]">
            SCORECARD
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
          <p className="text-sm text-[#6B776E]">No matches available yet.</p>
        </div>
      ) : (
        <>
          <div className="bg-white rounded-2xl border border-[#E5E7E1] p-6 flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="font-display text-2xl font-extrabold uppercase text-[#141C17]">
                Match {match.match_number} · {match.team_a_name} vs {match.team_b_name}
              </h2>
              <p className="text-xs sm:text-sm text-[#606D64] mt-1">
                {match.tournament_name} · {formatShortDate(match.match_date)} ·{' '}
                {formatTime12h(match.match_time)} · {match.venue}
              </p>
              {match.toss_winner_name && (
                <p className="text-xs text-[#4B5850] mt-1">
                  Toss: {match.toss_winner_name} won the toss and elected to {match.toss_decision}
                </p>
              )}
            </div>

            <div className="text-right">
              {match.result_summary ? (
                <>
                  <p className="text-sm font-bold text-[#0E3B25]">{match.result_summary}</p>
                  {match.man_of_the_match && (
                    <p className="text-xs text-[#606D64] mt-0.5">
                      Man of the Match: {match.man_of_the_match}
                    </p>
                  )}
                </>
              ) : (
                <span className="inline-flex px-3 py-1 rounded-full bg-[#EEF0EB] text-[#4A524D] text-xs font-semibold">
                  {match.status}
                </span>
              )}
            </div>
          </div>

          {!inningsList.length ? (
            <div className="bg-white rounded-2xl border border-[#E5E7E1] p-10 text-center">
              <p className="text-sm text-[#6B776E]">
                No innings recorded for this match yet.
              </p>
            </div>
          ) : (
            inningsList.map((inn) => (
              <div
                key={inn.id}
                className="bg-white rounded-2xl border border-[#E5E7E1] overflow-hidden"
              >
                <div className="bg-[#0E3B25] text-white px-6 py-4 flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-display text-xl font-extrabold uppercase">
                    {inn.innings_number === 1 ? '1ST INNINGS' : '2ND INNINGS'} ·{' '}
                    {inn.batting_team_name}
                  </h3>
                  <p className="font-display text-2xl font-extrabold tabular-nums">
                    {inn.total_runs}/{inn.total_wickets}{' '}
                    <span className="text-sm font-normal text-[#C6D9CD]">
                      ({inn.overs_display} ov · RR {inn.run_rate})
                    </span>
                  </p>
                </div>

                <div className="p-6 space-y-6">
                  {/* Batting Table */}
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-[#EEF0EB] text-[11px] font-semibold uppercase tracking-wider text-[#6E7A72]">
                          <th className="py-2.5 pr-3">BATTER</th>
                          <th className="py-2.5 px-3">DISMISSAL</th>
                          <th className="py-2.5 px-2 text-right">R</th>
                          <th className="py-2.5 px-2 text-right">B</th>
                          <th className="py-2.5 px-2 text-right">4S</th>
                          <th className="py-2.5 px-2 text-right">6S</th>
                          <th className="py-2.5 pl-2 text-right">SR</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#F1F3EE] text-sm tabular-nums">
                        {inn.batting_card.map((b) => (
                          <tr key={b.player_id}>
                            <td className="py-3 pr-3 font-semibold text-[#141C17]">
                              {b.name}
                              {!b.is_out && b.is_striker ? ' *' : ''}
                            </td>
                            <td className="py-3 px-3 text-xs text-[#606D64]">
                              {b.is_out ? b.dismissal_text : 'not out'}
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

                  {/* Extras & Fall of Wickets */}
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#4B5850] bg-[#F7F8F4] px-4 py-3 rounded-xl">
                    <span>
                      <strong>Extras:</strong> {inn.extras_total} (wd {inn.wides}, nb{' '}
                      {inn.no_balls}, b {inn.byes}, lb {inn.leg_byes})
                    </span>
                    <span>
                      <strong>Total:</strong> {inn.total_runs}/{inn.total_wickets} ({inn.overs_display}{' '}
                      overs)
                    </span>
                  </div>

                  {inn.fall_of_wickets?.length > 0 && (
                    <div>
                      <p className="text-xs font-bold uppercase tracking-wider text-[#66736A] mb-2">
                        Fall of Wickets
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {inn.fall_of_wickets.map((fow) => (
                          <span
                            key={fow.wicket_number}
                            className="px-3 py-1 rounded-lg bg-[#F5F6F2] border border-[#E5E7E1] text-xs text-[#2E3A33]"
                          >
                            {fow.wicket_number}-{fow.score} ({fow.player_name}, {fow.overs} ov)
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Bowling Table */}
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-[#EEF0EB] text-[11px] font-semibold uppercase tracking-wider text-[#6E7A72]">
                          <th className="py-2.5 pr-3">BOWLER</th>
                          <th className="py-2.5 px-2 text-right">O</th>
                          <th className="py-2.5 px-2 text-right">M</th>
                          <th className="py-2.5 px-2 text-right">R</th>
                          <th className="py-2.5 px-2 text-right">W</th>
                          <th className="py-2.5 px-2 text-right">WD</th>
                          <th className="py-2.5 px-2 text-right">NB</th>
                          <th className="py-2.5 pl-2 text-right">ECON</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#F1F3EE] text-sm tabular-nums">
                        {inn.bowling_card.map((bw) => (
                          <tr key={bw.player_id}>
                            <td className="py-3 pr-3 font-semibold text-[#141C17]">{bw.name}</td>
                            <td className="py-3 px-2 text-right text-[#46524B]">{bw.overs}</td>
                            <td className="py-3 px-2 text-right text-[#46524B]">{bw.maidens}</td>
                            <td className="py-3 px-2 text-right text-[#46524B]">{bw.runs}</td>
                            <td className="py-3 px-2 text-right font-bold">{bw.wickets}</td>
                            <td className="py-3 px-2 text-right text-[#46524B]">{bw.wides}</td>
                            <td className="py-3 px-2 text-right text-[#46524B]">{bw.no_balls}</td>
                            <td className="py-3 pl-2 text-right text-[#46524B]">{bw.economy}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            ))
          )}
        </>
      )}
    </div>
  );
}
