import express from 'express';
import { createServer as createHttpServer, type Server as NodeServer } from 'node:http';
import { createServer as createHttpsServer } from 'node:https';
import { networkInterfaces } from 'node:os';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Server, type Socket } from 'socket.io';
import selfsigned from 'selfsigned';
import { GameError, Room } from './room';
import type { Ack, PromptKind, Settings } from '../shared/types';

const PORT = Number(process.env.PORT ?? 3000);
const PROD = process.argv.includes('--prod') || process.env.NODE_ENV === 'production';
const HTTPS = process.argv.includes('--https') || process.env.HTTPS === '1';
// Address phones should use. Render (and similar hosts) provide their public URL automatically.
const PUBLIC_URL = (process.env.PUBLIC_URL || process.env.RENDER_EXTERNAL_URL)?.replace(/\/$/, '') || null;
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const DIST = join(ROOT, 'dist');

const app = express();
const http: NodeServer = HTTPS ? createHttpsServer(await loadCertificate(), app) : createHttpServer(app);
const io = new Server(http, { cors: { origin: true } });

/**
 * Self-signed certificate for LAN play over HTTPS (lets phones keep the screen awake, copy links, etc.).
 * Saved in .cert/ so phones only have to accept the warning once. Regenerated if your IP changes.
 */
async function loadCertificate(): Promise<{ key: string; cert: string }> {
  const dir = join(ROOT, '.cert');
  const ips = lanAddresses();
  const metaFile = join(dir, 'meta.json');
  try {
    const meta = JSON.parse(readFileSync(metaFile, 'utf8'));
    if (meta.ips === ips.join(',') && meta.expires > Date.now() + 86_400_000) {
      return { key: readFileSync(join(dir, 'key.pem'), 'utf8'), cert: readFileSync(join(dir, 'cert.pem'), 'utf8') };
    }
  } catch { /* no cached certificate yet */ }
  const days = 365;
  const pems = await selfsigned.generate([{ name: 'commonName', value: 'Hive Mind (local)' }], {
    keySize: 2048,
    notBeforeDate: new Date(Date.now() - 86_400_000),
    notAfterDate: new Date(Date.now() + days * 86_400_000),
    algorithm: 'sha256',
    extensions: [
      { name: 'basicConstraints', cA: false },
      { name: 'keyUsage', digitalSignature: true, keyEncipherment: true },
      { name: 'extKeyUsage', serverAuth: true },
      {
        name: 'subjectAltName',
        altNames: [
          { type: 2, value: 'localhost' },
          { type: 7, ip: '127.0.0.1' },
          ...ips.map((ip) => ({ type: 7 as const, ip })),
        ],
      },
    ],
  });
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, 'key.pem'), pems.private);
  writeFileSync(join(dir, 'cert.pem'), pems.cert);
  writeFileSync(metaFile, JSON.stringify({ ips: ips.join(','), expires: Date.now() + days * 86_400_000 }));
  return { key: pems.private, cert: pems.cert };
}
const rooms = new Map<string, Room>();

// ---------- HTTP ----------

function lanAddresses(): string[] {
  const out: string[] = [];
  for (const list of Object.values(networkInterfaces())) {
    for (const a of list ?? []) {
      if (a.family === 'IPv4' && !a.internal) out.push(a.address);
    }
  }
  // Prefer typical home-network ranges first.
  return out.sort((a, b) => score(b) - score(a));
  function score(ip: string) {
    return ip.startsWith('192.168.') ? 3 : ip.startsWith('10.') ? 2 : ip.startsWith('172.') ? 1 : 0;
  }
}

app.get('/api/info', (_req, res) => {
  res.json({ lanAddresses: lanAddresses(), publicUrl: PUBLIC_URL, rooms: rooms.size });
});

if (PROD) {
  if (!existsSync(DIST)) {
    console.error('\n  dist/ not found — run "npm run build" first (or use "npm run play").\n');
    process.exit(1);
  }
  app.use(express.static(DIST));
  app.get(/^\/(?!api|socket\.io).*/, (_req, res) => res.sendFile(join(DIST, 'index.html')));
}

// ---------- Rooms ----------

const CODE_LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ'; // no I / O to avoid confusion with 1 / 0

function newCode(): string {
  for (;;) {
    const code = Array.from({ length: 4 }, () => CODE_LETTERS[Math.floor(Math.random() * CODE_LETTERS.length)]).join('');
    if (!rooms.has(code)) return code;
  }
}

function broadcast(room: Room) {
  const state = room.publicState();
  for (const { socketId, playerId } of room.allSocketIds()) {
    io.to(socketId).emit('state', { room: state, you: playerId ? room.youState(playerId) : null });
  }
}

// Clean up rooms nobody has touched for a while.
setInterval(() => {
  const now = Date.now();
  for (const [code, room] of rooms) {
    if (room.isEmpty && now - room.lastActivity > 30 * 60_000) {
      room.clearTimers();
      rooms.delete(code);
    }
  }
}, 5 * 60_000).unref();

// ---------- Sockets ----------

interface SocketData {
  code?: string;
  playerId?: string | null;
}

type Handler = (room: Room, socket: Socket, payload: any) => unknown;

function getRoom(code: unknown): Room {
  const room = rooms.get(String(code ?? '').toUpperCase().trim());
  if (!room) throw new GameError('Room not found. Check the code?');
  return room;
}

