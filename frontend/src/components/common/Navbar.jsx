import React, { useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { Menu, X, Lock } from 'lucide-react';
import CricketBallLogo from './CricketBallLogo';

const VIEWER_LINKS = [
  { to: '/', label: 'Home', end: true },
  { to: '/live-score', label: 'Live Score' },
  { to: '/scorecard', label: 'Scorecard' },
  { to: '/commentary', label: 'Commentary' },
  { to: '/fixtures', label: 'Fixtures' },
  { to: '/results', label: 'Results' },
  { to: '/points-table', label: 'Points Table' },
  { to: '/teams-players', label: 'Teams & Players' },
  { to: '/statistics', label: 'Statistics' },
];

export default function Navbar({ hasLiveMatch = false }) {
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <header className="bg-[#0E3B25] text-white sticky top-0 z-40 border-b border-white/10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
        <Link to="/" className="flex items-center gap-2.5 shrink-0">
          <CricketBallLogo size={30} />
          <div className="leading-tight">
            <span className="font-display font-extrabold text-xl tracking-wide uppercase block leading-none">
              TPL
            </span>
            <span className="text-[10px] text-[#B7CEBF] tracking-wider uppercase block">
              Tal Premier League
            </span>
          </div>
        </Link>

        <nav className="hidden lg:flex items-center gap-1 overflow-x-auto">
          {VIEWER_LINKS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                `px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors inline-flex items-center gap-1.5 ${
                  isActive
                    ? 'bg-white text-[#0E3B25]'
                    : 'text-[#DCE7DF] hover:bg-white/10 hover:text-white'
                }`
              }
            >
              {item.label}
              {item.to === '/live-score' && hasLiveMatch && (
                <span className="w-2 h-2 rounded-full bg-[#E03E36] animate-pulse" />
              )}
            </NavLink>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          <Link
            to="/admin/login"
            className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-white/25 text-xs font-semibold text-white hover:bg-white/10 transition-colors"
          >
            <Lock className="w-3.5 h-3.5" />
            Admin Panel
          </Link>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            className="lg:hidden p-2 rounded-lg text-white hover:bg-white/10"
            aria-label="Toggle menu"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div className="lg:hidden border-t border-white/10 bg-[#0B2F1D] px-4 py-3 space-y-1">
          {VIEWER_LINKS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              onClick={() => setMobileOpen(false)}
              className={({ isActive }) =>
                `flex items-center justify-between px-3 py-2 rounded-lg text-sm font-medium ${
                  isActive ? 'bg-white text-[#0E3B25]' : 'text-[#DCE7DF] hover:bg-white/10'
                }`
              }
            >
              <span>{item.label}</span>
              {item.to === '/live-score' && hasLiveMatch && (
                <span className="w-2 h-2 rounded-full bg-[#E03E36]" />
              )}
            </NavLink>
          ))}
          <Link
            to="/admin/login"
            onClick={() => setMobileOpen(false)}
            className="flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-semibold text-[#F6E27F] hover:bg-white/10"
          >
            <Lock className="w-4 h-4" />
            Admin Panel
          </Link>
        </div>
      )}
    </header>
  );
}
