import { useEffect, useRef } from 'react';
import { io } from 'socket.io-client';

const SOCKET_URL = import.meta.env.VITE_SOCKET_URL || 'http://localhost:5000';

export function useLiveScore({
  matchId = null,
  onScoreUpdate = null,
  onStatusChange = null,
  onPointsUpdate = null,
} = {}) {
  const callbacksRef = useRef({ onScoreUpdate, onStatusChange, onPointsUpdate });

  useEffect(() => {
    callbacksRef.current = { onScoreUpdate, onStatusChange, onPointsUpdate };
  }, [onScoreUpdate, onStatusChange, onPointsUpdate]);

  useEffect(() => {
    const socket = io(SOCKET_URL, {
      transports: ['websocket', 'polling'],
    });

    if (matchId) {
      socket.emit('join:match', matchId);
    }

    socket.on('score:update', (payload) => {
      callbacksRef.current.onScoreUpdate?.(payload);
    });

    socket.on('live:update', (payload) => {
      if (!matchId || Number(payload?.match?.id) === Number(matchId)) {
        callbacksRef.current.onScoreUpdate?.(payload);
      }
    });

    socket.on('match:status', (payload) => {
      callbacksRef.current.onStatusChange?.(payload);
    });

    socket.on('points:update', (payload) => {
      callbacksRef.current.onPointsUpdate?.(payload);
    });

    return () => {
      if (matchId) {
        socket.emit('leave:match', matchId);
      }
      socket.disconnect();
    };
  }, [matchId]);
}
