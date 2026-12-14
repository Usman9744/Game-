import { useEffect, useRef, useState } from 'react';
import { CALL_IT, COLOR_NAMES, COLORS, FACES, MAX_NAME_LENGTH, MIN_PLAYERS, MODE_INFO, STYLE_INFO, type Face, type RoomState, type YouState } from '../../shared/types';
import { emit, forgetSession, savedToken, setSession } from '../lib/socket';
import { resetGame, useGame } from '../lib/useGame';
import { Head } from '../components/Head';
import { TonightTally } from '../components/Tonight';
import PlayerPicking from './PlayerPicking';
import { Awards } from '../components/Awards';
import { AnswerCountPicker, Announcer, RankOptionsEditor, rankOptionsReady, type CustomPromptType, ConnectionBanner, Logo, ModeBadge, useToast } from '../components/ui';
import { useKeepAwake } from '../lib/wakeLock';
import { shareOrCopy } from '../lib/clipboard';
import PlayerAnswer from './PlayerAnswer';
import PlayerRank from './PlayerRank';
import PlayerReview from './PlayerReview';
import PlayerResults from './PlayerResults';

export type PlayerAct = (event: string, payload?: object) => Promise<boolean>;

interface Profile { name: string; color: string; face: Face }

function loadProfile(): Profile {
  try {
    const p = JSON.parse(localStorage.getItem('gm-profile') ?? '');
    if (p?.name !== undefined) return p;
  } catch { /* first visit */ }
  return { name: '', color: COLORS[Math.floor(Math.random() * COLORS.length)], face: FACES[Math.floor(Math.random() * FACES.length)] };
}

let booted = false;

export default function PlayerApp({ initialCode }: { initialCode: string }) {
  const { room, you, offset, connected, kicked } = useGame();
  const [code, setCode] = useState(initialCode);
  const [joined, setJoined] = useState(false);
  const [booting, setBooting] = useState(!!initialCode && !!savedToken('player', initialCode));
  const [toast, showToast] = useToast();
  useKeepAwake(joined);

  // Rejoin automatically after a refresh.
  useEffect(() => {
    if (booted || !initialCode) return;
    booted = true;
    const token = savedToken('player', initialCode);
    if (!token) return;
    emit<{ playerId: string; token: string; code: string }>('player:join', { code: initialCode, token })
      .then((res) => {
        setSession({ kind: 'player', code: res.code, token: res.token });
        setJoined(true);
      })
      .catch(() => forgetSession('player', initialCode))
      .finally(() => setBooting(false));
  }, [initialCode]);

  const act: PlayerAct = async (event, payload = {}) => {
    try {
      await emit(event, payload);
      return true;
    } catch (e) {
      showToast((e as Error).message);
      return false;
    }
  };

  const join = async (profile: Profile) => {
    try {
      const res = await emit<{ playerId: string; token: string; code: string }>('player:join', { code, ...profile });
      setSession({ kind: 'player', code: res.code, token: res.token });
      localStorage.setItem('gm-profile', JSON.stringify(profile));
      window.history.replaceState(null, '', `/play/${res.code}`);
      setJoined(true);
    } catch (e) {
      showToast((e as Error).message);
    }
  };

  const leave = () => {
    void emit('room:leave').catch(() => {});
    forgetSession('player', code);
    resetGame();
    setJoined(false);
  };

  if (kicked) {
    return (
      <Shell>
        <div className="card mt-10 p-6 text-center">
          <div className="text-2xl font-bold">You were removed from the room</div>
          <button className="btn btn-sun mt-5" onClick={() => { forgetSession('player', code); window.location.href = `/play/${code}`; }}>
            Join again
          </button>
        </div>
      </Shell>
    );
  }

  if (booting) return <Shell><div className="mt-20 text-center text-xl opacity-70 dots">Reconnecting</div></Shell>;

  if (!joined || !room || !you) {
    return (
      <Shell>
        <JoinForm code={code} setCode={setCode} onJoin={join} />
        {toast}
      </Shell>
    );
  }

  const me = room.players.find((p) => p.id === you.id);
  return (
    <div className="bg-party flex min-h-full flex-col">
      <ConnectionBanner connected={connected} />
      <Announcer message={announce(room, you)} />
      <PlayerHeader room={room} you={you} act={act} showToast={showToast} onLeave={leave} />
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col px-4 pb-8">
        {room.phase === 'lobby' && <PlayerLobby room={room} you={you} act={act} />}
        {room.phase === 'picking' && room.comeback && <PlayerPicking room={room} you={you} offset={offset} act={act} />}
        {room.phase === 'answering' && room.round && (
          room.round.prompt.kind === 'rank'
            ? <PlayerRank key={`${room.round.number}-${room.round.prompt.id}`} room={room} you={you} offset={offset} act={act} />
            : <PlayerAnswer key={`${room.round.number}-${room.round.prompt.id}`} room={room} you={you} offset={offset} act={act} />
        )}
        {room.phase === 'review' && <PlayerReview room={room} you={you} offset={offset} act={act} />}
        {room.phase === 'results' && <PlayerResults room={room} you={you} act={act} />}
        {room.phase === 'final' && me && <PlayerFinal room={room} you={you} act={act} />}
      </main>
      {toast}
    </div>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="bg-party min-h-full">
      <div className="mx-auto flex max-w-md flex-col gap-6 px-5 py-8">
        <div className="flex justify-center"><Logo /></div>
        {children}
      </div>
    </div>
  );
}

