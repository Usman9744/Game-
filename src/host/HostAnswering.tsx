import { useEffect, useRef, useState } from 'react';
import { CALL_IT_INFO, HOT_SEAT, HOT_SEAT_INFO, MODE_INFO, RANK_INFO, type Mode, type RoomState } from '../../shared/types';
import { Head } from '../components/Head';
import { DoubleChip, PickedChip, StyleChip, roundLabel, TimerRing, prefersReducedMotion, useCompact } from '../components/ui';
import { ProgressRing, RingArea, stillThinking } from './answering/ProgressRing';
import { PlayerBar } from './answering/PlayerBar';
import { Scene } from './answering/Scenes';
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
    <>
    <Scene category={round.prompt.category} />
    <div className="relative z-10 flex h-full flex-col items-center justify-between gap-3 px-6 pb-5 pt-3">
      <div className="flex w-full flex-col items-center gap-2">
        <PromptBanner room={room} seconds={seconds} />
        <RoundDots current={round.number} total={room.settings.rounds} doubleLast={room.settings.doubleFinal} />
        {round.hotSeat && <HotSeatSpotlight room={room} />}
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

      <PlayerBar players={room.players} />
      <HostMenu act={act} />
    </div>
    {round.double && <DoubleIntro roundKey={`${round.number}-${round.prompt.id}`} />}
    </>
  );
}

/** Who's in the hot seat, under the prompt. */
function HotSeatSpotlight({ room }: { room: RoomState }) {
  const seat = room.players.find((p) => p.id === room.round!.hotSeat!.playerId);
  if (!seat) return null;
  return (
    <div className="anim-pop flex items-center gap-4 rounded-full border-2 border-bubble/70 bg-night-2/85 py-1.5 pl-1.5 pr-6 shadow-[0_6px_0_rgba(0,0,0,.25)] backdrop-blur compact:gap-2 compact:pr-4">
      <Head color={seat.color} face={seat.face} size={60} className="anim-bob" />
      <div className="leading-tight">
        <div className="font-display text-2xl font-bold compact:text-lg">{HOT_SEAT_INFO.emoji} {seat.name} is in the hot seat</div>
        <div className="opacity-80 compact:text-sm">Everyone else: guess what {seat.name} will put! +{HOT_SEAT.guessBonus} for a right guess</div>
      </div>
    </div>
  );
}

const MODE_CHIP: Record<Mode, string> = {
  classic: '🧠', single: '🎯', rapid: '⚡', partner: '🤝',
};

