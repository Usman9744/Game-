import { useEffect } from 'react';
import { CALL_IT_INFO, HOT_SEAT_INFO, POWER_INFO, type RoomState, type YouState } from '../../shared/types';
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
  if (round.prompt.kind === 'rank') mine.sort((a, b) => a.label.localeCompare(b.label, undefined, { numeric: true }));
  const sameOrder = round.sameOrders?.find((s) => s.players.includes(you.id));
  const isLast = round.last;
  const byId = new Map(room.players.map((p) => [p.id, p]));
  const myStreaks = (round.combos?.streaks ?? []).filter((s) => s.players.includes(you.id));
  const hive = round.combos?.hiveMind?.playerId === you.id ? round.combos.hiveMind : null;
  const myPlays = round.powers.filter((p) => p.playerId === you.id);
  const jinxedBy = round.powers.filter((p) => p.power === 'jinx' && p.targetId === you.id);
  const myCall = round.calls?.find((c) => c.playerId === you.id);
  const biggest = (round.groups ?? []).find((g) => g.id === myCall?.pileId) ?? (round.groups ?? []).find((g) => g.members.length >= 2);
  const hot = round.hotSeatResult;
  const seat = round.hotSeat ? byId.get(round.hotSeat.playerId) : undefined;
  const signed = (n: number) => (n < 0 ? `−${-n}` : `+${n}`);

  useEffect(() => { if (pts > 0) haptic(60); }, [pts]);

  return (
    <div className="flex flex-1 flex-col gap-5 pt-6">
      <div className="text-center">
        <div className={`anim-slam font-display text-7xl font-bold ${pts > 0 ? 'text-sun' : pts < 0 ? 'text-bubble' : 'opacity-60'}`}>{signed(pts)}</div>
        <div className="mt-1 text-lg opacity-80">
          {hot ? (pts > 0 ? 'Mind reader! 🔥' : 'Not this time 🙈') : pts < 0 ? 'Ouch, the bank bounced 💸' : pts === 0 ? 'Nobody was on your wavelength 🙈' : pts >= 8 ? 'Total hive mind! 🐝' : 'Nice thinking alike!'}
        </div>
      </div>

      {hot && seat && (
        <div className="anim-pop flex items-center justify-between rounded-2xl bg-bubble/25 px-4 py-2.5">
          <div className="min-w-0">
            {seat.id === you.id ? (<>
              <div className="font-semibold">{HOT_SEAT_INFO.emoji} {hot.answer === null ? 'You didn’t answer' : `${hot.correct.length} of ${hot.guessers} guessed you`}</div>
              <div className="text-xs opacity-70">{hot.answer === null ? 'nobody could score' : hot.seatPoints > 0 ? 'at least half got it: bonus!' : `needed ${hot.needed} for the bonus`}</div>
            </>) : (<>
              <div className="truncate font-semibold">{HOT_SEAT_INFO.emoji} {hot.correct.includes(you.id) ? `You know ${seat.name}!` : `${seat.name} put “${hot.answer ?? '…nothing'}”`}</div>
              <div className="text-xs opacity-70">{hot.correct.includes(you.id) ? `you guessed “${hot.answer}”` : 'your guess missed'}</div>
            </>)}
          </div>
          <div className={`font-display text-2xl font-bold ${pts > 0 ? '' : 'opacity-40'}`}>+{pts}</div>
        </div>
      )}

      <div className="flex flex-col gap-2">
        {!hot && mine.map((g) => {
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
        {sameOrder && (
          <div className="anim-pop flex items-center justify-between rounded-2xl bg-sun/20 px-4 py-2.5">
            <div className="min-w-0">
              <div className="truncate font-semibold">🏆 Same order as {sameOrder.players.filter((id) => id !== you.id).map((id) => byId.get(id)?.name ?? 'someone').join(', ')}</div>
              <div className="text-xs opacity-70">your whole ranking matched</div>
            </div>
            <div className="font-display text-2xl font-bold">+{sameOrder.bonus}</div>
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
        {myPlays.map((play) => {
          const n = play.points ?? 0;
          const target = byId.get(play.targetId ?? '')?.name ?? 'them';
          const title = play.power === 'allIn' ? 'All in' : play.power === 'jinx' ? `Jinxed ${target}` : play.answer ? `Banked “${play.answer}”` : 'Banked nothing';
          const note = play.power === 'allIn' ? (n > 0 ? 'answer points doubled' : 'nothing to double')
            : play.power === 'jinx' ? (n > 0 ? `${target} matched nobody!` : `${target} escaped`)
            : !play.answer ? 'wasted, no answer to bank' : n > 0 ? 'someone matched it' : 'nobody matched it';
          return (
            <div key={play.power} className="anim-pop flex items-center justify-between rounded-2xl bg-sun/15 px-4 py-2.5">
              <div className="min-w-0">
                <div className="truncate font-semibold">{POWER_INFO[play.power].emoji} {title}</div>
                <div className="text-xs opacity-70">{note}</div>
              </div>
              <div className={`font-display text-2xl font-bold ${n < 0 ? 'text-bubble' : n === 0 ? 'opacity-40' : ''}`}>{signed(n)}</div>
            </div>
          );
        })}
        {myCall && (
          <div className={`anim-pop flex items-center justify-between rounded-2xl px-4 py-2.5 ${myCall.hit ? 'bg-sky/25' : 'bg-white/5'}`}>
            <div className="min-w-0">
              <div className="truncate font-semibold">{CALL_IT_INFO.emoji} You called “{myCall.guess}”</div>
              <div className="text-xs opacity-70">{myCall.hit ? 'the biggest pile, nailed it!' : biggest ? `the biggest pile was “${biggest.label}”` : 'nobody matched anyone this round'}</div>
            </div>
            <div className={`font-display text-2xl font-bold ${myCall.hit ? '' : 'opacity-40'}`}>+{myCall.points}</div>
          </div>
        )}
        {jinxedBy.map((play) => (
          <div key={play.playerId} className="rounded-2xl bg-white/5 px-4 py-2 text-center text-sm">
            {POWER_INFO.jinx.emoji} {byId.get(play.playerId)?.name ?? 'Someone'} jinxed you… {(play.points ?? 0) > 0 ? 'and it worked 😬' : 'but you escaped 😎'}
          </div>
        ))}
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
