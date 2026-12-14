import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { CALL_IT, CALL_IT_INFO, HOT_SEAT, HOT_SEAT_INFO, MAX_PLAYERS, MIN_PLAYERS, MODE_INFO, PACK_IDS, PACK_INFO, STYLE_INFO, type Mode, type ModeSetting, type QuestionMix, type RoomState } from '../../shared/types';
import { Head } from '../components/Head';
import { AnswerCountPicker, FullscreenButton, RankOptionsEditor, rankOptionsReady, type CustomPromptType, Logo, MuteButton } from '../components/ui';
import { TonightTally } from '../components/Tonight';
import { prettyUrl } from '../lib/joinUrl';
import { copyText } from '../lib/clipboard';
import type { HostAct } from './HostApp';

interface Props {
  room: RoomState;
  act: HostAct;
  joinUrl: string;
  joinBase: string;
  showToast: (msg: string, tone?: 'error' | 'info') => void;
}

const MODE_OPTIONS: Array<{ value: ModeSetting; label: string; emoji: string; blurb: string }> = [
  { value: 'random', label: 'Mix it up', emoji: '🎲', blurb: 'Each question picks its own mode.' },
  ...(Object.keys(MODE_INFO) as Mode[]).map((m) => ({ value: m, ...MODE_INFO[m] })),
];

