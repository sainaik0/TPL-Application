import React, { useEffect, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import Header from '../../components/common/Header';
import { matchService } from '../../services/matchService';
import { scoreService } from '../../services/scoreService';

export default function Reports() {
  const { tournamentSubtitle, liveMatch, activeTournament } = useOutletContext();
  const [matches, setMatches] = useState([]);
  const [selectedMatchId, setSelectedMatchId] = useState('');
  const [exporting, setExporting] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    matchService
      .list()
      .then((res) => {
        const list = res.matches || [];
        setMatches(list);
        if (list.length) {
          const preferred =
            list.find((m) => m.status === 'Completed') || list[0];
          setSelectedMatchId(String(preferred.id));
        }
      })
      .catch((err) => setError(err.message));
  }, []);

  const runExport = async (key, fn) => {
    setExporting(key);
    setError('');
    try {
      await fn();
    } catch (err) {
      setError(err.message);
    } finally {
      setExporting('');
    }
  };

  const selectedMatch = matches.find((m) => String(m.id) === String(selectedMatchId));

  return (
    <div>
      <Header subtitle={tournamentSubtitle} title="REPORTS" liveMatch={liveMatch} />

      {error && (
        <div className="mb-4 px-4 py-3 rounded-xl bg-[#FCE7E6] text-[#9E241E] text-sm">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
        {/* Card 1: Match Scorecard PDF */}
        <div className="bg-white rounded-2xl border border-[#E5E7E1] p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-start justify-between gap-2 mb-3">
              <h2 className="font-display text-lg font-extrabold uppercase tracking-wide text-[#141C17] leading-snug">
                MATCH SCORECARD
              </h2>
              <span className="px-2.5 py-0.5 rounded-full bg-[#E5EFF8] text-[#26619C] text-[11px] font-bold">
                PDF
              </span>
            </div>
            <p className="text-sm text-[#606D64] leading-relaxed mb-4">
              Full batting and bowling card, extras and fall of wickets for any completed or
              live match.
            </p>

            {matches.length > 0 && (
              <select
                value={selectedMatchId}
                onChange={(e) => setSelectedMatchId(e.target.value)}
                className="w-full bg-white border border-[#D8DDD8] rounded-xl px-3 py-2 text-xs mb-4"
              >
                {matches.map((m) => (
                  <option key={m.id} value={m.id}>
                    Match {m.match_number} · {m.team_a_name} vs {m.team_b_name}
                  </option>
                ))}
              </select>
            )}
          </div>

          <div>
            <button
              type="button"
              disabled={!selectedMatchId || exporting === 'scorecard'}
              onClick={() =>
                runExport('scorecard', () =>
                  scoreService.exportScorecardPdf(
                    selectedMatchId,
                    selectedMatch?.match_number
                  )
                )
              }
              className="bg-[#165336] hover:bg-[#0E3B25] disabled:opacity-50 text-white font-semibold text-xs px-5 py-2.5 rounded-xl transition-colors cursor-pointer"
            >
              {exporting === 'scorecard' ? 'Exporting...' : 'Export PDF'}
            </button>
          </div>
        </div>

        {/* Card 2: Points Table Excel */}
        <div className="bg-white rounded-2xl border border-[#E5E7E1] p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-start justify-between gap-2 mb-3">
              <h2 className="font-display text-lg font-extrabold uppercase tracking-wide text-[#141C17] leading-snug">
                POINTS TABLE
              </h2>
              <span className="px-2.5 py-0.5 rounded-full bg-[#E5EFF8] text-[#26619C] text-[11px] font-bold">
                Excel
              </span>
            </div>
            <p className="text-sm text-[#606D64] leading-relaxed mb-5">
              Standings with played, won, lost, points and net run rate.
            </p>
          </div>

          <div>
            <button
              type="button"
              disabled={!activeTournament || exporting === 'points'}
              onClick={() =>
                runExport('points', () =>
                  scoreService.exportPointsTableExcel(activeTournament?.id)
                )
              }
              className="bg-[#165336] hover:bg-[#0E3B25] disabled:opacity-50 text-white font-semibold text-xs px-5 py-2.5 rounded-xl transition-colors cursor-pointer"
            >
              {exporting === 'points' ? 'Exporting...' : 'Export Excel'}
            </button>
          </div>
        </div>

        {/* Card 3: Player Statistics Excel */}
        <div className="bg-white rounded-2xl border border-[#E5E7E1] p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-start justify-between gap-2 mb-3">
              <h2 className="font-display text-lg font-extrabold uppercase tracking-wide text-[#141C17] leading-snug">
                PLAYER STATISTICS
              </h2>
              <span className="px-2.5 py-0.5 rounded-full bg-[#E5EFF8] text-[#26619C] text-[11px] font-bold">
                Excel
              </span>
            </div>
            <p className="text-sm text-[#606D64] leading-relaxed mb-5">
              Runs, wickets, strike rate and economy for every player in the season.
            </p>
          </div>

          <div>
            <button
              type="button"
              disabled={!activeTournament || exporting === 'stats'}
              onClick={() =>
                runExport('stats', () =>
                  scoreService.exportPlayerStatsExcel(activeTournament?.id)
                )
              }
              className="bg-[#165336] hover:bg-[#0E3B25] disabled:opacity-50 text-white font-semibold text-xs px-5 py-2.5 rounded-xl transition-colors cursor-pointer"
            >
              {exporting === 'stats' ? 'Exporting...' : 'Export Excel'}
            </button>
          </div>
        </div>

        {/* Card 4: Tournament Summary PDF */}
        <div className="bg-white rounded-2xl border border-[#E5E7E1] p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-start justify-between gap-2 mb-3">
              <h2 className="font-display text-lg font-extrabold uppercase tracking-wide text-[#141C17] leading-snug">
                TOURNAMENT SUMMARY
              </h2>
              <span className="px-2.5 py-0.5 rounded-full bg-[#E5EFF8] text-[#26619C] text-[11px] font-bold">
                PDF
              </span>
            </div>
            <p className="text-sm text-[#606D64] leading-relaxed mb-5">
              Results, top performers and final standings, ready to share with teams.
            </p>
          </div>

          <div>
            <button
              type="button"
              disabled={!activeTournament || exporting === 'summary'}
              onClick={() =>
                runExport('summary', () =>
                  scoreService.exportTournamentSummaryPdf(activeTournament?.id)
                )
              }
              className="bg-[#165336] hover:bg-[#0E3B25] disabled:opacity-50 text-white font-semibold text-xs px-5 py-2.5 rounded-xl transition-colors cursor-pointer"
            >
              {exporting === 'summary' ? 'Exporting...' : 'Export PDF'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
