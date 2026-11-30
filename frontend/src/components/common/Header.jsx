import React from 'react';
import { Link } from 'react-router-dom';
import { formatTodayBadge } from '../../utils/formatters';

export default function Header({ subtitle, title, liveMatch }) {
  return (
    <header className="flex flex-wrap items-start justify-between gap-4 mb-6">
      <div>
        <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-[#66736A] mb-1">
          {subtitle || 'TAL PREMIER LEAGUE'}
        </p>
        <h1 className="font-display text-3xl sm:text-4xl font-extrabold uppercase tracking-tight text-[#141C17] leading-none">
          {title}
        </h1>
      </div>

      <div className="flex items-center gap-2.5 pt-1">
        {liveMatch && (
          <Link
            to={`/admin/live-scoring?matchId=${liveMatch.id}`}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#FCE7E6] text-[#B92D26] text-xs font-semibold hover:bg-[#FAD6D4] transition-colors"
          >
            <span className="w-1.5 h-1.5 rounded-full bg-[#D63A30] animate-pulse" />
            Match {liveMatch.match_number} live
          </Link>
        )}
        <span className="inline-flex items-center px-3.5 py-1.5 rounded-full bg-[#EAECE7] text-[#4B5550] text-xs font-medium">
          {formatTodayBadge()}
        </span>
      </div>
    </header>
  );
}
