import { useState } from 'react';
import HostApp from './host/HostApp';
import PlayerApp from './player/PlayerApp';
import { Head } from './components/Head';
import { Logo } from './components/ui';

/** Minimal path routing: /host, /host/CODE, /play/CODE, /CODE, and the landing page. */
export default function App() {
  const path = window.location.pathname.replace(/\/+$/, '');
  const [, section, code] = path.split('/');

  if (section === 'host') return <HostApp code={code?.toUpperCase()} />;
  if (section === 'play') return <PlayerApp initialCode={code?.toUpperCase() ?? ''} />;
  if (section && /^[a-zA-Z]{4}$/.test(section)) return <PlayerApp initialCode={section.toUpperCase()} />;
  return <Landing />;
}

function Landing() {
  const [code, setCode] = useState('');
  const go = (e: React.FormEvent) => {
    e.preventDefault();
    if (code.length === 4) window.location.href = `/play/${code}`;
  };
  return (
    <div className="bg-party min-h-full overflow-y-auto">
      <div className="mx-auto flex min-h-full max-w-4xl flex-col items-center justify-center gap-10 px-6 py-12">
        <Logo size="lg" />
        <p className="max-w-xl text-center text-xl opacity-85">
          Think alike. Score together. Everyone answers the same prompt on their phone, and you only
          score when your answers match the crowd.
        </p>

        <div className="grid w-full gap-6 md:grid-cols-2">
          <form onSubmit={go} className="card flex flex-col gap-4 p-6">
            <div className="text-2xl font-bold">📱 Join a game</div>
            <input
              className="input text-center font-display text-4xl font-bold tracking-[0.4em] uppercase"
              placeholder="CODE"
              maxLength={4}
              autoCapitalize="characters"
              autoComplete="off"
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z]/g, ''))}
            />
            <button className="btn btn-pink text-xl" disabled={code.length !== 4}>Join</button>
          </form>

          <div className="card flex flex-col gap-4 p-6">
            <div className="text-2xl font-bold">📺 Host on this screen</div>
            <p className="opacity-75">
              Put this on a TV or laptop everyone can see. Friends join on their phones with the room code or QR code.
            </p>
            <a className="btn btn-sun mt-auto text-xl" href="/host">Create a room</a>
          </div>
        </div>

        <div className="flex gap-2 opacity-80">
          {(['smile', 'cool', 'wink', 'wow', 'cat', 'nerd'] as const).map((f, i) => (
            <Head key={f} face={f} color={['#ff5d8f', '#ffd23f', '#3ddc97', '#4cc9f0', '#a66cff', '#ff9f1c'][i]} size={44}
              className="anim-bob" style={{ animationDelay: `${i * 0.15}s` }} />
          ))}
        </div>
        <div className="text-sm opacity-50">3–12 players · no app, no accounts</div>
      </div>
    </div>
  );
}
