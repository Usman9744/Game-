import { io } from 'socket.io-client';
import type { Ack } from '../../shared/types';

// Start with WebSocket, but fall back to HTTP long-polling on networks that block WebSockets
// (some hotel / office Wi-Fi and proxies).
export const socket = io({ transports: ['websocket', 'polling'], tryAllTransports: true });

/** Emit an event and resolve with its acknowledgement (rejects with a friendly message). */
export function emit<T = unknown>(event: string, payload: object = {}): Promise<T> {
  return new Promise((resolve, reject) => {
    socket.timeout(8000).emit(event, payload, (err: Error | null, res: Ack<T>) => {
      if (err) return reject(new Error('The server did not answer. Check your connection.'));
      if (!res.ok) return reject(new Error(res.error ?? 'Something went wrong.'));
      resolve(res.data as T);
    });
  });
}

// ---- Session (so a refresh or dropped Wi-Fi drops you straight back into the game) ----

export type Session =
  | { kind: 'host'; code: string; hostToken: string }
  | { kind: 'player'; code: string; token: string };

let session: Session | null = null;

// Hosts keep their token in localStorage (survives closing the tab). Players use sessionStorage,
// which is per tab, so several test players can share one browser and each still survives a refresh.
const store = (kind: 'host' | 'player') => (kind === 'host' ? localStorage : sessionStorage);

export function setSession(s: Session | null) {
  session = s;
  if (!s) return;
  const key = s.kind === 'host' ? `gm-host-${s.code}` : `gm-player-${s.code}`;
  store(s.kind).setItem(key, s.kind === 'host' ? s.hostToken : s.token);
}

export function savedToken(kind: 'host' | 'player', code: string) {
  return store(kind).getItem(`gm-${kind}-${code.toUpperCase()}`);
}

export function forgetSession(kind: 'host' | 'player', code: string) {
  store(kind).removeItem(`gm-${kind}-${code.toUpperCase()}`);
  session = null;
}

socket.on('connect', () => {
  if (!session) return;
  // Re-attach after a reconnect. Errors are ignored here; the UI handles a missing room.
  if (session.kind === 'host') emit('host:resume', { code: session.code, hostToken: session.hostToken }).catch(() => {});
  else emit('player:join', { code: session.code, token: session.token }).catch(() => {});
});
