import { POWER_IDS, POWER_INFO, type PowerId, type PowerPicks, type PublicPlayer } from '../../shared/types';

export const NO_PICKS: PowerPicks = { allIn: false, jinx: null, banker: null };
import { Head } from '../components/Head';

/**
 * The power-up buttons under the answer boxes. One per round: picking another swaps it.
 * Banker is also picked with the 💰 next to an answer.
 */
export function PowerTray({ picks, left, friends, draft, double, onChange }: {
  picks: PowerPicks;
  /** Double-points round: All in isn't allowed. */
  double: boolean;
  left: PowerId[];
  friends: PublicPlayer[];
  draft: string[];
  onChange: (next: PowerPicks) => void;
}) {
  const active: Record<PowerId, boolean> = { allIn: picks.allIn, jinx: picks.jinx !== null, banker: picks.banker !== null };
  const firstFilled = draft.findIndex((a) => a.trim());

  const toggle = (id: PowerId) => {
    if (active[id]) return onChange(NO_PICKS); // tap again to take it back
    if (id === 'allIn') onChange({ ...NO_PICKS, allIn: true });
    if (id === 'jinx') onChange({ ...NO_PICKS, jinx: friends[0]?.id ?? null });
    if (id === 'banker') onChange({ ...NO_PICKS, banker: firstFilled >= 0 ? firstFilled : null });
  };

  return (
    <section aria-label="Power-ups" className="flex flex-col gap-2 rounded-2xl bg-white/5 p-2.5">
      <div className="flex items-baseline justify-between px-1 text-xs">
        <span className="font-bold uppercase tracking-wider opacity-70">Power-ups</span>
        <span className="opacity-50">one per round · each once per game</span>
      </div>
      <div className="grid grid-cols-3 gap-2">
        {POWER_IDS.map((id) => {
          const info = POWER_INFO[id];
          const used = !left.includes(id);
          const needsAnswer = id === 'banker' && !active.banker && firstFilled < 0;
          const blocked = id === 'allIn' && double;
          return (
            <button
              key={id}
              type="button"
              aria-pressed={active[id]}
              disabled={used || needsAnswer || blocked}
              onClick={() => toggle(id)}
              className={`flex flex-col items-center rounded-xl border-2 px-1 py-1.5 text-sm font-bold transition ${
                active[id] ? 'anim-pop border-sun bg-sun text-ink' : 'border-white/20 bg-white/10'
              } disabled:opacity-35`}
            >
              <span className="text-xl leading-none" aria-hidden="true">{info.emoji}</span>
              <span className={used ? 'line-through' : ''}>{info.label}</span>
              {used ? <span className="text-[10px] font-normal">used</span>
                : blocked && <span className="text-[10px] font-normal">already ×2</span>}
            </button>
          );
        })}
      </div>

      {active.jinx && (
        <div className="flex flex-wrap items-center justify-center gap-1.5" role="radiogroup" aria-label="Who do you jinx?">
          <span className="text-sm opacity-80">Jinx who?</span>
          {friends.map((f) => (
            <button
              key={f.id}
              type="button"
              role="radio"
              aria-checked={picks.jinx === f.id}
              onClick={() => onChange({ ...NO_PICKS, jinx: f.id })}
              className={`flex items-center gap-1 rounded-full py-0.5 pl-0.5 pr-2.5 text-sm font-semibold ${
                picks.jinx === f.id ? 'bg-grape text-white' : 'bg-white/10'
              }`}
            >
              <Head color={f.color} face={f.face} size={22} />{f.name}
            </button>
          ))}
        </div>
      )}

      <PowerSummary picks={picks} friends={friends} draft={draft} />
      {(active.allIn || active.jinx || active.banker) && (
        <div className="text-center text-[11px] opacity-60">Used up when time runs out, even if you write nothing.</div>
      )}
      {!active.banker && left.includes('banker') && firstFilled >= 0 && (
        <div className="text-center text-xs opacity-50">Tip: tap 💰 next to an answer to bank it.</div>
      )}
    </section>
  );
}

/** One line per power-up lined up this round. */
export function PowerSummary({ picks, friends, draft, className = '' }: {
  picks: PowerPicks; friends: PublicPlayer[]; draft: string[]; className?: string;
}) {
  const lines: string[] = [];
  if (picks.allIn) lines.push(`${POWER_INFO.allIn.emoji} All in: your answer points count double`);
  if (picks.jinx) {
    const name = friends.find((f) => f.id === picks.jinx)?.name ?? 'someone';
    lines.push(`${POWER_INFO.jinx.emoji} Jinxing ${name}: +2 if they match nobody`);
  }
  if (picks.banker !== null && draft[picks.banker]?.trim()) {
    lines.push(`${POWER_INFO.banker.emoji} Banked “${draft[picks.banker].trim()}”: +2 if matched, −1 if not`);
  }
  if (!lines.length) return null;
  return (
    <ul className={`flex flex-col gap-0.5 text-center text-xs font-semibold ${className}`}>
      {lines.map((l) => <li key={l}>{l}</li>)}
    </ul>
  );
}
