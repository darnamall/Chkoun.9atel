/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { Volume2, VolumeX } from 'lucide-react';
import type { ClientRoomState, CustomDeckInput } from './shared/gameData';
import { soundEngine } from './utils/sound';
import { LobbyView } from './components/LobbyView';
import { GameBoard } from './components/GameBoard';
import { GameOverView } from './components/GameOverView';
import { RulesModal } from './components/RulesModal';

function getOrCreateClientId(): string {
  try {
    const existing = sessionStorage.getItem('mansion_client_id');
    if (existing) return existing;
    const id = `det-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
    sessionStorage.setItem('mansion_client_id', id);
    return id;
  } catch {
    return `det-${Math.random().toString(36).slice(2, 9)}`;
  }
}

export default function App() {
  const clientIdRef = useRef<string>(getOrCreateClientId());
  const wsRef = useRef<WebSocket | null>(null);
  const reconnectInfoRef = useRef<{ code: string; playerName: string } | null>(null);
  const prevPhaseRef = useRef<string | null>(null);
  const prevEliminatedCountRef = useRef<number>(0);

  const [connected, setConnected] = useState(false);
  const [room, setRoom] = useState<ClientRoomState | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [muted, setMuted] = useState(false);
  const [rulesOpen, setRulesOpen] = useState(false);

  const initialJoinCode = (() => {
    try {
      const params = new URLSearchParams(window.location.search);
      return (params.get('room') || '').toUpperCase().slice(0, 6);
    } catch {
      return '';
    }
  })();

  const showToast = useCallback((msg: string) => {
    setToast(msg);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3500);
    return () => clearTimeout(t);
  }, [toast]);

  const sendWs = useCallback((payload: Record<string, unknown>) => {
    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(payload));
    } else {
      showToast('جاري إعادة الاتصال بالسيرفر، حاول مجدداً...');
    }
  }, [showToast]);

  useEffect(() => {
    let disposed = false;
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
    let heartbeatTimer: ReturnType<typeof setInterval> | null = null;

    const connect = () => {
      if (disposed) return;
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const ws = new WebSocket(`${protocol}//${window.location.host}/ws`);
      wsRef.current = ws;

      ws.onopen = () => {
        if (disposed) return;
        setConnected(true);
        if (reconnectInfoRef.current) {
          ws.send(
            JSON.stringify({
              type: 'join_room',
              code: reconnectInfoRef.current.code,
              playerName: reconnectInfoRef.current.playerName,
              clientId: clientIdRef.current,
            })
          );
        }
        heartbeatTimer = setInterval(() => {
          if (ws.readyState === WebSocket.OPEN) {
            ws.send(JSON.stringify({ type: 'ping' }));
          }
        }, 25000);
      };

      ws.onmessage = (event) => {
        let data: { type: string; state?: ClientRoomState; message?: string };
        try {
          data = JSON.parse(event.data);
        } catch {
          return;
        }

        if (data.type === 'room_state' && data.state) {
          const nextState = data.state;
          const me = nextState.players.find((p) => p.id === nextState.myId);
          reconnectInfoRef.current = {
            code: nextState.code,
            playerName: me?.name ?? 'محقق',
          };

          // Sync URL query param smoothly
          try {
            const url = new URL(window.location.href);
            if (url.searchParams.get('room') !== nextState.code) {
              url.searchParams.set('room', nextState.code);
              window.history.replaceState({}, '', url.toString());
            }
          } catch {
            // ignore URL errors
          }

          // Audio cues on game over or elimination
          const elimCount = nextState.players.filter((p) => p.eliminated).length;
          if (elimCount > prevEliminatedCountRef.current) {
            soundEngine.playElimination();
          }
          prevEliminatedCountRef.current = elimCount;

          if (nextState.phase === 'GAME_OVER' && prevPhaseRef.current !== 'GAME_OVER') {
            if (nextState.gameOver?.winnerId) {
              soundEngine.playVictory();
            } else {
              soundEngine.playElimination();
            }
          }
          prevPhaseRef.current = nextState.phase;

          setRoom(nextState);
        } else if (data.type === 'error' && data.message) {
          showToast(data.message);
        } else if (data.type === 'kicked') {
          reconnectInfoRef.current = null;
          setRoom(null);
          showToast(data.message || 'تمت إزالتك من الغرفة.');
        } else if (data.type === 'left_room') {
          reconnectInfoRef.current = null;
          setRoom(null);
        }
      };

      ws.onclose = () => {
        if (heartbeatTimer) clearInterval(heartbeatTimer);
        setConnected(false);
        if (!disposed) {
          reconnectTimer = setTimeout(connect, 1500);
        }
      };
    };

    connect();

    return () => {
      disposed = true;
      if (reconnectTimer) clearTimeout(reconnectTimer);
      if (heartbeatTimer) clearInterval(heartbeatTimer);
      wsRef.current?.close();
    };
  }, [showToast]);

  const toggleMute = () => {
    const next = !muted;
    setMuted(next);
    soundEngine.muted = next;
  };

  const handleLeaveRoom = () => {
    reconnectInfoRef.current = null;
    sendWs({ type: 'leave_room' });
    setRoom(null);
    try {
      const url = new URL(window.location.href);
      url.searchParams.delete('room');
      window.history.replaceState({}, '', url.toString());
    } catch {
      // ignore
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#0B0F17] text-[#F3EFE6]">
      {/* Top Bar Contract: 3 clean zones */}
      <header className="border-b border-white/10 bg-[#0B0F17]/95 backdrop-blur sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-8">
          {/* Zone 1: Brand wordmark */}
          <span className="font-display text-lg font-extrabold tracking-tight text-[#F3EFE6] whitespace-nowrap shrink-0">
            قضية القصر
          </span>

          {/* Zone 2: Clean single-line text links */}
          <nav className="flex items-center gap-6 text-sm text-slate-300">
            {room && (
              <span className="font-mono-num text-xs text-amber-300 whitespace-nowrap shrink-0">
                غرفة {room.code}
              </span>
            )}
            <button
              type="button"
              onClick={() => setRulesOpen(true)}
              className="hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              قوانين اللعب
            </button>
          </nav>

          {/* Zone 3: Primary utility actions */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={toggleMute}
              className="w-10 h-10 rounded-lg border border-white/10 hover:bg-white/5 flex items-center justify-center text-slate-300 hover:text-white transition-colors cursor-pointer"
              aria-label={muted ? 'تشغيل الصوت' : 'كتم الصوت'}
              title={muted ? 'تشغيل الصوت' : 'كتم الصوت'}
            >
              {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>

            {room && room.phase !== 'LOBBY' && (
              <button
                type="button"
                onClick={handleLeaveRoom}
                className="px-3.5 py-2 rounded-lg border border-white/10 hover:border-rose-500/40 hover:text-rose-300 text-xs font-medium text-slate-300 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                خروج
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Non-blocking Toast */}
      {toast && (
        <div className="fixed bottom-5 left-1/2 -translate-x-1/2 z-50 px-5 py-3 rounded-xl border border-amber-400/40 bg-[#1B2434] text-amber-200 text-sm font-medium shadow-2xl max-w-md text-center">
          {toast}
        </div>
      )}

      {/* Main Content */}
      <main className="flex-1">
        {!room || room.phase === 'LOBBY' ? (
          <LobbyView
            room={room}
            connected={connected}
            initialJoinCode={initialJoinCode}
            onCreateRoom={(playerName) =>
              sendWs({
                type: 'create_room',
                playerName,
                clientId: clientIdRef.current,
              })
            }
            onJoinRoom={(code, playerName) =>
              sendWs({
                type: 'join_room',
                code,
                playerName,
                clientId: clientIdRef.current,
              })
            }
            onLeaveRoom={handleLeaveRoom}
            onUpdateSettings={(turnSeconds, objectionSeconds, customDeck?: CustomDeckInput) =>
              sendWs({
                type: 'update_settings',
                turnSeconds,
                objectionSeconds,
                ...(customDeck ? { customDeck } : {}),
              })
            }
            onKickPlayer={(targetId) => sendWs({ type: 'kick_player', targetId })}
            onStartGame={() => sendWs({ type: 'start_game' })}
            onOpenRules={() => setRulesOpen(true)}
          />
        ) : room.phase === 'GAME_OVER' ? (
          <GameOverView
            room={room}
            onPlayAgain={() => sendWs({ type: 'play_again' })}
            onLeaveRoom={handleLeaveRoom}
          />
        ) : (
          <GameBoard
            key={`${room.code}-${room.boardDeck.suspects.map((s) => s.id).join(',')}`}
            room={room}
            onMakeAccusation={(suspectId, weaponId, locationId) =>
              sendWs({ type: 'make_accusation', suspectId, weaponId, locationId })
            }
            onMakeFinalAccusation={(suspectId, weaponId, locationId) =>
              sendWs({ type: 'make_final_accusation', suspectId, weaponId, locationId })
            }
            onPressObjection={() => sendWs({ type: 'press_objection' })}
            onPassObjection={() => sendWs({ type: 'pass_objection' })}
            onSubmitClue={(cardId) => sendWs({ type: 'submit_clue', cardId })}
            onAckTurn={() => sendWs({ type: 'ack_turn' })}
          />
        )}
      </main>

      <RulesModal open={rulesOpen} onClose={() => setRulesOpen(false)} />
    </div>
  );
}
