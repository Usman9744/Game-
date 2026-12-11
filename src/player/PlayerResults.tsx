import { useEffect } from 'react';
import type { RoomState, YouState } from '../../shared/types';
import { Head } from '../components/Head';
import { haptic } from '../lib/haptics';
import type { PlayerAct } from './PlayerApp';

export default function PlayerResults({ room, you, act }: { room: RoomState; you: YouState; act: PlayerAct }) {
  const round = room.round!;
  const pts = round.pointsByPlayer?.[you.id] ?? 0;
  const bonus = round.bonusByPlayer?.[you.id] ?? 0;
  const ranked = [...room.players].sort((a, b) => b.score - a.score);
  const me = ranked.find((p) => p.id === you.id);
  const rank = me ? ranked.findIndex((p) => p.score === me.score) + 1 : 0;
  const mine = (round.groups ?? []).filter((g) => g.members.some((m) => m.playerId === you.id));
  const isLast = round.number >= room.settings.rounds;
  const byId = new Map(room.players.map((p) => [p.id, p]));
  const myStreaks = (round.combos?.streaks ?? []).filter((s) => s.players.includes(you.id));
  const hive = round.combos?.hiveMind?.playerId === you.id ? round.combos.hiveMind : null;

  useEffect(() => { if (pts > 0) haptic(60); }, [pts]);

  return (
    <div className="flex flex-1 flex-col gap-5 pt-6">
      <div className="text-center">
        <div className={`anim-slam font-display text-7xl font-bold ${pts > 0 ? 'text-sun' : 'opacity-60'}`}>+{pts}</div>
        <div className="mt-1 text-lg opacity-80">
          {pts === 0 ? 'Nobody was on your wavelength 🙈' : pts >= 8 ? 'Great minds! 🧠' : 'Nice thinking alike!'}
        </div>
      </div>

      <div className="flex flex-col gap-2">
        {mine.map((g) => {
          const mineRaw = g.members.find((m) => m.playerId === you.id)?.raw;
          const matched = g.members.length > 1;
          return (
            <div key={g.id} className={`flex items-center justify-between rounded-2xl px-4 py-2.5 ${matched ? 'bg-mint/20' : 'bg-white/5'}`}>
              <div className="min-w-0">
                <div className="truncate text-lg font-semibold">{mineRaw}</div>
                <div className="text-xs opacity-70">
                  {matched ? `matched ${g.members.length - 1} other${g.members.length > 2 ? 's' : ''}${g.variants.length > 1 ? ' (merged)' : ''}` : 'nobody else said it'}
                </div>
              </div>
              <div className={`font-display text-2xl font-bold ${matched ? 'text-mint' : 'opacity-40'}`}>+{g.points}</div>
            </div>
          );
        })}
        {bonus > 0 && (
          <div className="flex items-center justify-between rounded-2xl bg-grape/30 px-4 py-2.5">
            <div className="font-semibold">🤝 Partner bonus</div>
            <div className="font-display text-2xl font-bold">+{bonus}</div>
          </div>
        )}
        {myStreaks.map((s) => {
          const other = byId.get(s.players[0] === you.id ? s.players[1] : s.players[0]);
          return (
            <div key={s.players.join()} className="anim-pop flex items-center justify-between rounded-2xl bg-bubble/25 px-4 py-2.5">
              <div className="min-w-0">
                <div className="truncate font-semibold">🔥 Streak with {other?.name ?? 'someone'}</div>
                <div className="text-xs opacity-70">{s.rounds} rounds in a row</div>
              </div>
              <div className="font-display text-2xl font-bold">+{s.bonus}</div>
            </div>
          );
        })}
        {hive && (
          <div className="anim-pop flex items-center justify-between rounded-2xl bg-sun/20 px-4 py-2.5">
            <div>
              <div className="font-semibold">🐝 Hive mind</div>
              <div className="text-xs opacity-70">most matches this round</div>
            </div>
            <div className="font-display text-2xl font-bold">+{hive.bonus}</div>
          </div>
        )}
      </div>

      {me && (
        <div className="panel flex items-center gap-3 p-4">
          <Head color={me.color} face={me.face} size={48} crown={me.isVip} />
          <div className="flex-1">
            <div className="text-sm opacity-70">Total</div>
            <div className="font-display text-3xl font-bold">{me.score} pts</div>
          </div>
          <div className="text-right">
            <div className="text-sm opacity-70">Rank</div>
            <div className="font-display text-3xl font-bold">#{rank}<span className="text-base opacity-60">/{ranked.length}</span></div>
          </div>
        </div>
      )}

      {me?.isVip ? (
        <button className="btn btn-pink mt-auto text-xl" onClick={() => act('game:next')}>
          👑 {isLast ? 'Final results 🏆' : 'Next round →'}
        </button>
      ) : (
        <div className="mt-auto text-center text-sm opacity-60">Next round starts from the big screen.</div>
      )}
    </div>
  );
}