io.on('connection', (socket) => {
  const data = socket.data as SocketData;

  /** Wrap a handler with error handling + acknowledgements. */
  const on = (event: string, fn: (payload: any) => unknown) => {
    socket.on(event, (payload: unknown, ack?: (r: Ack) => void) => {
      try {
        const result = fn(payload ?? {});
        ack?.({ ok: true, data: result });
      } catch (err) {
        const message = err instanceof GameError ? err.message : 'Something went wrong.';
        if (!(err instanceof GameError)) console.error(err);
        ack?.({ ok: false, error: message });
      }
    });
  };

  /** Handler for an action inside the socket's current room. */
  const inRoom = (event: string, fn: Handler, opts: { control?: boolean } = {}) =>
    on(event, (payload) => {
      const room = getRoom(data.code);
      if (opts.control && !room.canControl(socket.id, data.playerId ?? null)) {
        throw new GameError('Only the host (or the 👑 VIP player) can do that.');
      }
      return fn(room, socket, payload);
    });

  function attach(room: Room, playerId: string | null) {
    if (data.code && data.code !== room.code) detach();
    data.code = room.code;
    data.playerId = playerId;
    socket.join(room.code);
  }

  function detach() {
    const room = data.code ? rooms.get(data.code) : undefined;
    if (room) {
      socket.leave(room.code);
      room.socketLeft(socket.id);
    }
    data.code = undefined;
    data.playerId = undefined;
  }

  on('host:create', () => {
    const code = newCode();
    const room = new Room(code, broadcast);
    rooms.set(code, room);
    attach(room, null);
    room.hostSocketIds.add(socket.id);
    broadcast(room);
    return { code, hostToken: room.hostToken };
  });

  on('host:resume', ({ code, hostToken }) => {
    const room = getRoom(code);
    if (room.hostToken !== hostToken) throw new GameError('That room belongs to another host.');
    attach(room, null);
    room.hostSocketIds.add(socket.id);
    broadcast(room);
    return { code: room.code };
  });

  on('player:join', ({ code, name, color, face, token }) => {
    const room = getRoom(code);
    const player = room.join({ name, color, face, token }, socket.id);
    attach(room, player.id);
    broadcast(room);
    return { playerId: player.id, token: room.tokenFor(player.id), code: room.code };
  });

  on('room:leave', () => detach());

  // Host / VIP controls
  inRoom('settings:update', (room, _s, patch: Partial<Settings>) => room.updateSettings(patch), { control: true });
  inRoom('game:start', (room) => room.start(), { control: true });
  inRoom('game:next', (room) => room.next(), { control: true });
  inRoom('game:skip', (room) => room.skipPrompt(), { control: true });
  inRoom('game:lobby', (room) => room.backToLobby(), { control: true });
  inRoom('bot:add', (room) => room.addBot(), { control: true });
  inRoom('player:kick', (room, _s, { playerId }) => {
    for (const id of room.removePlayer(String(playerId))) {
      io.to(id).emit('kicked');
      const s = io.sockets.sockets.get(id);
      if (s) { s.leave(room.code); (s.data as SocketData).code = undefined; }
    }
  }, { control: true });

  // Anyone in the room
  inRoom('prompt:add', (room, _s, { text, answers, kind, author, options }: { text: string; answers?: number; kind?: PromptKind; author?: string; options?: string[] }) =>
    room.addCustomPrompt(text, answers ?? (kind === 'one' ? 1 : 3), author ?? 'Host', options));

  // Players
  inRoom('answers:update', (room, _s, { answers }) => room.setAnswers(data.playerId ?? null, answers));
  inRoom('answers:lock', (room, _s, { locked, answers }) => room.setLocked(data.playerId ?? null, !!locked, answers));
  inRoom('powers:set', (room, _s, picks) => room.setPowers(data.playerId ?? null, picks));
  inRoom('objection:raise', (room, _s, { groupIds }) => room.raiseObjection(data.playerId ?? null, groupIds));
  inRoom('objection:split', (room, _s, { groupId }) => room.raiseSplit(data.playerId ?? null, String(groupId)));
  inRoom('call:set', (room, _s, { guess }) => room.setCall(data.playerId ?? null, guess));
  inRoom('comeback:pick', (room, _s, { category }) => room.pickCategory(data.playerId ?? null, category));
  inRoom('vote:cast', (room, _s, { yes }) => room.castVote(data.playerId ?? null, !!yes));

  socket.on('disconnect', () => detach());
});

http.listen(PORT, () => {
  const lan = lanAddresses();
  const port = PROD ? PORT : 5173;
  const proto = HTTPS ? 'https' : 'http';
  console.log(`\n  🐝  Hive Mind server running${PROD ? '' : ' (dev mode — open the Vite URL below)'}\n`);
  console.log(`  TV / host screen:  ${proto}://localhost:${port}/host`);
  for (const ip of lan) console.log(`  Phones on Wi-Fi:   ${proto}://${ip}:${port}`);
  if (HTTPS) console.log('\n  HTTPS uses a self-signed certificate: each device shows a warning once.\n  Choose "Advanced" → "Proceed" (Android/desktop) or "Show Details" → "visit this website" (iPhone).');
  if (PUBLIC_URL) console.log(`  Public URL:        ${PUBLIC_URL}`);
  console.log('');
});