export default function HostLobby({ room, act, joinUrl, joinBase, showToast }: Props) {
  const [qr, setQr] = useState('');
  const [prompt, setPrompt] = useState('');
  const [answerCount, setAnswerCount] = useState<CustomPromptType>(3);
  const [options, setOptions] = useState<string[]>(['', '', '']);
  const ready = !!prompt.trim() && (answerCount !== 'rank' || rankOptionsReady(options));

  useEffect(() => {
    QRCode.toDataURL(joinUrl, { margin: 1, width: 360, color: { dark: '#1b1640', light: '#fff8e7' } })
      .then(setQr).catch(() => setQr(''));
  }, [joinUrl]);

  const { settings, players } = room;
  const enough = players.length >= MIN_PLAYERS;

  const addPrompt = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ready) return;
    const ok = await act('prompt:add', answerCount === 'rank'
      ? { text: prompt, options: options.filter((o) => o.trim()), author: 'Host' }
      : { text: prompt, answers: answerCount, author: 'Host' });
    if (!ok) return;
    setPrompt('');
    setOptions(['', '', '']);
    showToast('Prompt added to the deck!', 'info');
  };

  return (
    <div className="grid h-full grid-cols-[minmax(0,1fr)] gap-6 overflow-y-auto p-6 lg:grid-cols-[minmax(320px,420px)_1fr] lg:overflow-hidden compact:h-auto compact:gap-4 compact:p-3">
      {/* Join panel */}
      <section className="flex flex-col gap-5">
        <div className="flex items-center justify-between">
          <Logo />
          <div className="flex items-center gap-2">
            <FullscreenButton />
            <MuteButton />
          </div>
        </div>
        <div className="card flex flex-col items-center gap-3 p-6 text-center">
          <div className="text-lg font-semibold opacity-70">Grab your phone and go to</div>
          <div className="font-display text-3xl font-bold break-all">{prettyUrl(joinBase)}</div>
          <div className="text-lg font-semibold opacity-70">and enter the code</div>
          <div className="font-display text-7xl font-bold tracking-[0.25em] text-bubble">{room.code}</div>
          {qr && <img src={qr} alt={`QR code that opens ${joinUrl}`} className="mt-1 w-48 rounded-2xl border-[3px] border-ink" />}
          <div className="text-sm opacity-60">…or scan to join instantly</div>
          <div className="flex flex-wrap justify-center gap-2">
            <button
              className="btn btn-cream py-2 text-sm"
              onClick={async () => showToast((await copyText(joinUrl)) ? 'Invite link copied!' : `Copy failed. Link: ${joinUrl}`, 'info')}
            >
              📋 Copy invite link
            </button>
            <button className="btn btn-cream py-2 text-sm" onClick={() => window.open(`/play/${room.code}`, '_blank')}>
              ➕ Test player tab
            </button>
          </div>
        </div>
      </section>

      {/* Players + settings */}
      <section className="flex min-h-0 flex-col gap-5">
        <div className="panel flex min-h-[220px] flex-1 flex-col p-5">
          <div className="mb-3 flex items-center justify-between gap-3">
            <h2 className="shrink-0 text-2xl font-bold">Players <span className="opacity-60">{players.length}/{MAX_PLAYERS}</span></h2>
            {room.tonight.games > 0 && <TonightTally tonight={room.tonight} players={players} size="sm" row />}
            <button className="btn btn-ghost shrink-0 py-1.5 text-sm" onClick={() => act('bot:add')} disabled={players.length >= MAX_PLAYERS}>
              🤖 Add practice bot
            </button>
          </div>
          {players.length === 0 ? (
            <div className="grid flex-1 place-items-center text-xl opacity-60">
              <span className="dots">Waiting for minds to join the hive</span>
            </div>
          ) : (
            <div className="flex flex-wrap content-start gap-4 overflow-y-auto">
              {players.map((p, i) => (
                <div key={p.id} className="group anim-pop relative flex w-24 flex-col items-center gap-1" style={{ animationDelay: `${i * 30}ms` }}>
                  <Head color={p.color} face={p.face} size={68} crown={p.isVip} dim={!p.connected} className="anim-bob" style={{ animationDelay: `${i * 0.2}s` }} />
                  <div className="w-full truncate text-center font-semibold">{p.name}</div>
                  {p.isBot && <div className="text-xs opacity-60">bot</div>}
                  {!p.connected && !p.isBot && <div className="text-xs opacity-60">offline</div>}
                  <button
                    className="absolute -right-1 -top-1 hidden h-7 w-7 rounded-full bg-bubble text-sm font-bold text-ink group-hover:block group-focus-within:block focus:block"
                    title={`Remove ${p.name}`}
                    aria-label={`Remove ${p.name}`}
                    onClick={() => act('player:kick', { playerId: p.id })}
                  >✕</button>
                </div>
              ))}
            </div>
          )}
          <div className="mt-3 text-sm opacity-60">👑 The VIP can also start and advance the game from their phone.</div>
        </div>

        <div className="panel grid gap-5 p-5 xl:grid-cols-[1fr_auto]">
          <div>
            <div className="mb-2 font-semibold opacity-80">Game mode</div>
            <div className="grid grid-cols-2 gap-2 md:grid-cols-5" role="group" aria-label="Game mode">
              {MODE_OPTIONS.map((m) => (
                <button
                  key={m.value}
                  onClick={() => act('settings:update', { mode: m.value })}
                  aria-pressed={settings.mode === m.value}
                  className={`rounded-2xl border-[3px] p-2 text-left transition ${settings.mode === m.value ? 'border-sun bg-sun/15' : 'border-white/10 bg-white/5 hover:bg-white/10'}`}
                  title={m.blurb}
                >
                  <div className="text-2xl">{m.emoji}</div>
                  <div className="font-semibold leading-tight">{m.label}</div>
                  <div className="mt-0.5 text-xs leading-snug opacity-65">{m.blurb}</div>
                </button>
              ))}
            </div>
            <div className="mb-2 mt-4 font-semibold opacity-80">Question packs</div>
            <div className="flex flex-wrap gap-2" role="group" aria-label="Question packs">
              {PACK_IDS.map((id) => {
                const on = settings.packs.includes(id);
                const last = on && settings.packs.length === 1;
                return (
                  <button key={id} title={last ? 'Keep at least one pack on' : PACK_INFO[id].blurb}
                    onClick={() => !last && act('settings:update', { packs: on ? settings.packs.filter((p) => p !== id) : [...settings.packs, id] })}
                    aria-pressed={on} aria-disabled={last}
                    className={`flex items-center gap-2 rounded-2xl border-[3px] px-3 py-1.5 text-left transition ${on ? 'border-sun bg-sun/15' : 'border-white/10 bg-white/5 opacity-70 hover:bg-white/10'}`}>
                    <span className="text-xl" aria-hidden="true">{PACK_INFO[id].emoji}</span>
                    <span className="font-semibold">{PACK_INFO[id].label}</span>
                    <span aria-hidden="true" className={`grid h-5 w-5 place-items-center rounded-full text-xs font-bold ${on ? 'bg-sun text-ink' : 'bg-white/15'}`}>{on ? '✓' : ''}</span>
                  </button>
                );
              })}
              <button title="Streaks: share an answer with the same player round after round for +1, +2, +3. Hive mind: most matches in a round, +1."
                onClick={() => act('settings:update', { combos: !settings.combos })}
                aria-pressed={settings.combos}
                className={`ml-auto flex items-center gap-2 rounded-2xl border-[3px] px-3 py-1.5 transition compact:ml-0 ${settings.combos ? 'border-bubble bg-bubble/15' : 'border-white/10 bg-white/5 opacity-70 hover:bg-white/10'}`}>
                <span className="text-xl" aria-hidden="true">🔥</span>
                <span className="font-semibold">Combo bonuses</span>
                <span aria-hidden="true" className={`grid h-5 w-5 place-items-center rounded-full text-xs font-bold ${settings.combos ? 'bg-bubble text-ink' : 'bg-white/15'}`}>{settings.combos ? '✓' : ''}</span>
              </button>
              <button title="The last round's answers are worth double, so whoever is behind still has a chance."
                onClick={() => act('settings:update', { doubleFinal: !settings.doubleFinal })}
                aria-pressed={settings.doubleFinal}
                className={`flex items-center gap-2 rounded-2xl border-[3px] px-3 py-1.5 transition ${settings.doubleFinal ? 'border-bubble bg-bubble/15' : 'border-white/10 bg-white/5 opacity-70 hover:bg-white/10'}`}>
                <span className="font-display text-lg font-bold text-bubble" aria-hidden="true">×2</span>
                <span className="font-semibold">Double final round</span>
                <span aria-hidden="true" className={`grid h-5 w-5 place-items-center rounded-full text-xs font-bold ${settings.doubleFinal ? 'bg-bubble text-ink' : 'bg-white/15'}`}>{settings.doubleFinal ? '✓' : ''}</span>
              </button>
              <button title="Everyone starts with one each, one per round: 🎯 All in (double your answer points), 🧿 Jinx (+2 if your pick matches nobody), 💰 Banker (+2 if your banked answer is matched, −1 if not)."
                onClick={() => act('settings:update', { powerUps: !settings.powerUps })}
                aria-pressed={settings.powerUps}
                className={`flex items-center gap-2 rounded-2xl border-[3px] px-3 py-1.5 transition ${settings.powerUps ? 'border-bubble bg-bubble/15' : 'border-white/10 bg-white/5 opacity-70 hover:bg-white/10'}`}>
                <span className="text-xl" aria-hidden="true">🎯</span>
                <span className="font-semibold">Power-ups</span>
                <span aria-hidden="true" className={`grid h-5 w-5 place-items-center rounded-full text-xs font-bold ${settings.powerUps ? 'bg-bubble text-ink' : 'bg-white/15'}`}>{settings.powerUps ? '✓' : ''}</span>
              </button>
              <button title="Between rounds, whoever is in last place picks the next round's category from 3 choices (15 seconds, or one is drawn at random)."
                onClick={() => act('settings:update', { comeback: !settings.comeback })}
                aria-pressed={settings.comeback}
                className={`flex items-center gap-2 rounded-2xl border-[3px] px-3 py-1.5 transition ${settings.comeback ? 'border-bubble bg-bubble/15' : 'border-white/10 bg-white/5 opacity-70 hover:bg-white/10'}`}>
                <span className="text-xl" aria-hidden="true">🔄</span>
                <span className="font-semibold">Comeback pick</span>
                <span aria-hidden="true" className={`grid h-5 w-5 place-items-center rounded-full text-xs font-bold ${settings.comeback ? 'bg-bubble text-ink' : 'bg-white/15'}`}>{settings.comeback ? '✓' : ''}</span>
              </button>
              <button title={`While answering, players can also type what they think the biggest pile will be: +${CALL_IT.bonus} if they're right. Not on ranking rounds.`}
                onClick={() => act('settings:update', { callIt: !settings.callIt })}
                aria-pressed={settings.callIt}
                className={`flex items-center gap-2 rounded-2xl border-[3px] px-3 py-1.5 transition ${settings.callIt ? 'border-bubble bg-bubble/15' : 'border-white/10 bg-white/5 opacity-70 hover:bg-white/10'}`}>
                <span className="text-xl" aria-hidden="true">{CALL_IT_INFO.emoji}</span>
                <span className="font-semibold">Call it</span>
                <span aria-hidden="true" className={`grid h-5 w-5 place-items-center rounded-full text-xs font-bold ${settings.callIt ? 'bg-bubble text-ink' : 'bg-white/15'}`}>{settings.callIt ? '✓' : ''}</span>
              </button>
              <button title="About 1 round in 4 is a ranking: put 3–5 options in order. Every spot you share with someone scores, and the exact same order earns a bonus."
                onClick={() => act('settings:update', { rankings: !settings.rankings })}
                aria-pressed={settings.rankings}
                className={`flex items-center gap-2 rounded-2xl border-[3px] px-3 py-1.5 transition ${settings.rankings ? 'border-bubble bg-bubble/15' : 'border-white/10 bg-white/5 opacity-70 hover:bg-white/10'}`}>
                <span className="text-xl" aria-hidden="true">🏆</span>
                <span className="font-semibold">Ranking rounds</span>
                <span aria-hidden="true" className={`grid h-5 w-5 place-items-center rounded-full text-xs font-bold ${settings.rankings ? 'bg-bubble text-ink' : 'bg-white/15'}`}>{settings.rankings ? '✓' : ''}</span>
              </button>
            </div>
          </div>
          <div className="flex flex-wrap gap-4 xl:flex-col">
            <Stepper label="Rounds" value={settings.rounds} min={1} max={20} onChange={(rounds) => act('settings:update', { rounds })} />
            <div title={HOT_SEAT_INFO.blurb}>
              <Stepper label="Hot seat turns each" value={settings.hotSeat} min={0} max={HOT_SEAT.maxTurns} onChange={(hotSeat) => act('settings:update', { hotSeat })} />
              <div className="mt-1 text-xs opacity-60">
                {settings.hotSeat === 0 ? `${HOT_SEAT_INFO.emoji} Off` : `${HOT_SEAT_INFO.emoji} ${settings.rounds} rounds + ${room.hotSeatRounds} hot seat${room.hotSeatRounds === 1 ? '' : 's'}`}
              </div>
            </div>
            <div>
              <div className="mb-2 font-semibold opacity-80">Answer timer</div>
              <div className="flex flex-wrap gap-1">
                {[30, 45, 60, 90, 120].map((s) => (
                  <button key={s}
                    onClick={() => act('settings:update', { answerSeconds: s })}
                    aria-pressed={settings.answerSeconds === s} aria-label={`${s} second timer`}
                    className={`rounded-xl px-3 py-2 font-semibold ${settings.answerSeconds === s ? 'bg-sun text-ink' : 'bg-white/10'}`}
                  >{s}s</button>
                ))}
              </div>
              <div className="mt-1 text-xs opacity-60">⏱️ Quick-fire rounds get about half.</div>
            </div>
            <div>
              <div className="mb-2 font-semibold opacity-80">Questions</div>
              <div className="flex flex-wrap gap-1" role="group" aria-label="Questions">
                {QUESTION_CHOICES.map(([value, label, blurb]) => (
                  <button key={value} title={blurb}
                    onClick={() => act('settings:update', { questions: value })}
                    aria-pressed={settings.questions === value}
                    className={`rounded-xl px-3 py-2 font-semibold ${settings.questions === value ? 'bg-sun text-ink' : 'bg-white/10'}`}
                  >{label}</button>
                ))}
              </div>
            </div>
          </div>
        </div>

        <div className="grid gap-5 md:grid-cols-[1fr_auto]">
          <form onSubmit={addPrompt} className="panel flex flex-col gap-2 p-4">
            <div className="flex items-baseline justify-between font-semibold">
              <span>✏️ Add a custom prompt (inside jokes welcome)</span>
              <span className="text-sm opacity-60">{room.customPromptCount} queued · played first</span>
            </div>
            <div className="flex gap-2">
              <input className="input py-2 text-base" aria-label="Custom prompt" placeholder="e.g. Things Dave always says" value={prompt}
                maxLength={90} onChange={(e) => setPrompt(e.target.value)} />
              <button className="btn btn-sky py-2" disabled={!ready}>Add</button>
            </div>
            <AnswerCountPicker value={answerCount} onChange={setAnswerCount} />
            {answerCount === 'rank' && <RankOptionsEditor options={options} onChange={setOptions} inputClass="input py-1.5 text-base" />}
          </form>
          <div className="flex flex-col items-stretch justify-center gap-2">
            <button className="btn btn-pink px-10 py-5 text-3xl" disabled={!enough} onClick={() => act('game:start')}>
              Start game ▶
            </button>
            <div className="text-center text-sm opacity-70">
              {enough ? 'Everybody in? Let’s go!' : `Need ${MIN_PLAYERS - players.length} more player${MIN_PLAYERS - players.length === 1 ? '' : 's'}`}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}

