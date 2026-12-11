import type { ReactNode } from 'react';

/**
 * Original flat illustrations behind the answering screen, one per prompt category.
 * Drawn on a 1600×900 canvas. Props live on the left (x < 420) and right (x > 1180) so the
 * middle stays calm for the progress ring. Everything is kept fairly dark so text stays readable.
 */

const INK = '#1b1640';
const W = 1600;
const H = 900;
const FLOOR = 790;

/** Gentle floating animation (disabled automatically by "reduce motion"). */
const float = (delay = 0, dur = 5) =>
  ({ className: 'anim-bob', style: { animationDuration: `${dur}s`, animationDelay: `${delay}s`, transformBox: 'fill-box' } as const });

function Frame({ sky, floor, children }: { sky: [string, string]; floor: string; children: ReactNode }) {
  return (
    <>
      <defs>
        <linearGradient id="scene-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={sky[0]} />
          <stop offset="1" stopColor={sky[1]} />
        </linearGradient>
        <radialGradient id="scene-vignette" cx="0.5" cy="0.48" r="0.55">
          <stop offset="0" stopColor="#120e2c" stopOpacity="0.55" />
          <stop offset="1" stopColor="#120e2c" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width={W} height={H} fill="url(#scene-sky)" />
      <rect y={FLOOR} width={W} height={H - FLOOR} fill={floor} />
      <rect y={FLOOR} width={W} height="6" fill={INK} opacity="0.5" />
      {children}
      {/* darken the centre a little so the ring and caption pop */}
      <rect width={W} height={H} fill="url(#scene-vignette)" />
    </>
  );
}

// ---------- scenes ----------

function Kitchen() {
  return (
    <Frame sky={['#4a2347', '#2c1838']} floor="#3b2140">
      {/* wall tiles */}
      <g opacity="0.18" stroke="#fff" strokeWidth="2">
        {Array.from({ length: 9 }, (_, i) => <line key={`h${i}`} x1="0" x2={W} y1={330 + i * 50} y2={330 + i * 50} />)}
        {Array.from({ length: 33 }, (_, i) => <line key={`v${i}`} y1="330" y2={FLOOR} x1={i * 50} x2={i * 50} />)}
      </g>
      {/* counter */}
      <rect x="0" y="640" width="460" height="150" fill="#6b3f5e" stroke={INK} strokeWidth="5" />
      <rect x="-10" y="620" width="480" height="28" rx="6" fill="#e9b872" stroke={INK} strokeWidth="5" />
      <rect x="1150" y="640" width="460" height="150" fill="#6b3f5e" stroke={INK} strokeWidth="5" />
      <rect x="1140" y="620" width="480" height="28" rx="6" fill="#e9b872" stroke={INK} strokeWidth="5" />
      {/* pot with steam */}
      <rect x="140" y="520" width="170" height="100" rx="18" fill="#ff7b54" stroke={INK} strokeWidth="5" />
      <rect x="120" y="508" width="210" height="22" rx="10" fill="#ff9f1c" stroke={INK} strokeWidth="5" />
      <g {...float(0, 4)} fill="none" stroke="#fff" strokeWidth="8" strokeLinecap="round" opacity="0.5">
        <path d="M190 480 q-20 -30 0 -60 q20 -30 0 -60" />
        <path d="M250 480 q-20 -30 0 -60 q20 -30 0 -60" />
      </g>
      {/* hanging pans */}
      <line x1="60" y1="180" x2="420" y2="180" stroke={INK} strokeWidth="8" strokeLinecap="round" />
      {[110, 230, 340].map((x, i) => (
        <g key={x}>
          <line x1={x} y1="180" x2={x} y2="215" stroke={INK} strokeWidth="5" />
          <circle cx={x} cy={255 + i * 6} r={40 - i * 6} fill={['#4cc9f0', '#ffd23f', '#3ddc97'][i]} stroke={INK} strokeWidth="5" />
        </g>
      ))}
      {/* pizza slice + mug */}
      <g {...float(0.6, 6)}>
        <path d="M1260 600 L1420 600 L1340 440 Z" fill="#ffd23f" stroke={INK} strokeWidth="6" strokeLinejoin="round" />
        <path d="M1255 600 L1425 600" stroke="#e08a3c" strokeWidth="16" strokeLinecap="round" />
        {[[1330, 520], [1360, 570], [1305, 575]].map(([x, y]) => <circle key={x} cx={x} cy={y} r="12" fill="#ff5d8f" stroke={INK} strokeWidth="4" />)}
      </g>
      <rect x="1460" y="520" width="90" height="100" rx="12" fill="#fff8e7" stroke={INK} strokeWidth="5" />
      <path d="M1550 545 q35 0 35 30 q0 30 -35 30" fill="none" stroke={INK} strokeWidth="6" />
      <rect x="1470" y="535" width="70" height="18" fill="#7a4a2a" />
    </Frame>
  );
}

