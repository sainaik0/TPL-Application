import React, { useEffect, useState, useCallback } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { Menu, X } from 'lucide-react';
import CricketBallLogo from '../components/common/CricketBallLogo';
import OfflineSyncBar from '../components/admin/OfflineSyncBar';
import { useAuth } from '../context/AuthContext';
import { useOffline } from '../context/OfflineContext';
import { matchService } from '../services/matchService';
import { useLiveScore } from '../hooks/useLiveScore';
import { getInitials } from '../utils/formatters';

const NAV_ITEMS = [
  { to: '/admin/dashboard', label: 'Dashboard' },
  { to: '/admin/tournaments', label: 'Tournaments' },
  { to: '/admin/teams', label: 'Teams' },
  { to: '/admin/players', label: 'Players' },
  { to: '/admin/fixtures', label: 'Fixtures' },
  { to: '/admin/toss-playing-xi', label: 'Toss and playing XI' },
  { to: '/admin/live-scoring', label: 'Live scoring', hasLiveDot: true },
  { to: '/admin/match-results', label: 'Match result' },
  { to: '/admin/points-table', label: 'Points table' },
  { to: '/admin/reports', label: 'Reports' },
];

export default function AdminLayout() {
  const { admin, logout } = useAuth();
  const { prefetchOfflineData } = useOffline();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [summary, setSummary] = useState({ activeTournament: null, liveMatches: [] });

  const loadHeaderContext = useCallback(async () => {
    try {
      const data = await matchService.getAdminDashboard();
      setSummary({
        activeTournament: data.activeTournament || null,
        liveMatches: data.liveMatches || [],
      });
    } catch {
      // Ignore header context failures on transient errors
    }
  }, []);

  useEffect(() => {
    loadHeaderContext();
    prefetchOfflineData();
  }, [loadHeaderContext, prefetchOfflineData]);

  useEffect(() => {
    window.addEventListener('tpl-offline-synced', loadHeaderContext);
    return () => window.removeEventListener('tpl-offline-synced', loadHeaderContext);
  }, [loadHeaderContext]);

  useLiveScore({
    onScoreUpdate: loadHeaderContext,
    onStatusChange: loadHeaderContext,
  });

  const liveMatch = summary.liveMatches?.[0] || null;
  const tournamentSubtitle = summary.activeTournament
    ? `${summary.activeTournament.name} · ${summary.activeTournament.format}`
    : 'No active tournament';

  const handleSignOut = () => {
    logout();
    navigate('/admin/login');
  };

  const SidebarContent = (
    <div className="flex flex-col h-full bg-[#0E3B25] text-white w-60 select-none">
      <div className="px-5 pt-5 pb-4 flex items-center gap-3">
        <CricketBallLogo size={34} />
        <div>
          <p className="font-display text-lg font-extrabold tracking-wide uppercase leading-none">
            TPL ADMIN
          </p>
          <p className="text-[11px] text-[#A9C2B3] mt-0.5 leading-tight">
            Tal Premier League
          </p>
        </div>
      </div>

      <nav className="flex-1 px-3 space-y-0.5 overflow-y-auto">
        {NAV_ITEMS.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            onClick={() => setSidebarOpen(false)}
            className={({ isActive }) =>
              `flex items-center justify-between px-4 py-2 rounded-xl text-[13.5px] font-medium transition-colors ${
                isActive
                  ? 'bg-white text-[#0E3B25] font-semibold shadow-xs'
                  : 'text-[#D6E4DB] hover:bg-white/10 hover:text-white'
              }`
            }
          >
            <span>{item.label}</span>
            {item.hasLiveDot && liveMatch && (
              <span className="w-2 h-2 rounded-full bg-[#E03E36]" />
            )}
          </NavLink>
        ))}
      </nav>

      <div className="px-5 py-4 border-t border-white/10 space-y-2.5">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-full bg-[#D63A30] flex items-center justify-center text-xs font-bold text-white shrink-0">
            {getInitials(admin?.full_name || admin?.username || 'AD')}
          </div>
          <div className="min-w-0">
            <p className="text-sm font-semibold text-white truncate">
              {admin?.full_name || admin?.username || 'Admin'}
            </p>
            <p className="text-[11px] text-[#A9C2B3] truncate">
              {admin?.role || 'Administrator'}
            </p>
          </div>
        </div>

        <div className="flex flex-col gap-1.5 pt-1 text-xs">
          <button
            type="button"
            onClick={handleSignOut}
            className="text-left text-[#D6E4DB] hover:text-white underline underline-offset-4 cursor-pointer"
          >
            Sign out
          </button>
          <Link
            to="/"
            className="text-[#D6E4DB] hover:text-white underline underline-offset-4"
          >
            View fan site
          </Link>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[#F5F5F0]">
      {/* Desktop fixed sidebar */}
      <aside className="hidden lg:block shrink-0 sticky top-0 h-screen">
        {SidebarContent}
      </aside>

      {/* Mobile top bar & drawer */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="relative z-10 h-full">{SidebarContent}</div>
          <button
            type="button"
            aria-label="Close sidebar"
            className="flex-1 bg-black/40"
            onClick={() => setSidebarOpen(false)}
          />
        </div>
      )}

      <div className="flex-1 min-w-0 flex flex-col">
        <div className="lg:hidden bg-[#0E3B25] text-white px-4 h-14 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <CricketBallLogo size={26} />
            <span className="font-display font-bold text-lg tracking-wide uppercase">
              TPL ADMIN
            </span>
          </div>
          <button
            type="button"
            onClick={() => setSidebarOpen((p) => !p)}
            className="p-2 rounded-lg hover:bg-white/10"
            aria-label="Toggle navigation"
          >
            {sidebarOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>

        <main className="flex-1 p-5 sm:p-7 lg:p-8 max-w-[1440px] w-full mx-auto">
          <OfflineSyncBar />
          <Outlet context={{ tournamentSubtitle, liveMatch, activeTournament: summary.activeTournament, refreshHeader: loadHeaderContext }} />
        </main>
      </div>
    </div>
  );
}
