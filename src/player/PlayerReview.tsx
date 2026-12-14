import { useEffect, useRef, useState } from 'react';
import { MAX_MERGE_PILES, type AnswerGroup, type MergeSuggestion, type RoomState, type YouState } from '../../shared/types';
import { Head } from '../components/Head';
import { useCountdown } from '../lib/useGame';
import { sfx } from '../lib/sound';
import { haptic } from '../lib/haptics';
import type { PlayerAct } from './PlayerApp';

const REASON_TEXT: Record<MergeSuggestion['reason'], string> = {
  plural: 'singular / plural',
  article: 'only “the” / “a” differs',
  typo: 'looks like a typo',
  contains: 'one is inside the other',
};

export default function PlayerReview({ room, you, offset, act }: { room: RoomState; you: YouState; offset: number; act: PlayerAct }) {
  const round = room.round!;
  const groups = round.groups ?? [];
  const me = room.players.find((p) => p.id === you.id);
  const [picking, setPicking] = useState(false);
  const [picked, setPicked] = useState<string[]>([]);
  const ranking = round.prompt.kind === 'rank';
  const seatId = round.hotSeat?.playerId;
  const seatName = room.players.find((p) => p.id === seatId)?.name ?? 'them';
  const canObject = you.objectionsLeft > 0 && !ranking;

  // If the piles change (e.g. a merge passed), drop selections that no longer exist.
  useEffect(() => {
    setPicked((ids) => ids.filter((id) => groups.some((g) => g.id === id)));
  }, [groups]);

  // Brief result banner after each vote.
  const [banner, setBanner] = useState<string | null>(null);
  const seen = useRef(round.lastVote?.id);
  useEffect(() => {
    const lv = round.lastVote;
    if (!lv || lv.id === seen.current) return;
    seen.current = lv.id;
    const list = lv.labels.map((l) => `“${l}”`).join(' + ');
    setBanner(
      lv.kind === 'split'
        ? lv.passed ? `✂️ Split apart: ${list}` : `🙅 Kept together: ${list}`
        : lv.passed ? `🤝 Merged ${list}` : `🙅 Kept apart: ${list}`,
    );
    haptic(lv.passed ? [40, 40, 40] : 120);
    const t = setTimeout(() => setBanner(null), 3500);
    return () => clearTimeout(t);
  }, [round.lastVote]);

  if (round.vote) return <VoteScreen room={room} you={you} offset={offset} act={act} />;

  const byRank = (a: AnswerGroup, b: AnswerGroup) => a.label.localeCompare(b.label, undefined, { numeric: true });
  const mine = groups.filter((g) => g.members.some((m) => m.playerId === you.id)).sort(ranking ? byRank : () => 0);
  const others = groups.filter((g) => !g.members.some((m) => m.playerId === you.id));

  const toggle = (id: string) => {
    if (!picking) return;
    haptic(15);
    setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : p.length < MAX_MERGE_PILES ? [...p, id] : p));
  };

  const callMerge = async (ids: string[]) => {
    if (await act('objection:raise', { groupIds: ids })) {
      haptic(30);
      setPicking(false);
      setPicked([]);
    }
  };

  const callSplit = async (groupId: string) => {
    if (await act('objection:split', { groupId })) haptic(30);
  };

  const rowProps = (g: AnswerGroup) => ({
    g, room, youId: you.id, picking, seatId,
    selected: picked.includes(g.id),
    onTap: () => toggle(g.id),
    onSplit: canObject && !picking && g.variants.length > 1 ? () => callSplit(g.id) : undefined,
  });

  return (
    <div className="flex flex-1 flex-col gap-4 pt-4">
      {banner && <div className="anim-pop rounded-2xl bg-white/15 px-4 py-3 text-center font-semibold" role="status">{banner}</div>}

      {picking ? (
        <div className="sticky top-14 z-10 rounded-2xl bg-sun px-4 py-3 text-ink shadow-lg">
          <div className="font-bold">Tap the answers that should count as the same ({picked.length} picked)</div>
          <div className="text-sm">Pick 2–{MAX_MERGE_PILES}. Typos, plurals, “pizza” vs “pepperoni pizza”… the room votes.</div>
          <div className="mt-2 flex gap-2">
            <button className="btn btn-cream flex-1 py-2" onClick={() => { setPicking(false); setPicked([]); }}>Cancel</button>
            <button className="btn btn-pink flex-1 py-2" disabled={picked.length < 2} onClick={() => callMerge(picked)}>⚖️ Call the vote</button>
          </div>
        </div>
      ) : (
        <div className="text-center">
          <h2 className="font-display text-2xl font-bold">How did you do?</h2>
          <div className="text-sm opacity-75">
            {seatId
              ? seatId === you.id ? 'Who guessed your answer? Same thing spelled differently? Object!' : `Did you guess ${seatName}’s answer? Same thing spelled differently? Object!`
              : ranking ? 'Each spot you share with someone scores. Same whole order? Bonus!' : 'Piles of 2+ players score. Spot a near-miss? Object!'}
          </div>
        </div>
      )}

      {!picking && round.suggestions.length > 0 && canObject && (
        <section aria-label="Suggested merges" className="flex flex-col gap-2 rounded-2xl border-2 border-dashed border-sun/50 p-3">
          <div className="text-xs font-semibold uppercase tracking-widest text-sun">🔍 These look alike</div>
          {round.suggestions.slice(0, 3).map((s) => (
            <div key={s.groupIds.join()} className="flex items-center gap-2">
              <div className="min-w-0 flex-1">
                <div className="truncate font-semibold">“{s.labels[0]}” + “{s.labels[1]}”</div>
                <div className="text-xs opacity-70">{REASON_TEXT[s.reason]}</div>
              </div>
              <button className="btn btn-sun shrink-0 px-3 py-1.5 text-sm" onClick={() => callMerge(s.groupIds)}
                aria-label={`Call a vote to merge ${s.labels[0]} and ${s.labels[1]}`}>
                Vote to merge
              </button>
            </div>
          ))}
        </section>
      )}

      <Section title="Your answers">
        {mine.length === 0 && <div className="opacity-70">You didn’t answer this round.</div>}
        {mine.map((g) => <GroupRow key={g.id} {...rowProps(g)} />)}
      </Section>
      <Section title="Everyone else">
        {others.map((g) => <GroupRow key={g.id} {...rowProps(g)} />)}
      </Section>

      {!picking && (
        <div className="sticky bottom-3 mt-auto flex flex-col gap-2">
          {!ranking && (
            <button className="btn btn-sun py-4 text-xl" disabled={!canObject || groups.length < 2} onClick={() => setPicking(true)}>
              ⚖️ Object! <span className="text-sm font-normal">({you.objectionsLeft} left)</span>
            </button>
          )}
          {me?.isVip && <button className="btn btn-pink" onClick={() => act('game:next')}>👑 Score the round →</button>}
        </div>
      )}
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-2" aria-label={title}>
      <h3 className="text-xs font-semibold uppercase tracking-widest opacity-70">{title}</h3>
      {children}
    </section>
  );
}

