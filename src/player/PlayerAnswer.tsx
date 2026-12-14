import { useEffect, useRef, useState } from 'react';
import { HOT_SEAT, HOT_SEAT_INFO, MAX_ANSWER_LENGTH, MODE_INFO, SCORING, type PowerPicks, type RoomState, type YouState } from '../../shared/types';
import { Head } from '../components/Head';
import { DoubleChip, PickedChip, RoundBadge, roundLabel, PromptText, StyleChip, TimerBar } from '../components/ui';
import { useCountdown } from '../lib/useGame';
import { emit } from '../lib/socket';
import { haptic } from '../lib/haptics';
import type { PlayerAct } from './PlayerApp';
import { NO_PICKS, PowerSummary, PowerTray } from './PowerTray';
import { CallItBox } from './CallIt';

export default function PlayerAnswer({ room, you, offset, act }: { room: RoomState; you: YouState; offset: number; act: PlayerAct }) {
  const round = room.round!;
  const n = round.answerCount;
  const [draft, setDraft] = useState<string[]>(() => Array.from({ length: n }, (_, i) => you.answers[i] ?? ''));
  const seconds = useCountdown(round.deadline, offset);
  const inputs = useRef<Array<HTMLInputElement | null>>([]);
  const sendTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const partners = room.players.filter((p) => you.partnerIds.includes(p.id));
  const filled = draft.filter((a) => a.trim()).length;
  const [picks, setPicks] = useState<PowerPicks>(you.picks);
  const friends = room.players.filter((p) => p.id !== you.id);
  const canBank = you.powersLeft.includes('banker') && !round.hotSeat;
  const seat = round.hotSeat ? room.players.find((p) => p.id === round.hotSeat!.playerId) : undefined;
  const inSeat = seat?.id === you.id;

  const choose = (next: PowerPicks) => {
    setPicks(next);
    haptic(15);
    void act('powers:set', next).then((ok) => { if (!ok) setPicks(you.picks); });
  };

  useEffect(() => { if (!you.locked) inputs.current[0]?.focus(); }, [you.locked]);
  useEffect(() => () => clearTimeout(sendTimer.current), []);

  // Keep the server's copy fresh so answers still count if the timer runs out before you lock in.
  const update = (i: number, value: string) => {
    const next = [...draft];
    next[i] = value.slice(0, MAX_ANSWER_LENGTH);
    setDraft(next);
    if (picks.banker === i && !next[i].trim()) choose({ ...picks, banker: null });
    clearTimeout(sendTimer.current);
    sendTimer.current = setTimeout(() => void emit('answers:update', { answers: next }).catch(() => {}), 250);
  };

  const lock = () => {
    clearTimeout(sendTimer.current);
    haptic(30);
    void act('answers:lock', { locked: true, answers: draft });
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
        <span className="opacity-70">{roundLabel(round, room.settings.rounds)}</span>
        <RoundBadge mode={round.mode} prompt={round.prompt} />
        <span className={`font-display text-xl font-bold ${seconds <= 10 ? 'text-bubble' : ''}`}>{seconds}s</span>
      </div>
      <TimerBar seconds={seconds} total={round.seconds} />
      {((round.prompt.style && !round.hotSeat) || round.double || round.pickedBy) && (
        <div className="-mb-2 flex flex-wrap justify-center gap-2">
          {!round.hotSeat && <StyleChip style={round.prompt.style} />}
          {round.double && <DoubleChip />}
          <PickedChip pickedBy={round.pickedBy} players={room.players} />
        </div>
      )}
      {seat && (
        <div className={`anim-pop flex items-center gap-3 rounded-2xl px-3 py-2.5 ${inSeat ? 'bg-bubble/30 ring-2 ring-bubble' : 'bg-white/8'}`}>
          <Head color={seat.color} face={seat.face} size={44} className={inSeat ? 'anim-bob' : ''} />
          <div className="min-w-0 text-sm leading-snug">
            {inSeat ? (
              <><div className="text-lg font-bold">{HOT_SEAT_INFO.emoji} You’re in the hot seat!</div>Answer honestly: everyone else is guessing what you’ll put. +{HOT_SEAT.seatBonus} if at least half get it.</>
            ) : (
              <><div className="text-lg font-bold">{HOT_SEAT_INFO.emoji} {seat.name} is in the hot seat</div>Guess what {seat.name} will put: +{HOT_SEAT.guessBonus} if you match.</>
            )}
          </div>
        </div>
      )}
      <PromptText prompt={round.prompt} answerCount={n} />

      {partners.length > 0 && (
        <div className="flex items-center justify-center gap-2 rounded-2xl bg-grape/25 px-3 py-2 text-sm">
          🤝 Your partner{partners.length > 1 ? 's' : ''}:
          {partners.map((p) => (
            <span key={p.id} className="flex items-center gap-1 font-bold"><Head color={p.color} face={p.face} size={22} />{p.name}</span>
          ))}
          <span className="opacity-70">(+{SCORING.partnerBonus} per shared answer)</span>
        </div>
      )}

      {you.locked ? (
        <div className="flex flex-col gap-3">
          <div className="card anim-pop flex flex-col gap-2 p-4 !bg-mint" role="status">
            <div className="text-center text-2xl font-bold">🔒 Locked in!</div>
            {draft.filter((a) => a.trim()).map((a, i) => (
              <div key={i} className="rounded-xl bg-white/60 px-3 py-2 text-lg font-semibold">{a}</div>
            ))}
            <PowerSummary picks={picks} friends={friends} draft={draft} className="mt-1" />
          </div>
          {round.callIt && <CallItBox initial={you.call} />}
          <button className="btn btn-cream" onClick={() => act('answers:lock', { locked: false })}>✏️ Edit answers</button>
          <div className="text-center text-sm opacity-70">{round.lockedCount}/{round.activeCount} players locked in</div>
        </div>
      ) : (
        <form className="flex flex-col gap-2.5" onSubmit={(e) => { e.preventDefault(); lock(); }}>
          {draft.map((value, i) => (
            <div key={i} className="relative">
              <span aria-hidden="true" className="absolute left-3 top-1/2 -translate-y-1/2 font-display text-lg font-bold text-ink/40">{i + 1}</span>
              <input
                ref={(el) => { inputs.current[i] = el; }}
                className={`input pl-9 ${canBank ? 'pr-12' : ''} ${picks.banker === i ? '!border-sun ring-4 ring-sun/50' : ''}`}
                value={value}
                maxLength={MAX_ANSWER_LENGTH}
                aria-label={n === 1 ? `Your answer: ${round.prompt.text}` : `Answer ${i + 1} of ${n}: ${round.prompt.text}`}
                enterKeyHint={i === n - 1 ? 'done' : 'next'}
                autoComplete="off" autoCorrect="off" spellCheck={false}
                placeholder={seat ? (inSeat ? 'Your honest answer' : `Your guess for ${seat.name}`) : n === 1 ? 'Your answer' : `Answer ${i + 1}`}
                onChange={(e) => update(i, e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && i < n - 1) {
                    e.preventDefault();
                    inputs.current[i + 1]?.focus();
                  }
                }}
              />
              {canBank && value.trim() && (
                <button
                  type="button"
                  aria-label={picks.banker === i ? `Unbank “${value}”` : `Bank “${value}”`}
                  aria-pressed={picks.banker === i}
                  onClick={() => choose(picks.banker === i ? NO_PICKS : { ...NO_PICKS, banker: i })}
                  className={`absolute right-1.5 top-1/2 grid size-9 -translate-y-1/2 place-items-center rounded-xl text-lg transition ${
                    picks.banker === i ? 'bg-sun' : 'opacity-40 grayscale'
                  }`}
                >💰</button>
              )}
            </div>
          ))}
          {you.powersLeft.length > 0 && !round.hotSeat && (
            <PowerTray picks={picks} left={you.powersLeft} friends={friends} draft={draft} double={round.double} onChange={choose} />
          )}
          {round.callIt && <CallItBox initial={you.call} />}
          <button className="btn btn-pink mt-2 py-4 text-2xl" disabled={filled === 0}>
            Lock in {filled < n && filled > 0 ? `(${filled}/${n})` : ''} 🔒
          </button>
          <div className="text-center text-xs opacity-60">
            {round.hotSeat ? HOT_SEAT_INFO.blurb : MODE_INFO[round.mode].blurb} Capitals, spaces, accents and punctuation don’t matter.
          </div>
        </form>
      )}
    </div>
  );
}
