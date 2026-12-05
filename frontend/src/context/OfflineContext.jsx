import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import api, { getStoredToken, isNetworkError } from '../services/api';
import { offlineStore } from '../utils/offlineStore';
import { tournamentService } from '../services/tournamentService';
import { teamService } from '../services/teamService';
import { playerService } from '../services/playerService';
import { matchService } from '../services/matchService';
import { scoreService } from '../services/scoreService';

const OfflineContext = createContext(null);

export function OfflineProvider({ children }) {
  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [queue, setQueue] = useState([]);
  const [syncing, setSyncing] = useState(false);
  const [preparing, setPreparing] = useState(false);
  const [syncError, setSyncError] = useState('');
  const [lastSyncAt, setLastSyncAt] = useState(null);
  const [lastCachedAt, setLastCachedAt] = useState(null);
  const syncingRef = useRef(false);

  const refreshQueue = useCallback(async () => {
    const items = await offlineStore.getQueue();
    setQueue(items);
    return items;
  }, []);

  const prefetchOfflineData = useCallback(async () => {
    if (!getStoredToken()) return;
    if (typeof navigator !== 'undefined' && !navigator.onLine) return;
    setPreparing(true);
    try {
      const [, , , matchRes] = await Promise.all([
        tournamentService.list(),
        teamService.list(),
        playerService.list(),
        matchService.list(),
        matchService.getAdminDashboard(),
        scoreService.getPointsTable(),
        scoreService.getStatistics(),
      ]);

      const matches = matchRes?.matches || [];
      const activeMatches = matches.filter((m) => m.status !== 'No Result').slice(0, 12);
      await Promise.all(
        activeMatches.map((m) =>
          Promise.all([
            matchService.getTossAndXI(m.id).catch(() => null),
            scoreService.getMatchState(m.id).catch(() => null),
          ])
        )
      );
      setLastCachedAt(new Date().toISOString());
    } catch {
      // Ignore transient prefetch errors
    } finally {
      setPreparing(false);
    }
  }, []);

  const syncQueue = useCallback(async () => {
    if (syncingRef.current) return;
    if (typeof navigator !== 'undefined' && !navigator.onLine) return;
    if (!getStoredToken()) return;

    const currentQueue = await offlineStore.getQueue();
    if (!currentQueue.length) {
      setQueue([]);
      return;
    }

    syncingRef.current = true;
    setSyncing(true);
    setSyncError('');
    let syncedCount = 0;

    try {
      for (const item of currentQueue) {
        try {
          await api.request({
            method: item.method,
            url: item.url,
            data: item.payload,
          });
          await offlineStore.removeQueueItem(item.id);
          syncedCount += 1;
        } catch (err) {
          if (isNetworkError(err)) {
            setIsOnline(false);
            break;
          }
          setSyncError(
            `Sync paused on "${item.label || item.url}": ${err.message}`
          );
          break;
        }
      }

      const remaining = await refreshQueue();
      if (syncedCount > 0) {
        setLastSyncAt(new Date().toISOString());
        if (remaining.length === 0) {
          await prefetchOfflineData();
        }
        if (typeof window !== 'undefined') {
          window.dispatchEvent(new CustomEvent('tpl-offline-synced'));
        }
      }
    } finally {
      syncingRef.current = false;
      setSyncing(false);
    }
  }, [prefetchOfflineData, refreshQueue]);

  const discardFailedFirstItem = useCallback(async () => {
    const items = await offlineStore.getQueue();
    if (!items.length) return;
    await offlineStore.removeQueueItem(items[0].id);
    setSyncError('');
    await refreshQueue();
  }, [refreshQueue]);

  useEffect(() => {
    refreshQueue();

    const handleOnline = () => {
      setIsOnline(true);
      syncQueue();
    };
    const handleOffline = () => {
      setIsOnline(false);
    };
    const handleQueueChange = () => {
      refreshQueue();
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    window.addEventListener('tpl-offline-queue-changed', handleQueueChange);

    // Attempt initial sync on mount if online
    syncQueue();

    const interval = setInterval(() => {
      if (navigator.onLine) {
        syncQueue();
      }
    }, 15000);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('tpl-offline-queue-changed', handleQueueChange);
      clearInterval(interval);
    };
  }, [refreshQueue, syncQueue]);

  return (
    <OfflineContext.Provider
      value={{
        isOnline,
        pendingCount: queue.length,
        queue,
        syncing,
        preparing,
        syncError,
        lastSyncAt,
        lastCachedAt,
        syncQueue,
        prefetchOfflineData,
        discardFailedFirstItem,
      }}
    >
      {children}
    </OfflineContext.Provider>
  );
}

export function useOffline() {
  const ctx = useContext(OfflineContext);
  if (!ctx) throw new Error('useOffline must be used inside OfflineProvider');
  return ctx;
}
