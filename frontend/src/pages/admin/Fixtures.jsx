import React, { useEffect, useState, useCallback } from 'react';
import { useOutletContext } from 'react-router-dom';
import Header from '../../components/common/Header';
import Loader from '../../components/common/Loader';
import { matchService } from '../../services/matchService';
import { teamService } from '../../services/teamService';
import { tournamentService } from '../../services/tournamentService';
import { formatShortDate, formatTime12h } from '../../utils/formatters';

const STATUS_BADGE = {
  Live: 'bg-[#FCE7E6] text-[#B92D26]',
  Upcoming: 'bg-[#FDF0D5] text-[#9A6B16]',
  Completed: 'bg-[#E2F0E8] text-[#1A5E3B]',
  'No Result': 'bg-[#EEF0EB] text-[#4A524D]',
};

export default function Fixtures() {
  const { tournamentSubtitle, liveMatch, activeTournament, refreshHeader } = useOutletContext();
  const [tournaments, setTournaments] = useState([]);
  const [teams, setTeams] = useState([]);
  const [matches, setMatches] = useState([]);
  const [loading, setLoading] = useState(true);

  const [tournamentId, setTournamentId] = useState('');
  const [teamAId, setTeamAId] = useState('');
  const [teamBId, setTeamBId] = useState('');
  const [matchDate, setMatchDate] = useState('');
  const [matchTime, setMatchTime] = useState('14:00');
  const [venue, setVenue] = useState('');
  const [overs, setOvers] = useState(20);
  const [editingId, setEditingId] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const loadData = useCallback(async () => {
    try {
      const [trRes, tmRes, mRes] = await Promise.all([
        tournamentService.list(),
        teamService.list(),
        matchService.list(),
      ]);
      const trList = trRes.tournaments || [];
      const tmList = tmRes.teams || [];
      setTournaments(trList);
      setTeams(tmList);
      setMatches(mRes.matches || []);

      const active = trRes.activeTournament || trList[0] || null;
      if (active) {
        setTournamentId((prev) => prev || String(active.id));
        setOvers((prev) => prev || active.overs_per_innings);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const filteredTeams = teams.filter(
    (t) => !tournamentId || String(t.tournament_id) === String(tournamentId)
  );

  useEffect(() => {
    if (!editingId && filteredTeams.length >= 2) {
      if (!filteredTeams.some((t) => String(t.id) === String(teamAId))) {
        setTeamAId(String(filteredTeams[0].id));
      }
      if (!filteredTeams.some((t) => String(t.id) === String(teamBId))) {
        setTeamBId(String(filteredTeams[1].id));
      }
    }
  }, [filteredTeams, editingId, teamAId, teamBId]);

  const resetForm = () => {
    setEditingId(null);
    const active = tournaments.find((t) => String(t.id) === String(tournamentId)) || activeTournament;
    setOvers(active?.overs_per_innings || 20);
    setMatchDate('');
    setMatchTime('14:00');
    setVenue('');
    if (filteredTeams.length >= 2) {
      setTeamAId(String(filteredTeams[0].id));
      setTeamBId(String(filteredTeams[1].id));
    } else {
      setTeamAId('');
      setTeamBId('');
    }
  };

  const handleEdit = (m) => {
    setEditingId(m.id);
    setTournamentId(String(m.tournament_id));
    setTeamAId(String(m.team_a_id));
    setTeamBId(String(m.team_b_id));
    setMatchDate(String(m.match_date).slice(0, 10));
    setMatchTime(m.match_time);
    setVenue(m.venue);
    setOvers(m.overs);
    setError('');
    setMessage('');
  };

  const handleDelete = async (m) => {
    if (!window.confirm(`Delete Match ${m.match_number}: ${m.team_a_name} vs ${m.team_b_name}?`)) {
      return;
    }
    setError('');
    setMessage('');
    try {
      await matchService.remove(m.id);
      if (editingId === m.id) resetForm();
      await loadData();
      await refreshHeader();
      setMessage('Fixture deleted.');
    } catch (err) {
      setError(err.message);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (String(teamAId) === String(teamBId)) {
      setError('Team A and Team B must be different teams.');
      return;
    }
    setSaving(true);
    setError('');
    setMessage('');
    try {
      const payload = {
        tournamentId,
        teamAId,
        teamBId,
        matchDate,
        matchTime,
        venue,
        overs: Number(overs) || 20,
      };
      if (editingId) {
        await matchService.update(editingId, payload);
        setMessage('Fixture updated.');
      } else {
        await matchService.create(payload);
        setMessage('Match added to schedule.');
      }
      resetForm();
      await loadData();
      await refreshHeader();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <Header subtitle={tournamentSubtitle} title="MATCH SCHEDULING" liveMatch={liveMatch} />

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

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-8 bg-white rounded-2xl border border-[#E5E7E1] p-6">
          <h2 className="font-display text-lg font-extrabold uppercase tracking-wide text-[#141C17] mb-4">
            FIXTURES
          </h2>

          {loading ? (
            <Loader />
          ) : !matches.length ? (
            <p className="text-sm text-[#6B776E] py-10 text-center">
              No matches scheduled yet. Use the form on the right to add fixtures.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#EEF0EB] text-[11px] font-semibold uppercase tracking-wider text-[#6E7A72]">
                    <th className="py-3 pr-3">NO.</th>
                    <th className="py-3 px-3">MATCH</th>
                    <th className="py-3 px-3">DATE</th>
                    <th className="py-3 px-3">TIME</th>
                    <th className="py-3 px-3">VENUE</th>
                    <th className="py-3 px-3">STATUS</th>
                    <th className="py-3 pl-3 text-right">ACTIONS</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1F3EE] text-sm">
                  {matches.map((m) => (
                    <tr key={m.id} className="hover:bg-[#FAFBF8]">
                      <td className="py-3.5 pr-3 font-bold text-[#141C17] tabular-nums">
                        {m.match_number}
                      </td>
                      <td className="py-3.5 px-3 font-semibold text-[#141C17]">
                        {m.team_a_name} vs {m.team_b_name}
                      </td>
                      <td className="py-3.5 px-3 text-[#46524B] whitespace-nowrap">
                        {formatShortDate(m.match_date)}
                      </td>
                      <td className="py-3.5 px-3 text-[#46524B] whitespace-nowrap">
                        {formatTime12h(m.match_time)}
                      </td>
                      <td className="py-3.5 px-3 text-[#46524B]">{m.venue}</td>
                      <td className="py-3.5 px-3">
                        <span
                          className={`inline-flex px-3 py-1 rounded-full text-xs font-semibold ${
                            STATUS_BADGE[m.status] || STATUS_BADGE.Upcoming
                          }`}
                        >
                          {m.status}
                        </span>
                      </td>
                      <td className="py-3.5 pl-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => handleEdit(m)}
                            className="px-3 py-1.5 rounded-lg border border-[#D8DDD8] text-xs font-medium text-[#2A352F] hover:bg-[#F3F5F1] cursor-pointer"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(m)}
                            className="px-3 py-1.5 rounded-lg border border-[#D8DDD8] text-xs font-medium text-[#2A352F] hover:bg-[#FCE7E6] hover:text-[#B92D26] hover:border-[#F5C2BF] cursor-pointer"
                          >
                            Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="lg:col-span-4 bg-white rounded-2xl border border-[#E5E7E1] p-6">
          <h2 className="font-display text-lg font-extrabold uppercase tracking-wide text-[#141C17] mb-4">
            {editingId ? 'EDIT MATCH' : 'SCHEDULE A MATCH'}
          </h2>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-[#2E3A33] mb-1.5">
                Tournament
              </label>
              <select
                required
                value={tournamentId}
                onChange={(e) => {
                  const id = e.target.value;
                  setTournamentId(id);
                  const found = tournaments.find((t) => String(t.id) === id);
                  if (found) setOvers(found.overs_per_innings);
                }}
                className="w-full bg-white border border-[#D8DDD8] rounded-xl px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#165336]"
              >
                <option value="">Select tournament</option>
                {tournaments.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name} ({t.format})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#2E3A33] mb-1.5">
                Team A
              </label>
              <select
                required
                value={teamAId}
                onChange={(e) => setTeamAId(e.target.value)}
                className="w-full bg-white border border-[#D8DDD8] rounded-xl px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#165336]"
              >
                <option value="">Select Team A</option>
                {filteredTeams.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#2E3A33] mb-1.5">
                Team B
              </label>
              <select
                required
                value={teamBId}
                onChange={(e) => setTeamBId(e.target.value)}
                className="w-full bg-white border border-[#D8DDD8] rounded-xl px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#165336]"
              >
                <option value="">Select Team B</option>
                {filteredTeams.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[#2E3A33] mb-1.5">
                  Date
                </label>
                <input
                  type="date"
                  required
                  value={matchDate}
                  onChange={(e) => setMatchDate(e.target.value)}
                  className="w-full bg-white border border-[#D8DDD8] rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:border-[#165336]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#2E3A33] mb-1.5">
                  Time
                </label>
                <input
                  type="time"
                  required
                  value={matchTime}
                  onChange={(e) => setMatchTime(e.target.value)}
                  className="w-full bg-white border border-[#D8DDD8] rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:border-[#165336]"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#2E3A33] mb-1.5">
                Venue
              </label>
              <input
                type="text"
                required
                value={venue}
                onChange={(e) => setVenue(e.target.value)}
                placeholder="e.g. Tal Sports Ground"
                className="w-full bg-white border border-[#D8DDD8] rounded-xl px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#165336]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#2E3A33] mb-1.5">
                Overs
              </label>
              <input
                type="number"
                min={1}
                max={90}
                required
                value={overs}
                onChange={(e) => setOvers(e.target.value)}
                className="w-full bg-white border border-[#D8DDD8] rounded-xl px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#165336]"
              />
            </div>

            <div className="flex items-center gap-2 pt-1">
              <button
                type="submit"
                disabled={saving || filteredTeams.length < 2}
                className="flex-1 bg-[#165336] hover:bg-[#0E3B25] disabled:opacity-60 text-white font-semibold text-sm py-3 rounded-xl transition-colors cursor-pointer"
              >
                {saving ? 'Saving...' : editingId ? 'Update schedule' : 'Add to schedule'}
              </button>
              {editingId && (
                <button
                  type="button"
                  onClick={resetForm}
                  className="px-4 py-3 rounded-xl border border-[#D8DDD8] text-sm font-medium text-[#36423A] hover:bg-[#F3F5F1] cursor-pointer"
                >
                  Cancel
                </button>
              )}
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
