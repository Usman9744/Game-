import type { RoomState } from '../../shared/types';
import { Head } from '../components/Head';
import { Confetti } from '../components/ui';
import { Awards } from '../components/Awards';
import { TonightTally } from '../components/Tonight';
import type { HostAct } from './HostApp';

const PODIUM = [
  { place: 2, height: 'h-38', color: 'bg-sky', medal: '🥈' },
  { place: 1, height: 'h-44', color: 'bg-sun', medal: '🥇' },
  { place: 3, height: 'h-32', color: 'bg-bubble', medal: '🥉' },
];

export default function HostFinal({ room, act }: { room: RoomState; act: HostAct }) {
  const ranked = [...room.players].sort((a, b) => b.score - a.score);
  // Ties share a rank.
  const rankOf = (score: number) => ranked.findIndex((p) => p.score === score) + 1;
  const top = ranked.slice(0, 3);
  const winners = ranked.filter((p) => p.score === ranked[0]?.score);

  return (
    <div className="relative flex h-full flex-col items-center justify-between gap-4 overflow-hidden px-8 pb-6 pt-2 compact:h-auto compact:min-h-full">
      <Confetti />
      <div className="relative z-10 text-center">
        <div className="text-2xl font-semibold uppercase tracking-[0.3em] opacity-70">The greatest mind{winners.length > 1 ? 's' : ''}</div>
        <div className="anim-slam font-display text-6xl font-bold text-sun">
          {winners.map((w) => w.name).join(' & ')}
        </div>
      </div>

      <div className="relative z-10 flex items-end gap-4">
        {PODIUM.map(({ place, height, color, medal }) => {
          const p = top[place - 1];
          if (!p) return <div key={place} className="w-44" />;
          return (
            <div key={p.id} className="anim-pop flex w-44 flex-col items-center gap-2" style={{ animationDelay: `${(3 - place) * 0.4}s` }}>
              <Head color={p.color} face={p.face} size={place === 1 ? 96 : 76} crown={place === 1} className="anim-bob" />
              <div className="max-w-full truncate text-2xl font-bold">{p.name}</div>
              <div className={`card flex w-full ${height} flex-col items-center justify-start gap-1 !rounded-b-none pt-3 ${color}`}>
                <div className="text-4xl">{medal}</div>
                <div className="font-display text-4xl font-bold">{p.score}</div>
                <div className="text-sm font-semibold opacity-70">#{rankOf(p.score)}</div>
              </div>
            </div>
          );
        })}
      </div>

      {ranked.length > 3 && (
        <div className="relative z-10 flex flex-wrap justify-center gap-3">
          {ranked.slice(3).map((p) => (
            <div key={p.id} className="panel flex items-center gap-2 px-3 py-2">
              <span className="font-bold opacity-60">#{rankOf(p.score)}</span>
              <Head color={p.color} face={p.face} size={32} />
              <span className="font-semibold">{p.name}</span>
              <span className="font-display text-xl font-bold">{p.score}</span>
            </div>
          ))}
        </div>
      )}

      {room.awards && room.awards.length > 0 && (
        <div className="relative z-10 w-full max-w-6xl">
          <Awards awards={room.awards} players={room.players} />
        </div>
      )}

      {room.tonight.games >= 2 && (
        <div className="relative z-10">
          <TonightTally tonight={room.tonight} players={room.players} />
        </div>
      )}

      <div className="relative z-10 flex gap-4">
        <button className="btn btn-pink px-8 text-2xl" onClick={() => act('game:start')}>Play again ↻</button>
        <button className="btn btn-cream px-8 text-2xl" onClick={() => act('game:lobby')}>Back to lobby</button>
      </div>
    </div>
  );
}