function GroupRow({ g, room, youId, picking, selected, onTap, onSplit, seatId }: {
  g: AnswerGroup; room: RoomState; youId: string; picking: boolean; selected: boolean; onTap: () => void; onSplit?: () => void; seatId?: string;
}) {
  const size = g.members.length;
  const seatPile = !!seatId && g.members.some((m) => m.playerId === seatId);
  // Hot seat: only the seat's pile scores (and the seat's own points come with the results).
  const matched = seatId ? seatPile && size > 1 && youId !== seatId : size > 1;
  const mine = g.members.some((m) => m.playerId === youId);
  const merged = g.variants.length > 1;
  const byId = new Map(room.players.map((p) => [p.id, p]));
  const names = g.members.map((m) => `${m.playerId === youId ? 'You' : byId.get(m.playerId)?.name ?? '?'}${m.playerId === seatId ? ' 🔥' : ''}`);
  const summary = `${g.label}, ${size} player${size === 1 ? '' : 's'}: ${names.join(', ')}${merged ? ', merged' : ''}${mine ? (matched ? `, you score ${g.points}` : ', no points') : ''}`;

  const body = (
    <>
      <div aria-hidden="true" className={`grid h-10 w-10 shrink-0 place-items-center rounded-full font-display text-lg font-bold ${matched ? 'bg-sun text-ink' : 'bg-white/10'}`}>
        ×{size}
      </div>
      <div className="min-w-0 flex-1" aria-hidden="true">
        <div className="truncate text-lg font-semibold">{g.label}</div>
        <div className="flex items-center gap-1.5 text-xs opacity-80">
          <span className="flex shrink-0 -space-x-1.5">
            {g.members.slice(0, 5).map((m) => {
              const p = byId.get(m.playerId);
              return p ? <Head key={m.playerId} color={p.color} face={p.face} size={18} /> : null;
            })}
          </span>
          <span className="truncate">{names.join(', ')}</span>
          {merged && <span className="shrink-0 rounded bg-grape/40 px-1">merged</span>}
        </div>
      </div>
      {mine && <div aria-hidden="true" className={`text-sm font-bold ${matched ? 'text-mint' : 'opacity-60'}`}>{seatPile && youId === seatId ? '🔥' : matched ? `+${g.points}` : '0'}</div>}
      {picking && <div aria-hidden="true" className="text-xl">{selected ? '✅' : '⬜️'}</div>}
    </>
  );

  const box = `flex items-center gap-3 rounded-2xl border-[3px] px-3 py-2 text-left transition ${
    selected ? 'border-sun bg-sun/30 scale-[1.02]' : matched && mine ? 'border-mint/70 bg-mint/15' : 'border-white/10 bg-white/5'
  }`;

  if (picking) {
    return (
      <button type="button" onClick={onTap} aria-pressed={selected} aria-label={summary} className={`${box} cursor-pointer active:scale-95`}>
        {body}
      </button>
    );
  }
  return (
    <div className={box}>
      <span className="sr-only">{summary}</span>
      {body}
      {onSplit && (
        <button type="button" onClick={onSplit} className="shrink-0 rounded-full bg-white/15 px-2.5 py-1 text-sm font-semibold"
          aria-label={`Call a vote to split ${g.label} back into separate answers`}>
          ✂️ Split
        </button>
      )}
    </div>
  );
}

