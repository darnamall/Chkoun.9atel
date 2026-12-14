import express from 'express';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { WebSocketServer, WebSocket } from 'ws';
import {
  DEFAULT_LOCATIONS,
  DEFAULT_SUSPECTS,
  DEFAULT_WEAPONS,
  MAX_PLAYERS,
  MIN_PLAYERS,
  getRequiredCardCounts,
} from './src/shared/gameData.ts';
import type {
  AccusationPayload,
  CardCategory,
  CaseLogEntry,
  ClientPlayer,
  ClientRoomState,
  CustomDeckInput,
  GameCard,
  GameOverPayload,
  GamePhase,
  PrivateCluePayload,
  RoomSettings,
} from './src/shared/gameData.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

interface ServerPlayer {
  id: string;
  name: string;
  connected: boolean;
  eliminated: boolean;
  hand: GameCard[];
  ws: WebSocket | null;
}

interface ServerRoom {
  code: string;
  phase: GamePhase;
  hostId: string;
  settings: RoomSettings;
  customDeck: CustomDeckInput;
  players: ServerPlayer[];
  boardDeck: {
    suspects: GameCard[];
    weapons: GameCard[];
    locations: GameCard[];
  };
  secretEnvelope: {
    suspect: GameCard;
    weapon: GameCard;
    location: GameCard;
  } | null;
  currentTurnPlayerId: string | null;
  turnNumber: number;
  phaseEndsAt: number | null;
  activeAccusation: AccusationPayload | null;
  objectorId: string | null;
  objectorName: string | null;
  passedPlayerIds: string[];
  privateClue: PrivateCluePayload | null;
  caseLog: CaseLogEntry[];
  gameOver: GameOverPayload | null;
  timerHandle: ReturnType<typeof setTimeout> | null;
  lastActivityAt: number;
}

const rooms = new Map<string, ServerRoom>();

function normalizeRoomCode(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const arabicDigits = '٠١٢٣٤٥٦٧٨٩';
  const persianDigits = '۰۱۲۳۴۵۶۷۸۹';
  return raw
    .trim()
    .replace(/[٠-٩]/g, (d) => String(arabicDigits.indexOf(d)))
    .replace(/[۰-۹]/g, (d) => String(persianDigits.indexOf(d)))
    .replace(/\s+/g, '')
    .toUpperCase();
}

function generateRoomCode(): string {
  for (let attempt = 0; attempt < 50; attempt++) {
    const code = String(Math.floor(1000 + Math.random() * 9000));
    if (!rooms.has(code)) {
      return code;
    }
  }
  return String(Math.floor(10000 + Math.random() * 90000));
}

function shuffleArray<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function sanitizeName(raw: unknown, fallback = 'محقق'): string {
  if (typeof raw !== 'string') return fallback;
  const cleaned = raw.trim().replace(/\s+/g, ' ').slice(0, 24);
  return cleaned || fallback;
}

function sendJson(ws: WebSocket | null, payload: unknown) {
  if (ws && ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(payload));
  }
}

function sendError(ws: WebSocket | null, message: string) {
  sendJson(ws, { type: 'error', message });
}

function clearRoomTimer(room: ServerRoom) {
  if (room.timerHandle) {
    clearTimeout(room.timerHandle);
    room.timerHandle = null;
  }
  room.phaseEndsAt = null;
}

function addLog(
  room: ServerRoom,
  type: CaseLogEntry['type'],
  message: string
) {
  room.caseLog.unshift({
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    turnNumber: room.turnNumber,
    type,
    message,
    timestamp: Date.now(),
  });
  if (room.caseLog.length > 60) {
    room.caseLog.length = 60;
  }
}

function getMatchingCards(
  hand: GameCard[],
  accusation: AccusationPayload | null
): GameCard[] {
  if (!accusation) return [];
  const targets = new Set([
    accusation.suspect.id,
    accusation.weapon.id,
    accusation.location.id,
  ]);
  return hand.filter((card) => targets.has(card.id));
}

