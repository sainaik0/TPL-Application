import React, { useEffect, useState, useCallback } from 'react';
import { useOutletContext } from 'react-router-dom';
import Header from '../../components/common/Header';
import Loader from '../../components/common/Loader';
import TeamBadge from '../../components/common/TeamBadge';
import { teamService } from '../../services/teamService';
import { tournamentService } from '../../services/tournamentService';

export default function Teams() {
  const { tournamentSubtitle, liveMatch, activeTournament, refreshHeader } = useOutletContext();
  const [tournaments, setTournaments] = useState([]);
  const [selectedTournamentId, setSelectedTournamentId] = useState('');
  const [teams, setTeams] = useState([]);
  const [loading, setLoading] = useState(true);

  const [name, setName] = useState('');
  const [captainName, setCaptainName] = useState('');
  const [formTournamentId, setFormTournamentId] = useState('');
  const [logoFile, setLogoFile] = useState(null);
  const [editingId, setEditingId] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const loadData = useCallback(async (tid) => {
    try {
      const [trRes, tmRes] = await Promise.all([
        tournamentService.list(),
        teamService.list(tid ? { tournamentId: tid } : {}),
      ]);
      const trList = trRes.tournaments || [];
      setTournaments(trList);
      setTeams(tmRes.teams || []);

      const defaultTid = tid || trRes.activeTournamentId || trList[0]?.id || '';
      setFormTournamentId((prev) => prev || String(defaultTid));
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData(selectedTournamentId);
  }, [loadData, selectedTournamentId]);

  const resetForm = () => {
    setEditingId(null);
    setName('');
    setCaptainName('');
    setLogoFile(null);
    setFormTournamentId(selectedTournamentId || String(activeTournament?.id || tournaments[0]?.id || ''));
  };

  const handleEdit = (team) => {
    setEditingId(team.id);
    setName(team.name);
    setCaptainName(team.captain_name);
    setFormTournamentId(String(team.tournament_id));
    setLogoFile(null);
    setError('');
    setMessage('');
  };

  const handleDelete = async (team) => {
    if (!window.confirm(`Delete team "${team.name}" and its squad players?`)) return;
    setError('');
    setMessage('');
    try {
      await teamService.remove(team.id);
      if (editingId === team.id) resetForm();
      await loadData(selectedTournamentId);
      await refreshHeader();
      setMessage('Team deleted.');
    } catch (err) {
      setError(err.message);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    setMessage('');
    try {
      const payload = {
        tournamentId: formTournamentId || activeTournament?.id,
        name,
        captainName,
        logoFile,
      };
      if (editingId) {
        await teamService.update(editingId, payload);
        setMessage('Team updated.');
      } else {
        await teamService.create(payload);
        setMessage('Team saved.');
      }
      resetForm();
      await loadData(selectedTournamentId);
      await refreshHeader();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const displayedTournament =
    tournaments.find((t) => String(t.id) === String(selectedTournamentId)) || activeTournament;

  return (
    <div>
      <Header subtitle={tournamentSubtitle} title="TEAM MANAGEMENT" liveMatch={liveMatch} />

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
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <h2 className="font-display text-lg font-extrabold uppercase tracking-wide text-[#141C17]">
              {displayedTournament ? `TEAMS IN ${displayedTournament.name.toUpperCase()}` : 'TEAMS'}
            </h2>

            {tournaments.length > 0 && (
              <select
                value={selectedTournamentId}
                onChange={(e) => setSelectedTournamentId(e.target.value)}
                className="bg-white border border-[#D8DDD8] rounded-xl px-3 py-1.5 text-xs font-medium text-[#2E3A33]"
              >
                <option value="">All tournaments</option>
                {tournaments.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            )}
          </div>

          {loading ? (
            <Loader />
          ) : !teams.length ? (
            <p className="text-sm text-[#6B776E] py-10 text-center">
              {tournaments.length === 0
                ? 'Create a tournament first, then add participating teams.'
                : 'No teams added yet. Use the Add Team form to register teams.'}
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#EEF0EB] text-[11px] font-semibold uppercase tracking-wider text-[#6E7A72]">
                    <th className="py-3 pr-4">TEAM</th>
                    <th className="py-3 px-3">CAPTAIN</th>
                    <th className="py-3 px-3">PLAYERS</th>
                    <th className="py-3 pl-3 text-right">ACTIONS</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1F3EE] text-sm">
                  {teams.map((team) => (
                    <tr key={team.id} className="hover:bg-[#FAFBF8]">
                      <td className="py-3.5 pr-4">
                        <div className="flex items-center gap-3">
                          <TeamBadge
                            name={team.name}
                            shortCode={team.short_code}
                            logoUrl={team.logo_url}
                            color={team.badge_color}
                          />
                          <div>
                            <p className="font-semibold text-[#141C17]">{team.name}</p>
                            {!selectedTournamentId && team.tournament_name && (
                              <p className="text-[11px] text-[#728077]">{team.tournament_name}</p>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="py-3.5 px-3 text-[#46524B]">{team.captain_name}</td>
                      <td className="py-3.5 px-3 text-[#46524B] tabular-nums">
                        {team.player_count ?? 0}
                      </td>
                      <td className="py-3.5 pl-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => handleEdit(team)}
                            className="px-3 py-1.5 rounded-lg border border-[#D8DDD8] text-xs font-medium text-[#2A352F] hover:bg-[#F3F5F1] cursor-pointer"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(team)}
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

        {/* Right Add/Edit Form */}
        <div className="lg:col-span-4 bg-white rounded-2xl border border-[#E5E7E1] p-6">
          <h2 className="font-display text-lg font-extrabold uppercase tracking-wide text-[#141C17] mb-4">
            {editingId ? 'EDIT TEAM' : 'ADD TEAM'}
          </h2>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-[#2E3A33] mb-1.5">
                Tournament
              </label>
              <select
                required
                value={formTournamentId}
                onChange={(e) => setFormTournamentId(e.target.value)}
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
                Team name
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Fort Falcons"
                className="w-full bg-white border border-[#D8DDD8] rounded-xl px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#165336]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#2E3A33] mb-1.5">
                Captain
              </label>
              <input
                type="text"
                required
                value={captainName}
                onChange={(e) => setCaptainName(e.target.value)}
                placeholder="Captain's full name"
                className="w-full bg-white border border-[#D8DDD8] rounded-xl px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#165336]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#2E3A33] mb-1.5">
                Team logo
              </label>
              <label className="flex items-center gap-3 bg-white border border-[#D8DDD8] rounded-xl px-3 py-2 text-xs text-[#4F5B53] cursor-pointer hover:border-[#165336]">
                <span className="px-3 py-1.5 rounded-lg bg-[#EFEFEF] border border-[#D2D6D1] font-medium text-[#222B25] shrink-0">
                  Choose File
                </span>
                <span className="truncate">
                  {logoFile ? logoFile.name : 'No file chosen'}
                </span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => setLogoFile(e.target.files?.[0] || null)}
                  className="hidden"
                />
              </label>
            </div>

            <div className="flex items-center gap-2 pt-1">
              <button
                type="submit"
                disabled={saving || tournaments.length === 0}
                className="flex-1 bg-[#165336] hover:bg-[#0E3B25] disabled:opacity-60 text-white font-semibold text-sm py-3 rounded-xl transition-colors cursor-pointer"
              >
                {saving ? 'Saving...' : editingId ? 'Update team' : 'Save team'}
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