/** Slim banner: round chip + answer-count chip on the left, the prompt, the timer on the right. */
function PromptBanner({ room, seconds }: { room: RoomState; seconds: number }) {
  const round = room.round!;
  const compact = useCompact();
  const one = round.answerCount === 1;
  const ranking = round.prompt.kind === 'rank';
  const count = ranking ? `RANK ${round.answerCount}` : one ? 'ONE ANSWER' : `${round.answerCount} ANSWERS`;
  // On phones: chips and timer share the top row, the prompt gets the full width below.
  return (
    <div key={round.prompt.id}
      className="anim-pop flex w-full max-w-6xl items-center gap-5 rounded-[2rem] border-2 border-white/15 bg-night-2/85 px-5 py-3 shadow-[0_8px_0_rgba(0,0,0,.25)] backdrop-blur compact:flex-wrap compact:gap-x-2 compact:gap-y-1 compact:rounded-3xl compact:px-3 compact:py-2">
      <div className="flex shrink-0 flex-col items-start gap-1.5 compact:min-w-0 compact:flex-1 compact:flex-row compact:flex-wrap compact:gap-1">
        <span className={`rounded-full border-2 border-ink px-3 py-0.5 text-sm font-bold tracking-wider text-ink ${round.hotSeat ? 'bg-bubble' : 'bg-sun'}`}>
          {round.hotSeat && <span aria-hidden="true">{HOT_SEAT_INFO.emoji} </span>}{roundLabel(round, room.settings.rounds).toUpperCase()}
        </span>
        {round.hotSeat ? (
          <span className="rounded-full bg-white/12 px-3 py-0.5 text-sm font-semibold tracking-wider" title={HOT_SEAT_INFO.blurb}>ONE ANSWER</span>
        ) : (
        <span className="rounded-full bg-white/12 px-3 py-0.5 text-sm font-semibold tracking-wider"
          title={ranking ? RANK_INFO.blurb : MODE_INFO[round.mode].blurb}>
          <span aria-hidden="true">{ranking ? RANK_INFO.emoji : MODE_CHIP[round.mode]} </span>{count}
          {!ranking && round.mode !== 'classic' && <span className="opacity-70"> · {MODE_INFO[round.mode].label}</span>}
        </span>
        )}
        {!round.hotSeat && <StyleChip style={round.prompt.style} />}
        {round.double && <DoubleChip />}
        {round.callIt && (
          <span title={CALL_IT_INFO.blurb} className="rounded-full border-2 border-sky/60 bg-sky/15 px-3 py-0.5 text-sm font-bold tracking-wider text-sky">
            <span aria-hidden="true">{CALL_IT_INFO.emoji} </span>CALL IT ON
          </span>
        )}
      </div>
      <h1 className="min-w-0 flex-1 text-center font-display font-bold leading-tight compact:order-3 compact:basis-full" style={{ fontSize: 'clamp(1.5rem, 3.1vw, 3.25rem)' }}>
        {round.prompt.text}
        {ranking && (
          <span className="mt-2 flex flex-wrap justify-center gap-2 font-sans text-xl compact:text-base" aria-label="Options to rank">
            {round.prompt.options!.map((o) => (
              <span key={o} className="rounded-full border-2 border-white/25 bg-white/10 px-3 py-0.5 font-semibold">{o}</span>
            ))}
          </span>
        )}
        {round.prompt.custom && <span className="mt-1 block text-base font-medium opacity-70">✏️ by {round.prompt.author}</span>}
        {round.pickedBy && <span className="mt-2 block font-sans"><PickedChip pickedBy={round.pickedBy} players={room.players} className="!text-lg" /></span>}
      </h1>
      <TimerRing seconds={seconds} total={round.seconds} size={compact ? 60 : 92} />
    </div>
  );
}

/** One dot per round; the current round is a wider pill. */
function RoundDots({ current, total, doubleLast }: { current: number; total: number; doubleLast: boolean }) {
  return (
    <div className="flex items-center gap-2" role="img"
      aria-label={`Round ${current} of ${total}${doubleLast && total > 1 ? ', the last round is double points' : ''}`}>
      {Array.from({ length: total }, (_, i) => {
        const n = i + 1;
        const double = doubleLast && total > 1 && n === total;
        return (
          <span key={n} className="flex items-center gap-1">
            <span className={`h-3 rounded-full transition-all ${
              n === current ? 'w-8 bg-sun' : n < current ? 'w-3 bg-bubble' : 'w-3 bg-white/20'
            }`} />
            {double && <span aria-hidden="true" className="text-xs font-bold text-bubble">×2</span>}
          </span>
        );
      })}
    </div>
  );
}

/** Big "final round, double points" card for the first moments of the last round. */
function DoubleIntro({ roundKey }: { roundKey: string }) {
  const [show, setShow] = useState(true);
  useEffect(() => {
    setShow(true);
    const t = setTimeout(() => setShow(false), prefersReducedMotion() ? 1800 : 2600);
    return () => clearTimeout(t);
  }, [roundKey]);
  if (!show) return null;
  return (
    <div className="pointer-events-none absolute inset-0 z-30 grid place-items-center bg-night/40" role="status">
      <div className="anim-slam card !bg-bubble px-12 py-6 text-center">
        <div className="text-xl font-bold uppercase tracking-[0.3em]">Final round</div>
        <div className="font-display text-6xl font-bold">×2 DOUBLE POINTS</div>
        <div className="mt-1 text-lg font-semibold">Every answer is worth twice as much!</div>
      </div>
    </div>
  );
}

/** Small corner menu for host-only controls, out of the way of the game. */
function HostMenu({ act }: { act: HostAct }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="absolute bottom-4 right-4 z-20 flex flex-col items-end gap-2 compact:static compact:items-center">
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
