import { useEffect, useRef } from 'react';
import { MODE_INFO, type RoomState } from '../../shared/types';
import { Head } from '../components/Head';
import { ModeBadge, PromptText, TimerRing } from '../components/ui';
import { useCountdown } from '../lib/useGame';
import { sfx } from '../lib/sound';
import type { HostAct } from './HostApp';

export default function HostAnswering({ room, offset, act }: { room: RoomState; offset: number; act: HostAct }) {
  const round = room.round!;
  const seconds = useCountdown(round.deadline, offset);
  const byId = new Map(room.players.map((p) => [p.id, p]));

  // Tick in the last five seconds; ping when someone locks in.
  useEffect(() => { if (seconds > 0 && seconds <= 5) sfx.tick(); }, [seconds]);
  const locked = useRef(round.lockedCount);
  useEffect(() => {
    if (round.lockedCount > locked.current) sfx.lock();
    locked.current = round.lockedCount;
  }, [round.lockedCount]);

  return (
    <div className="flex h-full flex-col items-center justify-between gap-6 px-8 pb-8 pt-4">
      <div className="flex w-full items-center justify-between">
        <div className="text-2xl font-semibold opacity-80">Round {round.number} of {room.settings.rounds}</div>
        <ModeBadge mode={round.mode} className="text-xl" />
        <TimerRing seconds={seconds} total={room.settings.answerSeconds} size={110} />
      </div>

      <div key={round.prompt.id} className="anim-pop flex max-w-5xl flex-col items-center gap-6">
        <PromptText prompt={round.prompt} answerCount={round.answerCount} big />
        <div className="text-xl opacity-70">{MODE_INFO[round.mode].blurb}</div>
        {round.mode === 'partner' && round.partners.length > 0 && (
          <div className="flex flex-wrap justify-center gap-3">
            {round.partners.map((team) => (
              <div key={team.join()} className="flex items-center gap-1 rounded-full bg-white/10 px-3 py-1.5">
                {team.map((id, i) => {
                  const p = byId.get(id);
                  return p ? (
                    <span key={id} className="flex items-center gap-1">
                      {i > 0 && <span className="mx-1">🤝</span>}
                      <Head color={p.color} face={p.face} size={28} />
                      <span className="font-semibold">{p.name}</span>
                    </span>
                  ) : null;
                })}
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="flex w-full flex-col items-center gap-4">
        <div className="font-display text-3xl font-bold">
          <span className="text-sun">{round.lockedCount}</span>/{round.activeCount} locked in
        </div>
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
        <div className="flex gap-3 text-sm">
          <button className="btn btn-ghost py-1.5" onClick={() => act('game:skip')}>⏭ Skip prompt</button>
          <button className="btn btn-ghost py-1.5" onClick={() => act('game:next')}>⏱ End timer now</button>
        </div>
      </div>
    </div>
  );
}
