import { useState } from 'react';
import { CATEGORY_EMOJI, COMEBACK, type RoomState, type YouState } from '../../shared/types';
import { Head } from '../components/Head';
import { TimerBar } from '../components/ui';
import { useCountdown } from '../lib/useGame';
import { haptic } from '../lib/haptics';
import type { PlayerAct } from './PlayerApp';

/** Comeback pick on the phone: last place chooses the next category, everyone else waits. */
export default function PlayerPicking({ room, you, offset, act }: { room: RoomState; you: YouState; offset: number; act: PlayerAct }) {
  const pick = room.comeback!;
  const seconds = useCountdown(pick.deadline, offset);
  const [sent, setSent] = useState<string | null>(null);
  const picker = room.players.find((p) => p.id === pick.playerId);
  const mine = pick.playerId === you.id;

  const choose = async (category: string) => {
    haptic(30);
    setSent(category);
    if (!(await act('comeback:pick', { category }))) setSent(null);
  };

  return (
    <div className="flex flex-1 flex-col items-center gap-4 pt-6 text-center">
      <div className="text-sm font-bold uppercase tracking-[0.25em] text-mint">🔄 Comeback pick</div>
      {mine ? (
        <>
          <div className="font-display text-3xl font-bold leading-tight">You’re in last place,<br />so you pick!</div>
          <div className="opacity-75">Choose the category for the next round.</div>
        </>
      ) : (
        <>
          {picker && <Head color={picker.color} face={picker.face} size={88} className="anim-bob" />}
          <div className="font-display text-2xl font-bold leading-tight">{picker?.name ?? 'Last place'} is picking<br />the next category…</div>
        </>
      )}
      <div className="flex w-full items-center gap-3">
        <div className="flex-1"><TimerBar seconds={seconds} total={COMEBACK.seconds} /></div>
        <span className="font-display text-xl font-bold">{seconds}s</span>
      </div>
      <div className="flex w-full flex-col gap-3" role="group" aria-label="Categories">
        {pick.choices.map((c) => (
          mine ? (
            <button key={c} className={`btn flex items-center justify-center gap-3 py-4 text-xl ${sent === c ? 'btn-sun' : 'btn-cream'}`}
              disabled={sent !== null} onClick={() => choose(c)}>
              <span aria-hidden="true" className="text-3xl">{CATEGORY_EMOJI[c] ?? '❓'}</span>{c}
            </button>
          ) : (
            <div key={c} className="panel flex items-center justify-center gap-3 py-3 text-lg font-semibold opacity-80">
              <span aria-hidden="true" className="text-2xl">{CATEGORY_EMOJI[c] ?? '❓'}</span>{c}
            </div>
          )
        ))}
      </div>
      {!mine && <div className="text-sm opacity-60">If time runs out, one is picked at random.</div>}
    </div>
  );
}
