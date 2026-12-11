import { useEffect, useRef, useState } from 'react';
import { MODE_INFO, type Mode, type RoomState } from '../../shared/types';
import { Head } from '../components/Head';
import { TimerRing } from '../components/ui';
import { ProgressRing, RingArea, stillThinking } from './answering/ProgressRing';
import { useCountdown } from '../lib/useGame';
import { sfx } from '../lib/sound';
import type { HostAct } from './HostApp';

export default function HostAnswering({ room, offset, act }: { room: RoomState; offset: number; act: HostAct }) {
  const round = room.round!;
  const seconds = useCountdown(round.deadline, offset);
  const byId = new Map(room.players.map((p) => [p.id, p]));
  const caption = stillThinking(room.players);

  // Tick in the last five seconds; ping when someone locks in.
  useEffect(() => { if (seconds > 0 && seconds <= 5) sfx.tick(); }, [seconds]);
  const locked = useRef(round.lockedCount);
  useEffect(() => {
    if (round.lockedCount > locked.current) sfx.lock();
    locked.current = round.lockedCount;
  }, [round.lockedCount]);

  return (
    <div className="flex h-full flex-col items-center justify-between gap-3 px-6 pb-5 pt-3">
      <div className="flex w-full flex-col items-center gap-2">
        <PromptBanner room={room} seconds={seconds} />
        <RoundDots current={round.number} total={room.settings.rounds} />
        {round.mode === 'partner' && round.partners.length > 0 && (
          <div className="flex flex-wrap justify-center gap-2">
            {round.partners.map((team) => (
              <div key={team.join()} className="flex items-center gap-1 rounded-full bg-white/10 px-3 py-1 text-sm">
                {team.map((id, i) => {
                  const p = byId.get(id);
                  return p ? (
                    <span key={id} className="flex items-center gap-1">
                      {i > 0 && <span className="mx-1" aria-hidden="true">🤝</span>}
                      <Head color={p.color} face={p.face} size={22} />
                      <span className="font-semibold">{p.name}</span>
                    </span>
                  ) : null;
                })}
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="flex min-h-0 w-full flex-1 flex-col items-center justify-center gap-2">
        <RingArea>
          {(box) => <ProgressRing players={room.players} locked={round.lockedCount} total={round.activeCount} box={box} />}
        </RingArea>
        <div key={caption} className="anim-pop text-center font-display text-3xl font-bold text-cream drop-shadow-[0_3px_0_rgba(0,0,0,.35)]"
          role="status">
          {caption}
        </div>
      </div>

      <div className="flex w-full flex-col items-center gap-4">
        <div className="flex flex-wrap justify-center gap-5 pt-6">
          {room.players.map((p, i) => (
            <div key={p.id} className="relative flex w-24 flex-col items-center gap-1">
              <div className={`absolute -top-7 rounded-full px-2 py-0.5 text-sm font-bold ${p.locked ? 'anim-pop bg-mint text-ink' : 'bg-white/15'}`}>
                {p.locked ? '✓ locked' : p.hasAnswers ? '✍️' : '💭'}
              </div>
              <Head color={p.color} face={p.face} size={72} crown={p.isVip} dim={!p.connected}
                className={p.locked ? '' : 'anim-bob'} style={{ animationDelay: `${i * 0.17}s` }} />
              <div className="w-full truncate text-center font-semibold">{p.name}</div>
            </div>
          ))}
        </div>
      </div>
      <HostMenu act={act} />
    </div>
  );
}

const MODE_CHIP: Record<Mode, string> = {
  classic: '🧠', single: '🎯', rapid: '⚡', partner: '🤝',
};

/** Slim banner: round chip + answer-count chip on the left, the prompt, the timer on the right. */
function PromptBanner({ room, seconds }: { room: RoomState; seconds: number }) {
  const round = room.round!;
  const one = round.answerCount === 1;
  const count = one ? 'ONE ANSWER' : `${round.answerCount} ANSWERS`;
  return (
    <div key={round.prompt.id}
      className="anim-pop flex w-full max-w-6xl items-center gap-5 rounded-[2rem] border-2 border-white/15 bg-night-2/85 px-5 py-3 shadow-[0_8px_0_rgba(0,0,0,.25)] backdrop-blur">
      <div className="flex shrink-0 flex-col items-start gap-1.5">
        <span className="rounded-full border-2 border-ink bg-sun px-3 py-0.5 text-sm font-bold tracking-wider text-ink">
          ROUND {round.number}/{room.settings.rounds}
        </span>
        <span className="rounded-full bg-white/12 px-3 py-0.5 text-sm font-semibold tracking-wider"
          title={MODE_INFO[round.mode].blurb}>
          <span aria-hidden="true">{MODE_CHIP[round.mode]} </span>{count}
          {round.mode !== 'classic' && <span className="opacity-70"> · {MODE_INFO[round.mode].label}</span>}
        </span>
      </div>
      <h1 className="min-w-0 flex-1 text-center font-display font-bold leading-tight" style={{ fontSize: 'clamp(1.5rem, 3.1vw, 3.25rem)' }}>
        {round.prompt.text}
        {round.prompt.custom && <span className="mt-1 block text-base font-medium opacity-70">✏️ by {round.prompt.author}</span>}
      </h1>
      <TimerRing seconds={seconds} total={room.settings.answerSeconds} size={92} />
    </div>
  );
}

/** One dot per round; the current round is a wider pill. */
function RoundDots({ current, total }: { current: number; total: number }) {
  return (
    <div className="flex items-center gap-2" role="img" aria-label={`Round ${current} of ${total}`}>
      {Array.from({ length: total }, (_, i) => {
        const n = i + 1;
        return (
          <span key={n} className={`h-3 rounded-full transition-all ${
            n === current ? 'w-8 bg-sun' : n < current ? 'w-3 bg-bubble' : 'w-3 bg-white/20'
          }`} />
        );
      })}
    </div>
  );
}

/** Small corner menu for host-only controls, out of the way of the game. */
function HostMenu({ act }: { act: HostAct }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="absolute bottom-4 right-4 z-20 flex flex-col items-end gap-2">
      {open && (
        <div className="anim-pop flex flex-col gap-2 rounded-2xl bg-night-2/95 p-2 shadow-xl">
          <button className="btn btn-ghost justify-start py-1.5 text-sm" onClick={() => { setOpen(false); act('game:skip'); }}>⏭ Skip prompt</button>
          <button className="btn btn-ghost justify-start py-1.5 text-sm" onClick={() => { setOpen(false); act('game:next'); }}>⏱ End timer now</button>
        </div>
      )}
      <button className="grid h-11 w-11 place-items-center rounded-full bg-white/10 text-xl hover:bg-white/20"
        aria-label="Host controls" aria-expanded={open} onClick={() => setOpen(!open)}>⋯</button>
    </div>
  );
}