function Cinema() {
  return (
    <Frame sky={['#2b0f2f', '#1a0b22']} floor="#2a1230">
      {/* spotlight beams */}
      <path d="M800 0 L520 900 L1080 900 Z" fill="#ffd23f" opacity="0.05" />
      {/* curtains */}
      {[0, 1].map((side) => (
        <g key={side} transform={side ? `translate(${W},0) scale(-1,1)` : undefined}>
          <path d="M0 0 H330 Q300 300 250 520 Q230 600 270 900 H0 Z" fill="#c2304f" stroke={INK} strokeWidth="6" />
          {[60, 130, 200].map((x) => <path key={x} d={`M${x} 0 Q${x - 20} 450 ${x - 10} 900`} stroke="#8f1f3a" strokeWidth="10" fill="none" />)}
          <path d="M0 0 H360 Q340 60 0 90 Z" fill="#e0475f" stroke={INK} strokeWidth="6" />
        </g>
      ))}
      {/* popcorn */}
      <g {...float(0.3, 6)}>
        <path d="M1220 560 L1380 560 L1360 760 L1240 760 Z" fill="#fff8e7" stroke={INK} strokeWidth="6" strokeLinejoin="round" />
        {[1255, 1295, 1335].map((x) => <rect key={x} x={x} y="560" width="18" height="200" fill="#ff5d8f" />)}
        {[[1235, 545], [1270, 525], [1310, 535], [1345, 520], [1370, 545], [1290, 505], [1330, 500]].map(([x, y]) => (
          <circle key={`${x}${y}`} cx={x} cy={y} r="24" fill="#fff3c4" stroke={INK} strokeWidth="4" />
        ))}
      </g>
      {/* film reel */}
      <g transform="translate(200 650)">
        <g {...float(0, 7)}>
          <circle r="95" fill="#9aa5b1" stroke={INK} strokeWidth="6" />
          {[0, 72, 144, 216, 288].map((a) => (
            <circle key={a} cx={Math.cos((a * Math.PI) / 180) * 50} cy={Math.sin((a * Math.PI) / 180) * 50} r="22" fill="#2a1230" stroke={INK} strokeWidth="4" />
          ))}
          <circle r="14" fill={INK} />
        </g>
      </g>
      {/* stars on the wall */}
      {[[560, 120], [1050, 90], [700, 220], [960, 200]].map(([x, y], i) => (
        <path key={i} transform={`translate(${x} ${y})`} d="M0 -16 L5 -5 L16 -4 L8 4 L10 16 L0 10 L-10 16 L-8 4 L-16 -4 L-5 -5 Z" fill="#ffd23f" opacity="0.5" />
      ))}
    </Frame>
  );
}

function Bedroom() {
  return (
    <Frame sky={['#26306a', '#1a1f48']} floor="#2a2a5e">
      {/* window with sunrise */}
      <rect x="90" y="170" width="300" height="300" rx="14" fill="#ff9f1c" stroke={INK} strokeWidth="7" />
      <circle cx="240" cy="420" r="90" fill="#ffd23f" />
      <rect x="90" y="400" width="300" height="70" fill="#ff7b54" />
      <path d="M240 170 V470 M90 320 H390" stroke={INK} strokeWidth="7" />
      <rect x="70" y="150" width="340" height="24" rx="8" fill="#a66cff" stroke={INK} strokeWidth="5" />
      {/* bed corner */}
      <rect x="1180" y="610" width="440" height="140" rx="20" fill="#6c8cff" stroke={INK} strokeWidth="6" />
      <rect x="1230" y="560" width="200" height="80" rx="30" fill="#fff8e7" stroke={INK} strokeWidth="6" />
      <rect x="1160" y="500" width="40" height="290" rx="10" fill="#a66cff" stroke={INK} strokeWidth="6" />
      {/* alarm clock */}
      <g {...float(0, 3)}>
        <circle cx="1450" cy="440" r="60" fill="#ff5d8f" stroke={INK} strokeWidth="6" />
        <circle cx="1450" cy="440" r="44" fill="#fff8e7" stroke={INK} strokeWidth="4" />
        <path d="M1450 440 V408 M1450 440 L1472 452" stroke={INK} strokeWidth="6" strokeLinecap="round" />
        <circle cx="1405" cy="388" r="16" fill="#ffd23f" stroke={INK} strokeWidth="5" />
        <circle cx="1495" cy="388" r="16" fill="#ffd23f" stroke={INK} strokeWidth="5" />
      </g>
      {/* toothbrush cup */}
      <rect x="330" y="640" width="70" height="90" rx="10" fill="#4cc9f0" stroke={INK} strokeWidth="5" />
      <rect x="348" y="560" width="12" height="90" rx="6" fill="#3ddc97" stroke={INK} strokeWidth="3" />
      <rect x="372" y="575" width="12" height="75" rx="6" fill="#ff9f1c" stroke={INK} strokeWidth="3" />
      {/* zzz */}
      <g {...float(0.4, 4)} fill="#fff" opacity="0.35" fontFamily="Fredoka, sans-serif" fontWeight="700">
        <text x="1300" y="320" fontSize="56">z</text>
        <text x="1350" y="270" fontSize="42">z</text>
        <text x="1390" y="230" fontSize="30">z</text>
      </g>
    </Frame>
  );
}

