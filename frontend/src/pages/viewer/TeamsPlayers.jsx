import React, { useEffect, useState, useCallback } from 'react';
import Loader from '../../components/common/Loader';
import TeamBadge from '../../components/common/TeamBadge';
import { teamService } from '../../services/teamService';
import { playerService } from '../../services/playerService';

export default function TeamsPlayers() {
  const [teams, setTeams] = useState([]);
  const [players, setPlayers] = useState([]);
  const [selectedTeamId, setSelectedTeamId] = useState('');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  const loadData = useCallback(async () => {
    try {
      const [tmRes, plRes] = await Promise.all([
        teamService.list(),
        playerService.list(),
      ]);
      setTeams(tmRes.teams || []);
      setPlayers(plRes.players || []);
    } catch {
      setTeams([]);
      setPlayers([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const filteredPlayers = players.filter((p) => {
    const matchesTeam = !selectedTeamId || String(p.team_id) === String(selectedTeamId);
    const term = search.trim().toLowerCase();
    const matchesSearch =
      !term ||
      p.name.toLowerCase().includes(term) ||
      p.team_name.toLowerCase().includes(term) ||
      p.role.toLowerCase().includes(term);
    return matchesTeam && matchesSearch;
  });

  if (loading) return <Loader label="Loading teams and squads..." />;

  return (
    <div className="space-y-6">
      <div>
        <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-[#66736A]">
          SQUADS &amp; ROSTERS
        </p>
        <h1 className="font-display text-3xl sm:text-4xl font-extrabold uppercase text-[#141C17]">
          TEAMS &amp; PLAYERS
        </h1>
      </div>

      {!teams.length ? (
        <div className="bg-white rounded-2xl border border-[#E5E7E1] p-12 text-center">
          <p className="text-sm text-[#6B776E]">No teams registered yet.</p>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {teams.map((team) => {
              const isSelected = String(selectedTeamId) === String(team.id);
              return (
                <button
                  key={team.id}
                  type="button"
                  onClick={() =>
                    setSelectedTeamId((prev) =>
                      String(prev) === String(team.id) ? '' : String(team.id)
                    )
                  }
                  className={`text-left rounded-2xl border p-5 transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-[#0E3B25] text-white border-[#0E3B25]'
                      : 'bg-white text-[#141C17] border-[#E5E7E1] hover:border-[#165336]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <TeamBadge
                        name={team.name}
                        shortCode={team.short_code}
                        logoUrl={team.logo_url}
                        color={team.badge_color}
                        size="lg"
                      />
                      <div className="min-w-0">
                        <p className="font-display text-xl font-extrabold uppercase truncate">
                          {team.name}
                        </p>
                        <p
                          className={`text-xs truncate ${
                            isSelected ? 'text-[#C6D9CD]' : 'text-[#606D64]'
                          }`}
                        >
                          Captain: {team.captain_name}
                        </p>
                      </div>
                    </div>
                    <span
                      className={`px-2.5 py-1 rounded-full text-xs font-bold tabular-nums shrink-0 ${
                        isSelected
                          ? 'bg-white/15 text-white'
                          : 'bg-[#EEF0EB] text-[#4A524D]'
                      }`}
                    >
                      {team.player_count ?? 0} players
                    </span>
                  </div>
                </button>
              );
            })}
          </div>

          <div className="bg-white rounded-2xl border border-[#E5E7E1] p-6">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <h2 className="font-display text-lg font-extrabold uppercase text-[#141C17]">
                {selectedTeamId
                  ? `${teams.find((t) => String(t.id) === String(selectedTeamId))?.name.toUpperCase()} SQUAD`
                  : 'ALL PLAYERS'}
              </h2>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search player or role..."
                  className="bg-white border border-[#D8DDD8] rounded-xl px-3.5 py-2 text-xs focus:outline-none focus:border-[#165336]"
                />
                {selectedTeamId && (
                  <button
                    type="button"
                    onClick={() => setSelectedTeamId('')}
                    className="px-3 py-2 rounded-xl border border-[#D8DDD8] text-xs font-semibold text-[#2A352F] cursor-pointer"
                  >
                    Show all teams
                  </button>
                )}
              </div>
            </div>

            {!filteredPlayers.length ? (
              <p className="text-sm text-[#6B776E] py-8 text-center">No players found.</p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {filteredPlayers.map((p) => (
                  <div
                    key={p.id}
                    className="p-4 rounded-xl border border-[#ECEEE8] bg-[#FAFBF8] flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <TeamBadge
                        name={p.name}
                        logoUrl={p.photo_url}
                        color={p.badge_color || p.team_color}
                      />
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-[#141C17] truncate">{p.name}</p>
                        <p className="text-xs text-[#606D64] truncate">
                          #{p.jersey_number} · {p.team_name}
                        </p>
                      </div>
                    </div>
                    <span className="px-2.5 py-0.5 rounded-full bg-[#EEF0EB] text-[#4A524D] text-[11px] font-semibold shrink-0">
                      {p.role}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
