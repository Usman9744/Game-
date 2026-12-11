import type { PlayerStatus, PublicPlayer } from '../../../shared/types';
import { Head } from '../../components/Head';
import { useCompact } from '../../components/ui';

const PILL: Record<PlayerStatus, { label: string; className: string }> = {
  locked: { label: 'Done', className: 'bg-mint text-ink border-ink' },
  typing: { label: 'Typing', className: 'bg-sky text-ink border-ink' },
  written: { label: 'Writing', className: 'bg-white/20 text-cream border-white/30' },
  idle: { label: 'Thinking', className: 'bg-white/10 text-cream/80 border-white/15' },
};

function StatusPill({ status, offline }: { status: PlayerStatus; offline: boolean }) {
  if (offline) {
    return <span className="rounded-full border-2 border-white/15 bg-white/5 px-2 py-0.5 text-xs font-semibold opacity-70">offline</span>;
  }
  const pill = PILL[status];
  return (
    <span key={status} className={`anim-pop inline-flex h-7 min-w-[2.75rem] items-center justify-center gap-1 rounded-full border-2 px-2 text-sm font-bold ${pill.className}`}>
      {status === 'locked' && <span aria-hidden="true">✓</span>}
      {status === 'typing' && (
        <span className="flex gap-[3px]" aria-hidden="true">
          {[0, 1, 2].map((i) => (
            <span key={i} className="anim-bob h-1.5 w-1.5 rounded-full bg-ink" style={{ animationDuration: '0.9s', animationDelay: `${i * 0.15}s` }} />
          ))}
        </span>
      )}
      {status === 'written' && <span aria-hidden="true">✍️</span>}
      {status === 'idle' && <span aria-hidden="true">💭</span>}
      <span className="sr-only">{pill.label}</span>
    </span>
  );
}

/**
 * Every player on one gently curved row: status pill on top, head (with VIP crown and score badge),
 * then the name. Everything is in normal flow, so pills never overlap crowns.
 */
export function PlayerBar({ players }: { players: PublicPlayer[] }) {
  const compact = useCompact();
  const n = players.length;
  // On phones: smaller heads, and the row wraps onto a second line instead of overflowing.
  const head = compact ? (n <= 4 ? 52 : 44) : n <= 6 ? 76 : n <= 9 ? 64 : 54;
  const mid = (n - 1) / 2;
  return (
    <ul className="relative flex w-full max-w-7xl items-end justify-center gap-2 px-14 pt-2 compact:flex-wrap compact:gap-x-1 compact:gap-y-3 compact:px-2" aria-label="Players">
      {/* faint stage curve behind the players */}
      <svg className="pointer-events-none absolute inset-x-0 bottom-6 h-16 w-full" viewBox="0 0 100 20" preserveAspectRatio="none" aria-hidden="true">
        <path d="M0 4 Q50 22 100 4" fill="none" stroke="rgba(255,255,255,.12)" strokeWidth="0.6" vectorEffect="non-scaling-stroke" />
      </svg>
      {players.map((p, i) => {
        const offline = !p.connected;
        // Edges sit a little higher than the middle: a shallow smile.
        const lift = compact || mid <= 0 ? 0 : Math.round(((i - mid) / mid) ** 2 * 18);
        return (
          <li key={p.id} className="relative flex min-w-0 flex-1 flex-col items-center gap-1 compact:flex-none"
            style={{ maxWidth: head + 52, width: compact ? head + 30 : undefined, transform: `translateY(${-lift}px)` }}
            aria-label={`${p.name}: ${offline ? 'offline' : PILL[p.status].label}, ${p.score} points${p.isVip ? ', VIP' : ''}`}>
            <StatusPill status={p.status} offline={offline} />
            <div className="relative" style={{ marginTop: p.isVip ? head * 0.14 : 0 }} aria-hidden="true">
              <Head color={p.color} face={p.face} size={head} crown={p.isVip} dim={offline}
                className={p.status === 'typing' ? 'anim-bob' : ''} style={{ animationDuration: '1.1s' }} />
              <span className="absolute -bottom-1 -right-2 min-w-7 rounded-full border-2 border-ink bg-cream px-1.5 text-center text-sm font-bold leading-5 text-ink">
                {p.score}
              </span>
            </div>
            <div className="w-full truncate text-center font-semibold" aria-hidden="true" style={{ fontSize: head < 60 ? 13 : 15 }}>
              {p.name}
            </div>
          </li>
        );
      })}
    </ul>
  );
}
