import type { Award, PublicPlayer } from '../../shared/types';

/** End-of-game titles. `highlight` marks the awards a given player won (phone view). */
export function Awards({ awards, players, size = 'lg', highlight }: {
  awards: Award[];
  players: PublicPlayer[];
  size?: 'lg' | 'sm';
  highlight?: string;
}) {
  if (!awards.length) return null;
  const byId = new Map(players.map((p) => [p.id, p]));
  const big = size === 'lg';
  return (
    <section aria-label="Awards" className={big ? 'flex flex-wrap justify-center gap-2' : 'flex w-full flex-col gap-2'}>
      {awards.map((a, i) => {
        const who = a.playerIds.map((id) => byId.get(id)).filter((p): p is PublicPlayer => !!p);
        if (!who.length) return null;
        const mine = highlight !== undefined && a.playerIds.includes(highlight);
        const names = who.map((p) => p.name).join(a.id === 'duo' || a.id === 'streak' ? ' & ' : ', ');
        return (
          <div key={a.id}
            className={`anim-pop flex items-center gap-2 rounded-2xl border-2 text-left ${big ? 'w-[13.5rem] px-3 py-2' : 'gap-3 px-3 py-2'} ${mine ? 'border-sun bg-sun/20' : 'border-white/10 bg-white/8'}`}
            style={{ animationDelay: `${1.2 + i * 0.25}s` }}>
            <span aria-hidden="true" className="text-3xl">{a.emoji}</span>
            <div className="min-w-0 flex-1 leading-tight">
              <div className="text-xs font-bold uppercase tracking-widest text-sun">{a.title}</div>
              <div className={`break-words font-semibold ${big ? 'text-lg' : ''}`}>{names}</div>
              <div className="text-xs opacity-70">{a.detail}</div>
            </div>
          </div>
        );
      })}
    </section>
  );
}
