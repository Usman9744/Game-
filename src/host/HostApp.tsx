import { useCallback, useEffect, useRef, useState } from 'react';
import { emit, savedToken, setSession } from '../lib/socket';
import { useGame } from '../lib/useGame';
import { prettyUrl, useJoinBase } from '../lib/joinUrl';
import { sfx } from '../lib/sound';
import { Announcer, ConnectionBanner, FullscreenButton, Logo, MuteButton, toggleFullscreen, useToast } from '../components/ui';
import { useKeepAwake } from '../lib/wakeLock';
import HostLobby from './HostLobby';
import HostAnswering from './HostAnswering';
import HostPicking from './HostPicking';
import HostReveal from './HostReveal';
import HostFinal from './HostFinal';

let booted = false; // guard against React StrictMode running the boot effect twice

/** Send an action; resolves false (after showing the error) if the server refused it. */
export type HostAct = (event: string, payload?: object) => Promise<boolean>;

export default function HostApp({ code }: { code?: string }) {
  const { room, offset, connected } = useGame();
  const [fatal, setFatal] = useState('');
  const [toast, showToast] = useToast();
  const joinBase = useJoinBase();
  useKeepAwake(); // stop the TV/laptop going to sleep mid-game

  useEffect(() => {
    if (booted) return;
    booted = true;
    (async () => {
      if (code) {
        const hostToken = savedToken('host', code);
        if (hostToken) {
          try {
            await emit('host:resume', { code, hostToken });
            setSession({ kind: 'host', code, hostToken });
            return;
          } catch { /* room expired: make a new one */ }
        }
      }
      const res = await emit<{ code: string; hostToken: string }>('host:create');
      setSession({ kind: 'host', code: res.code, hostToken: res.hostToken });
      window.history.replaceState(null, '', `/host/${res.code}`);
    })().catch((e: Error) => setFatal(e.message));
  }, [code]);

  const act: HostAct = useCallback(async (event, payload = {}) => {
    try {
      await emit(event, payload);
      return true;
    } catch (e) {
      showToast((e as Error).message);
      return false;
    }
  }, [showToast]);

  // Sound cues on phase changes
  const lastPhase = useRef<string | null>(null);
  const playerCount = room?.players.length ?? 0;
  const lastCount = useRef(playerCount);
  useEffect(() => {
    if (!room) return;
    if (lastPhase.current !== room.phase) {
      if (room.phase === 'answering') sfx.start();
      if (room.phase === 'final') sfx.fanfare();
      lastPhase.current = room.phase;
    }
  }, [room]);
  useEffect(() => {
    if (playerCount > lastCount.current) sfx.join();
    lastCount.current = playerCount;
  }, [playerCount]);

  // Keyboard: Enter / Space / → advances the game (handy with a TV remote or wireless keyboard); F toggles fullscreen.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (!room || tag === 'INPUT' || tag === 'TEXTAREA') return;
      if ((e.key === 'f' || e.key === 'F') && !e.ctrlKey && !e.metaKey && !e.altKey) {
        toggleFullscreen();
        e.preventDefault();
        return;
      }
      if (!['Enter', ' ', 'ArrowRight'].includes(e.key)) return;
      if (room.phase === 'review' && !room.round?.vote) act('game:next');
      else if (room.phase === 'results') act('game:next');
      else return;
      e.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [room, act]);

  if (fatal) {
    return (
      <div className="bg-party grid h-full place-items-center p-8 text-center">
        <div className="card max-w-md p-8">
          <div className="text-2xl font-bold">Couldn’t start a room</div>
          <p className="mt-2">{fatal}</p>
          <button className="btn btn-sun mt-6" onClick={() => window.location.reload()}>Try again</button>
        </div>
      </div>
    );
  }
  if (!room) {
    return <div className="bg-party grid h-full place-items-center"><Logo size="lg" /></div>;
  }

  const joinUrl = `${joinBase}/${room.code}`;

  return (
    <div className="bg-party relative flex h-full flex-col overflow-hidden compact:h-auto compact:min-h-full compact:overflow-x-clip compact:overflow-y-visible">
      <ConnectionBanner connected={connected} />
      <Announcer message={
        room.phase === 'lobby' ? `Room ${room.code.split('').join(' ')}. ${room.players.length} players joined.`
        : room.phase === 'answering' && room.round ? `Round ${room.round.number}: ${room.round.prompt.text}. ${room.round.lockedCount} of ${room.round.activeCount} locked in.`
        : room.phase === 'review' ? (room.round?.vote ? `Objection vote: ${room.round.vote.labels.join(' and ')}` : 'Answers revealed.')
        : room.phase === 'results' ? 'Round scored.'
        : room.phase === 'picking' ? `Comeback pick: ${room.players.find((p) => p.id === room.comeback?.playerId)?.name ?? 'last place'} is choosing the next category.`
        : 'Game over.'
      } />
      {room.phase !== 'lobby' && (
        <header className="flex items-center justify-between gap-4 px-6 pt-4 compact:flex-wrap compact:gap-x-2 compact:gap-y-2 compact:px-3 compact:pt-3">
          <Logo size="sm" />
          {/* On phones: logo and buttons on top, join link and code on a row of their own below. */}
          <div className="ml-auto flex min-w-0 items-center gap-3 text-lg compact:order-3 compact:ml-0 compact:w-full compact:justify-center compact:gap-2 compact:text-base">
            <span className="shrink-0 opacity-70">Join at</span>
            <span className="min-w-0 truncate font-semibold">{prettyUrl(joinBase)}</span>
            <span className="shrink-0 rounded-xl bg-sun px-3 py-1 font-display text-2xl font-bold tracking-widest text-ink compact:text-xl">{room.code}</span>
          </div>
          <div className="flex shrink-0 items-center gap-3 compact:order-2 compact:gap-2">
            <FullscreenButton />
            <MuteButton />
          </div>
        </header>
      )}
      <main className="relative min-h-0 flex-1">
        {room.phase === 'lobby' && <HostLobby room={room} act={act} joinUrl={joinUrl} joinBase={joinBase} showToast={showToast} />}
        {room.phase === 'picking' && room.comeback && <HostPicking room={room} offset={offset} act={act} />}
        {room.phase === 'answering' && <HostAnswering room={room} offset={offset} act={act} />}
        {(room.phase === 'review' || room.phase === 'results') && <HostReveal room={room} offset={offset} act={act} />}
        {room.phase === 'final' && <HostFinal room={room} act={act} />}
      </main>
      {toast}
    </div>
  );
}