function JoinForm({ code, setCode, onJoin }: { code: string; setCode: (c: string) => void; onJoin: (p: Profile) => Promise<void> }) {
  const [profile, setProfile] = useState(loadProfile);
  const [busy, setBusy] = useState(false);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    await onJoin({ ...profile, name: profile.name.trim() });
    setBusy(false);
  };
  return (
    <form onSubmit={submit} className="card flex flex-col gap-4 p-5">
      <label className="flex flex-col gap-1">
        <span className="font-semibold">Room code</span>
        <input className="input text-center font-display text-3xl font-bold tracking-[0.4em] uppercase" maxLength={4}
          autoCapitalize="characters" autoComplete="off" placeholder="ABCD"
          value={code} onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z]/g, ''))} />
      </label>
      <label className="flex flex-col gap-1">
        <span className="font-semibold">Your name</span>
        <input className="input text-xl" maxLength={MAX_NAME_LENGTH} placeholder="e.g. Sam" autoComplete="nickname"
          value={profile.name} onChange={(e) => setProfile({ ...profile, name: e.target.value })} />
      </label>
      <div className="flex items-center gap-4">
        <Head color={profile.color} face={profile.face} size={84} className="anim-bob"
          label={`Your character: ${COLOR_NAMES[profile.color] ?? ''} with a ${profile.face} face`} />
        <div className="flex flex-1 flex-col gap-2">
          <div className="flex flex-wrap gap-1.5">
            {COLORS.map((c) => (
              <button type="button" key={c} aria-label={`${COLOR_NAMES[c] ?? c} colour`} aria-pressed={profile.color === c}
                onClick={() => setProfile({ ...profile, color: c })}
                className={`h-8 w-8 rounded-full border-[3px] ${profile.color === c ? 'border-ink scale-110' : 'border-transparent'}`}
                style={{ background: c }} />
            ))}
          </div>
        </div>
      </div>
      <div className="grid grid-cols-4 gap-2">
        {FACES.map((f) => (
          <button type="button" key={f} aria-label={`${f} face`} aria-pressed={profile.face === f} onClick={() => setProfile({ ...profile, face: f })}
            className={`grid place-items-center rounded-2xl border-[3px] py-1 ${profile.face === f ? 'border-ink bg-sun/40' : 'border-transparent bg-ink/5'}`}>
            <Head color={profile.color} face={f} size={44} />
          </button>
        ))}
      </div>
      <button className="btn btn-pink text-2xl" disabled={busy || code.length !== 4 || !profile.name.trim()}>
        {busy ? 'Joining…' : 'Join game'}
      </button>
    </form>
  );
}

function PlayerHeader({ room, you, act, showToast, onLeave }: {
  room: RoomState; you: YouState; act: PlayerAct; showToast: (m: string, t?: 'error' | 'info') => void; onLeave: () => void;
}) {
  const me = room.players.find((p) => p.id === you.id);
  const [sheet, setSheet] = useState(false);
  if (!me) return null;
  return (
    <>
      <header className="sticky top-0 z-20 flex items-center gap-2 bg-night/80 px-4 py-2 backdrop-blur">
        <Head color={me.color} face={me.face} size={36} crown={me.isVip} />
        <div className="min-w-0 flex-1">
          <div className="truncate font-semibold leading-tight">{me.name}</div>
          <div className="text-xs opacity-60">{me.score} pts · room {room.code}</div>
        </div>
        <button className="rounded-full bg-white/10 px-3 py-1.5 text-sm font-semibold" onClick={() => setSheet(true)}
          aria-label="Add a custom prompt">✏️ Prompt</button>
        {room.phase === 'lobby' && (
          <button className="rounded-full bg-white/10 px-3 py-1.5 text-sm" onClick={onLeave}>Leave</button>
        )}
      </header>
      {sheet && (
        <PromptSheet
          onClose={() => setSheet(false)}
          onAdd={async (text, type, options) => {
            const body = type === 'rank' ? { text, options, author: me.name } : { text, answers: type, author: me.name };
            if (await act('prompt:add', body)) {
              showToast('Added! It will come up in a future round.', 'info');
              setSheet(false);
            }
          }}
        />
      )}
    </>
  );
}

