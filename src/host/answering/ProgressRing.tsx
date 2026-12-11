import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import type { PublicPlayer } from '../../../shared/types';
import { Head } from '../../components/Head';

/**
 * Fills the space it is given (between the banner and the player bar) with the ring, sized to fit,
 * and puts `caption` under it.
 */
export function RingArea({ children }: { children: (box: number) => ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const [box, setBox] = useState(0);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => {
      const { width, height } = el.getBoundingClientRect();
      setBox(Math.floor(Math.max(150, Math.min(420, width, height))));
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return (
    <div ref={ref} className="grid min-h-0 w-full flex-1 place-items-center">
      {box > 0 && children(box)}
    </div>
  );
}

/**
 * Big "2/3" ring that fills as players lock in. Every player has a fixed seat around the ring;
 * their head pops into the seat when they lock in, and the seat is an empty outline until then.
 */
export function ProgressRing({ players, locked, total, box }: { players: PublicPlayer[]; locked: number; total: number; box: number }) {
  const seatCount = players.filter((p) => p.connected).length;
  // Shrink heads a little when there are many seats so neighbours don't touch.
  const head = Math.round(box * (seatCount > 8 ? 0.12 : 0.15));
  const ringSize = box - head * 2 - 24;
  const seatRadius = ringSize / 2 + head / 2 + 8;
  const r = 44;
  const c = 2 * Math.PI * r;
  const frac = total ? locked / total : 0;
  const done = total > 0 && locked >= total;
  const seats = players.filter((p) => p.connected);

  return (
    <div className="relative shrink-0" style={{ width: box, height: box }}
      role="progressbar" aria-valuemin={0} aria-valuemax={total} aria-valuenow={locked}
      aria-label={`${locked} of ${total} players locked in`}>
      {/* soft glow */}
      <div className={`absolute inset-[18%] rounded-full blur-2xl transition-colors duration-700 ${done ? 'bg-mint/40' : 'bg-sky/20'}`} />

      <svg viewBox="0 0 100 100" width={ringSize} height={ringSize}
        className="absolute -rotate-90" style={{ left: (box - ringSize) / 2, top: (box - ringSize) / 2 }} aria-hidden="true">
        <circle cx="50" cy="50" r={r + 4} fill="#1b1640" />
        <circle cx="50" cy="50" r={r} fill="none" stroke="rgba(255,255,255,.12)" strokeWidth="7" />
        <circle cx="50" cy="50" r={r} fill="none" strokeWidth="7" strokeLinecap="round"
          stroke={done ? '#3ddc97' : '#ffd23f'} strokeDasharray={c} strokeDashoffset={c * (1 - frac)}
          style={{ transition: 'stroke-dashoffset .6s cubic-bezier(.3,.9,.3,1.2), stroke .4s' }} />
        <circle cx="50" cy="50" r={r - 9} fill="none" stroke="rgba(255,255,255,.08)" strokeWidth="1" strokeDasharray="2 3" />
      </svg>

      <div className="absolute inset-0 grid place-items-center" aria-hidden="true">
        <div className="text-center leading-none">
          <div key={locked} className="anim-pop font-display font-bold" style={{ fontSize: ringSize * 0.3 }}>
            <span className={done ? 'text-mint' : 'text-sun'}>{locked}</span>/{total}
          </div>
          {ringSize >= 150 && (
            <div className="mt-1 font-semibold uppercase tracking-[0.25em] opacity-70" style={{ fontSize: Math.max(11, ringSize * 0.065) }}>
              {done ? 'all in!' : 'locked in'}
            </div>
          )}
        </div>
      </div>

      {seats.map((p, i) => {
        const angle = (-90 + (360 / seats.length) * i) * (Math.PI / 180);
        const x = box / 2 + Math.cos(angle) * seatRadius - head / 2;
        const y = box / 2 + Math.sin(angle) * seatRadius - head / 2;
        const isLocked = p.status === 'locked';
        return (
          <div key={p.id} className="absolute" style={{ left: x, top: y, width: head, height: head }} aria-hidden="true">
            {isLocked ? (
              <div className="anim-pop relative">
                <Head color={p.color} face={p.face} size={head} />
                <span className="absolute -bottom-1 -right-1 grid place-items-center rounded-full border-2 border-ink bg-mint font-bold text-ink"
                  style={{ width: head * 0.42, height: head * 0.42, fontSize: head * 0.26 }}>✓</span>
              </div>
            ) : (
              <div className="h-full w-full rounded-full border-2 border-dashed border-white/25 bg-white/5" />
            )}
          </div>
        );
      })}
    </div>
  );
}

/** "Waiting for Usman…", "Usman and Mirza are still thinking…", "Everyone's in!" */
export function stillThinking(players: PublicPlayer[]): string {
  const waiting = players.filter((p) => p.connected && !p.isBot && p.status !== 'locked').map((p) => p.name);
  const humans = players.filter((p) => p.connected && !p.isBot).length;
  if (waiting.length === 0) return 'Everyone’s in! 🎉';
  if (waiting.length === humans && humans > 3) return 'Everyone’s still thinking…';
  if (waiting.length === 1) return `${waiting[0]} is still thinking…`;
  if (waiting.length === 2) return `${waiting[0]} and ${waiting[1]} are still thinking…`;
  if (waiting.length === 3) return `${waiting[0]}, ${waiting[1]} and ${waiting[2]} are still thinking…`;
  return `${waiting[0]}, ${waiting[1]} and ${waiting.length - 2} others are still thinking…`;
}
