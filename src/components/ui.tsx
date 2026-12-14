import { useEffect, useRef, useState, type ReactNode } from 'react';
import { CATEGORY_EMOJI, CUSTOM_ANSWER_COUNTS, HOT_SEAT_CATEGORY, HOT_SEAT_INFO, MODE_INFO, RANK, RANK_INFO, STYLE_INFO, type CustomAnswerCount, type Mode, type Prompt, type PickedBy, type PromptStyle, type PublicPlayer, type RoundPublic } from '../../shared/types';
import { Head } from './Head';
import { isMuted, setMuted } from '../lib/sound';

export const prefersReducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/**
 * Screen-reader announcements (visually hidden). Pass a message that changes when something
 * important happens: a new round, the reveal, a vote, the score.
 */
export function Announcer({ message }: { message: string }) {
  return <div className="sr-only" role="status" aria-live="polite" aria-atomic="true">{message}</div>;
}

export function Logo({ size = 'md' }: { size?: 'sm' | 'md' | 'lg' }) {
  const text = size === 'lg' ? 'text-6xl md:text-7xl' : size === 'md' ? 'text-4xl' : 'text-2xl';
  const head = size === 'lg' ? 56 : size === 'md' ? 38 : 26;
  return (
    <div className="flex items-center gap-3 select-none" role="img" aria-label="Hive Mind">
      <div className="relative" style={{ width: head * 1.5, height: head }}>
        <div className="absolute left-0 top-0"><Head color="#ff5d8f" face="grin" size={head} /></div>
        <div className="absolute top-0" style={{ left: head * 0.5 }}><Head color="#ffd23f" face="grin" size={head} /></div>
      </div>
      <div className={`font-display font-bold leading-none tracking-tight ${text}`}>
        Hive <span className="text-sun">Mind</span>
      </div>
    </div>
  );
}

export function ModeBadge({ mode, className = '' }: { mode: Mode; className?: string }) {
  const info = MODE_INFO[mode];
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full bg-white/12 px-3 py-1 font-semibold ${className}`}>
      <span>{info.emoji}</span>{info.label}
    </span>
  );
}

/** "NAME 3" + the prompt text. */
/** ⚡ Quick-fire / 🧠 Think-alike chip. Custom prompts have no style and show nothing. */
/** The mode badge, or 🏆 Ranking on ranking rounds. */
export function RoundBadge({ mode, prompt, className = '' }: { mode: Mode; prompt: Prompt; className?: string }) {
  if (prompt.category === HOT_SEAT_CATEGORY) {
    return (
      <span className={`inline-flex items-center gap-1.5 rounded-full bg-bubble/30 px-3 py-1 font-semibold ${className}`}>
        <span>{HOT_SEAT_INFO.emoji}</span>{HOT_SEAT_INFO.label}
      </span>
    );
  }
  if (prompt.kind !== 'rank') return <ModeBadge mode={mode} className={className} />;
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full bg-sun/25 px-3 py-1 font-semibold ${className}`}>
      <span>{RANK_INFO.emoji}</span>{RANK_INFO.label}
    </span>
  );
}

export function StyleChip({ style, className = '' }: { style?: PromptStyle; className?: string }) {
  if (!style) return null;
  const info = STYLE_INFO[style];
  return (
    <span title={info.blurb}
      className={`inline-flex items-center gap-1 rounded-full border-2 px-3 py-0.5 text-sm font-bold tracking-wider ${style === 'quick' ? 'border-sky/60 bg-sky/20 text-sky' : 'border-grape/60 bg-grape/25 text-[#d9c2ff]'} ${className}`}>
      <span aria-hidden="true">{info.emoji}</span>{info.label.toUpperCase()}
    </span>
  );
}

/** "Round 2/6", or "Hot seat 3/5" in a hot seat round. */
export function roundLabel(round: RoundPublic, rounds: number): string {
  return round.hotSeat ? `${HOT_SEAT_INFO.label} ${round.hotSeat.turn}/${round.hotSeat.of}` : `Round ${round.number}/${rounds}`;
}