function Travel() {
  return (
    <Frame sky={['#2f6ea3', '#1b3c66']} floor="#e9b872">
      {/* sun + clouds */}
      <circle cx="1400" cy="170" r="80" fill="#ffd23f" opacity="0.9" />
      {[[220, 160, 1], [700, 110, 0.8], [1080, 200, 0.9]].map(([x, y, s], i) => (
        <g key={i} transform={`translate(${x} ${y}) scale(${s})`} opacity="0.8">
          <g {...float(i * 0.7, 8)}>
            <ellipse rx="90" ry="34" fill="#fff8e7" />
            <circle cx="-30" cy="-22" r="34" fill="#fff8e7" />
            <circle cx="28" cy="-30" r="42" fill="#fff8e7" />
          </g>
        </g>
      ))}
      {/* plane with dotted trail */}
      <path d="M380 300 Q700 180 1060 200" fill="none" stroke="#fff" strokeWidth="5" strokeDasharray="4 18" strokeLinecap="round" opacity="0.6" />
      <g transform="translate(1100 195) rotate(-8)">
        <g {...float(0, 4)}>
          <path d="M-70 0 Q-60 -18 40 -14 L70 0 L40 14 Q-60 18 -70 0 Z" fill="#fff8e7" stroke={INK} strokeWidth="5" />
          <path d="M-10 -10 L-40 -55 L-20 -55 L20 -10 Z M-10 10 L-40 55 L-20 55 L20 10 Z" fill="#4cc9f0" stroke={INK} strokeWidth="5" strokeLinejoin="round" />
          <path d="M-62 -4 L-80 -30 L-66 -30 L-50 -6 Z" fill="#ff5d8f" stroke={INK} strokeWidth="4" />
        </g>
      </g>
      {/* suitcase */}
      <g transform="translate(140 560)">
        <rect x="60" y="-40" width="80" height="40" rx="14" fill="none" stroke={INK} strokeWidth="10" />
        <rect width="200" height="230" rx="22" fill="#ff7b54" stroke={INK} strokeWidth="6" />
        <circle cx="60" cy="80" r="26" fill="#ffd23f" stroke={INK} strokeWidth="4" />
        <rect x="100" y="130" width="70" height="40" rx="8" fill="#3ddc97" stroke={INK} strokeWidth="4" transform="rotate(-10 135 150)" />
      </g>
      {/* palm tree */}
      <g transform="translate(1350 790)">
        <path d="M0 0 Q-10 -200 40 -330" fill="none" stroke="#7a4a2a" strokeWidth="34" strokeLinecap="round" />
        <g transform="translate(40 -330)">
          <g {...float(0.2, 6)}>
            {[-150, -100, -40, 20, 70].map((a) => (
              <path key={a} transform={`rotate(${a})`} d="M0 0 Q90 -40 170 20 Q90 -10 0 0 Z" fill="#3ddc97" stroke={INK} strokeWidth="5" />
            ))}
          </g>
        </g>
      </g>
      <path d={`M0 ${FLOOR} Q400 ${FLOOR - 30} 800 ${FLOOR} T1600 ${FLOOR} V900 H0 Z`} fill="#4cc9f0" opacity="0.35" />
    </Frame>
  );
}

function Space() {
  return (
    <Frame sky={['#140f3a', '#0c0a24']} floor="#1d1846">
      {Array.from({ length: 60 }, (_, i) => (
        <circle key={i} cx={(i * 263) % W} cy={(i * 131) % 760} r={i % 5 === 0 ? 3 : 1.6} fill="#fff" opacity={0.25 + (i % 4) * 0.15} />
      ))}
      {/* ringed planet */}
      <g transform="translate(240 300)">
        <g {...float(0, 9)}>
          <circle r="110" fill="#a66cff" stroke={INK} strokeWidth="6" />
          <path d="M-60 -60 Q0 -20 70 -70" stroke="#c9a2ff" strokeWidth="14" fill="none" strokeLinecap="round" />
          <ellipse rx="190" ry="40" fill="none" stroke="#ffd23f" strokeWidth="12" transform="rotate(-15)" />
        </g>
      </g>
      {/* moon */}
      <circle cx="1460" cy="160" r="60" fill="#fff3c4" opacity="0.85" />
      <circle cx="1440" cy="150" r="12" fill="#e2d6a8" />
      <circle cx="1480" cy="185" r="8" fill="#e2d6a8" />
      {/* rocket */}
      <g transform="translate(1340 560) rotate(18)">
        <g {...float(0.5, 4)}>
          <path d="M0 -150 Q60 -80 50 40 H-50 Q-60 -80 0 -150 Z" fill="#fff8e7" stroke={INK} strokeWidth="6" />
          <circle cy="-50" r="26" fill="#4cc9f0" stroke={INK} strokeWidth="6" />
          <path d="M-50 0 L-90 60 L-50 40 Z M50 0 L90 60 L50 40 Z" fill="#ff5d8f" stroke={INK} strokeWidth="5" strokeLinejoin="round" />
          <path d="M-30 40 Q0 130 30 40 Z" fill="#ff9f1c" />
        </g>
      </g>
      {/* floating question marks */}
      {[[480, 600, 70], [1130, 300, 56], [600, 150, 44]].map(([x, y, s], i) => (
        <text key={i} x={x} y={y} fontSize={s} fontWeight="700" fontFamily="Fredoka, sans-serif" fill="#ffd23f" opacity="0.35" {...float(i * 0.8, 6)}>?</text>
      ))}
    </Frame>
  );
}

