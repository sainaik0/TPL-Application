import React from 'react';

export default function CricketAnimatedBg({ variant = 'login' }) {
  return (
    <div
      className="pointer-events-none absolute inset-0 overflow-hidden select-none"
      aria-hidden="true"
    >
      {/* Floodlit cricket stadium background with smooth Ken Burns zoom/pan */}
      <img
        src="/images/cricket-hero-bg.jpg"
        alt=""
        className="tpl-ken-burns absolute inset-0 w-full h-full object-cover object-right opacity-75"
      />

      {/* Deep emerald readability scrim (darker on left for typography, brighter stadium on right) */}
      <div
        className={`absolute inset-0 ${
          variant === 'hero'
            ? 'bg-gradient-to-r from-[#0E3B25]/92 via-[#0E3B25]/72 to-[#072114]/68'
            : 'bg-gradient-to-r from-[#0E3B25]/92 via-[#0E3B25]/70 to-[#072114]/55'
        }`}
      />
      <div className="absolute inset-0 bg-gradient-to-t from-[#072114]/70 via-transparent to-[#0E3B25]/35" />

      {/* Animated stadium floodlight glow */}
      <div className="tpl-light-sweep absolute -top-24 -right-20 w-80 h-80 rounded-full bg-[#3BA86C]/25 blur-3xl" />
      <div className="tpl-light-sweep absolute -bottom-24 -left-16 w-72 h-72 rounded-full bg-[#1C6E42]/30 blur-3xl" />

      {/* Subtle rotating cricket pitch boundary ring */}
      <svg
        viewBox="0 0 240 240"
        className="tpl-spin-slow absolute -right-14 -bottom-14 w-72 h-72 opacity-15 text-white"
        fill="none"
      >
        <circle
          cx="120"
          cy="120"
          r="102"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeDasharray="8 8"
        />
        <circle
          cx="120"
          cy="120"
          r="72"
          stroke="currentColor"
          strokeWidth="1"
          strokeDasharray="4 6"
        />
      </svg>

      {/* Floating stitched cricket ball watermark */}
      <svg
        viewBox="0 0 80 80"
        className="tpl-float-slow absolute right-8 top-8 w-14 h-14 opacity-25"
        fill="none"
      >
        <circle cx="40" cy="40" r="34" fill="#C8332B" />
        <path
          d="M24 12C33 25 33 55 24 68"
          stroke="#FFFFFF"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeDasharray="4 4"
        />
        <path
          d="M56 12C47 25 47 55 56 68"
          stroke="#FFFFFF"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeDasharray="4 4"
        />
      </svg>
    </div>
  );
}
