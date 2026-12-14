import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { CALL_IT_INFO, HOT_SEAT, HOT_SEAT_INFO, POWER_INFO, RANK, SCORING, VOTE_SECONDS, type AnswerGroup, type PowerPlay, type PublicPlayer, type RoomState } from '../../shared/types';
import { normalizeAnswer } from '../../shared/scoring';
import { parseRankAnswer } from '../../shared/ranking';
import { Head } from '../components/Head';
import { DoubleChip, PromptText, RoundBadge, TimerRing, prefersReducedMotion, roundLabel } from '../components/ui';
import { useCountdown } from '../lib/useGame';
import { sfx } from '../lib/sound';
import { Scene } from './answering/Scenes';
import type { HostAct } from './HostApp';

export default function HostReveal({ room, offset, act }: { room: RoomState; offset: number; act: HostAct }) {
  const round = room.round!;
  const groups = round.groups ?? [];
  const piles = groups.filter((g) => g.members.length > 1);
  const lone = groups.filter((g) => g.members.length === 1);
  const byId = useMemo(() => new Map(room.players.map((p) => [p.id, p])), [room.players]);
  const scored = room.phase === 'results';
  const ranking = round.prompt.kind === 'rank';
  const plays = round.powers;
  const seatId = round.hotSeat?.playerId;
  const seatName = seatId ? byId.get(seatId)?.name ?? 'them' : '';
  const inPile = (g: AnswerGroup, id?: string) => !!id && g.members.some((m) => m.playerId === id);
  /** "playerId|groupId" for every banked answer, to tag its chip. */
  const banked = useMemo(() => {
    const set = new Set<string>();
    for (const play of plays) {
      if (play.power !== 'banker') continue;
      const key = normalizeAnswer(play.answer ?? '');
      const g = groups.find((x) => x.variants.includes(key) && x.members.some((m) => m.playerId === play.playerId));
      if (g) set.add(`${play.playerId}|${g.id}`);
    }
    return set;
  }, [plays, groups]);

  // ---- Fly-out animation: every answer chip starts at its owner's head and lands in its pile. ----
  const headRefs = useRef(new Map<string, HTMLDivElement | null>());
  const boardRef = useRef<HTMLDivElement>(null);
  const animatedFor = useRef('');
  const roundKey = `${round.number}-${round.prompt.id}`;

  // Reveal order: lone answers first, then piles from smallest to biggest (the crowd favourite lands last).
  // Rankings count down instead: the last place first, #1 lands last.
  const order = useMemo(() => {
    const seq: string[] = [];
    if (ranking) {
      const rankOf = (g: AnswerGroup) => parseRankAnswer(g.label)?.rank ?? 0;
      for (const g of [...groups].sort((a, b) => rankOf(b) - rankOf(a) || a.members.length - b.members.length)) seq.push(g.id);
    } else {
      for (const g of lone) seq.push(g.id);
      for (const g of [...piles].reverse()) seq.push(g.id);
    }
    return new Map(seq.map((id, i) => [id, i]));
  }, [lone, piles, groups, ranking]);

  useLayoutEffect(() => {
    const board = boardRef.current;
    if (!board || animatedFor.current === roundKey || groups.length === 0) return;
    animatedFor.current = roundKey;
    const chips = [...board.querySelectorAll<HTMLElement>('[data-owner]')];
    chips.sort((a, b) => Number(a.dataset.order) - Number(b.dataset.order));
    if (prefersReducedMotion()) return; // answers simply appear in place
    const stagger = Math.max(45, Math.min(160, 5500 / Math.max(1, chips.length)));
    const timers: number[] = [];
    chips.forEach((chip, i) => {
      const head = headRefs.current.get(chip.dataset.owner!);
      const delay = 400 + i * stagger;
      if (head) {
        const h = head.getBoundingClientRect();
        const c = chip.getBoundingClientRect();
        const dx = h.left + h.width / 2 - (c.left + c.width / 2);
        const dy = h.top + h.height / 2 - (c.top + c.height / 2);
        chip.animate(
          [
            { transform: `translate(${dx}px, ${dy}px) scale(.2) rotate(-25deg)`, opacity: 0 },
            { transform: `translate(${dx * 0.4}px, ${dy * 0.4 - 60}px) scale(1.15) rotate(8deg)`, opacity: 1, offset: 0.55 },
            { transform: 'none', opacity: 1 },
          ],
          { duration: 750, delay, easing: 'cubic-bezier(.25,.8,.3,1)', fill: 'backwards' },
        );
      }
      timers.push(window.setTimeout(() => sfx.pop(i), delay + 500));
    });
    // Pile cards fade in just before their first chip lands.
    board.querySelectorAll<HTMLElement>('[data-pile-order]').forEach((el) => {
      const first = Number(el.dataset.pileFirst);
      el.animate([{ opacity: 0, transform: 'scale(.8)' }, { opacity: 1, transform: 'none' }],
        { duration: 400, delay: 400 + first * stagger, fill: 'backwards', easing: 'ease-out' });
    });
    return () => timers.forEach(clearTimeout);
  }, [roundKey, groups.length]);

  // Index of the first chip of each pile in the reveal sequence (for the pile card fade-in).
  const chipIndexStart = useMemo(() => {
    const m = new Map<string, number>();
    let n = 0;
    const seq = [...groups].sort((a, b) => (order.get(a.id) ?? 0) - (order.get(b.id) ?? 0));
    for (const g of seq) { m.set(g.id, n); n += g.members.length; }
    return m;
  }, [groups, order]);

  // ---- Vote result banner ----
  const [banner, setBanner] = useState<typeof round.lastVote>(null);
  const seenVote = useRef(round.lastVote?.id);
  useEffect(() => {
    const lv = round.lastVote;
    if (!lv || lv.id === seenVote.current) return;
    seenVote.current = lv.id;
    setBanner(lv);
    if (lv.passed) sfx.merge(); else sfx.reject();
    const t = setTimeout(() => setBanner(null), 3500);
    return () => clearTimeout(t);
  }, [round.lastVote]);

  const voteId = round.vote?.id;
  useEffect(() => { if (voteId) sfx.objection(); }, [voteId]);

  const standings = [...room.players].sort((a, b) => b.score - a.score);
  const isLast = round.last;

  return (
    <div className="relative isolate flex h-full flex-col gap-3 px-6 pb-5 pt-3 compact:h-auto compact:px-3">
      {/* The category's scene, dimmed so the answer cards stay easy to read (TV and laptop only). */}
      <Scene category={round.prompt.category} dim className="-z-10 compact:hidden" />
      {/* Prompt recap */}
      {/* On phones: round and mode share a row, the prompt gets the full width below. */}
      <div className="flex items-center justify-between gap-4 compact:flex-wrap compact:gap-y-1">
        <div className="text-xl opacity-80 compact:text-base">{roundLabel(round, room.settings.rounds)}</div>
        <div className="min-w-0 flex-1 [&_div:nth-child(2)]:text-4xl compact:order-3 compact:basis-full compact:[&_div:nth-child(2)]:text-3xl">
          <PromptText prompt={round.prompt} answerCount={round.answerCount} />
        </div>
        <div className="flex items-center gap-2">
          {round.double && <DoubleChip />}
          <RoundBadge mode={round.mode} prompt={round.prompt} className="text-lg compact:text-base" />
        </div>
      </div>

      {/* Heads row: answers fly out of these */}
      <div className="flex flex-wrap justify-center gap-3">
        {room.players.map((p) => {
          const pts = round.pointsByPlayer?.[p.id] ?? 0;
          return (
            <div key={p.id} className="relative flex w-24 flex-col items-center">
              <Head ref={(el) => { headRefs.current.set(p.id, el); }} color={p.color} face={p.face} size={64} crown={p.isVip} dim={!p.connected} />
              <div className="w-full truncate text-center text-sm font-semibold">{p.name}</div>
              {scored && (
                <>
                  <div className="text-sm opacity-70">{p.score} pts</div>
                  {pts !== 0 && (
                    <div className={`anim-float absolute top-3 font-display text-3xl font-bold ${pts > 0 ? 'text-sun' : 'text-bubble'}`} style={{ animationDelay: '.3s' }}>
                      {pts > 0 ? '+' : '−'}{Math.abs(pts)}
                    </div>
                  )}
                </>
              )}
            </div>
          );
        })}
      </div>

      {!scored && plays.length > 0 && <PowerStrip plays={plays} byId={byId} />}

      <div className={`grid min-h-0 flex-1 gap-4 ${scored ? 'lg:grid-cols-[1fr_300px]' : ''}`}>
        {/* Piles */}
        <div ref={boardRef} className="no-scrollbar min-h-0 overflow-y-auto compact:overflow-visible">
          {groups.length === 0 && <div className="grid h-full place-items-center text-2xl opacity-60">Nobody answered! 🦗</div>}
          {ranking ? (
            <RankBoard groups={groups} count={round.answerCount} byId={byId} scored={scored} order={order} banked={banked} />
          ) : (<>
          <div className="flex flex-wrap content-start justify-center gap-6 pt-4">
            {(seatId ? [...piles].sort((a, b) => Number(inPile(b, seatId)) - Number(inPile(a, seatId))) : piles).map((g) => (
              <Pile key={g.id} group={g} byId={byId} scored={scored} order={order.get(g.id) ?? 0} banked={banked}
                firstChip={chipIndexStart.get(g.id) ?? 0} mode={round.mode} partners={round.partners} seatId={seatId} />
            ))}
          </div>
          {lone.length > 0 && (
            <div className="mt-5">
              <div className="mb-2 text-center font-semibold uppercase tracking-widest opacity-50">{seatId ? 'No match · 0 pts' : 'Lone thinkers · 0 pts'}</div>
              <div className="flex flex-wrap justify-center gap-2">
                {lone.map((g) => {
                  const m = g.members[0];
                  const p = byId.get(m.playerId);
                  return (
                    <div key={g.id} data-owner={m.playerId} data-order={order.get(g.id)}
                      className={`flex items-center gap-1.5 rounded-full py-1 pl-1 pr-4 text-2xl ${m.playerId === seatId ? 'bg-bubble/30 ring-2 ring-bubble' : 'bg-white/10'}`}>
                      {p && <Head color={p.color} face={p.face} size={34} />}
                      {m.raw}
                      <span className="text-base opacity-60">· {m.playerId === seatId ? `${HOT_SEAT_INFO.emoji} ${p?.name}’s answer: nobody guessed it` : p?.name}</span>
                      {banked.has(`${m.playerId}|${g.id}`) && <BankTag />}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
          </>)}
        </div>

        {/* Standings (after scoring) */}
        {scored && (
          <aside className="panel anim-pop flex min-h-0 flex-col gap-2 overflow-y-auto p-4 compact:overflow-visible">
            {round.combos && (round.combos.streaks.length > 0 || round.combos.hiveMind) && (
              <section aria-label="Combos" className="mb-2 flex flex-col gap-1.5">
                <div className="text-xl font-bold">Combos</div>
                {round.combos.streaks.map((s) => {
                  const [a, b] = s.players.map((id) => byId.get(id));
                  return a && b ? (
                    <div key={s.players.join()} className="anim-pop flex items-center gap-2 rounded-2xl bg-bubble/25 px-2 py-1.5">
                      <span aria-hidden="true" className="text-xl">🔥</span>
                      <div className="min-w-0 flex-1 leading-tight">
                        <div className="break-words font-semibold">{a.name} & {b.name}</div>
                        <div className="text-xs opacity-75">{s.rounds} rounds in a row</div>
                      </div>
                      <div className="text-sm font-bold text-sun">+{s.bonus} each</div>
                    </div>
                  ) : null;
                })}
                {round.combos.hiveMind && (() => {
                  const p = byId.get(round.combos.hiveMind.playerId);
                  return p ? (
                    <div className="anim-pop flex items-center gap-2 rounded-2xl bg-sun/20 px-2 py-1.5">
                      <span aria-hidden="true" className="text-xl">🐝</span>
                      <Head color={p.color} face={p.face} size={24} />
                      <div className="min-w-0 flex-1 leading-tight">
                        <div className="break-words font-semibold">{p.name}: hive mind</div>
                        <div className="text-xs opacity-75">most matches this round</div>
                      </div>
                      <div className="text-sm font-bold text-sun">+{round.combos.hiveMind.bonus}</div>
                    </div>
                  ) : null;
                })()}
              </section>
            )}
            {!!round.sameOrders?.length && (
              <section aria-label="Same order" className="mb-2 flex flex-col gap-1.5">
                <div className="text-xl font-bold">Same order</div>
                {round.sameOrders.map((so) => (
                  <div key={so.players.join()} className="anim-pop flex items-center gap-2 rounded-2xl bg-sun/20 px-2 py-1.5">
                    <span aria-hidden="true" className="text-xl">🏆</span>
                    <div className="min-w-0 flex-1 leading-tight">
                      <div className="break-words font-semibold">{so.players.map((id) => byId.get(id)?.name ?? '?').join(' & ')}</div>
                      <div className="text-xs opacity-75">{so.order.join(' › ')}</div>
                    </div>
                    <div className="text-sm font-bold text-sun">+{so.bonus} each</div>
                  </div>
                ))}
              </section>
            )}
            {round.hotSeatResult && seatId && (() => {
              const r = round.hotSeatResult;
              const seat = byId.get(seatId);
              return (
                <section aria-label="Hot seat" className="mb-2 flex flex-col gap-1.5">
                  <div className="text-xl font-bold">{HOT_SEAT_INFO.emoji} Hot seat</div>
                  <div className="anim-pop flex items-center gap-2 rounded-2xl bg-bubble/25 px-2 py-1.5">
                    {seat && <Head color={seat.color} face={seat.face} size={30} />}
                    <div className="min-w-0 flex-1 leading-tight">
                      <div className="break-words font-semibold">{r.answer === null ? `${seatName} didn’t answer` : `${r.correct.length} of ${r.guessers} got ${seatName}`}</div>
                      <div className="text-xs opacity-75">{r.answer === null ? 'nobody scores' : r.seatPoints > 0 ? `at least half: +${r.seatPoints} for ${seatName}` : `needed ${r.needed} for the +${HOT_SEAT.seatBonus}`}</div>
                    </div>
                    <div className={`font-display text-xl font-bold ${r.seatPoints > 0 ? 'text-sun' : 'opacity-50'}`}>+{r.seatPoints}</div>
                  </div>
                </section>
              );
            })()}
            {!!round.calls?.length && (
              <section aria-label="Call it" className="mb-2 flex flex-col gap-1.5">
                <div className="text-xl font-bold">{CALL_IT_INFO.emoji} Called it</div>
                {round.calls.filter((c) => c.hit).map((c) => (
                  <div key={c.playerId} className="anim-pop flex items-center gap-2 rounded-2xl bg-sky/20 px-2 py-1.5">
                    <PlayHead id={c.playerId} byId={byId} />
                    <div className="min-w-0 flex-1 break-words font-semibold leading-tight">{byId.get(c.playerId)?.name}: “{c.guess}”</div>
                    <div className="font-display text-xl font-bold text-sun">+{c.points}</div>
                  </div>
                ))}
                {round.calls.every((c) => !c.hit) && <div className="text-sm opacity-75">Nobody called the biggest pile.</div>}
                {round.calls.some((c) => !c.hit) && round.calls.some((c) => c.hit) && (
                  <div className="text-xs opacity-60">Missed: {round.calls.filter((c) => !c.hit).map((c) => `${byId.get(c.playerId)?.name} (“${c.guess}”)`).join(', ')}</div>
                )}
              </section>
            )}
            {plays.length > 0 && <PowerResults plays={plays} byId={byId} />}
            <div className="text-xl font-bold">Standings</div>
            {standings.map((p, i) => (
              <div key={p.id} className="flex items-center gap-2 rounded-2xl bg-white/5 px-2 py-1.5">
                <div className="w-6 text-center font-bold opacity-70">{i + 1}</div>
                <Head color={p.color} face={p.face} size={30} />
                <div className="min-w-0 flex-1 truncate font-semibold">{p.name}</div>
                {(round.pointsByPlayer?.[p.id] ?? 0) > 0 && <div className="text-sm font-bold text-mint">+{round.pointsByPlayer![p.id]}</div>}
                {(round.pointsByPlayer?.[p.id] ?? 0) < 0 && <div className="text-sm font-bold text-bubble">−{-round.pointsByPlayer![p.id]}</div>}
                <div className="w-10 text-right font-display text-xl font-bold">{p.score}</div>
              </div>
            ))}
          </aside>
        )}
      </div>

      {/* Footer controls */}
      <div className="flex items-center justify-between gap-4 compact:flex-col compact:items-stretch compact:gap-3">
        {scored ? (
          <div className="text-lg opacity-75 compact:text-base">{seatId ? `${HOT_SEAT_INFO.emoji} +${HOT_SEAT.guessBonus} for every right guess · ${seatName} gets +${HOT_SEAT.seatBonus} if at least half of you got it.` : ranking ? `Points: each spot scores 1 per player who put the same thing there · whole order the same: +${RANK.sameOrderBonus}${round.double ? ' (×2)' : ''}${plays.length ? ' · power-ups on the right' : ''}.` : <>Points: each answer scores 1 per player in its pile{round.mode === 'single' ? ' (×2 in Single Shot)' : ''}{round.mode === 'partner' ? ` · +${SCORING.partnerBonus} partner bonus` : ''}{room.settings.combos ? ' · 🔥 streaks and 🐝 hive mind add bonuses' : ''}{plays.length ? ' · power-ups on the right' : ''}.</>}</div>
        ) : seatId ? (
          <div className="text-lg opacity-85 compact:text-base">{HOT_SEAT_INFO.emoji} Who knows {seatName} best? Same thing, different spelling? Tap <b className="text-sun">Object</b> on your phone.</div>
        ) : ranking ? (
          <div className="text-lg opacity-85 compact:text-base">🏆 Same thing in the same spot = a match. Who ranked it just like you?</div>
        ) : (
          <div className="flex min-w-0 flex-col gap-1 text-lg compact:text-base">
            {round.suggestions.length > 0 && (
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-semibold text-sun">🔍 Possible matches:</span>
                {round.suggestions.map((s) => (
                  <span key={s.groupIds.join()} className="rounded-full bg-white/10 px-3 py-0.5">“{s.labels[0]}” + “{s.labels[1]}”</span>
                ))}
              </div>
            )}
            <div className="opacity-85">
              🙋 Same thing? Tap <b className="text-sun">Object</b> on your phone to merge piles, or <b className="text-sun">Split</b> to undo a merge. The room votes.
            </div>
          </div>
        )}
        <button className="btn btn-pink shrink-0 px-8 text-2xl compact:w-full" onClick={() => act('game:next')} disabled={!!round.vote}>
          {scored ? (isLast ? 'Final results 🏆' : 'Next round →') : 'Score it! →'}
        </button>
      </div>

      {round.vote && <VoteOverlay room={room} offset={offset} byId={byId} />}

      {banner && (
        <div className="pointer-events-none absolute inset-x-0 top-1/3 z-40 flex justify-center">
          <div className={`anim-slam card px-10 py-6 text-center ${banner.passed ? '!bg-mint' : '!bg-bubble'}`}>
            <div className="font-display text-5xl font-bold">
              {banner.passed ? (banner.kind === 'split' ? 'SPLIT! ✂️' : 'MERGED! 🤝') : 'OVERRULED! 🙅'}
            </div>
            <div className="mt-2 text-2xl">
              {banner.labels.map((l) => `“${l}”`).join(banner.kind === 'split' ? (banner.passed ? ' ≠ ' : ' = ') : (banner.passed ? ' = ' : ' ≠ '))}
              {' '}· {banner.yes}–{banner.no}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

const BankTag = () => (
  <span className="ml-0.5 rounded-full bg-sun px-2 text-lg leading-snug text-ink" title="Banked">💰</span>
);

/** Before scoring: who is playing what this round. */
function PowerStrip({ plays, byId }: { plays: PowerPlay[]; byId: Map<string, PublicPlayer> }) {
  return (
    <section aria-label="Power plays" className="anim-pop flex flex-wrap items-center justify-center gap-2">
      <span className="text-sm font-bold uppercase tracking-widest opacity-60">Power plays</span>
      {plays.map((play) => (
        <span key={play.playerId + play.power} className="flex items-center gap-1.5 rounded-full bg-sun/15 py-0.5 pl-1 pr-3 text-lg ring-1 ring-sun/40">
          <PlayHead id={play.playerId} byId={byId} />
          {describePlay(play, byId)}
        </span>
      ))}
    </section>
  );
}

/** After scoring: what each power-up earned. */
function PowerResults({ plays, byId }: { plays: PowerPlay[]; byId: Map<string, PublicPlayer> }) {
  return (
    <section aria-label="Power-ups" className="mb-2 flex flex-col gap-1.5">
      <div className="text-xl font-bold">Power-ups</div>
      {plays.map((play) => {
        const pts = play.points ?? 0;
        return (
          <div key={play.playerId + play.power} className="anim-pop flex items-center gap-2 rounded-2xl bg-sun/10 px-2 py-1.5">
            <PlayHead id={play.playerId} byId={byId} />
            <div className="min-w-0 flex-1 leading-tight">
              <div className="break-words font-semibold">{describePlay(play, byId)}</div>
              <div className="text-xs opacity-75">{outcome(play, byId)}</div>
            </div>
            <div className={`font-display text-xl font-bold ${pts > 0 ? 'text-sun' : pts < 0 ? 'text-bubble' : 'opacity-50'}`}>
              {pts > 0 ? `+${pts}` : pts < 0 ? `−${-pts}` : '+0'}
            </div>
          </div>
        );
      })}
    </section>
  );
}

function PlayHead({ id, byId }: { id: string; byId: Map<string, PublicPlayer> }) {
  const p = byId.get(id);
  return p ? <Head color={p.color} face={p.face} size={26} /> : null;
}

function describePlay(play: PowerPlay, byId: Map<string, PublicPlayer>): string {
  const name = byId.get(play.playerId)?.name ?? 'Someone';
  const e = POWER_INFO[play.power].emoji;
  if (play.power === 'allIn') return `${e} ${name} is all in`;
  if (play.power === 'jinx') return `${e} ${name} jinxed ${byId.get(play.targetId ?? '')?.name ?? 'someone'}`;
  return play.answer ? `${e} ${name} banked “${play.answer}”` : `${e} ${name} banked nothing`;
}

function outcome(play: PowerPlay, byId: Map<string, PublicPlayer>): string {
  const pts = play.points ?? 0;
  if (play.power === 'allIn') return pts > 0 ? 'answer points doubled' : 'nothing to double this time';
  if (play.power === 'jinx') {
    const target = byId.get(play.targetId ?? '')?.name ?? 'They';
    return pts > 0 ? `${target} matched nobody!` : `${target} escaped the jinx`;
  }
  if (!play.answer) return 'wasted!';
  return pts > 0 ? 'someone matched it' : 'nobody matched it';
}

function Pile({ group, byId, scored, order, firstChip, mode, partners, banked, seatId }: {
  banked: Set<string>;
  seatId?: string;
  group: AnswerGroup;
  byId: Map<string, PublicPlayer>;
  scored: boolean;
  order: number;
  firstChip: number;
  mode: string;
  partners: string[][];
}) {
  const size = group.members.length;
  const merged = group.variants.length > 1;
  const seat = seatId && group.members.some((m) => m.playerId === seatId) ? byId.get(seatId) : undefined;
  const partnerMatch = mode === 'partner' && partners.some((t) => t.filter((id) => group.members.some((m) => m.playerId === id)).length >= 2);
  return (
    <div data-pile-order={order} data-pile-first={firstChip}
      className={`card relative flex min-w-[280px] max-w-[420px] flex-col gap-3 p-5 ${seat ? 'ring-[6px] ring-bubble' : ''}`}
      style={{ transform: `rotate(${((order * 7) % 5) - 2}deg)` }}>
      <div className="absolute -right-3 -top-3 grid h-16 w-16 place-items-center rounded-full border-[3px] border-ink bg-sun font-display text-2xl font-bold">
        ×{size}
      </div>
      {seat && <div className="-mb-2 text-sm font-bold uppercase tracking-wider text-bubble">{HOT_SEAT_INFO.emoji} {seat.name}’s answer</div>}
      <div className="pr-10 font-display text-5xl font-bold leading-tight break-words">{group.label}</div>
      {merged && <div className="text-xs font-semibold uppercase tracking-wider text-grape">🤝 merged by vote</div>}
      <div className="flex flex-wrap gap-1.5">
        {group.members.map((m) => {
          const p = byId.get(m.playerId);
          const showRaw = merged; // only merged piles hold genuinely different spellings
          return (
            <div key={m.playerId} data-owner={m.playerId} data-order={order}
              className="flex items-center gap-1 rounded-full bg-ink/8 py-0.5 pl-0.5 pr-2.5 text-base font-semibold">
              {p && <Head color={p.color} face={p.face} size={30} />}
              <span>{p?.name ?? '?'}{m.playerId === seatId && <span aria-label=" (in the hot seat)"> {HOT_SEAT_INFO.emoji}</span>}</span>
              {showRaw && <span className="font-normal opacity-60">“{m.raw}”</span>}
              {banked.has(`${m.playerId}|${group.id}`) && <BankTag />}
            </div>
          );
        })}
      </div>
      {scored && (
        <div className="anim-pop mt-1 rounded-xl bg-mint/40 px-2 py-1 text-center text-xl font-bold">
          {seatId ? (seat ? `+${HOT_SEAT.guessBonus} per right guess` : 'wrong guess · 0 pts') : `+${group.points} each`}{partnerMatch ? ` · 🤝 +${SCORING.partnerBonus} partners` : ''}
        </div>
      )}
    </div>
  );
}

/** Ranking rounds: one row per place, with what everyone put there. Shared picks stand out. */
function RankBoard({ groups, count, byId, scored, order, banked }: {
  groups: AnswerGroup[];
  count: number;
  byId: Map<string, PublicPlayer>;
  scored: boolean;
  order: Map<string, number>;
  banked: Set<string>;
}) {
  const medal = (i: number) => ['🥇', '🥈', '🥉'][i] ?? `#${i + 1}`;
  return (
    <ol className="mx-auto flex max-w-6xl flex-col gap-3 pt-2" aria-label="Rankings">
      {Array.from({ length: count }, (_, i) => {
        const row = groups
          .filter((g) => parseRankAnswer(g.label)?.rank === i + 1)
          .sort((a, b) => b.members.length - a.members.length);
        return (
          <li key={i} className="flex items-center gap-4 compact:gap-2">
            <div className="w-16 shrink-0 text-center font-display text-4xl font-bold compact:w-10 compact:text-2xl" aria-label={`Place ${i + 1}`}>{medal(i)}</div>
            <div className="flex min-w-0 flex-1 flex-wrap items-center gap-3">
              {row.length === 0 && <span className="opacity-40">—</span>}
              {row.map((g) => {
                const shared = g.members.length > 1;
                const option = parseRankAnswer(g.label)?.option ?? g.label;
                return (
                  <div key={g.id} data-pile-order={order.get(g.id)} data-pile-first={order.get(g.id)}
                    className={shared ? 'card relative flex items-center gap-3 py-2 pl-4 pr-3' : 'flex items-center gap-2 rounded-2xl bg-white/10 py-1.5 pl-3 pr-2'}>
                    <span className={`font-display font-bold ${shared ? 'text-3xl' : 'text-xl opacity-80'}`}>{option}</span>
                    <div className="flex flex-wrap gap-1">
                      {g.members.map((m) => {
                        const p = byId.get(m.playerId);
                        return (
                          <span key={m.playerId} data-owner={m.playerId} data-order={order.get(g.id)}
                            className={`flex items-center gap-1 rounded-full py-0.5 pl-0.5 pr-2 text-sm font-semibold ${shared ? 'bg-ink/8' : 'bg-white/10'}`}>
                            {p && <Head color={p.color} face={p.face} size={24} />}{p?.name ?? '?'}
                            {banked.has(`${m.playerId}|${g.id}`) && <BankTag />}
                          </span>
                        );
                      })}
                    </div>
                    {shared && (
                      <span className={`rounded-full px-2.5 py-0.5 font-display text-lg font-bold ${scored ? 'anim-pop bg-mint/50' : 'bg-sun'}`}>
                        {scored ? `+${g.points} each` : `×${g.members.length}`}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          </li>
        );
      })}
    </ol>
  );
}

function VoteOverlay({ room, offset, byId }: { room: RoomState; offset: number; byId: Map<string, PublicPlayer> }) {
  const vote = room.round!.vote!;
  const seconds = useCountdown(vote.deadline, offset);
  const by = byId.get(vote.byId);
  const voted = new Set(vote.voterIds);
  const voters = room.players.filter((p) => !p.isBot && p.connected);
  return (
    <div className="absolute inset-0 z-30 grid place-items-center bg-night/85 backdrop-blur-sm">
      <div className="flex flex-col items-center gap-6 text-center">
        <div className="anim-slam font-display text-8xl font-bold text-bubble drop-shadow-[0_6px_0_#1b1640]">OBJECTION!</div>
        {by && (
          <div className="flex items-center gap-3 text-2xl">
            <Head color={by.color} face={by.face} size={48} className="anim-wiggle" /> <b>{by.name}</b>
            {vote.kind === 'split' ? ' wants to split this pile back up:' : ' says these are the same:'}
          </div>
        )}
        <div className="flex max-w-[90vw] flex-wrap items-center justify-center gap-4">
          {vote.labels.map((label, i) => (
            <div key={label + i} className="flex items-center gap-4">
              {i > 0 && <div className="text-5xl" aria-hidden="true">{vote.kind === 'split' ? '✂️' : '⇄'}</div>}
              <div className="card px-8 py-5 font-display text-5xl font-bold">{label}</div>
            </div>
          ))}
        </div>
        <div className="text-2xl opacity-80">
          Vote on your phone: {vote.kind === 'split' ? 'split them into separate piles?' : `merge ${vote.labels.length > 2 ? 'them all' : 'them'} into one pile?`}
        </div>
        <div className="flex items-center gap-8">
          <div className="font-display text-4xl font-bold text-mint">✓ {vote.yes}</div>
          <TimerRing seconds={seconds} total={VOTE_SECONDS} size={90} />
          <div className="font-display text-4xl font-bold text-bubble">✗ {vote.no}</div>
        </div>
        <div className="flex flex-wrap justify-center gap-2">
          {voters.map((p) => (
            <div key={p.id} className={`flex items-center gap-1 rounded-full px-2 py-1 ${voted.has(p.id) ? 'bg-white/20' : 'bg-white/5 opacity-50'}`}>
              <Head color={p.color} face={p.face} size={24} /> {p.name} {voted.has(p.id) ? '✓' : '…'}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
