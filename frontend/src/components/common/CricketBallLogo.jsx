import React from 'react';

export default function CricketBallLogo({ size = 34 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="shrink-0"
      aria-hidden="true"
    >
      <circle cx="20" cy="20" r="19" fill="#C8332B" />
      <path
        d="M12.5 5.5C16.2 12.2 16.2 27.8 12.5 34.5"
        stroke="#F7EFEA"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeDasharray="2.3 2.5"
      />
      <path
        d="M27.5 5.5C23.8 12.2 23.8 27.8 27.5 34.5"
        stroke="#F7EFEA"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeDasharray="2.3 2.5"
      />
    </svg>
  );
}
