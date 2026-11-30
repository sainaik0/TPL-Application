import React, { useEffect, useState, useCallback } from 'react';
import { useOutletContext } from 'react-router-dom';
import Header from '../../components/common/Header';
import Loader from '../../components/common/Loader';
import TeamBadge from '../../components/common/TeamBadge';
import { playerService } from '../../services/playerService';
import { teamService } from '../../services/teamService';

const ROLES = ['Batsman', 'Bowler', 'All-rounder', 'Wicketkeeper'];

export default function Players() {
  const { tournamentSubtitle, liveMatch, refreshHeader } = useOutletContext();
  const [teams, setTeams] = useState([]);
  const [players, setPlayers] = useState([]);
  const [loading, setLoading] = useState(true);

  const [filterTeamId, setFilterTeamId] = useState('');
  const [search, setSearch] = useState('');

  const [name, setName] = useState('');
  const [teamId, setTeamId] = useState('');
  const [role, setRole] = useState('Batsman');
  const [jerseyNumber, setJerseyNumber] = useState('');
  const [photoFile, setPhotoFile] = useState(null);
  const [editingId, setEditingId] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const loadData = useCallback(async () => {
    try {
      const [tmRes, plRes] = await Promise.all([
        teamService.list(),
        playerService.list({
          ...(filterTeamId ? { teamId: filterTeamId } : {}),
          ...(search.trim() ? { search: search.trim() } : {}),
        }),
      ]);
      const tmList = tmRes.teams || [];
      setTeams(tmList);
      setPlayers(plRes.players || []);
      setTeamId((prev) => prev || String(tmList[0]?.id || ''));
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [filterTeamId, search]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const resetForm = () => {
    setEditingId(null);
    setName('');
    setTeamId(String(teams[0]?.id || ''));
    setRole('Batsman');
    setJerseyNumber('');
    setPhotoFile(null);
  };

  const handleEdit = (p) => {
    setEditingId(p.id);
    setName(p.name);
    setTeamId(String(p.team_id));
    setRole(p.role);
    setJerseyNumber(String(p.jersey_number));
    setPhotoFile(null);
    setError('');
    setMessage('');
  };

  const handleDelete = async (p) => {
    if (!window.confirm(`Delete player "${p.name}"?`)) return;
    setError('');
    setMessage('');
    try {
      await playerService.remove(p.id);
      if (editingId === p.id) resetForm();
      await loadData();
      await refreshHeader();
      setMessage('Player deleted.');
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
        teamId,
        name,
        jerseyNumber: Number(jerseyNumber),
        role,
        photoFile,
      };
      if (editingId) {
        await playerService.update(editingId, payload);
        setMessage('Player updated.');
      } else {
        await playerService.create(payload);
        setMessage('Player saved.');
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
      <Header subtitle={tournamentSubtitle} title="PLAYER MANAGEMENT" liveMatch={liveMatch} />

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
              PLAYERS
            </h2>

            <div className="flex flex-wrap items-center gap-2">
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search player or jersey..."
                className="bg-white border border-[#D8DDD8] rounded-xl px-3 py-1.5 text-xs focus:outline-none focus:border-[#165336]"
              />
              <select
                value={filterTeamId}
                onChange={(e) => setFilterTeamId(e.target.value)}
                className="bg-white border border-[#D8DDD8] rounded-xl px-3 py-1.5 text-xs font-medium text-[#2E3A33]"
              >
                <option value="">All teams</option>
                {teams.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {loading ? (
            <Loader />
          ) : !players.length ? (
            <p className="text-sm text-[#6B776E] py-10 text-center">
              {teams.length === 0
                ? 'Add teams first before registering players.'
                : 'No players found. Add players using the form on the right.'}
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#EEF0EB] text-[11px] font-semibold uppercase tracking-wider text-[#6E7A72]">
                    <th className="py-3 pr-3">JERSEY</th>
                    <th className="py-3 px-3">PLAYER</th>
                    <th className="py-3 px-3">TEAM</th>
                    <th className="py-3 px-3">ROLE</th>
                    <th className="py-3 pl-3 text-right">ACTIONS</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1F3EE] text-sm">
                  {players.map((p) => (
                    <tr key={p.id} className="hover:bg-[#FAFBF8]">
                      <td className="py-3 pr-3 font-bold text-[#141C17] tabular-nums">
                        {p.jersey_number}
                      </td>
                      <td className="py-3 px-3">
                        <div className="flex items-center gap-3">
                          <TeamBadge
                            name={p.name}
                            logoUrl={p.photo_url}
                            color={p.badge_color || p.team_color}
                          />
                          <span className="font-semibold text-[#141C17]">{p.name}</span>
                        </div>
                      </td>
                      <td className="py-3 px-3 text-[#46524B]">{p.team_name}</td>
                      <td className="py-3 px-3">
                        <span className="inline-flex px-3 py-1 rounded-full bg-[#EEF0EB] text-[#4A524D] text-xs font-medium">
                          {p.role}
                        </span>
                      </td>
                      <td className="py-3 pl-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => handleEdit(p)}
                            className="px-3 py-1.5 rounded-lg border border-[#D8DDD8] text-xs font-medium text-[#2A352F] hover:bg-[#F3F5F1] cursor-pointer"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(p)}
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
            {editingId ? 'EDIT PLAYER' : 'ADD PLAYER'}
          </h2>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-[#2E3A33] mb-1.5">
                Player name
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Full name"
                className="w-full bg-white border border-[#D8DDD8] rounded-xl px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#165336]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#2E3A33] mb-1.5">
                Team
              </label>
              <select
                required
                value={teamId}
                onChange={(e) => setTeamId(e.target.value)}
                className="w-full bg-white border border-[#D8DDD8] rounded-xl px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#165336]"
              >
                <option value="">Select team</option>
                {teams.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div className="col-span-2">
                <label className="block text-xs font-semibold text-[#2E3A33] mb-1.5">
                  Role
                </label>
                <select
                  value={role}
                  onChange={(e) => setRole(e.target.value)}
                  className="w-full bg-white border border-[#D8DDD8] rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:border-[#165336]"
                >
                  {ROLES.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#2E3A33] mb-1.5">
                  Jersey
                </label>
                <input
                  type="number"
                  min={0}
                  max={999}
                  required
                  value={jerseyNumber}
                  onChange={(e) => setJerseyNumber(e.target.value)}
                  placeholder="10"
                  className="w-full bg-white border border-[#D8DDD8] rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:border-[#165336]"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#2E3A33] mb-1.5">
                Photo
              </label>
              <label className="flex items-center gap-3 bg-white border border-[#D8DDD8] rounded-xl px-3 py-2 text-xs text-[#4F5B53] cursor-pointer hover:border-[#165336]">
                <span className="px-3 py-1.5 rounded-lg bg-[#EFEFEF] border border-[#D2D6D1] font-medium text-[#222B25] shrink-0">
                  Choose File
                </span>
                <span className="truncate">
                  {photoFile ? photoFile.name : 'No file chosen'}
                </span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => setPhotoFile(e.target.files?.[0] || null)}
                  className="hidden"
                />
              </label>
            </div>

            <div className="flex items-center gap-2 pt-1">
              <button
                type="submit"
                disabled={saving || teams.length === 0}
                className="flex-1 bg-[#165336] hover:bg-[#0E3B25] disabled:opacity-60 text-white font-semibold text-sm py-3 rounded-xl transition-colors cursor-pointer"
              >
                {saving ? 'Saving...' : editingId ? 'Update player' : 'Save player'}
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