function PromptSheet({ onClose, onAdd }: { onClose: () => void; onAdd: (text: string, type: CustomPromptType, options: string[]) => void }) {
  const [text, setText] = useState('');
  const [answers, setAnswers] = useState<CustomPromptType>(3);
  const [options, setOptions] = useState<string[]>(['', '', '']);
  const ready = !!text.trim() && (answers !== 'rank' || rankOptionsReady(options));
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => ref.current?.focus(), []);
  return (
    <div className="fixed inset-0 z-40 flex items-end bg-black/50" onClick={onClose}>
      <form className="card w-full !rounded-b-none p-5" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true" aria-label="Add a custom prompt"
        onKeyDown={(e) => { if (e.key === 'Escape') onClose(); }}
        onSubmit={(e) => { e.preventDefault(); if (ready) onAdd(text, answers, options.filter((o) => o.trim())); }}>
        <div className="mb-1 text-xl font-bold">Add a custom prompt</div>
        <div className="mb-3 text-sm opacity-70">Inside jokes welcome. Custom prompts are played before the built-in deck.</div>
        <input ref={ref} className="input" maxLength={90} aria-label="Prompt text" placeholder="e.g. Things Dave always says" value={text} onChange={(e) => setText(e.target.value)} />
        <AnswerCountPicker className="mt-3" value={answers} onChange={setAnswers} />
        {answers === 'rank' && <div className="mt-2"><RankOptionsEditor options={options} onChange={setOptions} /></div>}
        <div className="mt-4 flex gap-2">
          <button type="button" className="btn btn-cream flex-1" onClick={onClose}>Cancel</button>
          <button className="btn btn-sky flex-1" disabled={!ready}>Add prompt</button>
        </div>
      </form>
    </div>
  );
}

function PlayerLobby({ room, you, act }: { room: RoomState; you: YouState; act: PlayerAct }) {
  const me = room.players.find((p) => p.id === you.id)!;
  const others = room.players.filter((p) => p.id !== you.id);
  const mode = room.settings.mode;
  return (
    <div className="flex flex-1 flex-col items-center gap-6 pt-8 text-center">
      <Head color={me.color} face={me.face} size={140} crown={me.isVip} className="anim-bob" />
      <div>
        <div className="font-display text-4xl font-bold">You’re in!</div>
        <div className="mt-1 opacity-75">Look at the big screen. The game starts soon.</div>
      </div>
      <div className="flex flex-wrap justify-center gap-2">
        {others.map((p) => (
          <div key={p.id} className="flex items-center gap-1 rounded-full bg-white/10 py-1 pl-1 pr-3 text-sm">
            <Head color={p.color} face={p.face} size={24} /> {p.name}
          </div>
        ))}
      </div>
      <div className="panel w-full p-4 text-left text-sm">
        <div className="font-semibold">
          {mode === 'random' ? '🎲 Mixed modes' : <ModeBadge mode={mode} />} · {room.settings.rounds} rounds · {room.settings.answerSeconds}s to answer{room.settings.questions !== 'mix' && ` · ${STYLE_INFO[room.settings.questions].emoji} ${STYLE_INFO[room.settings.questions].label} only`}
        </div>
        {room.settings.powerUps && (
          <div className="mt-1">🎯 🧿 💰 Power-ups on: you get one All in, one Jinx and one Banker this game. Use one per round.</div>
        )}
        {room.settings.callIt && (
          <div className="mt-1">📣 Call it on: you can also guess what the biggest pile will be, for +{CALL_IT.bonus}.</div>
        )}
        {room.settings.comeback && (
          <div className="mt-1">🔄 Comeback pick on: whoever is last chooses the next round’s category.</div>
        )}
        {room.settings.rankings && (
          <div className="mt-1">🏆 Ranking rounds on: sometimes you’ll put a few options in order instead of writing answers.</div>
        )}
        <div className="mt-1 opacity-70">
          {mode === 'random' ? 'Each question picks its own mode: Classic, Single Shot, Rapid Five or Find Your Partner.' : MODE_INFO[mode].blurb}
        </div>
      </div>
      <InviteButton code={room.code} />
      {me.isVip && (
        <div className="w-full">
          <button className="btn btn-pink w-full text-2xl" disabled={room.players.length < MIN_PLAYERS} onClick={() => act('game:start')}>
            👑 Start the game
          </button>
          <div className="mt-2 text-xs opacity-60">You’re the VIP, so you can start and advance the game from here.</div>
        </div>
      )}
    </div>
  );
}

