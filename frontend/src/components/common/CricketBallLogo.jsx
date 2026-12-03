import React from 'react';

export default function CricketBallLogo({ size = 40 }) {
  return (
    <img
      src="/logos/tpl-logo.jpg"
      alt="Tal Premier League (TPL) Logo"
      width={size}
      height={size}
      style={{ width: size, height: size }}
      className="rounded-full object-contain bg-white p-0.5 shrink-0 shadow-xs"
    />
  );
}
