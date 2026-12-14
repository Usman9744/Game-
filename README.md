# 🐝 Hive Mind — think alike, score together

A phone-controlled party game for **3–12 players**. One screen (TV, laptop or projector) shows the
prompt; everyone answers secretly on their phone. Answers fly out of each player's head and pile up
on the big screen, and **you only score when other people wrote the same thing**.

No app, no accounts: friends join with a 4-letter room code, an invite link or a QR code.

---

## Quick start

Requires **Node.js 18+** (Windows, macOS or Linux).

```bash
npm install
npm run play          # builds the app and starts the server on port 3000
```

Then:

1. On the TV/laptop, open **http://localhost:3000/host**.
2. Players open the address shown on screen (e.g. `http://192.168.1.23:3000`) on their phones and
   type the room code, **or scan the QR code**, **or** open the invite link
   (📋 *Copy invite link* on the lobby screen).
3. Once 3+ players are in, press **Start game** (on the TV, or 👑 from the VIP's phone).

> When the host page is opened on `localhost`, the join address and QR code automatically switch to
> your computer's Wi-Fi IP so phones can reach it.

### Windows notes

- Run the commands in PowerShell or Command Prompt from the project folder. If PowerShell says
  *"running scripts is disabled"*, run `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned` once.
- The first time, **Windows Firewall** asks about Node.js: allow it on **Private networks**.
- Set your Wi-Fi to **Private** (Settings → Network & internet → Wi-Fi → your network). Phones
  can't connect while it is Public.
- If the TV shows the wrong address (VPN, WSL or VirtualBox adapters), find your Wi-Fi
  **IPv4 Address** with `ipconfig` and pin it:
  `$env:PUBLIC_URL="http://192.168.1.23:3000"; npm start`
- Environment variables in PowerShell use `$env:NAME="value"; command`, e.g. `$env:PORT=4000; npm run play`.

### HTTPS on your Wi-Fi (optional, recommended for phones)

```bash
npm run play:https    # https://localhost:3000/host — phones use https://<your-ip>:3000
```

Browsers only enable some features on secure (HTTPS) pages, so this mode works better on phones:

| Feature | Plain HTTP on Wi-Fi | HTTPS mode |
|---|---|---|
| Keep phone screens awake | Fallback: a tiny silent looping video (works on most phones) | Proper Screen Wake Lock |
| Copy / share invite link | Fallback copy method | Native share sheet + clipboard |
| Haptics (Android) | ✓ | ✓ |
| Haptics (iPhone, iOS 18+) | On taps | On taps |

The certificate is self-signed and generated automatically (stored in `.cert/`, covering `localhost`
and your Wi-Fi IP). **Each device shows a warning once.** On Android/desktop choose
*Advanced → Proceed*; on iPhone, *Show Details → visit this website*. A tunnel such as ngrok
(below) gives a real HTTPS certificate with no warning.

> iPhones have no vibration API. On iOS 18+ the game uses the system haptic for taps
> (locking in, voting, merging); background events like a vote starting can't buzz an iPhone.

### Development mode (hot reload)

```bash
npm run dev
```

This runs the game server on `:3000` and the Vite dev server on `:5173` (it proxies the WebSocket and
API traffic to the game server). Open **http://localhost:5173/host**. Phones on the same Wi-Fi use
`http://<your-ip>:5173`. Both addresses are printed in the terminal.

### Testing alone

- **🤖 Add practice bot** in the lobby fills seats with bots. They borrow some real answers, so
  piles still form.
- **➕ Test player tab** opens a phone view in a new tab. Every tab is a separate player (even in
  the same browser) and keeps its seat if refreshed.
- Shrink the tabs or use your browser's device toolbar to see the mobile layout.

### Other commands

```bash
npm test          # unit tests: matching, suggestions, scoring, merge/split votes
npm run test:e2e  # browser tests: full games with a TV + several phones (see below)
npm run test:all  # both
npm run typecheck # TypeScript check
npm run build     # production build into dist/
npm start         # serve dist/ + realtime server (after build)
npm run start:https  # same, over HTTPS
```

**Browser tests** use Playwright. Install its browser once with `npx playwright install chromium`
(or point `CHROMIUM_PATH` at an existing Chromium). The tests build the app, start a server on port
3100, and play real games in several browser windows:

- a full round with auto-matching, a merge suggestion, a 3-way merge vote and correct scores
- a split vote that undoes a merge
- several players in one browser (separate tabs) plus refreshing the TV and phones
- a mid-round refresh keeps your typed answers
- reduced motion turns off the reveal animation
- buttons and inputs have accessible names; screen-reader announcements are present
- the answering screen shows each player as Thinking, Typing, Writing or Done, with the right caption
- the answering screen draws a backdrop scene that never blocks the host controls
- the TV goes in and out of fullscreen with the button and the F key
- Call it, three hot seat rounds, a comeback pick and the Tonight tally in one game
- the TV screen opened on a phone (portrait and landscape): nothing wider than the screen, the
  room code, prompt and every player fully visible, and the answers never squeezed into a strip

Set `PORT=4000` to change the port.

---

## Playing over the internet (remote friends)

The server serves the whole game on one port, so any tunnel or host works:

**Tunnel from your laptop (quickest):**

```bash
npm run play
# in another terminal, e.g. with ngrok or Cloudflare Tunnel:
ngrok http 3000
#   or: cloudflared tunnel --url http://localhost:3000
```

Restart with the public URL so the QR code and invite link use it:

```bash
PUBLIC_URL=https://your-tunnel.ngrok-free.app npm start
```

Share the screen showing `/host` on your video call (or have everyone open the host page on a
shared screen), and send friends the invite link.

**Deploy to Render (free, public HTTPS link):** this repo includes `render.yaml`.
In Render choose **New → Blueprint**, pick the repository, and click **Apply**. The game is then live at
`https://<name>.onrender.com`. Open `/host` there on the TV; the QR code and invite link use
that address automatically. Free instances sleep after ~15 minutes without traffic (the first visit
after that takes up to a minute) and sleeping ends any game in progress.

**Other hosts:** any Node host that supports WebSockets (Railway, Fly.io, a VPS…). Use
`npm ci --include=dev && npm run build` as the build command and `npm start` as the start command,
and set `PUBLIC_URL` to the deployed URL. Rooms live in memory, so run a single instance.

> Windows: `PUBLIC_URL=... npm start` is bash syntax. In PowerShell use
> `$env:PUBLIC_URL="https://..."; npm start`.

---

## How to play

1. **Prompt:** the TV shows something like *"NAME 3 — Pizza toppings"*.
2. **Answer:** type your answers on your phone and tap **Lock in**. You can **Edit** until the timer
   ends. Unlocked answers still count when time runs out. The round ends early once everyone has
   locked in.
3. **Reveal:** answers fly out of each player's head and stack into piles of matching answers.
4. **Objection!** If piles should count as one (`pizza` vs `pepperoni pizza`, `Taco` / `tacos` /
   `tako`…), any player taps **⚖️ Object**, picks **2–5 piles** and calls a vote. Everyone votes
   **Same** or **Different** on their phone. A majority merges them all into one pile; a tie changes
   nothing.
   - **Suggestions:** the game spots likely near-misses (plurals, typos, a leading "the", one answer
     inside another) and lists them on the TV and phones. One tap on **Vote to merge** starts
     that vote. Pairs the room rejected stop being suggested.
   - **Undo:** a merged pile shows **✂️ Split** on phones. A passed split vote puts the
     spellings back into separate piles.
   - Each player can call 2 votes per round.
5. **Score:** the host (or VIP) taps **Score it!**. Points appear over everyone's heads and the
   standings update.
6. After the last round there's a podium with confetti. **Play again** keeps the same players, and
   a **Tonight** tally keeps count of who has won how many games (on the final screen from the
   second game, and in the lobby). Ties share the win. The tally lives as long as the room, so it
   resets if the server restarts.

### Scoring

| Situation | Points |
|---|---|
| Your answer is in a pile with *N* players (N ≥ 2) | **N** points |
| Nobody else wrote your answer | 0 |
| Single Shot round | pile points **× 2** |
| Find Your Partner: you and your partner share an answer | **+3** each, per shared answer |
| 🔥 **Streak:** you and the same player share an answer 2, 3, 4+ rounds in a row | **+1**, **+2**, then **+3** each (capped) |
| 🐝 **Hive mind:** you matched the most answers this round (no award on a tie) | **+1** |
| ×2 **Double final round:** the last round of the game | pile points **× 2** |

A player counts once per pile, so writing "pizza" twice doesn't double-dip. A round where a pair
shares nothing breaks their streak. Streaks and hive mind show on the TV and phones after scoring,
and **🔥 Combo bonuses** in the lobby turns them off. The caps keep two friends on a streak from
running away from the third.

The **double final round** (on by default, switch it off in the lobby) gives whoever is behind a
last chance. The TV announces it when the round starts. Only pile points are doubled; streak and
hive-mind bonuses aren't.

**Matching rules:** answers match automatically when they're the same **ignoring capitals, spaces,
accents and punctuation**: `Pizza!` = `pizza`, `Café` = `cafe`, `Spider-Man` = `spiderman`,
`ice cream` = `icecream`, `Mac & Cheese` = `mac and cheese`. Answers made only of emoji still work.

**Spelling buddies** also match automatically: different ways of writing the *same* thing, such as
Roman Urdu spellings (`chai` = `chaye`, `biryani` = `biriyani`, `gol gappay` = `pani puri`), football
nicknames (`Man Utd` = `Manchester United`, `CR7` = `Cristiano Ronaldo`), number words (`7` = `seven`)
and British/American spellings (`doughnut` = `donut`). The list is in `shared/aliases.ts`; add your own.
Ambiguous names (plain `Ronaldo`, plain `Afridi`) are left out on purpose.

Other plurals, typos and synonyms are **not** merged automatically. The game suggests them and the
group votes.

### Power-ups

With **🎯 Power-ups** on in the lobby (the default), everyone starts the game with one of each.
Pick **one per round**, secretly, on your phone while the answer timer is running; the TV reveals
them with the answers.

| Power-up | How | Payoff |
|---|---|---|
| 🎯 **All in** | Tap it | Your answer (pile) points count double this round. Not allowed on the double final round |
| 🧿 **Jinx** | Tap it, then pick a friend | **+2** if they match nobody this round |
| 💰 **Banker** | Tap 💰 next to one answer | **+2** if someone matches it, **−1** if nobody does |

**Use it or lose it:** you can swap or cancel your pick while the timer runs, but whatever is
picked when answers close is used up, even if you wrote nothing (All in and an empty bank then
score 0). A friend who writes nothing has matched nobody, so a jinx on them pays out. If the host
skips the question, nothing is used up.

### Ranking rounds

With **🏆 Ranking rounds** on in the lobby (the default), about 1 round in 4 is a ranking: the
question comes with 3, 4 or 5 options ("Who’s the better player? Reus, Lewandowski, Suárez") and everyone puts
them in order on their phone. Tap your #1, then your #2, and so on; the last one fills itself in.
Tap a placed option to take it (and everything below it) back out.

| Situation | Points |
|---|---|
| *N* players (N ≥ 2) put the same option in the same place | **N** points each, for that place |
| 🏆 Your whole order is identical to at least one other player's | **+3** each (×2 on the double final round) |

Only full rankings can earn the same-order bonus. Power-ups work as usual (💰 Banker banks one of
your places, e.g. "#1 Reus"). There are no objections in ranking rounds: the options are fixed.
Ranking rounds don't come up when the lobby's Questions setting is *Quick-fire only*.

### 🔥 Hot seat

Hot seat rounds are bonus rounds slotted in between the normal rounds (never after the last one).
One player is in the seat and the prompt is about them ("Ali’s go-to takeaway"). They answer
honestly; everyone else guesses what they put. One answer, 30 seconds.

| Who | Points |
|---|---|
| A friend whose guess matches the seat's answer | **+2** |
| The player in the seat, if at least half the guessers got it (with 3 players, 1 of 2) | **+2** |
| Wrong guesses, even if they match each other | 0 |

Set **Hot seat turns each** in the lobby: 1 by default, up to 3, or 0 to turn it off. The lobby shows
the total ("6 rounds + 5 hot seats"). Everyone sits once before anyone sits again, and nobody sits
twice in a row. Hot seat rounds have no power-ups, Call it, combos or double points, and objections
work as usual (merge "KFC" and "Kentucky Fried Chicken"). A player who leaves loses their turn. The
prompts are in `shared/prompts-hotseat.ts`; a few only come up when the Pakistan or Football pack
is on.

### 🔄 Comeback pick

With **🔄 Comeback pick** on (the default), whoever is in last place picks the next round's category
from 3 choices on their phone, while the TV shows them choosing. They have 15 seconds; then (or if
the host taps **🎲 Pick one at random**) one is drawn at random. It's skipped before the first round,
when everyone is level, when a custom prompt is waiting and before hot seat rounds. If several
players are tied for last, one of them picks. The round shows whose pick it was.

### 📣 Call it

Off by default; switch on **📣 Call it** in the lobby. While answering (even after locking in),
type what you think the **biggest pile** will be. If your guess lands in it, with the same spelling
rules and merges as answers, it's worth **+2** (not doubled on the final round). If piles tie for
biggest, any of them counts. Guesses stay secret until the round is scored. Not on ranking or hot
seat rounds.

### Modes

| Mode | Answers | Notes |
|---|---|---|
| 🧠 **Classic** | 3 | The default |
| 🎯 **Single Shot** | 1 | Matches score double. "One answer" prompts always play as Single Shot |
| ⚡ **Rapid Five** | 5 | Shotgun the obvious answers |
| 🤝 **Find Your Partner** | 3 | Players are randomly paired (a trio if the count is odd). +3 bonus per answer shared with your partner. Needs 4+ players; otherwise falls back to Classic |
| 🎲 **Mix it up** | — | The question picks the mode each round (default): quick-fire questions play as Classic or Rapid Five, think-alike ones as Single Shot or Classic (or Find Your Partner with 4+ players) |

### Quick-fire and think-alike questions

Every built-in question is one of two kinds, shown as a chip on the TV and phones:

- **⏱️ Quick-fire:** obvious answers ("Hot drinks", "Farm animals"). The timer is about half the
  lobby setting (at least 20s, plus 10s when there are 5 answers). Don't think, just type.
- **🤔 Think-alike:** no right answer, so you have to guess what your friends will say
  ("Excuses for being late", "The most overrated food"). Full timer.

The lobby's **Questions** setting deals a 🎲 Mix (about half and half), or only one kind.
Custom prompts are played as written, with the full timer.

### End-of-game awards

The final screen (and every phone) hands out titles for the whole game:

| Award | Goes to |
|---|---|
| 👯 **Best duo** | The pair who shared the most answers (skipped if two pairs tie) |
| 🔥 **Longest streak** | The pair who matched the most rounds in a row (2 or more) |
| 🔮 **Most predictable** | Most answers that matched someone |
| 🐺 **Lone wolf** | Most answers nobody else wrote |

Ties share an award; if *everyone* ties, nobody gets it. Your own awards are highlighted on your phone.

### Question packs

Switch packs on and off in the lobby (at least one stays on). With the default packs on, about half
the rounds come from Everyday and a quarter from each of the others.

| Pack | What's in it |
|---|---|
| 🌍 **Everyday** | Food, films, habits, travel, hypotheticals, home, work, nature, parties, words (196 questions, 32 of them rankings) |
| 🏏 **Pakistan** | Desi food, cricket, mithai, shaadis, Eid, the family WhatsApp group (52 questions, 12 rankings) |
| ⚽ **Football** | Clubs, legends, “who’s the better player?”, five-a-side, managers (47 questions, 15 rankings) |
| 📼 **Classic** | The original 231-question deck from before the refresh. Off by default |

Each pack has quick-fire, think-alike, single-answer and (except Classic) ranking questions, and
every category has its own backdrop on the TV. Add more in `shared/prompts.ts`; the Classic deck is
in `shared/prompts-classic.ts`.

### Custom prompts

Anyone can add prompts, in the lobby on the TV or at any time from a phone (**✏️ Prompt** in the
header). Custom prompts go to the front of the queue. Choose how many answers it takes: **1**
(plays as Single Shot, e.g. "The best thing about Dave"), **3** or **5**. Or choose **🏆 Ranking**
and type 3 to 5 options for everyone to put in order.

### Host controls

- **TV:** Start, Skip prompt, End timer now (in the **⋯** menu in the corner while players answer),
  Score it, Next round. Keyboard: **Enter / Space / →** advances during review and results.
- **Fullscreen:** the ⛶ button next to the sound button, or press **F** on the TV. (Some browsers,
  such as Safari on iPhone, have no fullscreen; the button is hidden there.)
- **While players answer** the TV shows an illustrated scene for the prompt's category (it stays,
  dimmed, behind the answers and results on TVs and laptops), a ring that
  fills as players lock in, who is still thinking, and a pill above each player: 💭 Thinking,
  typing dots, ✍️ Writing (has typed, hasn't locked in) or ✓ Done. Answers themselves stay secret.
- **👑 VIP:** the first connected player gets a crown and can start and advance the game from their
  phone, which is useful when the TV is across the room or you're playing remotely.
- Hover over a player in the lobby and click ✕ to remove them.
- **Keyboard and screen readers:** every control has a label, focus is always visible, and phase
  changes (new prompt, reveal, vote, your score) are announced.
- **Reduced motion:** if the device's "reduce motion" setting is on, the fly-out, bobbing,
  wobble and confetti animations are turned off.
- **Players aren't told apart by colour alone:** names appear next to heads everywhere answers are listed.
- Screens stay awake during a game. The font is bundled, so the game looks the same offline.
- Refreshing any page is safe. The host screen and phones reconnect to the same room and seat
  automatically.

---

## Project structure

```
great-minds/
├─ server/
│  ├─ index.ts        Express + Socket.IO: rooms, events, static hosting, LAN address discovery
│  └─ room.ts         Authoritative game state machine (lobby → [comeback pick →] answering → review → results → final)
├─ shared/            Used by both server and client
│  ├─ types.ts        State shapes, modes, scoring constants
│  ├─ scoring.ts      Normalization, pile grouping, merge (union-find), scoring, partner pairing
│  ├─ suggest.ts      Near-miss detection (plural / typo / article / contains) for merge suggestions
│  ├─ ranking.ts      Ranking rounds: storing places as piles, cleaning orders, the same-order bonus
│  ├─ hotseat.ts      Hot seat: planning the game's rounds, hot seat scoring
│  ├─ callit.ts       Call it: scoring guesses of the biggest pile
│  ├─ prompts-hotseat.ts  "About you" prompts for hot seat rounds
│  ├─ prompts.ts      Built-in deck: Everyday, Pakistan and Football packs, with ranking questions
│  └─ prompts-classic.ts  The original deck (Classic pack)
├─ src/               React + Tailwind client
│  ├─ App.tsx         Routes: /  ·  /host[/CODE]  ·  /play/CODE  ·  /CODE
│  ├─ host/           TV screens: Lobby (QR, settings), Answering, Reveal (+ vote overlay), Final podium
│  ├─ player/         Phone screens: Join, Lobby, Answer, Review/Objection/Vote, Results, Final
│  ├─ components/     SVG character heads, timers, shared UI
│  └─ lib/            Socket client + reconnect, game state, sounds, join URL, haptics,
│                     keep-awake, copy/share
├─ public/            Favicon + tiny silent videos used to keep phones awake on plain HTTP
└─ tests/
   ├─ unit/           Vitest: matching, suggestions, scoring, merge/split votes on the server
   └─ e2e/            Playwright: real games with a TV and several phones
```

**Stack:** React 19, TypeScript, Tailwind CSS v4, Vite, Node + Express, Socket.IO.

**How sync works:** the server is the single source of truth. Every change sends each connected
device a fresh snapshot of the room. Snapshots are tailored per device, so nobody can see other
players' answers before the reveal. Timers use server timestamps with a clock-offset correction,
so every device counts down together. If a network blocks WebSockets, the client falls back to
HTTP long-polling automatically. Rooms are kept in memory and cleaned up 30 minutes after
everyone leaves.
