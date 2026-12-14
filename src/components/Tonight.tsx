import type { PublicPlayer, Tonight } from '../../shared/types';
import { Head } from './Head';

/** Wins so far tonight, most first. Only players with at least one win are listed. */
export function TonightTally({ tonight, players, size = 'lg', highlight, row = false }: {
  tonight: Tonight;
  players: PublicPlayer[];
  size?: 'lg' | 'sm';
  highlight?: string;
  /** Label and chips on one line (lobby header). */
  row?: boolean;
}) {
  const rows = players
    .map((p) => ({ p, wins: tonight.wins[p.id] ?? 0 }))
    .filter((r) => r.wins > 0)
    .sort((a, b) => b.wins - a.wins);
  const big = size === 'lg';
  const games = `${tonight.games} game${tonight.games === 1 ? '' : 's'}`;
  return (
    <section aria-label="Tonight's wins" className={row ? 'flex min-w-0 flex-wrap items-center gap-2' : `flex flex-col items-center gap-2 ${big ? '' : 'w-full'}`}>
      <div className={`font-bold uppercase tracking-widest opacity-60 ${big ? 'text-sm' : 'text-xs'}`}>Tonight · {games} played</div>
      {rows.length === 0 ? (
        <div className="text-sm opacity-60">No winners yet</div>
      ) : (
        <ol className={`flex flex-wrap justify-center ${big ? 'gap-2' : row ? 'gap-1.5' : 'w-full gap-1.5'}`}>
          {rows.map(({ p, wins }) => (
            <li key={p.id}
              aria-label={`${p.name}: ${wins} win${wins === 1 ? '' : 's'}`}
              className={`flex items-center gap-2 rounded-2xl border-2 ${row ? 'px-2 py-0.5 text-sm' : 'px-3 py-1'} ${p.id === highlight ? 'border-sun bg-sun/20' : 'border-white/10 bg-white/8'}`}>
              <Head color={p.color} face={p.face} size={big ? 30 : 24} />
              <span className="font-semibold">{p.name}</span>
              <span aria-hidden="true" className={big ? 'text-lg' : ''}>{wins <= 4 ? '🏆'.repeat(wins) : `🏆×${wins}`}</span>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