/** "Ali's pick: Food & Drinks" chip on a round whose category came from a comeback pick. */
export function PickedChip({ pickedBy, players, className = '' }: { pickedBy: PickedBy | null; players: PublicPlayer[]; className?: string }) {
  if (!pickedBy) return null;
  const who = players.find((p) => p.id === pickedBy.playerId)?.name ?? 'Last place';
  return (
    <span title={pickedBy.random ? `Time ran out, so ${who}’s category was drawn at random` : `${who} was last, so they chose the category`}
      className={`inline-flex items-center gap-1 rounded-full border-2 border-mint/60 bg-mint/15 px-3 py-0.5 text-sm font-bold text-mint ${className}`}>
      <span aria-hidden="true">{CATEGORY_EMOJI[pickedBy.category] ?? '🔄'}</span>
      {pickedBy.random ? `Random pick for ${who}` : `${who}’s pick`}: {pickedBy.category}
    </span>
  );
}

/** "×2 Double points" chip for the final round. */
export function DoubleChip({ className = '' }: { className?: string }) {
  return (
    <span title="Final round: every answer is worth double"
      className={`anim-pop inline-flex items-center gap-1 rounded-full border-2 border-ink bg-bubble px-3 py-0.5 text-sm font-bold tracking-wider text-ink ${className}`}>
      ×2 DOUBLE POINTS
    </span>
  );
}

export function PromptText({ prompt, answerCount, big }: { prompt: Prompt; answerCount: number; big?: boolean }) {
  const lead = prompt.kind === 'one' ? 'One answer' : prompt.kind === 'rank' ? `Rank these ${answerCount}` : `Name ${answerCount}`;
  return (
    <div className="text-center">
      <div className={`font-bold uppercase tracking-[0.2em] text-bubble ${big ? 'text-2xl md:text-3xl' : 'text-sm'}`}>{lead}</div>
      <div className={`font-display font-bold leading-tight ${big ? 'text-5xl md:text-7xl mt-2' : 'text-2xl mt-1'}`}>
        {prompt.text}
      </div>
      {prompt.custom && (
        <div className={`mt-2 opacity-70 ${big ? 'text-xl' : 'text-xs'}`}>✏️ custom prompt by {prompt.author}</div>
      )}
    </div>
  );
}

/** What a custom prompt asks for: 1, 3 or 5 answers, or a ranking. */
export type CustomPromptType = CustomAnswerCount | 'rank';

/** 1 / 3 / 5 answers or 🏆 ranking, for custom prompts. */
export function AnswerCountPicker({ value, onChange, className = '' }: {
  value: CustomPromptType; onChange: (n: CustomPromptType) => void; className?: string;
}) {
  const choices: CustomPromptType[] = [...CUSTOM_ANSWER_COUNTS, 'rank'];
  return (
    <div className={`flex flex-wrap items-center gap-2 ${className}`} role="radiogroup" aria-label="Prompt type">
      <span className="text-sm opacity-80">Answers:</span>
      {choices.map((n) => (
        <button key={n} type="button" role="radio" aria-checked={value === n} onClick={() => onChange(n)}
          aria-label={n === 'rank' ? 'Ranking' : `${n} answer${n === 1 ? '' : 's'}`}
          className={`min-w-11 rounded-full px-3 py-1 text-sm font-bold transition ${value === n ? 'bg-sun text-ink' : 'bg-current/10 hover:bg-current/20'}`}>
          {n === 'rank' ? `${RANK_INFO.emoji} Ranking` : n}
        </button>
      ))}
      <span className="text-xs opacity-60">
        {value === 'rank' ? `players put ${RANK.minOptions}–${RANK.maxOptions} options in order` : value === 1 ? 'one shot, double points' : `name ${value}`}
      </span>
    </div>
  );
}