function LivingRoom() {
  return (
    <Frame sky={['#3a2f6b', '#251e4d']} floor="#5a3d2e">
      {/* striped wallpaper */}
      <g opacity="0.08">{Array.from({ length: 20 }, (_, i) => <rect key={i} x={i * 80} width="40" height={FLOOR} fill="#fff" />)}</g>
      {/* lamp */}
      <path d="M160 260 L280 260 L310 360 L130 360 Z" fill="#ffd23f" stroke={INK} strokeWidth="6" strokeLinejoin="round" />
      <path d="M130 360 L60 700 L380 700 L310 360 Z" fill="#ffd23f" opacity="0.08" />
      <rect x="212" y="360" width="16" height="380" fill={INK} />
      <ellipse cx="220" cy="760" rx="70" ry="16" fill={INK} />
      {/* sofa */}
      <g transform="translate(240 560)">
        <rect x="0" y="40" width="280" height="150" rx="30" fill="#ff5d8f" stroke={INK} strokeWidth="6" />
        <rect x="20" y="0" width="240" height="90" rx="30" fill="#ff7ba3" stroke={INK} strokeWidth="6" />
        <rect x="-20" y="60" width="60" height="130" rx="24" fill="#ff5d8f" stroke={INK} strokeWidth="6" />
      </g>
      {/* picture frame */}
      <rect x="1220" y="200" width="220" height="160" rx="10" fill="#fff8e7" stroke={INK} strokeWidth="7" />
      <path d="M1240 340 L1300 260 L1350 320 L1380 290 L1420 340 Z" fill="#3ddc97" />
      <circle cx="1400" cy="240" r="16" fill="#ffd23f" />
      {/* plant */}
      <g transform="translate(1420 790)">
        <path d="M-60 0 L-50 -120 H50 L60 0 Z" fill="#ff9f1c" stroke={INK} strokeWidth="6" strokeLinejoin="round" />
        <g {...float(0, 6)}>
          {[-40, -15, 10, 35].map((a, i) => (
            <path key={a} transform={`translate(0 -120) rotate(${a})`} d={`M0 0 Q${-40 + i * 10} -120 0 ${-200 + i * 20} Q${40 - i * 10} -120 0 0 Z`} fill="#3ddc97" stroke={INK} strokeWidth="5" />
          ))}
        </g>
      </g>
      {/* rug */}
      <ellipse cx="800" cy="840" rx="380" ry="40" fill="#a66cff" opacity="0.35" />
    </Frame>
  );
}

function Classroom() {
  return (
    <Frame sky={['#1f4a47', '#163533']} floor="#3b2d24">
      {/* chalkboard */}
      <rect x="60" y="150" width="380" height="260" rx="10" fill="#2f5d4a" stroke="#7a4a2a" strokeWidth="16" />
      <g stroke="#fff" strokeWidth="5" fill="none" strokeLinecap="round" opacity="0.75">
        <text x="100" y="240" fill="#fff" stroke="none" fontSize="54" fontFamily="Fredoka, sans-serif" fontWeight="600">A+B=?</text>
        <path d="M110 300 q40 -40 80 0 t80 0" />
        <circle cx="360" cy="330" r="34" />
      </g>
      <rect x="80" y="410" width="340" height="18" rx="4" fill="#7a4a2a" />
      {/* desk with books and apple */}
      <rect x="1180" y="600" width="400" height="26" rx="6" fill="#e9b872" stroke={INK} strokeWidth="5" />
      <rect x="1210" y="626" width="22" height="164" fill="#a0703f" stroke={INK} strokeWidth="4" />
      <rect x="1530" y="626" width="22" height="164" fill="#a0703f" stroke={INK} strokeWidth="4" />
      {[['#ff5d8f', 0], ['#4cc9f0', 1], ['#ffd23f', 2]].map(([c, i]) => (
        <rect key={c as string} x={1230 + (i as number) * 8} y={570 - (i as number) * 34} width="180" height="32" rx="6" fill={c as string} stroke={INK} strokeWidth="5" />
      ))}
      <g {...float(0, 5)}>
        <circle cx="1480" cy="560" r="36" fill="#ff5d5d" stroke={INK} strokeWidth="5" />
        <path d="M1480 524 q4 -22 20 -28" stroke={INK} strokeWidth="5" fill="none" />
        <ellipse cx="1500" cy="512" rx="14" ry="7" fill="#3ddc97" stroke={INK} strokeWidth="3" />
      </g>
      {/* giant pencil */}
      <g transform="translate(330 700) rotate(-25)">
        <rect x="0" y="-18" width="260" height="36" fill="#ffd23f" stroke={INK} strokeWidth="5" />
        <path d="M260 -18 L310 0 L260 18 Z" fill="#e9b872" stroke={INK} strokeWidth="5" strokeLinejoin="round" />
        <rect x="-36" y="-18" width="36" height="36" rx="6" fill="#ff7ba3" stroke={INK} strokeWidth="5" />
      </g>
    </Frame>
  );
}

