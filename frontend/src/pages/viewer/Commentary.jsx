import React, { useEffect, useState, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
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

export default function Commentary() {
  const [searchParams, setSearchParams] = useSearchParams();
  const queryMatchId = searchParams.get('matchId');

  const [matches, setMatches] = useState([]);
  const [selectedMatchId, setSelectedMatchId] = useState(queryMatchId || '');
  const [matchState, setMatchState] = useState(null);
  const [inningsIndex, setInningsIndex] = useState(0);
  const [filter, setFilter] = useState('all'); // 'all' | 'boundaries' | 'wickets'
  const [loading, setLoading] = useState(true);

  const loadMatches = useCallback(async () => {
    try {
      const res = await matchService.list();
      const list = res.matches || [];
      setMatches(list);
      if (queryMatchId) {
        setSelectedMatchId(queryMatchId);
      } else if (list.length) {
        const preferred = list.find((m) => m.status === 'Live') || list[0];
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

  const loadState = useCallback(async (id) => {
    if (!id) return;
    setLoading(true);
    try {
      const state = await scoreService.getMatchState(id);
      setMatchState(state);
      if (state.innings?.length) {
        setInningsIndex(state.innings.length - 1);
      }
    } catch {
      setMatchState(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (selectedMatchId) loadState(selectedMatchId);
  }, [selectedMatchId, loadState]);

  useLiveScore({
    matchId: selectedMatchId,
    onScoreUpdate: (payload) => {
      if (payload?.match && Number(payload.match.id) === Number(selectedMatchId)) {
        setMatchState(payload);
      }
    },
  });

  if (loading) return <Loader label="Loading commentary..." />;

  const inningsList = matchState?.innings || [];
  const selectedInnings = inningsList[inningsIndex] || inningsList[0] || null;

  const balls = (selectedInnings?.ball_by_ball || []).filter((b) => {
    if (filter === 'boundaries') return b.is_four || b.is_six;
    if (filter === 'wickets') return b.is_wicket;
    return true;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-[#66736A]">
            OVER-BY-OVER LIVE STREAM
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-extrabold uppercase text-[#141C17]">
            COMMENTARY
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
                Match {m.match_number} · {m.team_a_name} vs {m.team_b_name}
              </option>
            ))}
          </select>
        )}
      </div>

      {!selectedInnings ? (
        <div className="bg-white rounded-2xl border border-[#E5E7E1] p-12 text-center">
          <p className="text-sm text-[#6B776E]">
            No commentary available yet for this match.
          </p>
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-[#E5E7E1] p-6">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-5 pb-4 border-b border-[#EEF0EB]">
            <div className="flex flex-wrap gap-2">
              {inningsList.map((inn, idx) => (
                <button
                  key={inn.id}
                  type="button"
                  onClick={() => setInningsIndex(idx)}
                  className={`px-4 py-2 rounded-xl text-xs font-bold cursor-pointer ${
                    idx === inningsIndex
                      ? 'bg-[#0E3B25] text-white'
                      : 'bg-[#F2F4EF] text-[#36423A] hover:bg-[#E6EAE2]'
                  }`}
                >
                  {inn.innings_number === 1 ? '1st' : '2nd'} Innings · {inn.batting_team_code} (
                  {inn.total_runs}/{inn.total_wickets})
                </button>
              ))}
            </div>

            <div className="flex gap-1.5">
              {[
                { key: 'all', label: 'All balls' },
                { key: 'boundaries', label: '4s & 6s' },
                { key: 'wickets', label: 'Wickets' },
              ].map((f) => (
                <button
                  key={f.key}
                  type="button"
                  onClick={() => setFilter(f.key)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                    filter === f.key
                      ? 'bg-[#E2F0E8] text-[#1A5E3B]'
                      : 'text-[#606D64] hover:bg-[#F3F5F1]'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          {!balls.length ? (
            <p className="text-sm text-[#6B776E] py-8 text-center">
              No matching deliveries in this innings yet.
            </p>
          ) : (
            <div className="divide-y divide-[#F1F3EE]">
              {balls.map((ball) => (
                <div
                  key={ball.id}
                  className="py-3.5 first:pt-0 last:pb-0 flex items-center justify-between gap-4"
                >
                  <div className="flex items-start gap-3.5 min-w-0">
                    <span className="px-2.5 py-1 rounded-lg bg-[#F5F6F2] border border-[#E5E7E1] text-xs font-bold text-[#141C17] tabular-nums shrink-0">
                      {ball.over_display}
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-[#141C17]">{ball.commentary_text}</p>
                      <p className="text-xs text-[#6E7A72] mt-0.5">
                        {ball.bowler_name} to {ball.batsman_name}
                      </p>
                    </div>
                  </div>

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
      )}
    </div>
  );
}