/** The 3–5 option boxes for a custom ranking prompt. */
export function RankOptionsEditor({ options, onChange, inputClass = 'input' }: {
  options: string[]; onChange: (next: string[]) => void; inputClass?: string;
}) {
  const set = (i: number, v: string) => onChange(options.map((o, j) => (j === i ? v.slice(0, RANK.maxOptionLength) : o)));
  return (
    <div className="flex flex-col gap-1.5">
      {options.map((o, i) => (
        <div key={i} className="flex items-center gap-2">
          <span className="w-6 text-center font-bold opacity-60">{i + 1}</span>
          <input className={inputClass} value={o} maxLength={RANK.maxOptionLength} aria-label={`Option ${i + 1}`}
            placeholder={['e.g. Reus', 'e.g. Lewandowski', 'e.g. Suárez', 'Option 4', 'Option 5'][i]} onChange={(e) => set(i, e.target.value)} />
          {options.length > RANK.minOptions && (
            <button type="button" className="shrink-0 rounded-full bg-current/10 px-2.5 py-1 text-sm" aria-label={`Remove option ${i + 1}`}
              onClick={() => onChange(options.filter((_, j) => j !== i))}>✕</button>
          )}
        </div>
      ))}
      {options.length < RANK.maxOptions && (
        <button type="button" className="self-start rounded-full bg-current/10 px-3 py-1 text-sm font-semibold" onClick={() => onChange([...options, ''])}>
          + Add option ({options.length}/{RANK.maxOptions})
        </button>
      )}
    </div>
  );
}

/** Ready to send? Ranking prompts need 3+ distinct filled options. */
export function rankOptionsReady(options: string[]): boolean {
  const filled = options.map((o) => o.trim().toLowerCase()).filter(Boolean);
  return filled.length >= RANK.minOptions && new Set(filled).size === filled.length;
}

export function TimerRing({ seconds, total, size = 120 }: { seconds: number; total: number; size?: number }) {
  const r = 44;
  const c = 2 * Math.PI * r;
  const frac = total ? Math.min(1, seconds / total) : 0;
  const urgent = seconds <= 10;
  return (
    <div className={`relative ${urgent && seconds > 0 ? 'anim-wiggle' : ''}`} style={{ width: size, height: size }}
      role="timer" aria-label={`${seconds} seconds left`}>
      <svg viewBox="0 0 100 100" width={size} height={size} className="-rotate-90">
        <circle cx="50" cy="50" r={r} fill="#1b1640" stroke="rgba(255,255,255,.12)" strokeWidth="10" />
        <circle
          cx="50" cy="50" r={r} fill="none" strokeWidth="10" strokeLinecap="round"
          stroke={urgent ? '#ff5d8f' : '#ffd23f'} strokeDasharray={c} strokeDashoffset={c * (1 - frac)}
          style={{ transition: 'stroke-dashoffset .25s linear' }}
        />
      </svg>
      <div className="absolute inset-0 grid place-items-center font-display font-bold" style={{ fontSize: size * 0.34 }}>
        {seconds}
      </div>
    </div>
  );
}

export function TimerBar({ seconds, total }: { seconds: number; total: number }) {
  const frac = total ? Math.min(1, seconds / total) : 0;
  return (
    <div className="h-3 w-full overflow-hidden rounded-full bg-white/10" aria-hidden="true">
      <div
        className={`h-full rounded-full ${seconds <= 10 ? 'bg-bubble' : 'bg-sun'}`}
        style={{ width: `${frac * 100}%`, transition: 'width .25s linear' }}
      />
    </div>
  );
}

export function PlayerTag({ player, size = 56, children }: { player: PublicPlayer; size?: number; children?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-1" style={{ width: size + 36 }}>
      <Head color={player.color} face={player.face} size={size} crown={player.isVip} dim={!player.connected} />
      <div className="w-full truncate text-center text-sm font-semibold leading-tight">{player.name}</div>
      {children}
    </div>
  );
}

/** True when this browser can put the page in fullscreen (iPhone Safari cannot). */
export const canFullscreen = () => typeof document !== 'undefined' && !!document.documentElement.requestFullscreen && document.fullscreenEnabled !== false;

/** Enter or leave fullscreen. Must run inside a click or key press. */
export function toggleFullscreen() {
  if (!canFullscreen()) return;
  if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  else document.documentElement.requestFullscreen().catch(() => {});
}