function Forest() {
  return (
    <Frame sky={['#2c6a5a', '#183d33']} floor="#2a5a3a">
      <circle cx="800" cy="140" r="70" fill="#ffd23f" opacity="0.45" />
      <path d={`M0 640 Q300 520 600 620 T1200 600 T1600 560 V${FLOOR} H0 Z`} fill="#245a3e" />
      {/* trees */}
      {[[120, 1], [300, 0.8], [1300, 0.9], [1480, 1.1]].map(([x, s], i) => (
        <g key={i} transform={`translate(${x} ${FLOOR}) scale(${s})`}>
          <rect x="-16" y="-160" width="32" height="160" fill="#7a4a2a" stroke={INK} strokeWidth="5" />
          <g {...float(i * 0.5, 7)}>
            <path d="M0 -460 L110 -260 L60 -260 L140 -130 L-140 -130 L-60 -260 L-110 -260 Z" fill={i % 2 ? '#3ddc97' : '#2ec4b6'} stroke={INK} strokeWidth="6" strokeLinejoin="round" />
          </g>
        </g>
      ))}
      {/* birds */}
      <g fill="none" stroke="#fff" strokeWidth="5" strokeLinecap="round" opacity="0.55" {...float(0.3, 5)}>
        <path d="M560 240 q15 -15 30 0 q15 -15 30 0" />
        <path d="M640 200 q12 -12 24 0 q12 -12 24 0" />
        <path d="M1020 260 q15 -15 30 0 q15 -15 30 0" />
      </g>
      {/* mushrooms + flowers */}
      {[[460, '#ff5d8f'], [1150, '#ffd23f']].map(([x, c]) => (
        <g key={x as number} transform={`translate(${x} ${FLOOR})`}>
          <rect x="-10" y="-50" width="20" height="50" fill="#fff8e7" stroke={INK} strokeWidth="4" />
          <path d="M-45 -45 Q0 -100 45 -45 Z" fill={c as string} stroke={INK} strokeWidth="5" />
        </g>
      ))}
      {/* butterfly */}
      <g transform="translate(1100 420)">
        <g {...float(0, 3)}>
          <ellipse cx="-16" cy="0" rx="18" ry="26" fill="#ff9f1c" stroke={INK} strokeWidth="4" />
          <ellipse cx="16" cy="0" rx="18" ry="26" fill="#ff9f1c" stroke={INK} strokeWidth="4" />
          <rect x="-3" y="-22" width="6" height="44" rx="3" fill={INK} />
        </g>
      </g>
    </Frame>
  );
}

function Party() {
  return (
    <Frame sky={['#3a1a63', '#22113f']} floor="#2d1650">
      {/* bunting */}
      <path d="M0 70 Q400 170 800 90 T1600 80" fill="none" stroke="#fff" strokeWidth="3" opacity="0.4" />
      {Array.from({ length: 16 }, (_, i) => {
        const x = 50 + i * 100;
        const y = 90 + Math.sin(i * 0.8) * 30;
        return <path key={i} d={`M${x - 30} ${y} L${x + 30} ${y} L${x} ${y + 55} Z`} fill={['#ff5d8f', '#ffd23f', '#3ddc97', '#4cc9f0'][i % 4]} stroke={INK} strokeWidth="4" opacity="0.85" />;
      })}
      {/* balloons */}
      {[[150, 420, '#ff5d8f'], [280, 360, '#ffd23f'], [380, 470, '#4cc9f0'], [1230, 380, '#3ddc97'], [1360, 450, '#a66cff'], [1480, 360, '#ff9f1c']].map(([x, y, c], i) => (
        <g key={i} {...float(i * 0.4, 5 + (i % 3))}>
          <path d={`M${x} ${(y as number) + 85} q-20 120 10 260`} stroke="#fff" strokeWidth="3" fill="none" opacity="0.5" />
          <ellipse cx={x as number} cy={y as number} rx="62" ry="78" fill={c as string} stroke={INK} strokeWidth="5" />
          <ellipse cx={(x as number) - 22} cy={(y as number) - 30} rx="12" ry="20" fill="#fff" opacity="0.45" />
        </g>
      ))}
      {/* disco ball */}
      <line x1="1080" y1="0" x2="1080" y2="230" stroke="#fff" strokeWidth="3" opacity="0.5" />
      <g {...float(0, 6)}>
        <circle cx="1080" cy="270" r="46" fill="#c8d1dc" stroke={INK} strokeWidth="5" />
        <path d="M1040 250 H1120 M1036 274 H1124 M1042 298 H1118 M1080 224 V316 M1058 228 Q1048 270 1058 312 M1102 228 Q1112 270 1102 312" stroke="#8a96a6" strokeWidth="3" fill="none" />
      </g>
      {/* gift */}
      <g transform="translate(50 690)">
        <rect width="110" height="100" fill="#3ddc97" stroke={INK} strokeWidth="5" />
        <rect x="45" width="20" height="100" fill="#ffd23f" />
        <path d="M55 0 q-40 -40 -50 0 M55 0 q40 -40 50 0" stroke={INK} strokeWidth="5" fill="#ffd23f" />
      </g>
    </Frame>
  );
}

