import { forwardRef, type CSSProperties } from 'react';
import type { Face } from '../../shared/types';

const INK = '#1b1640';

function Features({ face }: { face: Face }) {
  switch (face) {
    case 'grin':
      return (<>
        <circle cx="36" cy="48" r="5" fill={INK} /><circle cx="64" cy="48" r="5" fill={INK} />
        <path d="M32 62 Q50 84 68 62 Z" fill={INK} /><path d="M38 66 Q50 72 62 66" fill="#fff" />
      </>);
    case 'cool':
      return (<>
        <rect x="22" y="40" width="24" height="14" rx="5" fill={INK} /><rect x="54" y="40" width="24" height="14" rx="5" fill={INK} />
        <rect x="44" y="44" width="12" height="3" fill={INK} />
        <path d="M40 70 Q54 76 64 66" stroke={INK} strokeWidth="4" fill="none" strokeLinecap="round" />
      </>);
    case 'wink':
      return (<>
        <circle cx="36" cy="48" r="5" fill={INK} />
        <path d="M57 49 Q64 43 71 49" stroke={INK} strokeWidth="4" fill="none" strokeLinecap="round" />
        <path d="M36 64 Q50 76 64 64" stroke={INK} strokeWidth="4" fill="none" strokeLinecap="round" />
        <circle cx="26" cy="60" r="5" fill="#ff8fb1" opacity=".6" /><circle cx="74" cy="60" r="5" fill="#ff8fb1" opacity=".6" />
      </>);
    case 'wow':
      return (<>
        <circle cx="36" cy="46" r="10" fill="#fff" /><circle cx="64" cy="46" r="10" fill="#fff" />
        <circle cx="38" cy="47" r="5" fill={INK} /><circle cx="62" cy="47" r="5" fill={INK} />
        <ellipse cx="50" cy="70" rx="7" ry="9" fill={INK} />
      </>);
    case 'sleepy':
      return (<>
        <path d="M28 50 Q36 55 44 50" stroke={INK} strokeWidth="4" fill="none" strokeLinecap="round" />
        <path d="M56 50 Q64 55 72 50" stroke={INK} strokeWidth="4" fill="none" strokeLinecap="round" />
        <ellipse cx="50" cy="68" rx="5" ry="4" fill={INK} />
      </>);
    case 'cat':
      return (<>
        <circle cx="36" cy="48" r="5" fill={INK} /><circle cx="64" cy="48" r="5" fill={INK} />
        <path d="M47 60 L53 60 L50 64 Z" fill="#ff8fb1" />
        <path d="M40 67 Q45 72 50 66 Q55 72 60 67" stroke={INK} strokeWidth="3.5" fill="none" strokeLinecap="round" />
        <path d="M14 58 L30 60 M14 66 L30 64 M86 58 L70 60 M86 66 L70 64" stroke={INK} strokeWidth="2.5" strokeLinecap="round" />
      </>);
    case 'nerd':
      return (<>
        <circle cx="35" cy="48" r="11" fill="#fff" fillOpacity=".5" stroke={INK} strokeWidth="3.5" />
        <circle cx="65" cy="48" r="11" fill="#fff" fillOpacity=".5" stroke={INK} strokeWidth="3.5" />
        <path d="M46 48 L54 48" stroke={INK} strokeWidth="3.5" />
        <circle cx="35" cy="48" r="4" fill={INK} /><circle cx="65" cy="48" r="4" fill={INK} />
        <path d="M40 66 Q50 74 60 66" stroke={INK} strokeWidth="4" fill="none" strokeLinecap="round" />
        <rect x="46" y="66" width="8" height="6" rx="1" fill="#fff" />
      </>);
    case 'smile':
    default:
      return (<>
        <circle cx="36" cy="48" r="5" fill={INK} /><circle cx="64" cy="48" r="5" fill={INK} />
        <path d="M34 64 Q50 78 66 64" stroke={INK} strokeWidth="4.5" fill="none" strokeLinecap="round" />
      </>);
  }
}

interface HeadProps {
  color: string;
  face: Face;
  size?: number;
  crown?: boolean;
  dim?: boolean;
  className?: string;
  style?: CSSProperties;
  /** Accessible name; omit for decorative heads (a visible name is next to them). */
  label?: string;
}

/** An original blobby character head, drawn in SVG. */
export const Head = forwardRef<HTMLDivElement, HeadProps>(function Head(
  { color, face, size = 64, crown, dim, className = '', style, label },
  ref,
) {
  const a11y = label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true as const };
  return (
    <div ref={ref} {...a11y} className={`relative inline-block shrink-0 ${className}`} style={{ width: size, height: size, ...style }}>
      <svg viewBox="0 0 100 100" width={size} height={size} style={{ opacity: dim ? 0.35 : 1, overflow: 'visible' }}>
        {face === 'cat' && (<>
          <path d="M16 36 L22 4 L44 20 Z" fill={color} stroke={INK} strokeWidth="3" strokeLinejoin="round" />
          <path d="M84 36 L78 4 L56 20 Z" fill={color} stroke={INK} strokeWidth="3" strokeLinejoin="round" />
        </>)}
        <ellipse cx="50" cy="56" rx="44" ry="40" fill={color} stroke={INK} strokeWidth="3" />
        <ellipse cx="34" cy="30" rx="12" ry="6" fill="#fff" opacity=".35" transform="rotate(-20 34 30)" />
        <Features face={face} />
        {crown && (
          <path d="M30 14 L36 -4 L45 8 L50 -8 L55 8 L64 -4 L70 14 Z" fill="#ffd23f" stroke={INK} strokeWidth="3" strokeLinejoin="round" />
        )}
      </svg>
    </div>
  );
});