function PlayerFinal({ room, you, act }: { room: RoomState; you: YouState; act: PlayerAct }) {
  const ranked = [...room.players].sort((a, b) => b.score - a.score);
  const me = ranked.find((p) => p.id === you.id)!;
  const rank = ranked.findIndex((p) => p.score === me.score) + 1;
  const msg = rank === 1 ? 'You think like everyone! 🏆' : rank <= 3 ? 'So close to the hive mind!' : 'A true original thinker 🦄';
  return (
    <div className="flex flex-1 flex-col items-center gap-5 pt-10 text-center">
      <div className="font-display text-7xl font-bold text-sun">#{rank}</div>
      <Head color={me.color} face={me.face} size={130} crown={rank === 1} className="anim-bob" />
      <div className="font-display text-3xl font-bold">{me.score} points</div>
      <div className="text-xl opacity-80">{msg}</div>
      {room.awards && room.awards.length > 0 && (
        <div className="w-full">
          <div className="mb-2 text-sm font-bold uppercase tracking-widest opacity-60">Awards</div>
          <Awards awards={room.awards} players={room.players} size="sm" highlight={you.id} />
        </div>
      )}
      {room.tonight.games >= 2 && <TonightTally tonight={room.tonight} players={room.players} size="sm" highlight={you.id} />}
      {me.isVip && (
        <div className="flex w-full flex-col gap-2">
          <button className="btn btn-pink text-xl" onClick={() => act('game:start')}>Play again ↻</button>
          <button className="btn btn-cream" onClick={() => act('game:lobby')}>Back to lobby</button>
        </div>
      )}
    </div>
  );
}

function InviteButton({ code }: { code: string }) {
  const [msg, setMsg] = useState('');
  const invite = async () => {
    const url = `${window.location.origin}/${code}`;
    const result = await shareOrCopy(url, 'Join my Hive Mind game!');
    setMsg(result === 'copied' ? 'Invite link copied!' : result === 'failed' ? `Share this link: ${url}` : '');
  };
  return (
    <div className="w-full">
      <button className="btn btn-cream w-full" onClick={invite}>📨 Invite a friend</button>
      {msg && <div className="mt-2 break-all text-sm opacity-80" role="status">{msg}</div>}
    </div>
  );
}

/** One sentence describing the current moment, for screen readers. */
function announce(room: RoomState, you: YouState): string {
  const r = room.round;
  const me = room.players.find((p) => p.id === you.id);
  switch (room.phase) {
    case 'picking':
      return room.comeback?.playerId === you.id
        ? `Comeback pick: you're in last place, so you choose the next category: ${room.comeback.choices.join(', ')}.`
        : `Comeback pick: ${room.players.find((p) => p.id === room.comeback?.playerId)?.name ?? 'last place'} is choosing the next category.`;
    case 'lobby':
      return `In the lobby with ${room.players.length} players.`;
    case 'answering':
      if (r?.hotSeat) {
        const seat = room.players.find((p) => p.id === r.hotSeat!.playerId)?.name ?? 'Someone';
        return `Hot seat ${r.hotSeat.turn} of ${r.hotSeat.of}. ${r.hotSeat.playerId === you.id ? 'You are in the hot seat: answer honestly.' : `Guess what ${seat} will put.`} ${r.prompt.text}.`;
      }
      return r ? `Round ${r.number} of ${room.settings.rounds}. ${r.prompt.kind === 'one' ? 'One answer' : r.prompt.kind === 'rank' ? `Rank ${r.answerCount}` : `Name ${r.answerCount}`}: ${r.prompt.text}.` : '';
    case 'review':
      if (r?.vote) return `Objection vote: ${r.vote.kind === 'split' ? 'split' : 'merge'} ${r.vote.labels.join(' and ')}?`;
      return 'Answers revealed. Review the piles.';
    case 'results':
      return `Round scored. You got ${r?.pointsByPlayer?.[you.id] ?? 0} points. Total ${me?.score ?? 0}.`;
    case 'final':
      return `Game over. You finished with ${me?.score ?? 0} points.`;
  }
}