function Letters() {
  const magnets: Array<[string, number, number, string, number]> = [
    ['A', 140, 260, '#ff5d8f', -12], ['7', 300, 420, '#ffd23f', 8], ['Z', 170, 600, '#4cc9f0', 14],
    ['Q', 380, 640, '#3ddc97', -6], ['3', 1240, 280, '#a66cff', 10], ['M', 1420, 430, '#ff9f1c', -10],
    ['?', 1260, 620, '#ff5d8f', 6], ['B', 1460, 680, '#4cc9f0', -14],
  ];
  return (
    <Frame sky={['#2a2766', '#1b1846']} floor="#262256">
      {magnets.map(([ch, x, y, c, r], i) => (
        <g key={i} transform={`translate(${x} ${y}) rotate(${r})`}>
          <g {...float(i * 0.3, 6)}>
            <text textAnchor="middle" dominantBaseline="central" fontSize="150" fontWeight="700" fontFamily="Fredoka, sans-serif"
              fill={c} stroke={INK} strokeWidth="7" paintOrder="stroke">{ch}</text>
          </g>
        </g>
      ))}
    </Frame>
  );
}

function Notebook() {
  return (
    <Frame sky={['#2e2752', '#1f1a3c']} floor="#2a2350">
      {/* lined paper sheets */}
      {[[80, 180, -6], [1170, 160, 5]].map(([x, y, r], i) => (
        <g key={i} transform={`translate(${x} ${y}) rotate(${r})`}>
          <rect width="340" height="440" rx="10" fill="#fff8e7" stroke={INK} strokeWidth="6" />
          {Array.from({ length: 9 }, (_, j) => <line key={j} x1="30" x2="310" y1={70 + j * 40} y2={70 + j * 40} stroke="#4cc9f0" strokeWidth="3" opacity="0.6" />)}
          <line x1="70" x2="70" y1="20" y2="420" stroke="#ff5d8f" strokeWidth="3" opacity="0.6" />
          <path d={i ? 'M100 140 q40 -30 80 0 t80 0 M100 220 q30 -20 60 0' : 'M100 150 l40 40 l80 -80 M100 260 q50 -40 100 0'} stroke={INK} strokeWidth="6" fill="none" strokeLinecap="round" opacity="0.7" />
        </g>
      ))}
      {/* sticky notes */}
      {[[60, 680, '#ffd23f', -10], [1250, 650, '#ff7ba3', 8], [1440, 690, '#3ddc97', -4]].map(([x, y, c, r], i) => (
        <g key={i} {...float(i * 0.5, 6)}>
          <rect x={x as number} y={y as number} width="110" height="110" fill={c as string} stroke={INK} strokeWidth="5" transform={`rotate(${r} ${x} ${y})`} />
        </g>
      ))}
      {/* pencil */}
      <g transform="translate(190 800) rotate(-12)">
        <rect width="240" height="34" fill="#ffd23f" stroke={INK} strokeWidth="5" />
        <path d="M240 0 L286 17 L240 34 Z" fill="#e9b872" stroke={INK} strokeWidth="5" strokeLinejoin="round" />
      </g>
    </Frame>
  );
}

