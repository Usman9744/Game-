import { useEffect, useRef, useState } from 'react';
import { CALL_IT, CALL_IT_INFO, MAX_ANSWER_LENGTH } from '../../shared/types';
import { emit } from '../lib/socket';

/** "Call it": type what you think the biggest pile will be. Saved as you type; editable until answers close. */
export function CallItBox({ initial }: { initial: string }) {
  const [guess, setGuess] = useState(initial);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const update = (value: string) => {
    const next = value.slice(0, MAX_ANSWER_LENGTH);
    setGuess(next);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => void emit('call:set', { guess: next }).catch(() => {}), 250);
  };
  return (
    <label className="flex flex-col gap-1.5 rounded-2xl border-2 border-dashed border-sky/50 bg-sky/10 p-3">
      <span className="flex items-baseline justify-between gap-2 text-sm">
        <span className="font-bold">{CALL_IT_INFO.emoji} {CALL_IT_INFO.label}: what will the biggest pile be?</span>
        <span className="shrink-0 opacity-70">+{CALL_IT.bonus}</span>
      </span>
      <input className="input py-2 text-base" value={guess} maxLength={MAX_ANSWER_LENGTH}
        placeholder="Optional: your guess"
        autoComplete="off" autoCorrect="off" spellCheck={false} enterKeyHint="done"
        onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); (e.target as HTMLInputElement).blur(); } }}
        onChange={(e) => update(e.target.value)} />
    </label>
  );
}
