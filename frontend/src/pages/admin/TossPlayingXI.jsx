import React, { useEffect, useState, useCallback } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import Header from '../../components/common/Header';
import Loader from '../../components/common/Loader';
import { matchService } from '../../services/matchService';

export default function TossPlayingXI() {
  const { tournamentSubtitle, liveMatch, refreshHeader } = useOutletContext();
  const [matches, setMatches] = useState([]);
  const [selectedMatchId, setSelectedMatchId] = useState('');
  const [matchDetail, setMatchDetail] = useState(null);
  const [teamAPlayers, setTeamAPlayers] = useState([]);
  const [teamBPlayers, setTeamBPlayers] = useState([]);
  const [teamASelected, setTeamASelected] = useState([]);
  const [teamBSelected, setTeamBSelected] = useState([]);
  const [tossWinnerId, setTossWinnerId] = useState('');
  const [tossDecision, setTossDecision] = useState('bat');
  const [loading, setLoading] = useState(true);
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
          list.find((m) => m.status === 'Upcoming') ||
          list.find((m) => m.status === 'Live') ||
          list[0];
        setSelectedMatchId((prev) => prev || String(preferred.id));
      } else {
        setLoading(false);
      }
    } catch (err) {
      setError(err.message);
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadMatches();
  }, [loadMatches]);

  const loadMatchTossAndXI = useCallback(async (matchId) => {
    if (!matchId) return;
    setLoading(true);
    setError('');
    try {
      const res = await matchService.getTossAndXI(matchId);
      setMatchDetail(res.match);
      setTeamAPlayers(res.teamAPlayers || []);
      setTeamBPlayers(res.teamBPlayers || []);

      const xi = res.playingXI || [];
      const aXI = xi
        .filter((x) => Number(x.team_id) === Number(res.match.team_a_id))
        .map((x) => x.player_id);
      const bXI = xi
        .filter((x) => Number(x.team_id) === Number(res.match.team_b_id))
        .map((x) => x.player_id);

      setTeamASelected(aXI);
      setTeamBSelected(bXI);
      setTossWinnerId(String(res.match.toss_winner_id || res.match.team_a_id));
      setTossDecision(res.match.toss_decision || 'bat');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (selectedMatchId) {
      loadMatchTossAndXI(selectedMatchId);
    }
  }, [selectedMatchId, loadMatchTossAndXI]);

  useEffect(() => {
    const onSynced = () => {
      loadMatches();
      if (selectedMatchId) loadMatchTossAndXI(selectedMatchId);
    };
    window.addEventListener('tpl-offline-synced', onSynced);
    return () => window.removeEventListener('tpl-offline-synced', onSynced);
  }, [loadMatches, loadMatchTossAndXI, selectedMatchId]);

  const togglePlayer = (teamSide, playerId) => {
    const setter = teamSide === 'A' ? setTeamASelected : setTeamBSelected;
    setter((prev) => {
      if (prev.includes(playerId)) {
        return prev.filter((id) => id !== playerId);
      }
      if (prev.length >= 11) {
        setError('Maximum 11 players can be selected in a Playing XI.');
        return prev;
      }
      setError('');
      return [...prev, playerId];
    });
  };

  const handleSave = async () => {
    if (!selectedMatchId) return;
    setSaving(true);
    setError('');
    setMessage('');
    try {
      const res = await matchService.saveTossAndXI(selectedMatchId, {
        tossWinnerId: Number(tossWinnerId),
        tossDecision,
        teamAPlayerIds: teamASelected,
        teamBPlayerIds: teamBSelected,
      });
      await refreshHeader();
      setMessage(
        res?._offlineQueued
          ? 'Toss and Playing XI saved offline — will auto-sync when internet returns.'
          : 'Toss and Playing XI saved successfully.'
      );
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <Header
        subtitle={tournamentSubtitle}
        title="TOSS AND PLAYING XI"
        liveMatch={liveMatch}
      />

      {error && (
        <div className="mb-4 px-4 py-3 rounded-xl bg-[#FCE7E6] text-[#9E241E] text-sm">
          {error}
        </div>
      )}
      {message && (
        <div className="mb-4 px-4 py-3 rounded-xl bg-[#E2F0E8] text-[#1A5E3B] text-sm font-medium flex flex-wrap items-center justify-between gap-2">
          <span>{message}</span>
          {selectedMatchId && (
            <Link
              to={`/admin/live-scoring?matchId=${selectedMatchId}`}
              className="underline font-semibold text-[#0E3B25]"
            >
              Proceed to live scoring →
            </Link>
          )}
        </div>
      )}

      {!matches.length && !loading ? (
        <div className="bg-white rounded-2xl border border-[#E5E7E1] p-10 text-center">
          <p className="text-sm text-[#6B776E]">
            No fixtures available yet. Schedule a match in Fixtures first.
          </p>
        </div>
      ) : (
        <>
          {/* Top Toss Card */}
          <div className="bg-white rounded-2xl border border-[#E5E7E1] p-5 mb-5">
            <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
              <div className="md:col-span-6">
                <label className="block text-xs font-semibold text-[#2E3A33] mb-1.5">
                  Match
                </label>
                <select
                  value={selectedMatchId}
                  onChange={(e) => {
                    setSelectedMatchId(e.target.value);
                    setMessage('');
                  }}
                  className="w-full bg-white border border-[#D8DDD8] rounded-xl px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#165336]"
                >
                  {matches.map((m) => (
                    <option key={m.id} value={m.id}>
                      Match {m.match_number} · {m.team_a_name} vs {m.team_b_name} ({m.status})
                    </option>
                  ))}
                </select>
              </div>

              <div className="md:col-span-3">
                <label className="block text-xs font-semibold text-[#2E3A33] mb-1.5">
                  Toss won by
                </label>
                <select
                  value={tossWinnerId}
                  onChange={(e) => setTossWinnerId(e.target.value)}
                  disabled={!matchDetail}
                  className="w-full bg-white border border-[#D8DDD8] rounded-xl px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#165336]"
                >
                  {matchDetail && (
                    <>
                      <option value={matchDetail.team_a_id}>
                        {matchDetail.team_a_name}
                      </option>
                      <option value={matchDetail.team_b_id}>
                        {matchDetail.team_b_name}
                      </option>
                    </>
                  )}
                </select>
              </div>

              <div className="md:col-span-3">
                <label className="block text-xs font-semibold text-[#2E3A33] mb-1.5">
                  Decision
                </label>
                <select
                  value={tossDecision}
                  onChange={(e) => setTossDecision(e.target.value)}
                  className="w-full bg-white border border-[#D8DDD8] rounded-xl px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#165336]"
                >
                  <option value="bat">Bat first</option>
                  <option value="bowl">Bowl first</option>
                </select>
              </div>
            </div>
          </div>

          {loading ? (
            <Loader />
          ) : (
            matchDetail && (
              <>
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 mb-5">
                  {/* Team A Select 11 */}
                  <div className="bg-white rounded-2xl border border-[#E5E7E1] p-6">
                    <div className="flex items-center justify-between gap-2 mb-4">
                      <h2 className="font-display text-lg font-extrabold uppercase tracking-wide text-[#141C17]">
                        {matchDetail.team_a_name.toUpperCase()} · SELECT 11
                      </h2>
                      <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-[#E2F0E8] text-[#1A5E3B] tabular-nums">
                        {teamASelected.length} / 11
                      </span>
                    </div>

                    {!teamAPlayers.length ? (
                      <p className="text-sm text-[#6B776E] py-8 text-center">
                        No players registered for {matchDetail.team_a_name}.
                      </p>
                    ) : (
                      <div className="divide-y divide-[#F1F3EE]">
                        {teamAPlayers.map((p) => {
                          const checked = teamASelected.includes(p.id);
                          return (
                            <label
                              key={p.id}
                              className="py-2.5 flex items-center justify-between gap-3 cursor-pointer hover:bg-[#FAFBF8] px-1 rounded-lg"
                            >
                              <div className="flex items-center gap-3">
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  onChange={() => togglePlayer('A', p.id)}
                                  className="w-4 h-4 rounded accent-[#1D6BD8] cursor-pointer"
                                />
                                <span className="text-sm font-medium text-[#141C17]">
                                  {p.name}
                                </span>
                              </div>
                              <span className="inline-flex px-3 py-0.5 rounded-full bg-[#EEF0EB] text-[#4A524D] text-xs font-medium">
                                {p.role}
                              </span>
                            </label>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {/* Team B Select 11 */}
                  <div className="bg-white rounded-2xl border border-[#E5E7E1] p-6">
                    <div className="flex items-center justify-between gap-2 mb-4">
                      <h2 className="font-display text-lg font-extrabold uppercase tracking-wide text-[#141C17]">
                        {matchDetail.team_b_name.toUpperCase()} · SELECT 11
                      </h2>
                      <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-[#E2F0E8] text-[#1A5E3B] tabular-nums">
                        {teamBSelected.length} / 11
                      </span>
                    </div>

                    {!teamBPlayers.length ? (
                      <p className="text-sm text-[#6B776E] py-8 text-center">
                        No players registered for {matchDetail.team_b_name}.
                      </p>
                    ) : (
                      <div className="divide-y divide-[#F1F3EE]">
                        {teamBPlayers.map((p) => {
                          const checked = teamBSelected.includes(p.id);
                          return (
                            <label
                              key={p.id}
                              className="py-2.5 flex items-center justify-between gap-3 cursor-pointer hover:bg-[#FAFBF8] px-1 rounded-lg"
                            >
                              <div className="flex items-center gap-3">
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  onChange={() => togglePlayer('B', p.id)}
                                  className="w-4 h-4 rounded accent-[#1D6BD8] cursor-pointer"
                                />
                                <span className="text-sm font-medium text-[#141C17]">
                                  {p.name}
                                </span>
                              </div>
                              <span className="inline-flex px-3 py-0.5 rounded-full bg-[#EEF0EB] text-[#4A524D] text-xs font-medium">
                                {p.role}
                              </span>
                            </label>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>

                <div>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={handleSave}
                    className="bg-[#165336] hover:bg-[#0E3B25] disabled:opacity-60 text-white font-semibold text-sm px-6 py-3 rounded-xl transition-colors cursor-pointer"
                  >
                    {saving ? 'Saving...' : 'Save toss and playing XI'}
                  </button>
                </div>
              </>
            )
          )}
        </>
      )}
    </div>
  );
}