function buildClientState(room: ServerRoom, viewerId: string): ClientRoomState {
  const viewer = room.players.find((p) => p.id === viewerId);
  const revealAllHands = room.phase === 'GAME_OVER';

  const players: ClientPlayer[] = room.players.map((p) => ({
    id: p.id,
    name: p.name,
    connected: p.connected,
    eliminated: p.eliminated,
    cardCount: p.hand.length,
    revealedCards: p.eliminated || revealAllHands ? p.hand : [],
  }));

  const canSeeMatching =
    viewer &&
    !viewer.eliminated &&
    room.activeAccusation &&
    room.activeAccusation.accuserId !== viewerId &&
    (room.phase === 'OBJECTION_OPEN' ||
      (room.phase === 'SELECTING_CLUE' && room.objectorId === viewerId));

  const matchingCardsForMe = canSeeMatching
    ? getMatchingCards(viewer.hand, room.activeAccusation)
    : [];

  const canSeePrivateClue =
    room.phase === 'CLUE_REVIEW' &&
    room.activeAccusation?.accuserId === viewerId &&
    room.privateClue !== null;

  return {
    code: room.code,
    phase: room.phase,
    hostId: room.hostId,
    myId: viewerId,
    settings: room.settings,
    customDeck: room.customDeck,
    players,
    myHand: viewer ? viewer.hand : [],
    boardDeck: room.boardDeck,
    currentTurnPlayerId: room.currentTurnPlayerId,
    turnNumber: room.turnNumber,
    phaseEndsAt: room.phaseEndsAt,
    activeAccusation: room.activeAccusation,
    objectorId: room.objectorId,
    objectorName: room.objectorName,
    passedPlayerIds: room.passedPlayerIds,
    matchingCardsForMe,
    privateClue: canSeePrivateClue ? room.privateClue : null,
    caseLog: room.caseLog,
    gameOver: room.phase === 'GAME_OVER' ? room.gameOver : null,
  };
}

function broadcastRoomState(room: ServerRoom) {
  room.lastActivityAt = Date.now();
  for (const player of room.players) {
    if (player.ws) {
      sendJson(player.ws, {
        type: 'room_state',
        state: buildClientState(room, player.id),
      });
    }
  }
}

function getNextActivePlayerId(room: ServerRoom, afterPlayerId: string | null): string | null {
  const active = room.players.filter((p) => !p.eliminated);
  if (active.length === 0) return null;
  if (!afterPlayerId) return active[0].id;
  const currentIdx = room.players.findIndex((p) => p.id === afterPlayerId);
  if (currentIdx === -1) return active[0].id;
  for (let offset = 1; offset <= room.players.length; offset++) {
    const candidate = room.players[(currentIdx + offset) % room.players.length];
    if (!candidate.eliminated) {
      return candidate.id;
    }
  }
  return active[0].id;
}

function startAccusingTurn(room: ServerRoom, playerId: string, incrementTurn = true) {
  clearRoomTimer(room);
  room.phase = 'ACCUSING';
  room.currentTurnPlayerId = playerId;
  if (incrementTurn) {
    room.turnNumber += 1;
  }
  room.activeAccusation = null;
  room.objectorId = null;
  room.objectorName = null;
  room.passedPlayerIds = [];
  room.privateClue = null;

  if (room.settings.turnSeconds > 0) {
    const durationMs = room.settings.turnSeconds * 1000;
    room.phaseEndsAt = Date.now() + durationMs;
    room.timerHandle = setTimeout(() => {
      if (room.phase !== 'ACCUSING') return;
      const timedOutPlayer = room.players.find((p) => p.id === room.currentTurnPlayerId);
      addLog(
        room,
        'timeout',
        `انتهى وقت الدور الخاص بـ ${timedOutPlayer?.name ?? 'المحقق'} دون طرح اتهام.`
      );
      const nextId = getNextActivePlayerId(room, room.currentTurnPlayerId);
      if (nextId) {
        startAccusingTurn(room, nextId, true);
      }
    }, durationMs);
  } else {
    room.phaseEndsAt = null;
  }

  broadcastRoomState(room);
}

function advanceAfterNoObjection(room: ServerRoom) {
  clearRoomTimer(room);
  room.phase = 'NO_OBJECTION';
  addLog(room, 'no_objection', 'لم يعترض أحد على هذا الاتهام!');

  const durationMs = 15000;
  room.phaseEndsAt = Date.now() + durationMs;
  room.timerHandle = setTimeout(() => {
    if (room.phase !== 'NO_OBJECTION') return;
    const nextId = getNextActivePlayerId(room, room.currentTurnPlayerId);
    if (nextId) {
      startAccusingTurn(room, nextId, true);
    }
  }, durationMs);

  broadcastRoomState(room);
}

