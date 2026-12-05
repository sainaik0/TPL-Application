import React, { useEffect, useState, useCallback } from 'react';
import { Link, useOutletContext, useSearchParams } from 'react-router-dom';
import Header from '../../components/common/Header';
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

const WICKET_TYPES = [
  { value: 'bowled', label: 'Bowled' },
  { value: 'caught', label: 'Caught' },
  { value: 'lbw', label: 'LBW' },
  { value: 'run_out', label: 'Run Out' },
  { value: 'stumped', label: 'Stumped' },
  { value: 'hit_wicket', label: 'Hit Wicket' },
];

export default function LiveScoring() {
  const { tournamentSubtitle, liveMatch, refreshHeader } = useOutletContext();
  const [searchParams, setSearchParams] = useSearchParams();
  const queryMatchId = searchParams.get('matchId');

  const [matches, setMatches] = useState([]);
  const [selectedMatchId, setSelectedMatchId] = useState(queryMatchId || '');
  const [matchState, setMatchState] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [rightTab, setRightTab] = useState('batting');

  // Start innings form state
  const [openStrikerId, setOpenStrikerId] = useState('');
  const [openNonStrikerId, setOpenNonStrikerId] = useState('');
  const [openBowlerId, setOpenBowlerId] = useState('');
  const [openBattingTeamId, setOpenBattingTeamId] = useState('');

  // Modals / Popovers
  const [wicketModalOpen, setWicketModalOpen] = useState(false);
  const [wicketType, setWicketType] = useState('bowled');
  const [dismissedPlayerId, setDismissedPlayerId] = useState('');
  const [fielderId, setFielderId] = useState('');
  const [nextBatterId, setNextBatterId] = useState('');

  const [bowlerModalOpen, setBowlerModalOpen] = useState(false);
  const [newBowlerId, setNewBowlerId] = useState('');

  const [extraMenu, setExtraMenu] = useState(null); // 'wide' | 'no_ball' | 'bye' | null
  const [replacementBatterId, setReplacementBatterId] = useState('');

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
          list.find((m) => m.status === 'Upcoming') ||
          list[0];
        setSelectedMatchId((prev) => prev || String(preferred.id));
      } else {
        setLoading(false);
      }
    } catch (err) {
      setError(err.message);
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
      const data = await scoreService.getMatchState(id);
      setMatchState(data);
      setError('');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (selectedMatchId) {
      loadState(selectedMatchId);
    }
  }, [selectedMatchId, loadState]);

  useEffect(() => {
    const onSynced = () => {
      loadMatches();
      if (selectedMatchId) loadState(selectedMatchId);
    };
    window.addEventListener('tpl-offline-synced', onSynced);
    return () => window.removeEventListener('tpl-offline-synced', onSynced);
  }, [loadMatches, loadState, selectedMatchId]);

  useLiveScore({
    matchId: selectedMatchId,
    onScoreUpdate: (payload) => {
      if (payload?.match && Number(payload.match.id) === Number(selectedMatchId)) {
        setMatchState(payload);
      }
    },
  });

  const activeInnings = matchState?.active_innings || null;
  const match = matchState?.match || null;
  const needsSecondInnings =
    matchState &&
    matchState.innings?.length === 1 &&
    matchState.innings[0].is_completed &&
    match?.status !== 'Completed';
  const needsFirstInnings = matchState && matchState.innings?.length === 0;
  const showStartInningsPanel = needsFirstInnings || needsSecondInnings;

  // Determine batting & bowling team rosters (Playing XI preferred, fallback to squad)
  const getTeamRoster = (teamId) => {
    if (!matchState || !match) return [];
    const isTeamA = Number(teamId) === Number(match.team_a_id);
    const xi = isTeamA ? matchState.playing_xi?.team_a : matchState.playing_xi?.team_b;
    const squad = isTeamA ? matchState.squads?.team_a : matchState.squads?.team_b;
    return (xi && xi.length > 0 ? xi : squad) || [];
  };

  // Compute expected batting team when starting innings
  useEffect(() => {
    if (!match || !showStartInningsPanel) return;
    let batId = match.team_a_id;
    if (needsSecondInnings && matchState.innings?.[0]) {
      batId = matchState.innings[0].bowling_team_id;
    } else if (match.toss_winner_id && match.toss_decision) {
      const tossId = Number(match.toss_winner_id);
      const otherId =
        tossId === Number(match.team_a_id) ? match.team_b_id : match.team_a_id;
      batId = match.toss_decision === 'bat' ? tossId : otherId;
    }
    setOpenBattingTeamId(String(batId));
  }, [match, showStartInningsPanel, needsSecondInnings, matchState]);

  const startBattingRoster = getTeamRoster(openBattingTeamId);
  const startBowlingTeamId =
    match && openBattingTeamId
      ? Number(openBattingTeamId) === Number(match.team_a_id)
        ? match.team_b_id
        : match.team_a_id
      : null;
  const startBowlingRoster = getTeamRoster(startBowlingTeamId);

  useEffect(() => {
    if (!showStartInningsPanel) return;
    if (startBattingRoster.length >= 2) {
      setOpenStrikerId(String(startBattingRoster[0].player_id || startBattingRoster[0].id));
      setOpenNonStrikerId(String(startBattingRoster[1].player_id || startBattingRoster[1].id));
    } else {
      setOpenStrikerId('');
      setOpenNonStrikerId('');
    }
    if (startBowlingRoster.length >= 1) {
      setOpenBowlerId(String(startBowlingRoster[0].player_id || startBowlingRoster[0].id));
    } else {
      setOpenBowlerId('');
    }
  }, [openBattingTeamId, showStartInningsPanel, matchState]);

  const activeBattingRoster = activeInnings
    ? getTeamRoster(activeInnings.batting_team_id)
    : [];
  const activeBowlingRoster = activeInnings
    ? getTeamRoster(activeInnings.bowling_team_id)
    : [];

  const getPlayerId = (p) => Number(p.player_id || p.id);

  // Available incoming batters (not out and not currently at crease)
  const outIds = new Set(
    (activeInnings?.batting_card || []).filter((b) => b.is_out).map((b) => Number(b.player_id))
  );
  const availableBatters = activeBattingRoster.filter((p) => {
    const pid = getPlayerId(p);
    return (
      !outIds.has(pid) &&
      pid !== Number(activeInnings?.striker_id) &&
      pid !== Number(activeInnings?.non_striker_id)
    );
  });

  const handleStartInnings = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const updated = await scoreService.startInnings(selectedMatchId, {
        inningsNumber: needsSecondInnings ? 2 : 1,
        battingTeamId: Number(openBattingTeamId),
        strikerId: Number(openStrikerId),
        nonStrikerId: Number(openNonStrikerId),
        bowlerId: Number(openBowlerId),
      });
      setMatchState(updated);
      await refreshHeader();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleRecordBall = async (payload) => {
    setBusy(true);
    setError('');
    setExtraMenu(null);
    try {
      const updated = await scoreService.recordBall(selectedMatchId, payload);
      setMatchState(updated);
      await refreshHeader();
      if (updated?.event_meta?.overCompleted && !updated?.event_meta?.inningsCompleted) {
        setNewBowlerId('');
        setBowlerModalOpen(true);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleUndo = async () => {
    setBusy(true);
    setError('');
    try {
      const updated = await scoreService.undoBall(selectedMatchId);
      setMatchState(updated);
      await refreshHeader();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleEndInnings = async () => {
    if (!window.confirm('End the current innings now?')) return;
    setBusy(true);
    setError('');
    try {
      const updated = await scoreService.endInnings(selectedMatchId);
      setMatchState(updated);
      await refreshHeader();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleChangeBowlerSubmit = async (e) => {
    e.preventDefault();
    if (!newBowlerId) return;
    setBusy(true);
    setError('');
    try {
      const updated = await scoreService.changeBowler(selectedMatchId, Number(newBowlerId));
      setMatchState(updated);
      setBowlerModalOpen(false);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleAssignMissingBatter = async () => {
    if (!replacementBatterId || !activeInnings) return;
    setBusy(true);
    setError('');
    try {
      const payload = !activeInnings.striker_id
        ? { strikerId: Number(replacementBatterId) }
        : { nonStrikerId: Number(replacementBatterId) };
      const updated = await scoreService.setBatters(selectedMatchId, payload);
      setMatchState(updated);
      setReplacementBatterId('');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const openWicketDialog = () => {
    setWicketType('bowled');
    setDismissedPlayerId(String(activeInnings?.striker_id || ''));
    setFielderId('');
    setNextBatterId(availableBatters[0] ? String(getPlayerId(availableBatters[0])) : '');
    setWicketModalOpen(true);
  };

  const handleWicketSubmit = async (e) => {
    e.preventDefault();
    setWicketModalOpen(false);
    await handleRecordBall({
      runsOffBat: 0,
      extraType: 'none',
      isWicket: true,
      wicketType,
      dismissedPlayerId: dismissedPlayerId ? Number(dismissedPlayerId) : activeInnings?.striker_id,
      fielderId: fielderId ? Number(fielderId) : null,
      nextBatterId: nextBatterId ? Number(nextBatterId) : null,
    });
  };

  const missingBatterOnCrease =
    activeInnings &&
    !activeInnings.is_completed &&
    (!activeInnings.striker_id || !activeInnings.non_striker_id);

  const matchFinished =
    match?.status === 'Completed' ||
    (matchState?.innings?.length === 2 && matchState.innings[1]?.is_completed);

  return (
    <div>
      <Header subtitle={tournamentSubtitle} title="LIVE SCORING" liveMatch={liveMatch} />

      {/* Match Switcher */}
      {matches.length > 0 && (
        <div className="mb-5 bg-white rounded-2xl border border-[#E5E7E1] px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 flex-1 min-w-[240px]">
            <label className="text-xs font-semibold uppercase tracking-wider text-[#66736A] shrink-0">
              Match
            </label>
            <select
              value={selectedMatchId}
              onChange={(e) => {
                setSelectedMatchId(e.target.value);
                setSearchParams({ matchId: e.target.value });
              }}
              className="flex-1 max-w-md bg-white border border-[#D8DDD8] rounded-xl px-3.5 py-2 text-sm font-medium focus:outline-none focus:border-[#165336]"
            >
              {matches.map((m) => (
                <option key={m.id} value={m.id}>
                  Match {m.match_number} · {m.team_a_name} vs {m.team_b_name} ({m.status})
                </option>
              ))}
            </select>
          </div>

          {match && (
            <div className="flex items-center gap-2 text-xs">
              <Link
                to="/admin/toss-playing-xi"
                className="px-3 py-1.5 rounded-lg border border-[#D8DDD8] font-medium text-[#2E3A33] hover:bg-[#F3F5F1]"
              >
                Edit Toss &amp; XI
              </Link>
              <Link
                to="/admin/match-results"
                className="px-3 py-1.5 rounded-lg bg-[#165336] text-white font-semibold hover:bg-[#0E3B25]"
              >
                Declare Result
              </Link>
            </div>
          )}
        </div>
      )}

      {error && (
        <div className="mb-4 px-4 py-3 rounded-xl bg-[#FCE7E6] text-[#9E241E] text-sm">
          {error}
        </div>
      )}

      {loading ? (
        <Loader label="Loading live match scorer..." />
      ) : !match ? (
        <div className="bg-white rounded-2xl border border-[#E5E7E1] p-10 text-center">
          <p className="text-sm text-[#6B776E]">
            No fixtures created yet. Schedule a match in Fixtures first.
          </p>
        </div>
      ) : showStartInningsPanel ? (
        <div className="bg-white rounded-2xl border border-[#E5E7E1] p-6 max-w-2xl">
          <h2 className="font-display text-2xl font-extrabold uppercase text-[#141C17]">
            {needsSecondInnings ? 'START 2ND INNINGS' : 'START 1ST INNINGS'}
          </h2>
          <p className="text-sm text-[#606D64] mt-1 mb-5">
            {needsSecondInnings
              ? `Target: ${matchState.innings[0].total_runs + 1} runs in ${match.overs} overs.`
              : match.toss_winner_name
              ? `Toss won by ${match.toss_winner_name} (${match.toss_decision} first).`
              : 'Select opening batters and bowler to begin live scoring.'}
          </p>

          <form onSubmit={handleStartInnings} className="space-y-4">
            {!needsSecondInnings && (
              <div>
                <label className="block text-xs font-semibold text-[#2E3A33] mb-1.5">
                  Batting team
                </label>
                <select
                  value={openBattingTeamId}
                  onChange={(e) => setOpenBattingTeamId(e.target.value)}
                  className="w-full bg-white border border-[#D8DDD8] rounded-xl px-3.5 py-2.5 text-sm"
                >
                  <option value={match.team_a_id}>{match.team_a_name}</option>
                  <option value={match.team_b_id}>{match.team_b_name}</option>
                </select>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#2E3A33] mb-1.5">
                  Striker
                </label>
                <select
                  required
                  value={openStrikerId}
                  onChange={(e) => setOpenStrikerId(e.target.value)}
                  className="w-full bg-white border border-[#D8DDD8] rounded-xl px-3.5 py-2.5 text-sm"
                >
                  <option value="">Select striker</option>
                  {startBattingRoster.map((p) => (
                    <option key={getPlayerId(p)} value={getPlayerId(p)}>
                      {p.name} ({p.role})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#2E3A33] mb-1.5">
                  Non-striker
                </label>
                <select
                  required
                  value={openNonStrikerId}
                  onChange={(e) => setOpenNonStrikerId(e.target.value)}
                  className="w-full bg-white border border-[#D8DDD8] rounded-xl px-3.5 py-2.5 text-sm"
                >
                  <option value="">Select non-striker</option>
                  {startBattingRoster.map((p) => (
                    <option key={getPlayerId(p)} value={getPlayerId(p)}>
                      {p.name} ({p.role})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#2E3A33] mb-1.5">
                Opening bowler
              </label>
              <select
                required
                value={openBowlerId}
                onChange={(e) => setOpenBowlerId(e.target.value)}
                className="w-full bg-white border border-[#D8DDD8] rounded-xl px-3.5 py-2.5 text-sm"
              >
                <option value="">Select bowler</option>
                {startBowlingRoster.map((p) => (
                  <option key={getPlayerId(p)} value={getPlayerId(p)}>
                    {p.name} ({p.role})
                  </option>
                ))}
              </select>
            </div>

            <button
              type="submit"
              disabled={busy || startBattingRoster.length < 2 || startBowlingRoster.length < 1}
              className="bg-[#165336] hover:bg-[#0E3B25] disabled:opacity-60 text-white font-semibold text-sm px-6 py-3 rounded-xl cursor-pointer"
            >
              {busy
                ? 'Starting...'
                : needsSecondInnings
                ? 'Start 2nd innings'
                : 'Start 1st innings'}
            </button>
          </form>
        </div>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
          {/* Left Column: Score Hero + Scoring Pad */}
          <div className="xl:col-span-6 space-y-5">
            {/* Dark Green Scoreboard Hero */}
            {activeInnings && (
              <div className="bg-[#0E3B25] text-white rounded-2xl p-6">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#D63A30] text-white text-xs font-bold">
                    <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />
                    {match.status === 'Completed'
                      ? 'COMPLETED'
                      : `LIVE · ${activeInnings.innings_number === 1 ? '1st' : '2nd'} innings`}
                  </span>
                  <span className="text-xs text-[#C1D5C9]">
                    {match.team_a_name} vs {match.team_b_name} · {match.tournament_format}
                    {match.toss_winner_name
                      ? ` · Toss: ${match.toss_winner_code || match.toss_winner_name}, ${match.toss_decision} first`
                      : ''}
                  </span>
                </div>

                <div className="flex flex-wrap items-end justify-between gap-4">
                  <div className="min-w-[140px]">
                    <h2 className="font-display text-3xl sm:text-4xl font-extrabold uppercase leading-tight">
                      {activeInnings.batting_team_name}
                    </h2>
                  </div>

                  <div className="flex items-baseline gap-2.5">
                    <span className="font-display text-5xl sm:text-6xl font-extrabold tabular-nums leading-none">
                      {activeInnings.total_runs}/{activeInnings.total_wickets}
                    </span>
                    <span className="text-base text-[#C7DBD0] font-medium tabular-nums">
                      {activeInnings.overs_display} / {match.overs} ov
                    </span>
                  </div>
                </div>

                <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs sm:text-sm text-[#C9DBD0]">
                  <span>Run rate {activeInnings.run_rate}</span>
                  <span>Extras {activeInnings.extras_total}</span>
                  <span>
                    Bowler{' '}
                    <strong className="text-white font-semibold">
                      {activeInnings.current_bowler_name || '—'}
                    </strong>
                  </span>
                  {activeInnings.target_runs && (
                    <span className="text-[#F8E28C] font-semibold">
                      Need {activeInnings.runs_needed} off {activeInnings.balls_remaining} balls
                    </span>
                  )}
                </div>

                <div className="mt-5 pt-4 border-t border-white/15 flex items-center gap-2.5 flex-wrap">
                  <span className="text-xs text-[#AFC6B8] mr-1">This over</span>
                  {activeInnings.this_over?.length ? (
                    activeInnings.this_over.map((ball) => (
                      <span
                        key={ball.id}
                        className={`w-8 h-8 rounded-full inline-flex items-center justify-center text-xs font-bold ${
                          ball.badgeType === 'WICKET'
                            ? 'bg-[#D63A30] text-white'
                            : ball.badgeType === 'FOUR' || ball.badgeType === 'SIX'
                            ? 'bg-[#1F6A44] text-white border border-white/30'
                            : ball.badgeType === 'WIDE' || ball.badgeType === 'NO_BALL'
                            ? 'bg-[#FDF0D5] text-[#9A6B16]'
                            : 'bg-white text-[#141C17]'
                        }`}
                      >
                        {ball.label}
                      </span>
                    ))
                  ) : (
                    <span className="text-xs text-[#AFC6B8]">New over starting</span>
                  )}
                </div>
              </div>
            )}

            {/* Banner if match innings completed */}
            {matchFinished && (
              <div className="bg-[#E2F0E8] border border-[#B2D5C0] rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold text-[#144D31]">
                    {match.status === 'Completed'
                      ? `Match Completed: ${match.result_summary}`
                      : 'Both innings completed! Ready to publish official result.'}
                  </p>
                  {match.status === 'Completed' && match.man_of_the_match && (
                    <p className="text-xs font-bold text-[#0E3B25] mt-1">
                      Man of the Match (Auto): {match.man_of_the_match}
                      {matchState?.auto_motm?.summary
                        ? ` (${matchState.auto_motm.summary})`
                        : ''}
                    </p>
                  )}
                </div>
                <Link
                  to="/admin/match-results"
                  className="px-4 py-2 rounded-xl bg-[#165336] text-white text-xs font-semibold hover:bg-[#0E3B25]"
                >
                  {match.status === 'Completed' ? 'View match results' : 'Declare match result'}
                </Link>
              </div>
            )}

            {/* Prompt if next batter is needed after a wicket */}
            {missingBatterOnCrease && (
              <div className="bg-[#FDF0D5] border border-[#E7CE99] rounded-2xl p-4 flex flex-wrap items-center gap-3">
                <p className="text-xs font-semibold text-[#7A510B]">
                  Select incoming batter to continue:
                </p>
                <select
                  value={replacementBatterId}
                  onChange={(e) => setReplacementBatterId(e.target.value)}
                  className="bg-white border border-[#D8DDD8] rounded-xl px-3 py-1.5 text-sm"
                >
                  <option value="">Choose batter</option>
                  {availableBatters.map((p) => (
                    <option key={getPlayerId(p)} value={getPlayerId(p)}>
                      {p.name} ({p.role})
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  disabled={!replacementBatterId || busy}
                  onClick={handleAssignMissingBatter}
                  className="px-4 py-1.5 rounded-xl bg-[#165336] text-white text-xs font-semibold disabled:opacity-50 cursor-pointer"
                >
                  Send to crease
                </button>
              </div>
            )}

            {/* SCORING PAD Card */}
            {activeInnings && (
              <div className="bg-white rounded-2xl border border-[#E5E7E1] p-6">
                <div className="flex items-center justify-between mb-4">
                  <h2 className="font-display text-lg font-extrabold uppercase tracking-wide text-[#141C17]">
                    SCORING PAD
                  </h2>
                  <button
                    type="button"
                    disabled={busy || activeInnings.is_completed}
                    onClick={async () => {
                      const updated = await scoreService.swapStrike(selectedMatchId);
                      setMatchState(updated);
                    }}
                    className="text-xs font-semibold text-[#165336] hover:underline disabled:opacity-40 cursor-pointer"
                  >
                    Swap strike
                  </button>
                </div>

                {/* Row 1: 0, 1, 2, 3, 4, 6 */}
                <div className="grid grid-cols-3 sm:grid-cols-6 gap-2.5 mb-3">
                  {[
                    { runs: 0, label: 'DOT', green: false },
                    { runs: 1, label: 'RUN', green: false },
                    { runs: 2, label: 'RUNS', green: false },
                    { runs: 3, label: 'RUNS', green: false },
                    { runs: 4, label: 'FOUR', green: true },
                    { runs: 6, label: 'SIX', green: true },
                  ].map((btn) => (
                    <button
                      key={btn.runs}
                      type="button"
                      disabled={busy || activeInnings.is_completed || missingBatterOnCrease}
                      onClick={() => handleRecordBall({ runsOffBat: btn.runs, extraType: 'none' })}
                      className={`py-3.5 px-2 rounded-xl border text-center transition-colors disabled:opacity-50 cursor-pointer ${
                        btn.green
                          ? 'bg-[#DDF0E4] border-[#A7CEB6] text-[#144D31] hover:bg-[#CFE8D8]'
                          : 'bg-white border-[#D8DDD8] text-[#141C17] hover:bg-[#F5F7F4]'
                      }`}
                    >
                      <span className="block text-base font-extrabold leading-none">
                        {btn.runs}
                      </span>
                      <span className="block text-[10px] font-semibold tracking-wider uppercase mt-1 opacity-80">
                        {btn.label}
                      </span>
                    </button>
                  ))}
                </div>

                {/* Row 2: WD, NB, BYE, WICKET */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 mb-4">
                  <button
                    type="button"
                    disabled={busy || activeInnings.is_completed || missingBatterOnCrease}
                    onClick={() => setExtraMenu((prev) => (prev === 'wide' ? null : 'wide'))}
                    className="py-3.5 px-3 rounded-xl bg-[#FDF0D5] border border-[#E6CE9B] text-[#7D5510] hover:bg-[#FAE6BD] transition-colors disabled:opacity-50 cursor-pointer"
                  >
                    <span className="block text-sm font-extrabold">WD</span>
                    <span className="block text-[10px] font-semibold uppercase tracking-wider mt-0.5">
                      WIDE
                    </span>
                  </button>

                  <button
                    type="button"
                    disabled={busy || activeInnings.is_completed || missingBatterOnCrease}
                    onClick={() => setExtraMenu((prev) => (prev === 'no_ball' ? null : 'no_ball'))}
                    className="py-3.5 px-3 rounded-xl bg-[#FDF0D5] border border-[#E6CE9B] text-[#7D5510] hover:bg-[#FAE6BD] transition-colors disabled:opacity-50 cursor-pointer"
                  >
                    <span className="block text-sm font-extrabold">NB</span>
                    <span className="block text-[10px] font-semibold uppercase tracking-wider mt-0.5">
                      NO BALL
                    </span>
                  </button>

                  <button
                    type="button"
                    disabled={busy || activeInnings.is_completed || missingBatterOnCrease}
                    onClick={() => setExtraMenu((prev) => (prev === 'bye' ? null : 'bye'))}
                    className="py-3.5 px-3 rounded-xl bg-[#FDF0D5] border border-[#E6CE9B] text-[#7D5510] hover:bg-[#FAE6BD] transition-colors disabled:opacity-50 cursor-pointer"
                  >
                    <span className="block text-sm font-extrabold">BYE</span>
                    <span className="block text-[10px] font-semibold uppercase tracking-wider mt-0.5">
                      1+ RUNS / LB
                    </span>
                  </button>

                  <button
                    type="button"
                    disabled={busy || activeInnings.is_completed || missingBatterOnCrease}
                    onClick={openWicketDialog}
                    className="py-3.5 px-3 rounded-xl bg-[#FCE7E6] border border-[#E8B2AF] text-[#9E241E] hover:bg-[#F9D6D4] transition-colors disabled:opacity-50 cursor-pointer"
                  >
                    <span className="block text-sm font-extrabold">W</span>
                    <span className="block text-[10px] font-semibold uppercase tracking-wider mt-0.5">
                      WICKET
                    </span>
                  </button>
                </div>

                {/* Extra runs quick drawer */}
                {extraMenu === 'wide' && (
                  <div className="mb-4 p-3 rounded-xl bg-[#FDF7EA] border border-[#E6CE9B] flex flex-wrap items-center gap-2">
                    <span className="text-xs font-semibold text-[#7D5510] mr-1">
                      Wide + running runs:
                    </span>
                    {[0, 1, 2, 3, 4].map((r) => (
                      <button
                        key={r}
                        type="button"
                        onClick={() =>
                          handleRecordBall({ extraType: 'wide', extraRuns: r, runsOffBat: 0 })
                        }
                        className="px-3 py-1.5 rounded-lg bg-white border border-[#DFC58E] text-xs font-bold text-[#7D5510] hover:bg-[#FDF0D5] cursor-pointer"
                      >
                        WD + {r}
                      </button>
                    ))}
                  </div>
                )}

                {extraMenu === 'no_ball' && (
                  <div className="mb-4 p-3 rounded-xl bg-[#FDF7EA] border border-[#E6CE9B] flex flex-wrap items-center gap-2">
                    <span className="text-xs font-semibold text-[#7D5510] mr-1">
                      No ball + runs off bat:
                    </span>
                    {[0, 1, 2, 3, 4, 6].map((r) => (
                      <button
                        key={r}
                        type="button"
                        onClick={() =>
                          handleRecordBall({ extraType: 'no_ball', runsOffBat: r, extraRuns: 0 })
                        }
                        className="px-3 py-1.5 rounded-lg bg-white border border-[#DFC58E] text-xs font-bold text-[#7D5510] hover:bg-[#FDF0D5] cursor-pointer"
                      >
                        NB + {r}
                      </button>
                    ))}
                  </div>
                )}

                {extraMenu === 'bye' && (
                  <div className="mb-4 p-3 rounded-xl bg-[#FDF7EA] border border-[#E6CE9B] space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-semibold text-[#7D5510] w-16">Bye:</span>
                      {[1, 2, 3, 4].map((r) => (
                        <button
                          key={r}
                          type="button"
                          onClick={() =>
                            handleRecordBall({ extraType: 'bye', extraRuns: r, runsOffBat: 0 })
                          }
                          className="px-3 py-1 rounded-lg bg-white border border-[#DFC58E] text-xs font-bold text-[#7D5510] hover:bg-[#FDF0D5] cursor-pointer"
                        >
                          B{r}
                        </button>
                      ))}
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-semibold text-[#7D5510] w-16">Leg bye:</span>
                      {[1, 2, 3, 4].map((r) => (
                        <button
                          key={r}
                          type="button"
                          onClick={() =>
                            handleRecordBall({ extraType: 'leg_bye', extraRuns: r, runsOffBat: 0 })
                          }
                          className="px-3 py-1 rounded-lg bg-white border border-[#DFC58E] text-xs font-bold text-[#7D5510] hover:bg-[#FDF0D5] cursor-pointer"
                        >
                          LB{r}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Row 3: Undo, Change bowler, End innings */}
                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    disabled={busy || !activeInnings.ball_by_ball?.length}
                    onClick={handleUndo}
                    className="px-4 py-2 rounded-xl border border-[#D8DDD8] text-xs font-semibold text-[#2A352F] hover:bg-[#F3F5F1] disabled:opacity-45 cursor-pointer"
                  >
                    Undo last ball
                  </button>

                  <button
                    type="button"
                    disabled={busy || activeInnings.is_completed}
                    onClick={() => {
                      setNewBowlerId(String(activeInnings.current_bowler_id || ''));
                      setBowlerModalOpen(true);
                    }}
                    className="px-4 py-2 rounded-xl border border-[#D8DDD8] text-xs font-semibold text-[#2A352F] hover:bg-[#F3F5F1] disabled:opacity-45 cursor-pointer"
                  >
                    Change bowler
                  </button>

                  <button
                    type="button"
                    disabled={busy || activeInnings.is_completed}
                    onClick={handleEndInnings}
                    className="px-4 py-2 rounded-xl border border-[#D8DDD8] text-xs font-semibold text-[#2A352F] hover:bg-[#F3F5F1] disabled:opacity-45 cursor-pointer"
                  >
                    End innings
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Right Column: Batting Card + Ball by Ball */}
          <div className="xl:col-span-6 space-y-5">
            {activeInnings && (
              <div className="bg-white rounded-2xl border border-[#E5E7E1] p-6">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                  <h2 className="font-display text-lg font-extrabold uppercase tracking-wide text-[#141C17]">
                    {rightTab === 'batting'
                      ? `BATTING · ${activeInnings.batting_team_name.toUpperCase()}`
                      : `BOWLING · ${activeInnings.bowling_team_name.toUpperCase()}`}
                  </h2>
                  <div className="inline-flex rounded-xl bg-[#F2F4EF] p-1 text-xs font-semibold">
                    <button
                      type="button"
                      onClick={() => setRightTab('batting')}
                      className={`px-3 py-1 rounded-lg cursor-pointer ${
                        rightTab === 'batting'
                          ? 'bg-white text-[#141C17] shadow-2xs'
                          : 'text-[#606D64]'
                      }`}
                    >
                      Batting
                    </button>
                    <button
                      type="button"
                      onClick={() => setRightTab('bowling')}
                      className={`px-3 py-1 rounded-lg cursor-pointer ${
                        rightTab === 'bowling'
                          ? 'bg-white text-[#141C17] shadow-2xs'
                          : 'text-[#606D64]'
                      }`}
                    >
                      Bowling
                    </button>
                  </div>
                </div>

                {rightTab === 'batting' ? (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-[#EEF0EB] text-[11px] font-semibold uppercase tracking-wider text-[#6E7A72]">
                          <th className="py-2.5 pr-3">BATTER</th>
                          <th className="py-2.5 px-2 text-right">R</th>
                          <th className="py-2.5 px-2 text-right">B</th>
                          <th className="py-2.5 px-2 text-right">4S</th>
                          <th className="py-2.5 px-2 text-right">6S</th>
                          <th className="py-2.5 pl-2 text-right">SR</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#F1F3EE] text-sm tabular-nums">
                        {activeInnings.batting_card.map((b) => (
                          <tr key={b.player_id}>
                            <td className="py-3 pr-3">
                              <p className="font-semibold text-[#141C17]">
                                {b.name}
                                {b.is_striker ? ' *' : ''}
                              </p>
                              <span
                                className={`inline-flex mt-1 px-2.5 py-0.5 rounded-full text-[11px] font-medium ${
                                  b.is_out
                                    ? 'bg-[#EEF0EB] text-[#4A524D]'
                                    : 'bg-[#E2F0E8] text-[#1A5E3B]'
                                }`}
                              >
                                {b.is_out ? b.dismissal_text : 'not out'}
                              </span>
                            </td>
                            <td className="py-3 px-2 text-right font-bold text-[#141C17]">
                              {b.runs}
                            </td>
                            <td className="py-3 px-2 text-right text-[#46524B]">{b.balls}</td>
                            <td className="py-3 px-2 text-right text-[#46524B]">{b.fours}</td>
                            <td className="py-3 px-2 text-right text-[#46524B]">{b.sixes}</td>
                            <td className="py-3 pl-2 text-right text-[#46524B]">
                              {b.strike_rate}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-[#EEF0EB] text-[11px] font-semibold uppercase tracking-wider text-[#6E7A72]">
                          <th className="py-2.5 pr-3">BOWLER</th>
                          <th className="py-2.5 px-2 text-right">O</th>
                          <th className="py-2.5 px-2 text-right">M</th>
                          <th className="py-2.5 px-2 text-right">R</th>
                          <th className="py-2.5 px-2 text-right">W</th>
                          <th className="py-2.5 pl-2 text-right">ECON</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#F1F3EE] text-sm tabular-nums">
                        {activeInnings.bowling_card.map((bw) => (
                          <tr key={bw.player_id}>
                            <td className="py-3 pr-3 font-semibold text-[#141C17]">
                              {bw.name}
                              {bw.is_current ? ' *' : ''}
                            </td>
                            <td className="py-3 px-2 text-right text-[#46524B]">{bw.overs}</td>
                            <td className="py-3 px-2 text-right text-[#46524B]">{bw.maidens}</td>
                            <td className="py-3 px-2 text-right text-[#46524B]">{bw.runs}</td>
                            <td className="py-3 px-2 text-right font-bold text-[#141C17]">
                              {bw.wickets}
                            </td>
                            <td className="py-3 pl-2 text-right text-[#46524B]">{bw.economy}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}

            {/* BALL BY BALL Card */}
            {activeInnings && (
              <div className="bg-white rounded-2xl border border-[#E5E7E1] p-6">
                <h2 className="font-display text-lg font-extrabold uppercase tracking-wide text-[#141C17] mb-4">
                  BALL BY BALL
                </h2>

                {!activeInnings.ball_by_ball?.length ? (
                  <p className="text-sm text-[#6B776E] py-6 text-center">
                    No deliveries bowled yet in this innings.
                  </p>
                ) : (
                  <div className="divide-y divide-[#F1F3EE] max-h-[380px] overflow-y-auto pr-1">
                    {activeInnings.ball_by_ball.map((ball) => (
                      <div
                        key={ball.id}
                        className="py-3 first:pt-0 last:pb-0 flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <p className="text-sm text-[#141C17]">
                            <span className="font-semibold text-[#606D64] mr-2 tabular-nums">
                              {ball.over_display}
                            </span>
                            {ball.commentary_text}
                          </p>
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
        </div>
      )}

      {/* Wicket Modal */}
      {wicketModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-[#E5E7E1] p-6 w-full max-w-md shadow-xl">
            <h3 className="font-display text-xl font-extrabold uppercase text-[#141C17] mb-4">
              RECORD WICKET
            </h3>
            <form onSubmit={handleWicketSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[#2E3A33] mb-1">
                  Dismissal type
                </label>
                <select
                  value={wicketType}
                  onChange={(e) => setWicketType(e.target.value)}
                  className="w-full border border-[#D8DDD8] rounded-xl px-3.5 py-2.5 text-sm"
                >
                  {WICKET_TYPES.map((w) => (
                    <option key={w.value} value={w.value}>
                      {w.label}
                    </option>
                  ))}
                </select>
              </div>

              {wicketType === 'run_out' && (
                <div>
                  <label className="block text-xs font-semibold text-[#2E3A33] mb-1">
                    Dismissed batter
                  </label>
                  <select
                    value={dismissedPlayerId}
                    onChange={(e) => setDismissedPlayerId(e.target.value)}
                    className="w-full border border-[#D8DDD8] rounded-xl px-3.5 py-2.5 text-sm"
                  >
                    <option value={activeInnings.striker_id}>
                      {activeInnings.striker_name} (Striker)
                    </option>
                    <option value={activeInnings.non_striker_id}>
                      {activeInnings.non_striker_name} (Non-striker)
                    </option>
                  </select>
                </div>
              )}

              {['caught', 'run_out', 'stumped'].includes(wicketType) && (
                <div>
                  <label className="block text-xs font-semibold text-[#2E3A33] mb-1">
                    Fielder (optional)
                  </label>
                  <select
                    value={fielderId}
                    onChange={(e) => setFielderId(e.target.value)}
                    className="w-full border border-[#D8DDD8] rounded-xl px-3.5 py-2.5 text-sm"
                  >
                    <option value="">Select fielder</option>
                    {activeBowlingRoster.map((p) => (
                      <option key={getPlayerId(p)} value={getPlayerId(p)}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-[#2E3A33] mb-1">
                  Incoming batter
                </label>
                <select
                  value={nextBatterId}
                  onChange={(e) => setNextBatterId(e.target.value)}
                  className="w-full border border-[#D8DDD8] rounded-xl px-3.5 py-2.5 text-sm"
                >
                  <option value="">Select later / All out</option>
                  {availableBatters.map((p) => (
                    <option key={getPlayerId(p)} value={getPlayerId(p)}>
                      {p.name} ({p.role})
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center gap-2.5 pt-2">
                <button
                  type="submit"
                  className="flex-1 bg-[#D63A30] hover:bg-[#B42A21] text-white font-semibold text-sm py-2.5 rounded-xl cursor-pointer"
                >
                  Confirm wicket
                </button>
                <button
                  type="button"
                  onClick={() => setWicketModalOpen(false)}
                  className="px-4 py-2.5 rounded-xl border border-[#D8DDD8] text-sm font-medium cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Change Bowler Modal */}
      {bowlerModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-[#E5E7E1] p-6 w-full max-w-md shadow-xl">
            <h3 className="font-display text-xl font-extrabold uppercase text-[#141C17] mb-1">
              SELECT BOWLER
            </h3>
            <p className="text-xs text-[#606D64] mb-4">
              Choose the bowler for the next over.
            </p>
            <form onSubmit={handleChangeBowlerSubmit} className="space-y-4">
              <select
                required
                value={newBowlerId}
                onChange={(e) => setNewBowlerId(e.target.value)}
                className="w-full border border-[#D8DDD8] rounded-xl px-3.5 py-2.5 text-sm"
              >
                <option value="">Select bowler</option>
                {activeBowlingRoster.map((p) => (
                  <option key={getPlayerId(p)} value={getPlayerId(p)}>
                    {p.name} ({p.role})
                    {getPlayerId(p) === Number(activeInnings?.current_bowler_id)
                      ? ' — Current'
                      : ''}
                  </option>
                ))}
              </select>

              <div className="flex items-center gap-2.5">
                <button
                  type="submit"
                  disabled={!newBowlerId || busy}
                  className="flex-1 bg-[#165336] hover:bg-[#0E3B25] text-white font-semibold text-sm py-2.5 rounded-xl cursor-pointer"
                >
                  Confirm bowler
                </button>
                <button
                  type="button"
                  onClick={() => setBowlerModalOpen(false)}
                  className="px-4 py-2.5 rounded-xl border border-[#D8DDD8] text-sm font-medium cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