function Stepper({ label, value, min, max, onChange }: { label: string; value: number; min: number; max: number; onChange: (v: number) => void }) {
  return (
    <div>
      <div className="mb-2 font-semibold opacity-80">{label}</div>
      <div className="flex items-center gap-2">
        <button className="h-10 w-10 rounded-xl bg-white/10 text-xl font-bold" aria-label={`Fewer ${label.toLowerCase()}`} onClick={() => onChange(Math.max(min, value - 1))}>−</button>
        <div className="w-10 text-center font-display text-2xl font-bold" aria-live="polite">{value}</div>
        <button className="h-10 w-10 rounded-xl bg-white/10 text-xl font-bold" aria-label={`More ${label.toLowerCase()}`} onClick={() => onChange(Math.min(max, value + 1))}>+</button>
      </div>
    </div>
  );
}

const QUESTION_CHOICES: Array<[QuestionMix, string, string]> = [
  ['mix', '🎲 Mix', 'A blend of quick-fire and think-alike questions'],
  ['quick', `${STYLE_INFO.quick.emoji} ${STYLE_INFO.quick.label}`, STYLE_INFO.quick.blurb],
  ['think', `${STYLE_INFO.think.emoji} ${STYLE_INFO.think.label}`, STYLE_INFO.think.blurb],
];