function resolveClueReveal(
  room: ServerRoom,
  objector: ServerPlayer,
  card: GameCard,
  wasAutoTimeout = false
) {
  clearRoomTimer(room);
  room.objectorId = objector.id;
  room.objectorName = objector.name;
  room.privateClue = {
    fromPlayerId: objector.id,
    fromPlayerName: objector.name,
    card,
  };
  room.phase = 'CLUE_REVIEW';

  const accuserName = room.activeAccusation?.accuserName ?? 'صاحب الدور';
  addLog(
    room,
    'objection',
    wasAutoTimeout
      ? `انتهى وقت الاعتراض — كُشف دليل سري تلقائياً من ${objector.name} إلى ${accuserName}.`
      : `اعترض ${objector.name} وأرى ${accuserName} ورقة براءة سراً.`
  );

  const reviewMs = 45000;
  room.phaseEndsAt = Date.now() + reviewMs;
  room.timerHandle = setTimeout(() => {
    if (room.phase !== 'CLUE_REVIEW') return;
    const nextId = getNextActivePlayerId(room, room.currentTurnPlayerId);
    if (nextId) {
      startAccusingTurn(room, nextId, true);
    }
  }, reviewMs);

  broadcastRoomState(room);
}

function buildCategoryCards(
  category: CardCategory,
  count: number,
  customNames: string[],
  defaults: Array<{ name: string; subtitle: string; iconKey: string }>
): GameCard[] {
  const cards: GameCard[] = [];
  const usedNames = new Set<string>();

  for (let i = 0; i < customNames.length && cards.length < count; i++) {
    const clean = sanitizeName(customNames[i], '');
    if (clean && !usedNames.has(clean)) {
      usedNames.add(clean);
      const def = defaults[i % defaults.length];
      cards.push({
        id: `${category}-${cards.length + 1}`,
        name: clean,
        subtitle: def?.subtitle,
        category,
        iconKey: def?.iconKey ?? 'file',
      });
    }
  }

  for (let i = 0; i < defaults.length && cards.length < count; i++) {
    const def = defaults[i];
    if (!usedNames.has(def.name)) {
      usedNames.add(def.name);
      cards.push({
        id: `${category}-${cards.length + 1}`,
        name: def.name,
        subtitle: def.subtitle,
        category,
        iconKey: def.iconKey,
      });
    }
  }

  return cards;
}

function handleStartGame(room: ServerRoom, requesterId: string, ws: WebSocket) {
  if (room.hostId !== requesterId) {
    return sendError(ws, 'فقط منشئ الغرفة يمكنه بدء اللعبة.');
  }
  if (room.phase !== 'LOBBY') {
    return sendError(ws, 'اللعبة قيد التشغيل بالفعل.');
  }
  const activePlayers = room.players.filter((p) => p.connected);
  if (activePlayers.length < MIN_PLAYERS) {
    return sendError(ws, `يجب وجود ${MIN_PLAYERS} لاعبين متصلين على الأقل لبدء التحقيق.`);
  }
  if (activePlayers.length > MAX_PLAYERS) {
    return sendError(ws, `الحد الأقصى للغرفة هو ${MAX_PLAYERS} لاعباً.`);
  }

  // Keep only connected players when starting
  room.players = shuffleArray(activePlayers);
  const n = room.players.length;
  const counts = getRequiredCardCounts(n);

  const suspectsPool = shuffleArray(
    buildCategoryCards('suspect', counts.suspects, room.customDeck.suspects, DEFAULT_SUSPECTS)
  );
  const weaponsPool = shuffleArray(
    buildCategoryCards('weapon', counts.weapons, room.customDeck.weapons, DEFAULT_WEAPONS)
  );
  const locationsPool = shuffleArray(
    buildCategoryCards('location', counts.locations, room.customDeck.locations, DEFAULT_LOCATIONS)
  );

  // Pull 1 secret card from each pool
  const secretSuspect = suspectsPool[0];
  const secretWeapon = weaponsPool[0];
  const secretLocation = locationsPool[0];

  room.secretEnvelope = {
    suspect: secretSuspect,
    weapon: secretWeapon,
    location: secretLocation,
  };

  const remainingSuspects = shuffleArray(suspectsPool.slice(1));
  const remainingWeapons = shuffleArray(weaponsPool.slice(1));
  const remainingLocations = shuffleArray(locationsPool.slice(1));

  // Distribute exactly 1 suspect + 1 weapon + 2 locations to every player
  room.players.forEach((player, idx) => {
    player.eliminated = false;
    player.hand = [
      remainingSuspects[idx],
      remainingWeapons[idx],
      remainingLocations[idx * 2],
      remainingLocations[idx * 2 + 1],
    ];
  });

  // Shuffle board display arrays so the secret card position is hidden
  room.boardDeck = {
    suspects: shuffleArray(suspectsPool),
    weapons: shuffleArray(weaponsPool),
    locations: shuffleArray(locationsPool),
  };

  room.caseLog = [];
  room.gameOver = null;
  room.turnNumber = 0;

  addLog(
    room,
    'accusation',
    `بدأت القضية بمشاركة ${n} محققين (${counts.total} ورقة: ${counts.suspects} مشتبه بهم، ${counts.weapons} أدوات، ${counts.locations} أماكن).`
  );

  startAccusingTurn(room, room.players[0].id, true);
}