function VoteScreen({ room, you, offset, act }: { room: RoomState; you: YouState; offset: number; act: PlayerAct }) {
  const vote = room.round!.vote!;
  const seconds = useCountdown(vote.deadline, offset);
  const by = room.players.find((p) => p.id === vote.byId);
  const split = vote.kind === 'split';
  useEffect(() => {
    sfx.objection();
    haptic([80, 60, 80]);
  }, [vote.id]);

  const cast = async (yes: boolean) => {
    haptic(25);
    await act('vote:cast', { yes });
  };

  return (
    <div className="flex flex-1 flex-col items-center gap-5 pt-6 text-center">
      <h2 className="anim-slam font-display text-5xl font-bold text-bubble">OBJECTION!</h2>
      <div className="opacity-85">
        {by?.id === you.id ? 'You' : by?.name} {split ? 'wants to split this pile back up. Are these different answers?' : 'wants to merge these. Same answer?'}
      </div>
      <div className="flex w-full flex-col items-center gap-2">
        {vote.labels.map((label, i) => (
          <div key={label + i} className="flex w-full flex-col items-center gap-2">
            {i > 0 && <div className="text-2xl" aria-hidden="true">{split ? '✂️' : '⇅'}</div>}
            <div className="card w-full px-4 py-3 font-display text-3xl font-bold">{label}</div>
          </div>
        ))}
      </div>
      {you.hasVoted ? (
        <div className="panel w-full p-4" role="status">
          <div className="text-xl font-bold">Vote cast ✓</div>
          <div className="opacity-75">Waiting for others… {vote.voterIds.length}/{vote.eligible} · {seconds}s</div>
        </div>
      ) : (
        <div className="grid w-full grid-cols-2 gap-3">
          <button className="btn btn-mint flex-col !gap-0 py-6 text-2xl" onClick={() => cast(true)}>
            {split ? '✂️ Split' : '✓ Same'}<span className="text-sm font-normal">{split ? 'separate piles' : 'merge them'}</span>
          </button>
          <button className="btn btn-pink flex-col !gap-0 py-6 text-2xl" onClick={() => cast(false)}>
            {split ? '✗ Keep' : '✗ Different'}<span className="text-sm font-normal">{split ? 'leave merged' : 'keep apart'}</span>
          </button>
        </div>
      )}
      <div className="text-sm opacity-70">{seconds}s left · majority wins, ties change nothing</div>
    </div>
  );
}
