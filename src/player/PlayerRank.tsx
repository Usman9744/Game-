import { useEffect, useRef, useState } from 'react';
import { RANK_INFO, type PowerPicks, type RoomState, type YouState } from '../../shared/types';
import { cleanRanking, rankAnswer } from '../../shared/ranking';
import { DoubleChip, PromptText, RoundBadge, TimerBar } from '../components/ui';
import { useCountdown } from '../lib/useGame';
import { emit } from '../lib/socket';
import { haptic } from '../lib/haptics';
import type { PlayerAct } from './PlayerApp';
import { NO_PICKS, PowerSummary, PowerTray } from './PowerTray';

const MEDALS = ['🥇', '🥈', '🥉'];
const place = (i: number) => MEDALS[i] ?? `#${i + 1}`;

/** Ranking rounds on the phone: tap the options in order, #1 first. */
export default function PlayerRank({ room, you, offset, act }: { room: RoomState; you: YouState; offset: number; act: PlayerAct }) {
  const round = room.round!;
  const options = round.prompt.options ?? [];
  const n = options.length;
  const [order, setOrder] = useState<string[]>(() => cleanRanking(you.answers, options));
  const seconds = useCountdown(round.deadline, offset);
  const sendTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const [picks, setPicks] = useState<PowerPicks>(you.picks);
  const friends = room.players.filter((p) => p.id !== you.id);
  const canBank = you.powersLeft.includes('banker');
  const left = options.filter((o) => !order.includes(o));
  const labels = order.map((o, i) => rankAnswer(i, o));

  useEffect(() => () => clearTimeout(sendTimer.current), []);

  const choose = (next: PowerPicks) => {
    setPicks(next);
    haptic(15);
    void act('powers:set', next).then((ok) => { if (!ok) setPicks(you.picks); });
  };

  const save = (next: string[]) => {
    const clean = cleanRanking(next, options);
    setOrder(clean);
    haptic(12);
    // A banked spot that is now empty, or holds a different option, is unbanked.
    if (picks.banker !== null && clean[picks.banker] !== order[picks.banker]) choose(NO_PICKS);
    clearTimeout(sendTimer.current);
    sendTimer.current = setTimeout(() => void emit('answers:update', { answers: clean }).catch(() => {}), 150);
  };

  const lock = () => {
    clearTimeout(sendTimer.current);
    haptic(30);
    void act('answers:lock', { locked: true, answers: order });
  };

  if (seconds === 0 && round.deadline) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-3 text-center">
        <div className="font-display text-5xl font-bold">⏰ Time’s up!</div>
        <div className="opacity-70">Watch the big screen…</div>
      </div>
    );
  }

  return (
    <div className="flex flex-1 flex-col gap-4 pt-4">
      <div className="flex items-center justify-between text-sm">
        <span className="opacity-70">Round {round.number}/{room.settings.rounds}</span>
        <RoundBadge mode={round.mode} prompt={round.prompt} />
        <span className={`font-display text-xl font-bold ${seconds <= 10 ? 'text-bubble' : ''}`}>{seconds}s</span>
      </div>
      <TimerBar seconds={seconds} total={round.seconds} />
      {round.double && <div className="-mb-2 flex justify-center"><DoubleChip /></div>}
      <PromptText prompt={round.prompt} answerCount={n} />

      {you.locked ? (
        <div className="flex flex-col gap-3">
          <div className="card anim-pop flex flex-col gap-2 p-4 !bg-mint" role="status">
            <div className="text-center text-2xl font-bold">🔒 Locked in!</div>
            <ol className="flex flex-col gap-1.5">
              {order.map((o, i) => (
                <li key={o} className="flex items-center gap-2 rounded-xl bg-white/60 px-3 py-2 text-lg font-semibold">
                  <span className="w-8 text-center">{place(i)}</span>{o}
                </li>
              ))}
            </ol>
            <PowerSummary picks={picks} friends={friends} draft={labels} className="mt-1" />
          </div>
          <button className="btn btn-cream" onClick={() => act('answers:lock', { locked: false })}>✏️ Change ranking</button>
          <div className="text-center text-sm opacity-70">{round.lockedCount}/{round.activeCount} players locked in</div>
        </div>
      ) : (
        <form className="flex flex-col gap-3" onSubmit={(e) => { e.preventDefault(); lock(); }}>
          <ol className="flex flex-col gap-2" aria-label="Your ranking">
            {options.map((_, i) => {
              const o = order[i];
              return (
                <li key={i} className={`relative flex min-h-14 items-center gap-2 rounded-2xl border-[3px] px-3 text-lg font-bold transition ${
                  o ? `bg-cream text-ink ${picks.banker === i ? 'border-sun ring-4 ring-sun/50' : 'border-ink'}` : 'border-dashed border-white/25 text-white/40'
                }`}>
                  <span className="w-8 text-center text-xl" aria-hidden="true">{place(i)}</span>
                  {o ? (
                    <>
                      <button type="button" className="flex-1 py-2 text-left" onClick={() => save(order.slice(0, i))}
                        aria-label={`Take ${o} out of place ${i + 1}`}>
                        {o} <span className="ml-1 text-sm font-normal opacity-40">✕</span>
                      </button>
                      {canBank && (
                        <button type="button" aria-label={picks.banker === i ? `Unbank #${i + 1} ${o}` : `Bank #${i + 1} ${o}`}
                          aria-pressed={picks.banker === i}
                          onClick={() => choose(picks.banker === i ? NO_PICKS : { ...NO_PICKS, banker: i })}
                          className={`grid size-9 place-items-center rounded-xl text-lg transition ${picks.banker === i ? 'bg-sun' : 'opacity-40 grayscale'}`}
                        >💰</button>
                      )}
                    </>
                  ) : (
                    <span className="text-base font-semibold">{i === order.length ? 'tap your pick below' : ''}</span>
                  )}
                </li>
              );
            })}
          </ol>

          {left.length > 0 && (
            <div className="flex flex-col gap-2">
              <div className="text-center text-sm font-semibold opacity-80">
                {order.length === 0 ? 'Tap your #1 first' : `Now your #${order.length + 1}`}
              </div>
              <div className="flex flex-wrap justify-center gap-2" role="group" aria-label="Options to rank">
                {left.map((o) => (
                  <button key={o} type="button" className="btn btn-sky px-4 py-2.5 text-lg" onClick={() => save([...order, o])}>{o}</button>
                ))}
              </div>
            </div>
          )}
          {order.length > 0 && (
            <button type="button" className="self-center text-sm underline opacity-60" onClick={() => save([])}>Start again</button>
          )}

          {you.powersLeft.length > 0 && (
            <PowerTray picks={picks} left={you.powersLeft} friends={friends} draft={labels} double={round.double} onChange={choose} />
          )}
          <button className="btn btn-pink mt-1 py-4 text-2xl" disabled={order.length === 0}>
            Lock in {order.length < n && order.length > 0 ? `(${order.length}/${n})` : ''} 🔒
          </button>
          <div className="text-center text-xs opacity-60">{RANK_INFO.blurb}</div>
        </form>
      )}
    </div>
  );
}
