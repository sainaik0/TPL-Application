import React from 'react';
import { getInitials, resolveAssetUrl } from '../../utils/formatters';

export default function TeamBadge({ name, shortCode, logoUrl, color = '#1E4E8C', size = 'md' }) {
  const sizeClasses = {
    sm: 'w-8 h-8 text-xs',
    md: 'w-9 h-9 text-xs',
    lg: 'w-11 h-11 text-sm',
  };

  const resolvedUrl = resolveAssetUrl(logoUrl);
  const label = shortCode || getInitials(name);

  if (resolvedUrl) {
    return (
      <img
        src={resolvedUrl}
        alt={name || 'Badge'}
        className={`${sizeClasses[size] || sizeClasses.md} rounded-full object-cover border border-black/10 shrink-0 bg-white`}
      />
    );
  }

  return (
    <span
      style={{ backgroundColor: color || '#1E4E8C' }}
      className={`${sizeClasses[size] || sizeClasses.md} rounded-full inline-flex items-center justify-center font-bold text-white tracking-tight shrink-0`}
    >
      {label}
    </span>
  );
}