function Pakistan() {
  const bulbs = ['#ffd23f', '#ff5d8f', '#3ddc97', '#4cc9f0', '#ff9f1c'];
  return (
    <Frame sky={['#173a4a', '#2a1f4a']} floor="#3a2a3e">
      {/* crescent moon and star */}
      <g {...float(0, 7)}>
        <circle cx="190" cy="150" r="62" fill="#fff8e7" />
        <circle cx="218" cy="132" r="56" fill="#173a4a" />
        <path d="M300 110 l9 22 l24 2 l-18 15 l6 23 l-21 -13 l-21 13 l6 -23 l-18 -15 l24 -2 Z" fill="#fff8e7" />
      </g>
      {/* wedding fairy lights */}
      {[[0, 60, 1600, 60, 150], [0, 120, 1600, 120, 120]].map(([x1, y1, x2, y2, sag], k) => (
        <g key={k} opacity={k ? 0.7 : 1}>
          <path d={`M${x1} ${y1} Q${(x1 + x2) / 2} ${y1 + sag} ${x2} ${y2}`} fill="none" stroke="#fff" strokeWidth="2" opacity="0.35" />
          {Array.from({ length: 22 }, (_, i) => {
            const t = (i + 0.5) / 22;
            const x = x1 + (x2 - x1) * t;
            const y = y1 + 2 * sag * t * (1 - t);
            return <circle key={i} cx={x} cy={y + 8} r="7" fill={bulbs[(i + k) % bulbs.length]} opacity="0.9" />;
          })}
        </g>
      ))}
      {/* kites */}
      {[[1300, 300, '#ff5d8f', -12], [1470, 230, '#ffd23f', 10]].map(([x, y, c, r], i) => (
        <g key={i} {...float(i * 0.8, 4 + i)}>
          <g transform={`translate(${x} ${y}) rotate(${r})`}>
            <path d="M0 -50 L38 0 L0 50 L-38 0 Z" fill={c as string} stroke={INK} strokeWidth="4" />
            <path d="M0 -50 V50 M-38 0 H38" stroke={INK} strokeWidth="2" opacity="0.5" />
            <path d="M0 50 q-12 40 8 80 q16 40 -4 90" fill="none" stroke="#fff" strokeWidth="2" opacity="0.5" />
          </g>
        </g>
      ))}
      {/* truck-art rickshaw */}
      <g transform="translate(40 560)">
        <path d="M30 210 V90 Q30 20 120 20 H260 Q330 20 340 110 L350 210 Z" fill="#2ec4b6" stroke={INK} strokeWidth="6" strokeLinejoin="round" />
        <path d="M60 20 Q60 -10 140 -10 H250 Q320 -10 320 20 Z" fill="#ffd23f" stroke={INK} strokeWidth="5" />
        {Array.from({ length: 6 }, (_, i) => <circle key={i} cx={80 + i * 40} cy={5} r="7" fill={['#ff5d8f', '#3ddc97', '#4cc9f0'][i % 3]} stroke={INK} strokeWidth="2" />)}
        <path d="M200 40 H310 Q330 110 330 130 H200 Z" fill="#9ad9ff" stroke={INK} strokeWidth="5" opacity="0.9" />
        <path d="M50 150 H320" stroke="#ff5d8f" strokeWidth="14" />
        <path d="M50 150 H320" stroke="#ffd23f" strokeWidth="4" strokeDasharray="14 10" />
        <path d="M70 60 q30 -25 60 0 q-30 25 -60 0 Z M90 100 l20 -16 l20 16 l-20 16 Z" fill="#ff9f1c" stroke={INK} strokeWidth="3" />
        {[90, 300].map((cx) => (
          <g key={cx}>
            <circle cx={cx} cy="215" r="34" fill={INK} />
            <circle cx={cx} cy="215" r="14" fill="#c8d1dc" />
          </g>
        ))}
      </g>
      {/* chai stall */}
      <g transform="translate(1180 520)">
        <rect x="0" y="130" width="380" height="140" fill="#8a4b2a" stroke={INK} strokeWidth="5" />
        <rect x="-10" y="112" width="400" height="26" rx="6" fill="#e9b872" stroke={INK} strokeWidth="5" />
        <path d="M0 0 H380 L400 60 H-20 Z" fill="#ff5d8f" stroke={INK} strokeWidth="5" strokeLinejoin="round" />
        {Array.from({ length: 6 }, (_, i) => <path key={i} d={`M${-20 + i * 70} 60 q35 30 70 0`} fill="#ffd23f" stroke={INK} strokeWidth="4" />)}
        {/* kettle */}
        <path d="M60 112 Q60 60 110 60 Q160 60 160 112 Z" fill="#c8d1dc" stroke={INK} strokeWidth="5" />
        <path d="M160 90 q40 -10 50 -40" fill="none" stroke={INK} strokeWidth="8" strokeLinecap="round" />
        <rect x="96" y="44" width="28" height="18" rx="5" fill={INK} />
        {/* cups of chai */}
        {[250, 300].map((x) => (
          <g key={x}>
            <path d={`M${x} 80 h36 l-5 32 h-26 Z`} fill="#fff8e7" stroke={INK} strokeWidth="4" strokeLinejoin="round" />
            <rect x={x + 3} y="82" width="30" height="8" fill="#c9905c" />
          </g>
        ))}
      </g>
    </Frame>
  );
}

