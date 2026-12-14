import { CATEGORY_EMOJI, COMEBACK, type RoomState } from '../../shared/types';
import { Head } from '../components/Head';
import { TimerRing } from '../components/ui';
import { useCountdown } from '../lib/useGame';
import type { HostAct } from './HostApp';

/** Comeback pick: the player in last place is choosing the next round's category on their phone. */
export default function HostPicking({ room, offset, act }: { room: RoomState; offset: number; act: HostAct }) {
  const pick = room.comeback!;
  const seconds = useCountdown(pick.deadline, offset);
  const picker = room.players.find((p) => p.id === pick.playerId);
  return (
    <div className="flex h-full flex-col items-center justify-center gap-6 px-8 pb-8 text-center compact:h-auto compact:gap-4 compact:px-3 compact:py-6">
      <div className="text-2xl font-semibold uppercase tracking-[0.3em] text-mint compact:text-base">🔄 Comeback pick</div>
      {picker && <Head color={picker.color} face={picker.face} size={140} className="anim-bob" />}
      <h1 className="anim-pop font-display text-6xl font-bold leading-tight compact:text-4xl">
        {picker?.name ?? 'Last place'} is choosing<br />the next category
      </h1>
      <div className="text-xl opacity-75 compact:text-base">In last place, so they get to pick. Choosing on their phone…</div>
      <div className="flex flex-wrap justify-center gap-4" aria-label="Categories to choose from">
        {pick.choices.map((c, i) => (
          <div key={c} className="anim-pop card flex w-60 flex-col items-center gap-1 px-4 py-5 compact:w-40 compact:py-3" style={{ animationDelay: `${0.2 + i * 0.15}s` }}>
            <span aria-hidden="true" className="text-5xl compact:text-3xl">{CATEGORY_EMOJI[c] ?? '❓'}</span>
            <span className="text-2xl font-bold leading-tight compact:text-lg">{c}</span>
          </div>
        ))}
      </div>
      <div className="flex items-center gap-6">
        <TimerRing seconds={seconds} total={COMEBACK.seconds} size={84} />
        <button className="btn btn-ghost" onClick={() => act('game:next')}>🎲 Pick one at random</button>
      </div>
    </div>
  );
}
