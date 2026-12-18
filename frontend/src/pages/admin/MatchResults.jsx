import React, { useEffect, useState, useCallback } from 'react';
import { useOutletContext } from 'react-router-dom';
import Header from '../../components/common/Header';
import Loader from '../../components/common/Loader';
import { matchService } from '../../services/matchService';
import { scoreService } from '../../services/scoreService';

function formatResultLine(m) {
  const inn1 = m.innings?.[0];
  const inn2 = m.innings?.[1];
  if (inn1 && inn2) {
    if (m.winner_team_id) {
      const firstIsWinner = Number(inn1.batting_team_id) === Number(m.winner_team_id);
      const w = firstIsWinner ? inn1 : inn2;
      const l = firstIsWinner ? inn2 : inn1;
      return `${w.batting_team_name} ${w.total_runs}/${w.total_wickets} beat ${l.batting_team_name} ${l.total_runs}/${l.total_wickets}`;
    }
    return `${inn1.batting_team_name} ${inn1.total_runs}/${inn1.total_wickets} vs ${inn2.batting_team_name} ${inn2.total_runs}/${inn2.total_wickets}`;
  }
  return m.result_summary || `${m.team_a_name} vs ${m.team_b_name}`;
}

export default function MatchResults() {
  const { tournamentSubtitle, liveMatch, refreshHeader } = useOutletContext();
  const [matches, setMatches] = useState([]);
  const [autoMotm, setAutoMotm] = useState(null);
  const [loading, setLoading] = useState(true);

  const [selectedMatchId, setSelectedMatchId] = useState('');
  const [winnerTeamId, setWinnerTeamId] = useState('');
  const [resultMargin, setResultMargin] = useState('');
  const [resultType, setResultType] = useState('runs');
  const [selectedMotmId, setSelectedMotmId] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const loadMatches = useCallback(async () => {
    try {
      const res = await matchService.list();
      const list = res.matches || [];
      setMatches(list);
      if (list.length) {
        const preferred =
          list.find((m) => m.status === 'Live') ||
          list.find((m) => m.status === 'Upcoming') ||
          list[0];
        setSelectedMatchId((prev) => prev || String(preferred.id));
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadMatches();
  }, [loadMatches]);

  useEffect(() => {
    window.addEventListener('tpl-offline-synced', loadMatches);
    return () => window.removeEventListener('tpl-offline-synced', loadMatches);
  }, [loadMatches]);

  const selectedMatch = matches.find((m) => String(m.id) === String(selectedMatchId)) || null;

  useEffect(() => {
    if (!selectedMatch) return;
    setSelectedMotmId('');
    const inn1 = selectedMatch.innings?.[0];
    const inn2 = selectedMatch.innings?.[1];
    if (inn1 && inn2) {
      if (inn2.total_runs > inn1.total_runs) {
        setWinnerTeamId(String(inn2.batting_team_id));
        setResultType('wickets');
        setResultMargin(String(Math.max(1, 10 - inn2.total_wickets)));
      } else {
        // Compulsory chase rule: level scores (target not chased) also award win to bowling team
        const diff = Number(inn1.total_runs) - Number(inn2.total_runs);
        setWinnerTeamId(String(inn1.batting_team_id));
        setResultType('runs');
        setResultMargin(String(diff > 0 ? diff : 1));
      }
    } else {
      setWinnerTeamId(String(selectedMatch.winner_team_id || selectedMatch.team_a_id));
      setResultType(
        selectedMatch.result_type === 'tie' ? 'runs' : selectedMatch.result_type || 'runs'
      );
      setResultMargin(selectedMatch.result_margin ? String(selectedMatch.result_margin) : '');
    }

    scoreService
      .getMatchState(selectedMatch.id)
      .then((state) => {
        setAutoMotm(state?.auto_motm || null);
      })
      .catch(() => setAutoMotm(null));
  }, [selectedMatch]);

  const handlePublish = async (e) => {
    e.preventDefault();
    if (!selectedMatchId) return;
    setSaving(true);
    setError('');
    setMessage('');
    try {
      const res = await matchService.declareResult(selectedMatchId, {
        winnerTeamId: resultType === 'no_result' ? null : Number(winnerTeamId),
        resultMargin: ['no_result', 'super_over'].includes(resultType)
          ? null
          : Number(resultMargin || 0),
        resultType,
        manOfTheMatchPlayerId:
          resultType === 'no_result' || !selectedMotmId ? null : Number(selectedMotmId),
      });
      if (res?.auto_motm) setAutoMotm(res.auto_motm);
      await loadMatches();
      await refreshHeader();
      setMessage(
        res?._offlineQueued
          ? 'Match result saved offline — will auto-sync and finalize Man of the Match when internet returns.'
          : res?.match?.man_of_the_match
          ? `Match result published. Man of the Match automatically awarded to ${res.match.man_of_the_match}.`
          : 'Match result published and points table updated.'
      );
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const declaredResults = matches
    .filter((m) => m.status === 'Completed' || m.status === 'No Result')
    .sort((a, b) => b.match_number - a.match_number || b.id - a.id);

  const selectedSuggestion = autoMotm?.suggestions?.find(
    (s) => String(s.player_id) === String(selectedMotmId)
  );
  const activeMotm = selectedSuggestion || autoMotm;
  const inn1Match = selectedMatch?.innings?.[0];
  const inn2Match = selectedMatch?.innings?.[1];
  const isCompulsoryChaseWin = Boolean(
    inn1Match && inn2Match && Number(inn1Match.total_runs) === Number(inn2Match.total_runs)
  );

  const displayMotmName =
    resultType === 'no_result'
      ? 'Not applicable (No Result)'
      : activeMotm?.name || selectedMatch?.man_of_the_match || 'No performance recorded yet';

  return (
    <div>
      <Header subtitle={tournamentSubtitle} title="MATCH RESULT" liveMatch={liveMatch} />

      {error && (
        <div className="mb-4 px-4 py-3 rounded-xl bg-[#FCE7E6] text-[#9E241E] text-sm">
          {error}
        </div>
      )}
      {message && (
        <div className="mb-4 px-4 py-3 rounded-xl bg-[#E2F0E8] text-[#1A5E3B] text-sm font-medium">
          {message}
        </div>
      )}

      {loading ? (
        <Loader />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <div className="lg:col-span-5 bg-white rounded-2xl border border-[#E5E7E1] p-6">
            <h2 className="font-display text-lg font-extrabold uppercase tracking-wide text-[#141C17] mb-4">
              DECLARE RESULT
            </h2>

            {!matches.length ? (
              <p className="text-sm text-[#6B776E] py-8 text-center">
                No fixtures available yet.
              </p>
            ) : (
              <form onSubmit={handlePublish} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-[#2E3A33] mb-1.5">
                    Match
                  </label>
                  <select
                    value={selectedMatchId}
                    onChange={(e) => setSelectedMatchId(e.target.value)}
                    className="w-full bg-white border border-[#D8DDD8] rounded-xl px-3.5 py-2.5 text-sm"
                  >
                    {matches.map((m) => (
                      <option key={m.id} value={m.id}>
                        Match {m.match_number} · {m.team_a_name} vs {m.team_b_name} ({m.status})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#2E3A33] mb-1.5">
                    Winner
                  </label>
                  <select
                    value={winnerTeamId}
                    onChange={(e) => setWinnerTeamId(e.target.value)}
                    disabled={resultType === 'no_result'}
                    className="w-full bg-white border border-[#D8DDD8] rounded-xl px-3.5 py-2.5 text-sm disabled:bg-[#F3F4F0]"
                  >
                    {selectedMatch && (
                      <>
                        <option value={selectedMatch.team_a_id}>
                          {selectedMatch.team_a_name}
                        </option>
                        <option value={selectedMatch.team_b_id}>
                          {selectedMatch.team_b_name}
                        </option>
                      </>
                    )}
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-[#2E3A33] mb-1.5">
                      Margin
                    </label>
                    <input
                      type="number"
                      min={0}
                      disabled={['no_result', 'super_over'].includes(resultType)}
                      value={resultMargin}
                      onChange={(e) => setResultMargin(e.target.value)}
                      placeholder="12"
                      className="w-full bg-white border border-[#D8DDD8] rounded-xl px-3.5 py-2.5 text-sm disabled:bg-[#F3F4F0]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#2E3A33] mb-1.5">
                      By
                    </label>
                    <select
                      value={resultType}
                      onChange={(e) => setResultType(e.target.value)}
                      className="w-full bg-white border border-[#D8DDD8] rounded-xl px-3.5 py-2.5 text-sm"
                    >
                      <option value="runs">runs</option>
                      <option value="wickets">wickets</option>
                      <option value="super_over">super over</option>
                      <option value="no_result">no result</option>
                    </select>
                  </div>
                </div>

                {isCompulsoryChaseWin && inn1Match && (
                  <div className="rounded-xl bg-[#FDF6E7] border border-[#F2DFB6] px-3.5 py-2.5 text-xs text-[#6E4D12]">
                    Scores level ({inn1Match.total_runs} vs {inn2Match.total_runs}): chasing target{' '}
                    {Number(inn1Match.total_runs) + 1} is compulsory, so bowling team{' '}
                    <span className="font-semibold">{inn1Match.batting_team_name}</span> wins (1 run short).
                  </div>
                )}

                <div className="rounded-xl bg-[#F5F7F3] border border-[#DCE3DA] px-4 py-3 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[#2E3A33]">
                      Man of the Match
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-[#E2F0E8] text-[#1A5E3B] text-[10px] font-bold uppercase tracking-wider">
                      Auto-suggested · Non-repeating
                    </span>
                  </div>
                  <p className="text-sm font-bold text-[#141C17]">{displayMotmName}</p>
                  {resultType !== 'no_result' && activeMotm?.summary && (
                    <p className="text-xs text-[#606D64]">
                      Performance: {activeMotm.summary} · {activeMotm.points} pts
                    </p>
                  )}
                  {resultType !== 'no_result' && autoMotm?.skipped_previous_winner && (
                    <p className="text-[11px] text-[#7A5612] bg-[#FDF6E7] border border-[#F2DFB6] rounded-lg px-2.5 py-1.5">
                      {autoMotm.skipped_previous_winner} already won Man of the Match in an earlier match, so the next top eligible performer is auto-suggested.
                    </p>
                  )}
                  {resultType !== 'no_result' && autoMotm?.is_repeat && !selectedMotmId && (
                    <p className="text-[11px] text-[#606D64]">
                      All participating players have already won Man of the Match earlier in this tournament.
                    </p>
                  )}
                  {resultType !== 'no_result' && autoMotm?.suggestions?.length > 1 && (
                    <div className="pt-1">
                      <label className="block text-[11px] font-semibold text-[#4B5850] mb-1">
                        Suggested performers (previous tournament winners marked)
                      </label>
                      <select
                        value={selectedMotmId}
                        onChange={(e) => setSelectedMotmId(e.target.value)}
                        className="w-full bg-white border border-[#D8DDD8] rounded-lg px-2.5 py-1.5 text-xs"
                      >
                        <option value="">
                          Auto-suggested: {autoMotm.name} ({autoMotm.points} pts)
                        </option>
                        {autoMotm.suggestions.map((s) => (
                          <option
                            key={s.player_id}
                            value={s.player_id}
                            disabled={s.already_won_motm}
                          >
                            {s.name} · {s.points} pts ({s.summary})
                            {s.already_won_motm ? ' — Already won MotM' : ''}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                </div>

                <button
                  type="submit"
                  disabled={saving}
                  className="w-full bg-[#165336] hover:bg-[#0E3B25] disabled:opacity-60 text-white font-semibold text-sm py-3 rounded-xl cursor-pointer"
                >
                  {saving ? 'Publishing...' : 'Publish result'}
                </button>
              </form>
            )}
          </div>

          <div className="lg:col-span-7 bg-white rounded-2xl border border-[#E5E7E1] p-6">
            <h2 className="font-display text-lg font-extrabold uppercase tracking-wide text-[#141C17] mb-4">
              DECLARED RESULTS
            </h2>

            {!declaredResults.length ? (
              <p className="text-sm text-[#6B776E] py-10 text-center">
                No match results declared yet.
              </p>
            ) : (
              <div className="divide-y divide-[#F1F3EE]">
                {declaredResults.map((m) => (
                  <div key={m.id} className="py-4 first:pt-0 last:pb-0">
                    <p className="text-sm font-semibold text-[#141C17]">
                      {formatResultLine(m)}
                    </p>
                    <p className="text-xs text-[#6B776E] mt-1">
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
      )}
    </div>
  );
}
