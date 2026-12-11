import { useEffect, useState, useSyncExternalStore } from 'react';
import { socket } from './socket';
import type { RoomState, YouState } from '../../shared/types';

interface GameSnapshot {
  room: RoomState | null;
  you: YouState | null;
  /** serverTime - localTime, so countdowns agree across devices. */
  offset: number;
  connected: boolean;
  kicked: boolean;
}

let snap: GameSnapshot = { room: null, you: null, offset: 0, connected: socket.connected, kicked: false };
const listeners = new Set<() => void>();
const set = (patch: Partial<GameSnapshot>) => {
  snap = { ...snap, ...patch };
  listeners.forEach((l) => l());
};

socket.on('state', ({ room, you }: { room: RoomState; you: YouState | null }) =>
  set({ room, you, offset: room.serverNow - Date.now(), kicked: false }));
socket.on('connect', () => set({ connected: true }));
socket.on('disconnect', () => set({ connected: false }));
socket.on('kicked', () => set({ kicked: true, room: null, you: null }));

export function resetGame() {
  set({ room: null, you: null, kicked: false });
}

export function useGame(): GameSnapshot {
  return useSyncExternalStore(
    (l) => { listeners.add(l); return () => listeners.delete(l); },
    () => snap,
  );
}

/** Seconds remaining until a server timestamp, ticking 4x a second. */
export function useCountdown(deadline: number | null | undefined, offset: number): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!deadline) return;
    const t = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(t);
  }, [deadline]);
  if (!deadline) return 0;
  return Math.max(0, Math.ceil((deadline - (now + offset)) / 1000));
}