function Football() {
  return (
    <Frame sky={['#0f1d45', '#16244f']} floor="#2f8f4e">
      {/* floodlights */}
      {[[120, -10], [1480, 10]].map(([x, r], i) => (
        <g key={i}>
          <path d={`M${x} 60 L${x + (i ? -320 : 320)} 620 L${x + (i ? -120 : 120)} 620 Z`} fill="#fff8e7" opacity="0.06" />
          <rect x={x - 6} y="80" width="12" height="520" fill="#4a5578" stroke={INK} strokeWidth="3" />
          <g transform={`rotate(${r} ${x} 60)`}>
            <rect x={x - 70} y="20" width="140" height="70" rx="8" fill="#4a5578" stroke={INK} strokeWidth="5" />
            {Array.from({ length: 8 }, (_, j) => <circle key={j} cx={x - 50 + (j % 4) * 33} cy={j < 4 ? 40 : 70} r="11" fill="#fff8e7" />)}
          </g>
        </g>
      ))}
      {/* stands and crowd */}
      <rect x="0" y="560" width={W} height="240" fill="#22305e" />
      <rect x="0" y="555" width={W} height="10" fill={INK} opacity="0.6" />
      {Array.from({ length: 4 }, (_, row) =>
        Array.from({ length: 54 }, (_, i) => (
          <circle key={`${row}-${i}`} cx={i * 30 + (row % 2) * 15} cy={590 + row * 42} r="12"
            fill={['#ff5d8f', '#ffd23f', '#4cc9f0', '#fff8e7', '#3ddc97', '#a66cff'][(i * 7 + row * 3) % 6]}
            opacity={i * 30 > 420 && i * 30 < 1180 ? 0.12 : 0.45} />
        )),
      )}
      {/* pitch stripes and lines */}
      {Array.from({ length: 8 }, (_, i) => <rect key={i} x={i * 200} y={FLOOR} width="100" height={H - FLOOR} fill="#3aa35c" />)}
      <path d={`M0 ${FLOOR + 30} H${W}`} stroke="#fff" strokeWidth="5" opacity="0.7" />
      {/* goal */}
      <g transform="translate(60 590)">
        <g stroke="#fff" strokeWidth="2" opacity="0.5">
          {Array.from({ length: 9 }, (_, i) => <line key={`v${i}`} x1={20 + i * 34} y1="10" x2={20 + i * 34} y2="230" />)}
          {Array.from({ length: 7 }, (_, i) => <line key={`h${i}`} x1="10" y1={20 + i * 34} x2="300" y2={20 + i * 34} />)}
        </g>
        <path d="M0 230 V0 H310 V230" fill="none" stroke="#fff8e7" strokeWidth="12" strokeLinejoin="round" />
        <path d="M0 230 V0 H310 V230" fill="none" stroke={INK} strokeWidth="3" />
      </g>
      {/* corner flag */}
      <g transform="translate(1470 640)">
        <line x1="0" y1="0" x2="0" y2="180" stroke="#fff8e7" strokeWidth="6" />
        <g {...float(0, 3)}>
          <path d="M3 0 L70 20 L3 44 Z" fill="#ff5d8f" stroke={INK} strokeWidth="4" strokeLinejoin="round" />
        </g>
      </g>
      {/* ball */}
      <g transform="translate(1280 790)">
        <ellipse cx="0" cy="48" rx="56" ry="10" fill={INK} opacity="0.35" />
        <circle cx="0" cy="0" r="50" fill="#fff8e7" stroke={INK} strokeWidth="5" />
        <path d="M0 -18 L17 -6 L11 14 H-11 L-17 -6 Z" fill={INK} />
        <path d="M0 -18 V-48 M17 -6 L45 -16 M11 14 L28 40 M-11 14 L-28 40 M-17 -6 L-45 -16" stroke={INK} strokeWidth="4" />
      </g>
    </Frame>
  );
}

const SCENES: Record<string, () => ReactNode> = {
  'Food & Drinks': Kitchen,
  'Movies & Pop Culture': Cinema,
  'Everyday Habits': Bedroom,
  Travel,
  Hypotheticals: Space,
  'Around the House': LivingRoom,
  'Work & School': Classroom,
  'Animals & Nature': Forest,
  'Party & Social': Party,
  'Name a Colour / Number / Word': Letters,
  Pakistan,
  Football,
  Custom: Notebook,
};

export const SCENE_CATEGORIES = Object.keys(SCENES);

/** Full-screen illustrated backdrop for a prompt category (falls back to the notebook). */
/**
 * The backdrop for a prompt's category. `dim` darkens it (for screens full of answer cards);
 * `className` can hide it on some screen sizes.
 */
export function Scene({ category, dim = false, className = '' }: { category: string; dim?: boolean; className?: string }) {
  const Draw = SCENES[category] ?? Notebook;
  return (
    <svg key={category} data-scene={SCENES[category] ? category : 'Notebook'} viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMax slice"
      className={`pointer-events-none absolute inset-0 h-full w-full animate-[fade-in_.8s_ease-out] ${className}`} aria-hidden="true">
      <Draw />
      {dim && <rect width={W} height={H} fill="#16123a" opacity="0.55" />}
    </svg>
  );
}