// Cleanup stale rooms every 10 minutes
setInterval(() => {
  const cutoff = Date.now() - 2 * 60 * 60 * 1000;
  for (const [code, room] of rooms.entries()) {
    const anyConnected = room.players.some((p) => p.connected);
    if (!anyConnected && room.lastActivityAt < cutoff) {
      clearRoomTimer(room);
      rooms.delete(code);
    }
  }
}, 10 * 60 * 1000);

async function bootstrap() {
  const app = express();
  app.use(express.json());

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, rooms: rooms.size });
  });

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, path: '/ws' });

  wss.on('connection', (ws) => {
    let boundRoomCode: string | null = null;
    let boundPlayerId: string | null = null;

    ws.on('message', (raw) => {
      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(raw.toString()) as Record<string, unknown>;
      } catch {
        return;
      }

      const type = msg.type;
      if (type === 'ping') {
        sendJson(ws, { type: 'pong' });
        return;
      }

      if (type === 'create_room') {
        const playerId = sanitizeName(msg.clientId, `p-${Math.random().toString(36).slice(2, 8)}`);
        const playerName = sanitizeName(msg.playerName, 'المحقق 1');
        const code = generateRoomCode();

        const newRoom: ServerRoom = {
          code,
          phase: 'LOBBY',
          hostId: playerId,
          settings: {
            turnSeconds: 45,
            objectionSeconds: 20,
          },
          customDeck: {
            suspects: DEFAULT_SUSPECTS.map((s) => s.name),
            weapons: DEFAULT_WEAPONS.map((w) => w.name),
            locations: DEFAULT_LOCATIONS.map((l) => l.name),
          },
          players: [
            {
              id: playerId,
              name: playerName,
              connected: true,
              eliminated: false,
              hand: [],
              ws,
            },
          ],
          boardDeck: { suspects: [], weapons: [], locations: [] },
          secretEnvelope: null,
          currentTurnPlayerId: null,
          turnNumber: 0,
          phaseEndsAt: null,
          activeAccusation: null,
          objectorId: null,
          objectorName: null,
          passedPlayerIds: [],
          privateClue: null,
          caseLog: [],
          gameOver: null,
          timerHandle: null,
          lastActivityAt: Date.now(),
        };

        rooms.set(code, newRoom);
        boundRoomCode = code;
        boundPlayerId = playerId;
        broadcastRoomState(newRoom);
        return;
      }

      if (type === 'join_room') {
        const code = normalizeRoomCode(msg.code);
        const room = rooms.get(code);
        if (!room) {
          return sendError(
            ws,
            'لم يتم العثور على غرفة بهذا الكود. تأكد من الكود وأن جميع الأجهزة مفتوحة على نفس الرابط.'
          );
        }

        const playerId = sanitizeName(msg.clientId, `p-${Math.random().toString(36).slice(2, 8)}`);
        const playerName = sanitizeName(msg.playerName, `محقق ${room.players.length + 1}`);

        const existing = room.players.find((p) => p.id === playerId);
        if (existing) {
          existing.ws = ws;
          existing.connected = true;
          if (room.phase === 'LOBBY') {
            existing.name = playerName;
          }
          boundRoomCode = code;
          boundPlayerId = playerId;
          broadcastRoomState(room);
          return;
        }

        if (room.phase !== 'LOBBY') {
          return sendError(ws, 'القضية بدأت بالفعل في هذه الغرفة.');
        }
        if (room.players.length >= MAX_PLAYERS) {
          return sendError(ws, `الغرفة ممتلئة (الحد الأقصى ${MAX_PLAYERS} لاعبين).`);
        }

        room.players.push({
          id: playerId,
          name: playerName,
          connected: true,
          eliminated: false,
          hand: [],
          ws,
        });

        boundRoomCode = code;
        boundPlayerId = playerId;
        broadcastRoomState(room);
        return;
      }

      if (!boundRoomCode || !boundPlayerId) {
        return sendError(ws, 'أنت غير متصل بأي غرفة حالياً.');
      }

      const room = rooms.get(boundRoomCode);
      if (!room) {
        boundRoomCode = null;
        return sendError(ws, 'انتهت صلاحية الغرفة.');
      }

      const player = room.players.find((p) => p.id === boundPlayerId);
      if (!player) {
        return sendError(ws, 'لم يتم العثور على بياناتك في الغرفة.');
      }

      if (type === 'leave_room') {
        if (room.phase === 'LOBBY') {
          room.players = room.players.filter((p) => p.id !== boundPlayerId);
          if (room.hostId === boundPlayerId && room.players.length > 0) {
            room.hostId = room.players[0].id;
          }
          if (room.players.length === 0) {
            clearRoomTimer(room);
            rooms.delete(room.code);
          } else {
            broadcastRoomState(room);
          }
        } else {
          player.connected = false;
          player.ws = null;
          broadcastRoomState(room);
        }
        boundRoomCode = null;
        boundPlayerId = null;
        sendJson(ws, { type: 'left_room' });
        return;
      }

      if (type === 'update_settings') {
        if (room.hostId !== player.id || room.phase !== 'LOBBY') return;
        const turnSeconds = Number(msg.turnSeconds);
        const objectionSeconds = Number(msg.objectionSeconds);
        if ([0, 30, 45, 60, 90].includes(turnSeconds)) {
          room.settings.turnSeconds = turnSeconds;
        }
        if ([15, 20, 30].includes(objectionSeconds)) {
          room.settings.objectionSeconds = objectionSeconds;
        }
        if (msg.customDeck && typeof msg.customDeck === 'object') {
          const deck = msg.customDeck as Partial<CustomDeckInput>;
          if (Array.isArray(deck.suspects)) {
            room.customDeck.suspects = deck.suspects.map((s) => String(s)).slice(0, 12);
          }
          if (Array.isArray(deck.weapons)) {
            room.customDeck.weapons = deck.weapons.map((w) => String(w)).slice(0, 12);
          }
          if (Array.isArray(deck.locations)) {
            room.customDeck.locations = deck.locations.map((l) => String(l)).slice(0, 23);
          }
        }
        broadcastRoomState(room);
        return;
      }

      if (type === 'kick_player') {
        if (room.hostId !== player.id || room.phase !== 'LOBBY') return;
        const targetId = typeof msg.targetId === 'string' ? msg.targetId : '';
        if (!targetId || targetId === player.id) return;
        const target = room.players.find((p) => p.id === targetId);
        if (target) {
          sendJson(target.ws, { type: 'kicked', message: 'تمت إزالتك من الغرفة بواسطة المضيف.' });
          room.players = room.players.filter((p) => p.id !== targetId);
          broadcastRoomState(room);
        }
        return;
      }

      if (type === 'start_game') {
        handleStartGame(room, player.id, ws);
        return;
      }

      if (type === 'make_accusation') {
        if (room.phase !== 'ACCUSING') return;
        if (room.currentTurnPlayerId !== player.id || player.eliminated) {
          return sendError(ws, 'ليس دورك الآن.');
        }

        const suspect = room.boardDeck.suspects.find((c) => c.id === msg.suspectId);
        const weapon = room.boardDeck.weapons.find((c) => c.id === msg.weaponId);
        const location = room.boardDeck.locations.find((c) => c.id === msg.locationId);

        if (!suspect || !weapon || !location) {
          return sendError(ws, 'يجب اختيار شخصية وأداة ومكان صالحين.');
        }

        clearRoomTimer(room);
        room.activeAccusation = {
          accuserId: player.id,
          accuserName: player.name,
          suspect,
          weapon,
          location,
        };
        room.objectorId = null;
        room.objectorName = null;
        room.passedPlayerIds = [];
        room.privateClue = null;
        room.phase = 'OBJECTION_OPEN';

        addLog(
          room,
          'accusation',
          `اتهم ${player.name}: «${suspect.name}» باستخدام «${weapon.name}» في «${location.name}».`
        );

        const objMs = room.settings.objectionSeconds * 1000;
        room.phaseEndsAt = Date.now() + objMs;
        room.timerHandle = setTimeout(() => {
          if (room.phase !== 'OBJECTION_OPEN') return;
          // Check if any non-accuser active player actually holds a matching card
          const holders = room.players.filter(
            (p) =>
              !p.eliminated &&
              p.id !== room.activeAccusation?.accuserId &&
              getMatchingCards(p.hand, room.activeAccusation).length > 0
          );
          if (holders.length > 0) {
            const chosenHolder = holders[0];
            const matching = getMatchingCards(chosenHolder.hand, room.activeAccusation);
            resolveClueReveal(room, chosenHolder, matching[0], true);
          } else {
            advanceAfterNoObjection(room);
          }
        }, objMs);

        broadcastRoomState(room);
        return;
      }

      if (type === 'press_objection') {
        if (room.phase !== 'OBJECTION_OPEN') {
          return sendError(ws, 'سبقك لاعب آخر إلى الاعتراض أو انتهت الجولة!');
        }
        if (player.eliminated || room.activeAccusation?.accuserId === player.id) {
          return sendError(ws, 'لا يمكنك الاعتراض في هذا الدور.');
        }
        const matching = getMatchingCards(player.hand, room.activeAccusation);
        if (matching.length === 0) {
          return sendError(ws, 'لا تملك أي ورقة براءة تطابق هذا الاتهام.');
        }

        clearRoomTimer(room);
        room.objectorId = player.id;
        room.objectorName = player.name;
        room.phase = 'SELECTING_CLUE';

        const selectMs = 25000;
        room.phaseEndsAt = Date.now() + selectMs;
        room.timerHandle = setTimeout(() => {
          if (room.phase !== 'SELECTING_CLUE') return;
          const autoCard = getMatchingCards(player.hand, room.activeAccusation)[0];
          if (autoCard) {
            resolveClueReveal(room, player, autoCard, true);
          }
        }, selectMs);

        broadcastRoomState(room);
        return;
      }

      if (type === 'pass_objection') {
        if (room.phase !== 'OBJECTION_OPEN') return;
        if (player.eliminated || room.activeAccusation?.accuserId === player.id) return;

        const matching = getMatchingCards(player.hand, room.activeAccusation);
        if (matching.length > 0) {
          return sendError(ws, 'لديك ورقة براءة مطابقة! اضغط زر «اعترض!» لإظهارها.');
        }

        if (!room.passedPlayerIds.includes(player.id)) {
          room.passedPlayerIds.push(player.id);
        }

        const otherActive = room.players.filter(
          (p) => !p.eliminated && p.id !== room.activeAccusation?.accuserId
        );
        const everyonePassed = otherActive.every((p) => room.passedPlayerIds.includes(p.id));
        if (everyonePassed) {
          advanceAfterNoObjection(room);
        } else {
          broadcastRoomState(room);
        }
        return;
      }

      if (type === 'submit_clue') {
        if (room.phase !== 'SELECTING_CLUE' || room.objectorId !== player.id) {
          return;
        }
        const matching = getMatchingCards(player.hand, room.activeAccusation);
        const chosen = matching.find((c) => c.id === msg.cardId);
        if (!chosen) {
          return sendError(ws, 'اختر ورقة مطابقة صالحة.');
        }
        resolveClueReveal(room, player, chosen, false);
        return;
      }

      if (type === 'ack_turn') {
        if (room.phase !== 'CLUE_REVIEW' && room.phase !== 'NO_OBJECTION') return;
        if (room.currentTurnPlayerId !== player.id) return;
        const nextId = getNextActivePlayerId(room, room.currentTurnPlayerId);
        if (nextId) {
          startAccusingTurn(room, nextId, true);
        }
        return;
      }

      if (type === 'make_final_accusation') {
        if (room.phase !== 'ACCUSING') return;
        if (room.currentTurnPlayerId !== player.id || player.eliminated) {
          return sendError(ws, 'يمكنك إعلان الحل النهائي في دورك فقط.');
        }
        if (!room.secretEnvelope) return;

        const suspect = room.boardDeck.suspects.find((c) => c.id === msg.suspectId);
        const weapon = room.boardDeck.weapons.find((c) => c.id === msg.weaponId);
        const location = room.boardDeck.locations.find((c) => c.id === msg.locationId);

        if (!suspect || !weapon || !location) {
          return sendError(ws, 'اختر القاتل والأداة والمكان أولاً.');
        }

        const isCorrect =
          suspect.id === room.secretEnvelope.suspect.id &&
          weapon.id === room.secretEnvelope.weapon.id &&
          location.id === room.secretEnvelope.location.id;

        clearRoomTimer(room);

        if (isCorrect) {
          room.phase = 'GAME_OVER';
          room.gameOver = {
            winnerId: player.id,
            winnerName: player.name,
            secretEnvelope: room.secretEnvelope,
            reason: `كشف المحقق ${player.name} الحقيقة الكاملة وفاز بالقضية!`,
          };
          addLog(
            room,
            'victory',
            `حسم ${player.name} القضية! القاتل هو «${suspect.name}» بـ «${weapon.name}» في «${location.name}».`
          );
          broadcastRoomState(room);
          return;
        }

        // Wrong final accusation -> eliminated & all 4 cards revealed to everyone!
        player.eliminated = true;
        addLog(
          room,
          'elimination',
          `أخطأ ${player.name} في الحل النهائي (${suspect.name} / ${weapon.name} / ${location.name}) — تم استبعاده وكُشفت أوراقه للجميع!`
        );

        const remainingActive = room.players.filter((p) => !p.eliminated);
        if (remainingActive.length === 0) {
          room.phase = 'GAME_OVER';
          room.gameOver = {
            winnerId: null,
            winnerName: null,
            secretEnvelope: room.secretEnvelope,
            reason: 'أخطأ جميع المحققين في الاتهام النهائي وهرب القاتل!',
          };
          broadcastRoomState(room);
          return;
        }

        const nextId = getNextActivePlayerId(room, player.id);
        if (nextId) {
          startAccusingTurn(room, nextId, true);
        }
        return;
      }

      if (type === 'play_again') {
        if (room.hostId !== player.id || room.phase !== 'GAME_OVER') return;
        clearRoomTimer(room);
        room.phase = 'LOBBY';
        room.secretEnvelope = null;
        room.boardDeck = { suspects: [], weapons: [], locations: [] };
        room.currentTurnPlayerId = null;
        room.turnNumber = 0;
        room.activeAccusation = null;
        room.objectorId = null;
        room.objectorName = null;
        room.passedPlayerIds = [];
        room.privateClue = null;
        room.gameOver = null;
        room.caseLog = [];
        room.players.forEach((p) => {
          p.eliminated = false;
          p.hand = [];
        });
        broadcastRoomState(room);
        return;
      }
    });

    ws.on('close', () => {
      if (!boundRoomCode || !boundPlayerId) return;
      const room = rooms.get(boundRoomCode);
      if (!room) return;
      const player = room.players.find((p) => p.id === boundPlayerId);
      if (!player || player.ws !== ws) return;

      player.connected = false;
      player.ws = null;

      if (room.phase === 'LOBBY' && room.hostId === boundPlayerId) {
        const nextConnected = room.players.find((p) => p.connected && p.id !== boundPlayerId);
        if (nextConnected) {
          room.hostId = nextConnected.id;
        }
      }

      broadcastRoomState(room);
    });
  });

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

bootstrap().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