/** Fullscreen toggle for the TV screen. Hidden where the browser has no fullscreen support. */
export function FullscreenButton() {
  const [on, setOn] = useState(() => typeof document !== 'undefined' && !!document.fullscreenElement);
  useEffect(() => {
    const sync = () => setOn(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', sync);
    return () => document.removeEventListener('fullscreenchange', sync);
  }, []);
  if (!canFullscreen()) return null;
  return (
    <button
      className="rounded-full bg-white/10 px-3 py-2 text-lg hover:bg-white/20"
      title={on ? 'Exit fullscreen (F)' : 'Fullscreen (F)'}
      aria-label={on ? 'Exit fullscreen' : 'Enter fullscreen'}
      aria-pressed={on}
      onClick={toggleFullscreen}
    >
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        {on
          ? <path d="M9 3v6H3M15 3v6h6M9 21v-6H3M15 21v-6h6" />
          : <path d="M3 9V3h6M21 9V3h-6M3 15v6h6M21 15v6h-6" />}
      </svg>
    </button>
  );
}

/** Phone-sized screen (matches the `compact:` CSS variant). Updates when the window is resized or rotated. */
const COMPACT_QUERY = '(max-width: 767px), (max-height: 500px)';
export function useCompact(): boolean {
  const [compact, setCompact] = useState(() => typeof window !== 'undefined' && window.matchMedia(COMPACT_QUERY).matches);
  useEffect(() => {
    const mq = window.matchMedia(COMPACT_QUERY);
    const sync = () => setCompact(mq.matches);
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);
  return compact;
}

export function MuteButton() {
  const [m, setM] = useState(isMuted());
  return (
    <button
      className="rounded-full bg-white/10 px-3 py-2 text-lg hover:bg-white/20"
      title={m ? 'Unmute' : 'Mute'}
      aria-label={m ? 'Unmute sounds' : 'Mute sounds'}
      aria-pressed={m}
      onClick={() => { setMuted(!m); setM(!m); }}
    >
      {m ? '🔇' : '🔊'}
    </button>
  );
}

/** Shows a message for a few seconds whenever `message` changes. */
export function useToast(): [ReactNode, (msg: string, tone?: 'error' | 'info') => void] {
  const [toast, setToast] = useState<{ msg: string; tone: 'error' | 'info'; id: number } | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const show = (msg: string, tone: 'error' | 'info' = 'error') => {
    setToast({ msg, tone, id: Date.now() });
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setToast(null), 3200);
  };
  const node = toast && (
    <div className="pointer-events-none fixed inset-x-0 bottom-6 z-50 flex justify-center px-4" role={toast.tone === 'error' ? 'alert' : 'status'}>
      <div
        key={toast.id}
        className={`anim-pop rounded-2xl border-[3px] border-ink px-5 py-3 font-semibold text-ink shadow-lg ${toast.tone === 'error' ? 'bg-bubble' : 'bg-mint'}`}
      >
        {toast.msg}
      </div>
    </div>
  );
  return [node, show];
}

export function ConnectionBanner({ connected }: { connected: boolean }) {
  if (connected) return null;
  return (
    <div className="fixed inset-x-0 top-0 z-50 bg-bubble py-1.5 text-center text-sm font-semibold text-ink" role="alert">
      Reconnecting…
    </div>
  );
}

export function Confetti() {
  if (prefersReducedMotion()) return null;
  const pieces = Array.from({ length: 60 }, (_, i) => i);
  const colors = ['#ff5d8f', '#ffd23f', '#3ddc97', '#4cc9f0', '#a66cff', '#ff9f1c'];
  return (
    <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
      {pieces.map((i) => (
        <div
          key={i}
          className="absolute top-0 h-4 w-2.5 rounded-sm"
          style={{
            left: `${(i * 37) % 100}%`,
            background: colors[i % colors.length],
            animation: `confetti ${3 + (i % 5) * 0.7}s linear ${(i % 10) * 0.35}s infinite`,
          }}
        />
      ))}
    </div>
  );
}
