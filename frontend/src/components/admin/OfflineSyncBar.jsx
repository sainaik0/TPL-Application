import React from 'react';
import { CloudOff, RefreshCw, CheckCircle2, AlertTriangle, Download } from 'lucide-react';
import { useOffline } from '../../context/OfflineContext';

export default function OfflineSyncBar() {
  const {
    isOnline,
    pendingCount,
    syncing,
    preparing,
    syncError,
    lastCachedAt,
    syncQueue,
    prefetchOfflineData,
    discardFailedFirstItem,
  } = useOffline();

  if (isOnline && pendingCount === 0 && !syncError && !syncing) {
    return (
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2 px-4 py-2 rounded-xl bg-white border border-[#E5E7E1] text-xs text-[#4B5850]">
        <div className="flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-[#165336]" />
          <span>
            Online &amp; synced
            {lastCachedAt ? ' · Offline cache ready' : ''}
          </span>
        </div>
        <button
          type="button"
          onClick={prefetchOfflineData}
          disabled={preparing}
          className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg border border-[#D8DDD8] font-semibold text-[#144D31] hover:bg-[#F3F5F1] disabled:opacity-50 cursor-pointer"
        >
          <Download className="w-3.5 h-3.5" />
          {preparing ? 'Saving offline copy...' : 'Save offline copy'}
        </button>
      </div>
    );
  }

  if (!isOnline) {
    return (
      <div className="mb-4 px-4 py-3 rounded-xl bg-[#FDF0D5] border border-[#E6CE9B] text-[#7D5510] text-xs sm:text-sm flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <CloudOff className="w-4 h-4 shrink-0" />
          <span>
            <strong>Offline Mode:</strong> Toss &amp; Playing XI, Live Scoring, and Match
            Results work offline and will auto-sync when internet returns.
          </span>
        </div>
        {pendingCount > 0 && (
          <span className="px-3 py-1 rounded-full bg-white border border-[#DFC58E] text-xs font-bold tabular-nums">
            {pendingCount} queued
          </span>
        )}
      </div>
    );
  }

  return (
    <div className="mb-4 px-4 py-3 rounded-xl bg-[#E5EFF8] border border-[#BFD6EA] text-[#1E4F7D] text-xs sm:text-sm flex flex-wrap items-center justify-between gap-3">
      <div className="flex items-center gap-2.5">
        {syncError ? (
          <AlertTriangle className="w-4 h-4 text-[#B92D26] shrink-0" />
        ) : (
          <RefreshCw className={`w-4 h-4 shrink-0 ${syncing ? 'animate-spin' : ''}`} />
        )}
        <span>
          {syncError ? (
            <span className="text-[#9E241E] font-medium">{syncError}</span>
          ) : syncing ? (
            `Syncing ${pendingCount} offline update(s) to server...`
          ) : (
            `${pendingCount} offline update(s) waiting to sync.`
          )}
        </span>
      </div>

      <div className="flex items-center gap-2">
        <button
          type="button"
          disabled={syncing}
          onClick={syncQueue}
          className="px-3.5 py-1.5 rounded-lg bg-[#165336] text-white text-xs font-semibold hover:bg-[#0E3B25] disabled:opacity-50 cursor-pointer"
        >
          {syncing ? 'Syncing...' : 'Sync Now'}
        </button>
        {syncError && (
          <button
            type="button"
            onClick={discardFailedFirstItem}
            className="px-3 py-1.5 rounded-lg border border-[#D8DDD8] bg-white text-[#9E241E] text-xs font-semibold cursor-pointer"
          >
            Skip stuck item
          </button>
        )}
      </div>
    </div>
  );
}
