import React, { useEffect, useState, useCallback } from 'react';
import { Outlet } from 'react-router-dom';
import Navbar from '../components/common/Navbar';
import { matchService } from '../services/matchService';
import { useLiveScore } from '../hooks/useLiveScore';

export default function ViewerLayout() {
  const [summary, setSummary] = useState({
    activeTournament: null,
    liveMatches: [],
    counts: { teams: 0, players: 0, matches: 0, played: 0, upcoming: 0, live: 0 },
  });

  const refreshSummary = useCallback(async () => {
    try {
      const data = await matchService.getPublicSummary();
      setSummary(data);
    } catch {
      // Keep previous summary
    }
  }, []);

  useEffect(() => {
    refreshSummary();
  }, [refreshSummary]);

  useLiveScore({
    onScoreUpdate: refreshSummary,
    onStatusChange: refreshSummary,
  });

  return (
    <div className="min-h-screen flex flex-col bg-[#F5F5F0]">
      <Navbar hasLiveMatch={(summary.liveMatches?.length || 0) > 0} />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-7">
        <Outlet context={{ publicSummary: summary, refreshSummary }} />
      </main>

      <footer className="border-t border-[#E2E5DD] bg-white/70 py-5 px-4 sm:px-6 mt-10">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-3 text-xs text-[#606D64]">
          <p className="font-semibold text-[#141C17]">
            TAL PREMIER LEAGUE (TPL) · Official Cricket Tournament Portal
          </p>
          <p>
            {summary.activeTournament
              ? `${summary.activeTournament.name} · ${summary.activeTournament.format}`
              : 'Live scores, fixtures, points table & statistics'}
          </p>
        </div>
      </footer>
    </div>
  );
}
