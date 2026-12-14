import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  BookOpenCheck,
  CheckCircle2,
  Clock,
  Eye,
  EyeOff,
  Gavel,
  Hand,
  History,
  HelpCircle,
  Lock,
  ShieldAlert,
  Sparkles,
  UserX,
} from 'lucide-react';
import type { CardCategory, ClientRoomState, GameCard } from '../shared/gameData';
import { soundEngine } from '../utils/sound';
import { CATEGORY_LABELS, CardVisual } from './CardVisual';

type ManualMark = 'none' | 'innocent' | 'suspect' | 'prime';

interface GameBoardProps {
  room: ClientRoomState;
  onMakeAccusation: (suspectId: string, weaponId: string, locationId: string) => void;
  onMakeFinalAccusation: (suspectId: string, weaponId: string, locationId: string) => void;
  onPressObjection: () => void;
  onPassObjection: () => void;
  onSubmitClue: (cardId: string) => void;
  onAckTurn: () => void;
}

function useCountdown(phaseEndsAt: number | null) {
  const [secondsLeft, setSecondsLeft] = useState<number | null>(null);

  useEffect(() => {
    if (!phaseEndsAt) {
      setSecondsLeft(null);
      return;
    }
    const update = () => {
      const diff = Math.max(0, Math.ceil((phaseEndsAt - Date.now()) / 1000));
      setSecondsLeft(diff);
    };
    update();
    const id = setInterval(update, 200);
    return () => clearInterval(id);
  }, [phaseEndsAt]);

  return secondsLeft;
}

const MARK_CYCLE: ManualMark[] = ['none', 'innocent', 'suspect', 'prime'];

const MARK_DISPLAY: Record<ManualMark, { label: string; cls: string }> = {
  none: { label: 'غير محدد', cls: 'text-slate-500 border-white/10 bg-transparent' },
  innocent: { label: 'بريء ✓', cls: 'text-emerald-300 border-emerald-500/40 bg-emerald-500/15' },
  suspect: { label: 'مشتبه ؟', cls: 'text-amber-300 border-amber-500/40 bg-amber-500/15' },
  prime: { label: 'مرشح ★', cls: 'text-rose-300 border-rose-500/40 bg-rose-500/15' },
};

export function GameBoard({
  room,
  onMakeAccusation,
  onMakeFinalAccusation,
  onPressObjection,
  onPassObjection,
  onSubmitClue,
  onAckTurn,
}: GameBoardProps) {
  const [selectedSuspectId, setSelectedSuspectId] = useState<string>('');
  const [selectedWeaponId, setSelectedWeaponId] = useState<string>('');
  const [selectedLocationId, setSelectedLocationId] = useState<string>('');

  const [showHand, setShowHand] = useState(false);
  const [showNotebook, setShowNotebook] = useState(true);
  const [clueRevealed, setClueRevealed] = useState(false);
  const [finalModalOpen, setFinalModalOpen] = useState(false);
  const [mobileTab, setMobileTab] = useState<'hand' | 'notebook' | 'log'>('hand');

  // Private local notes & seen secret clues
  const [manualMarks, setManualMarks] = useState<Record<string, ManualMark>>({});
  const [seenClues, setSeenClues] = useState<Record<string, string[]>>({});

  const secondsLeft = useCountdown(room.phaseEndsAt);

  const me = room.players.find((p) => p.id === room.myId);
  const isMyTurn = room.currentTurnPlayerId === room.myId && !me?.eliminated;
  const currentPlayer = room.players.find((p) => p.id === room.currentTurnPlayerId);

  // Reset private clue veil & record clue into private notebook when received
  useEffect(() => {
    setClueRevealed(false);
    if (room.phase === 'CLUE_REVIEW' && room.privateClue) {
      const { card, fromPlayerName } = room.privateClue;
      setSeenClues((prev) => {
        const existing = prev[card.id] ?? [];
        if (existing.includes(fromPlayerName)) return prev;
        return { ...prev, [card.id]: [...existing, fromPlayerName] };
      });
      soundEngine.playClueReveal();
    }
  }, [room.phase, room.privateClue]);

  // Sound cues for turn & objection
  useEffect(() => {
    if (room.phase === 'ACCUSING' && isMyTurn) {
      soundEngine.playTurnStart();
    } else if (room.phase === 'SELECTING_CLUE') {
      soundEngine.playObjectionBuzzer();
    }
  }, [room.phase, room.turnNumber, isMyTurn]);

  // Reset selections when turn changes
  useEffect(() => {
    setSelectedSuspectId('');
    setSelectedWeaponId('');
    setSelectedLocationId('');
    setFinalModalOpen(false);
  }, [room.turnNumber]);

  const myHandIds = useMemo(() => new Set(room.myHand.map((c) => c.id)), [room.myHand]);

  const eliminatedRevealedMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const p of room.players) {
      if (p.eliminated) {
        for (const card of p.revealedCards) {
          map.set(card.id, p.name);
        }
      }
    }
    return map;
  }, [room.players]);

  const eliminatedPlayers = room.players.filter((p) => p.eliminated);

  const toggleCardMark = (cardId: string) => {
    setManualMarks((prev) => {
      const current = prev[cardId] ?? 'none';
      const next = MARK_CYCLE[(MARK_CYCLE.indexOf(current) + 1) % MARK_CYCLE.length];
      return { ...prev, [cardId]: next };
    });
  };

  const canSubmitAccusation = Boolean(
    selectedSuspectId && selectedWeaponId && selectedLocationId
  );

  const selectedSuspect = room.boardDeck.suspects.find((c) => c.id === selectedSuspectId);
  const selectedWeapon = room.boardDeck.weapons.find((c) => c.id === selectedWeaponId);
  const selectedLocation = room.boardDeck.locations.find((c) => c.id === selectedLocationId);

  const handleOpenFinalModal = () => {
    if (!canSubmitAccusation) return;
    setFinalModalOpen(true);
  };

  const handleConfirmFinal = () => {
    if (!canSubmitAccusation) return;
    onMakeFinalAccusation(selectedSuspectId, selectedWeaponId, selectedLocationId);
    setFinalModalOpen(false);
  };

  const alreadyPassed = room.passedPlayerIds.includes(room.myId);

  return (
    <div className="max-w-7xl mx-auto px-3 sm:px-6 py-4 sm:py-6 space-y-5">
      {/* Players Strip */}
      <section aria-label="اللاعبون" className="rounded-2xl border border-white/10 bg-[#131A26] p-3 sm:p-4">
        <div className="flex items-center justify-between gap-2 mb-3">
          <div className="text-xs text-slate-400 flex items-center gap-2">
            <span>المحققون حول الطاولة</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono-num">الجولة {room.turnNumber}</span>
          </div>
          {secondsLeft !== null && (
            <div
              className={`font-mono-num text-sm font-bold flex items-center gap-1.5 ${
                secondsLeft <= 5 ? 'text-rose-400' : 'text-amber-300'
              }`}
            >
              <Clock className="w-4 h-4" />
              <span>{secondsLeft} ثانية</span>
            </div>
          )}
        </div>

        <div className="flex gap-2.5 overflow-x-auto pb-1">
          {room.players.map((p) => {
            const isCurrent = p.id === room.currentTurnPlayerId;
            const isObjector = p.id === room.objectorId;
            const hasPassed =
              room.phase === 'OBJECTION_OPEN' && room.passedPlayerIds.includes(p.id);
            return (
              <div
                key={p.id}
                className={`shrink-0 min-w-[138px] rounded-xl border px-3.5 py-2.5 transition-colors ${
                  p.eliminated
                    ? 'border-rose-500/25 bg-rose-950/20 opacity-75'
                    : isCurrent
                    ? 'border-amber-400 bg-amber-500/10'
                    : isObjector
                    ? 'border-rose-400 bg-rose-500/15'
                    : 'border-white/8 bg-[#0B0F17]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`font-display font-bold text-sm truncate ${
                      p.eliminated ? 'line-through text-slate-400' : 'text-[#F3EFE6]'
                    }`}
                  >
                    {p.name}
                    {p.id === room.myId && (
                      <span className="text-[11px] font-normal text-amber-300 mr-1">(أنت)</span>
                    )}
                  </span>
                </div>
                <div className="mt-1 text-[11px] flex items-center gap-1.5">
                  {p.eliminated ? (
                    <span className="text-rose-300 font-medium">مستبعد · أوراقه مكشوفة</span>
                  ) : isCurrent ? (
                    <span className="text-amber-300 font-medium">دوره الآن</span>
                  ) : isObjector ? (
                    <span className="text-rose-300 font-medium">اعترض!</span>
                  ) : hasPassed ? (
                    <span className="text-slate-400">تجاوز</span>
                  ) : !p.connected ? (
                    <span className="text-rose-400">غير متصل</span>
                  ) : (
                    <span className="text-slate-400">{p.cardCount} أوراق</span>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Eliminated Players' Face-Up Revealed Cards */}
        {eliminatedPlayers.length > 0 && (
          <div className="mt-3 pt-3 border-t border-white/10 space-y-2.5">
            <div className="text-xs font-medium text-rose-300 flex items-center gap-1.5">
              <UserX className="w-4 h-4" />
              <span>أوراق المستبعدين المكشوفة للجميع</span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {eliminatedPlayers.map((ep) => (
                <div
                  key={ep.id}
                  className="rounded-xl border border-rose-500/20 bg-[#0B0F17] p-3"
                >
                  <div className="text-xs font-display font-bold text-slate-300 mb-2">
                    أوراق {ep.name}:
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {ep.revealedCards.map((c) => (
                      <CardVisual key={c.id} card={c} compact />
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* CENTER ACTION STAGE */}
      <section aria-label="منطقة التحقيق" className="rounded-2xl border border-white/12 bg-[#131A26] p-4 sm:p-6">
        {/* PHASE 1: ACCUSING */}
        {room.phase === 'ACCUSING' && (
          <>
            {isMyTurn ? (
              <div className="space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-white/10">
                  <div>
                    <div className="text-xs text-amber-300 font-medium">دورك في التحقيق</div>
                    <h2 className="font-display text-xl font-extrabold text-[#F3EFE6] mt-0.5">
                      اختر المشتبه به والأداة والمكان
                    </h2>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5">
                    <button
                      type="button"
                      disabled={!canSubmitAccusation}
                      onClick={() =>
                        onMakeAccusation(
                          selectedSuspectId,
                          selectedWeaponId,
                          selectedLocationId
                        )
                      }
                      className="px-5 py-3 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:bg-slate-700 disabled:text-slate-400 text-slate-950 font-display font-extrabold text-sm flex items-center gap-2 transition-colors cursor-pointer disabled:cursor-not-allowed whitespace-nowrap"
                    >
                      <Gavel className="w-4 h-4" />
                      <span>طرح الاتهام</span>
                    </button>

                    <button
                      type="button"
                      disabled={!canSubmitAccusation}
                      onClick={handleOpenFinalModal}
                      className="px-4 py-3 rounded-xl border border-rose-500/45 bg-rose-500/15 hover:bg-rose-500/25 disabled:opacity-40 text-rose-200 font-display font-bold text-sm flex items-center gap-2 transition-colors cursor-pointer disabled:cursor-not-allowed whitespace-nowrap"
                    >
                      <Sparkles className="w-4 h-4" />
                      <span>إعلان الحل النهائي</span>
                    </button>
                  </div>
                </div>

                {/* Selected Preview Bar */}
                <div className="rounded-xl bg-[#0B0F17] border border-white/8 px-4 py-3 text-sm text-slate-300 flex flex-wrap items-center gap-x-3 gap-y-1">
                  <span className="text-slate-400">الاتهام المحدد:</span>
                  <span className={selectedSuspect ? 'text-rose-300 font-bold' : 'text-slate-500'}>
                    {selectedSuspect?.name ?? 'اختر شخصية'}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className={selectedWeapon ? 'text-amber-300 font-bold' : 'text-slate-500'}>
                    {selectedWeapon?.name ?? 'اختر أداة'}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className={selectedLocation ? 'text-emerald-300 font-bold' : 'text-slate-500'}>
                    {selectedLocation?.name ?? 'اختر مكاناً'}
                  </span>
                </div>

                {/* 3 Selection Columns */}
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
                  <div>
                    <h3 className="font-display font-bold text-sm text-rose-300 mb-2.5">
                      1. المشتبه به ({room.boardDeck.suspects.length})
                    </h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-2 max-h-[300px] overflow-y-auto pl-1">
                      {room.boardDeck.suspects.map((card) => {
                        const revealedBy = eliminatedRevealedMap.get(card.id);
                        return (
                          <CardVisual
                            key={card.id}
                            card={card}
                            compact
                            selected={selectedSuspectId === card.id}
                            noteTag={revealedBy ? `مكشوف (${revealedBy})` : null}
                            onClick={() => setSelectedSuspectId(card.id)}
                          />
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <h3 className="font-display font-bold text-sm text-amber-300 mb-2.5">
                      2. أداة الجريمة ({room.boardDeck.weapons.length})
                    </h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-2 max-h-[300px] overflow-y-auto pl-1">
                      {room.boardDeck.weapons.map((card) => {
                        const revealedBy = eliminatedRevealedMap.get(card.id);
                        return (
                          <CardVisual
                            key={card.id}
                            card={card}
                            compact
                            selected={selectedWeaponId === card.id}
                            noteTag={revealedBy ? `مكشوف (${revealedBy})` : null}
                            onClick={() => setSelectedWeaponId(card.id)}
                          />
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <h3 className="font-display font-bold text-sm text-emerald-300 mb-2.5">
                      3. مكان الجريمة ({room.boardDeck.locations.length})
                    </h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-2 max-h-[300px] overflow-y-auto pl-1">
                      {room.boardDeck.locations.map((card) => {
                        const revealedBy = eliminatedRevealedMap.get(card.id);
                        return (
                          <CardVisual
                            key={card.id}
                            card={card}
                            compact
                            selected={selectedLocationId === card.id}
                            noteTag={revealedBy ? `مكشوف (${revealedBy})` : null}
                            onClick={() => setSelectedLocationId(card.id)}
                          />
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <div className="py-8 text-center space-y-2">
                <div className="text-xs text-amber-300 font-medium">التحقيق جارٍ</div>
                <h2 className="font-display text-2xl font-bold text-[#F3EFE6]">
                  بانتظار اتهام {currentPlayer?.name ?? 'المحقق'}...
                </h2>
                <p className="text-sm text-slate-400 max-w-md mx-auto">
                  {me?.eliminated
                    ? 'تم استبعادك من المنافسة وكُشفت أوراقك، يمكنك متابعة مجريات القضية.'
                    : 'استعد للضغط على زر الاعتراض إذا ذكر أي ورقة براءة تملكها في يدك.'}
                </p>
              </div>
            )}
          </>
        )}

        {/* PHASE 2: OBJECTION OPEN (THE BIG BUTTON!) */}
        {room.phase === 'OBJECTION_OPEN' && room.activeAccusation && (
          <div className="space-y-6">
            <div className="text-center space-y-1.5">
              <div className="text-xs text-rose-300 font-medium">
                اتهام مطروح من {room.activeAccusation.accuserName}
              </div>
              <h2 className="font-display text-xl sm:text-2xl font-extrabold text-[#F3EFE6]">
                هل يمتلك أحد أوراق براءة تبطل هذا الاتهام؟
              </h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <CardVisual card={room.activeAccusation.suspect} />
              <CardVisual card={room.activeAccusation.weapon} />
              <CardVisual card={room.activeAccusation.location} />
            </div>

            {room.activeAccusation.accuserId === room.myId ? (
              <div className="rounded-xl border border-white/10 bg-[#0B0F17] p-5 text-center space-y-1.5">
                <div className="font-display font-bold text-base text-amber-300">
                  طرحت اتهامك — بانتظار أول معترض...
                </div>
                <div className="text-xs text-slate-400">
                  عدد من ضغطوا تجاوز: {room.passedPlayerIds.length}
                </div>
              </div>
            ) : me?.eliminated ? (
              <div className="rounded-xl border border-white/10 bg-[#0B0F17] p-5 text-center text-sm text-slate-400">
                أوراقك مكشوفة بالفعل بسبب الاستبعاد — بانتظار رد بقية المحققين.
              </div>
            ) : alreadyPassed ? (
              <div className="rounded-xl border border-white/10 bg-[#0B0F17] p-5 text-center text-sm text-slate-300">
                ضغطت «ليس لدي دليل» — بانتظار بقية المحققين...
              </div>
            ) : (
              <div className="flex flex-col sm:flex-row items-stretch justify-center gap-3 pt-1">
                <button
                  type="button"
                  disabled={room.matchingCardsForMe.length === 0}
                  onClick={onPressObjection}
                  className={`flex-1 min-h-[68px] px-6 py-4 rounded-2xl font-display font-extrabold text-lg sm:text-xl flex items-center justify-center gap-3 transition-all cursor-pointer ${
                    room.matchingCardsForMe.length > 0
                      ? 'bg-rose-600 hover:bg-rose-500 active:scale-[0.98] text-white shadow-xl shadow-rose-950/60 ring-2 ring-rose-400/50'
                      : 'bg-slate-800/70 text-slate-500 border border-white/8 cursor-not-allowed'
                  }`}
                >
                  <Hand className="w-6 h-6" />
                  <span>
                    {room.matchingCardsForMe.length > 0
                      ? `اعترض! (لديك ${room.matchingCardsForMe.length} دليل)`
                      : 'اعترض! (لا تملك أي ورقة مطابقة)'}
                  </span>
                </button>

                <button
                  type="button"
                  disabled={room.matchingCardsForMe.length > 0}
                  onClick={onPassObjection}
                  className={`sm:w-52 min-h-[56px] px-5 py-3.5 rounded-2xl font-display font-bold text-sm border transition-colors ${
                    room.matchingCardsForMe.length === 0
                      ? 'border-amber-400/50 bg-amber-500/15 hover:bg-amber-500/25 text-amber-200 cursor-pointer'
                      : 'border-white/10 bg-[#0B0F17] text-slate-600 cursor-not-allowed'
                  }`}
                >
                  ليس لدي دليل · تجاوز
                </button>
              </div>
            )}
          </div>
        )}

        {/* PHASE 3: SELECTING CLUE */}
        {room.phase === 'SELECTING_CLUE' && room.activeAccusation && (
          <div className="space-y-5">
            {room.objectorId === room.myId ? (
              <>
                <div className="text-center space-y-1">
                  <div className="text-xs text-rose-300 font-medium">أنت أول من ضغط زر الاعتراض!</div>
                  <h2 className="font-display text-xl font-extrabold text-[#F3EFE6]">
                    اختر ورقة براءة واحدة لإظهارها سراً لـ {room.activeAccusation.accuserName}
                  </h2>
                  <p className="text-xs text-slate-400">
                    لن يرى هذه الورقة أي لاعب آخر سواك أنت وصاحب الدور.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 max-w-3xl mx-auto">
                  {room.matchingCardsForMe.map((card) => (
                    <CardVisual
                      key={card.id}
                      card={card}
                      onClick={() => onSubmitClue(card.id)}
                    />
                  ))}
                </div>
              </>
            ) : (
              <div className="py-8 text-center space-y-2">
                <div className="text-xs text-rose-300 font-medium">تم الاعتراض!</div>
                <h2 className="font-display text-2xl font-bold text-[#F3EFE6]">
                  اعترض {room.objectorName} أولاً!
                </h2>
                <p className="text-sm text-slate-400">
                  يختار الآن ورقة براءة واحدة ليريها سراً لـ {room.activeAccusation.accuserName}...
                </p>
              </div>
            )}
          </div>
        )}

        {/* PHASE 4: CLUE REVIEW (PRIVATE SHIELD FOR ACCUSER!) */}
        {room.phase === 'CLUE_REVIEW' && room.activeAccusation && (
          <div className="space-y-5">
            {room.activeAccusation.accuserId === room.myId && room.privateClue ? (
              <div className="max-w-lg mx-auto space-y-4 text-center">
                <div className="text-xs text-amber-300 font-medium">
                  دليل سري من {room.privateClue.fromPlayerName} (يظهر لك وحدك)
                </div>

                {!clueRevealed ? (
                  <button
                    type="button"
                    onClick={() => setClueRevealed(true)}
                    className="w-full rounded-2xl border border-amber-400/50 bg-[#0B0F17] hover:bg-amber-500/10 p-6 flex flex-col items-center gap-2 transition-colors cursor-pointer"
                  >
                    <Lock className="w-7 h-7 text-amber-400" />
                    <span className="font-display font-bold text-base text-[#F3EFE6]">
                      اضغط لكشف الورقة السرية
                    </span>
                    <span className="text-xs text-slate-400">
                      تأكد أن أصدقاءك لا ينظرون إلى شاشتك قبل الكشف
                    </span>
                  </button>
                ) : (
                  <div className="space-y-3">
                    <CardVisual card={room.privateClue.card} />
                    <button
                      type="button"
                      onClick={() => setClueRevealed(false)}
                      className="text-xs text-slate-400 hover:text-white underline cursor-pointer"
                    >
                      إخفاء الورقة مرة أخرى
                    </button>
                  </div>
                )}

                <button
                  type="button"
                  onClick={onAckTurn}
                  className="w-full py-3.5 px-6 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-display font-extrabold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>تمت المعاينة — انتقل للدور التالي</span>
                </button>
              </div>
            ) : (
              <div className="py-8 text-center space-y-2">
                <div className="text-xs text-emerald-300 font-medium">تم تقديم الدليل السري</div>
                <h2 className="font-display text-2xl font-bold text-[#F3EFE6]">
                  أرى {room.objectorName} ورقة براءة سراً لـ {room.activeAccusation.accuserName}
                </h2>
                <p className="text-sm text-slate-400">
                  بانتظار {room.activeAccusation.accuserName} للانتقال للدور التالي...
                </p>
              </div>
            )}
          </div>
        )}

        {/* PHASE 5: NO OBJECTION */}
        {room.phase === 'NO_OBJECTION' && room.activeAccusation && (
          <div className="py-6 text-center space-y-4">
            <div className="inline-flex items-center gap-2 text-amber-300 text-sm font-medium">
              <AlertTriangle className="w-5 h-5" />
              <span>نتيجة الاتهام</span>
            </div>
            <h2 className="font-display text-2xl font-extrabold text-[#F3EFE6]">
              لم يعترض أحد على اتهام {room.activeAccusation.accuserName}!
            </h2>
            <p className="text-sm text-slate-300">
              ({room.activeAccusation.suspect.name} · {room.activeAccusation.weapon.name} ·{' '}
              {room.activeAccusation.location.name})
            </p>
            {room.activeAccusation.accuserId === room.myId && (
              <button
                type="button"
                onClick={onAckTurn}
                className="px-6 py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-display font-extrabold text-sm transition-colors cursor-pointer"
              >
                متابعة للدور التالي
              </button>
            )}
          </div>
        )}
      </section>

      {/* LOWER WORKSPACE: Mobile Tab Switcher + Desktop Split */}
      <div className="lg:hidden grid grid-cols-3 gap-1 p-1 rounded-xl bg-[#131A26] border border-white/10">
        <button
          type="button"
          onClick={() => setMobileTab('hand')}
          className={`py-2.5 px-2 rounded-lg text-xs font-display font-bold transition-colors cursor-pointer ${
            mobileTab === 'hand' ? 'bg-amber-500 text-slate-950' : 'text-slate-300'
          }`}
        >
          أوراقي ({room.myHand.length})
        </button>
        <button
          type="button"
          onClick={() => setMobileTab('notebook')}
          className={`py-2.5 px-2 rounded-lg text-xs font-display font-bold transition-colors cursor-pointer ${
            mobileTab === 'notebook' ? 'bg-amber-500 text-slate-950' : 'text-slate-300'
          }`}
        >
          دفتر المحقق
        </button>
        <button
          type="button"
          onClick={() => setMobileTab('log')}
          className={`py-2.5 px-2 rounded-lg text-xs font-display font-bold transition-colors cursor-pointer ${
            mobileTab === 'log' ? 'bg-amber-500 text-slate-950' : 'text-slate-300'
          }`}
        >
          السجل ({room.caseLog.length})
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* My Secret Hand + Case Log */}
        <div className="lg:col-span-5 space-y-5">
          {/* My Hand */}
          <section
            className={`rounded-2xl border border-white/10 bg-[#131A26] p-4 sm:p-5 ${
              mobileTab !== 'hand' ? 'hidden lg:block' : ''
            }`}
          >
            <div className="flex items-center justify-between gap-3 pb-3 border-b border-white/10">
              <div>
                <h3 className="font-display font-bold text-base text-[#F3EFE6]">
                  أوراق البراءة في يدك
                </h3>
                <p className="text-xs text-slate-400">
                  1 شخصية · 1 أداة · 2 مكان (سرية عن الجميع)
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowHand((v) => !v)}
                className="px-3.5 py-2 rounded-xl border border-white/12 bg-white/5 hover:bg-white/10 text-xs font-medium text-slate-200 flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
              >
                {showHand ? <EyeOff className="w-4 h-4 text-amber-300" /> : <Eye className="w-4 h-4 text-amber-300" />}
                <span>{showHand ? 'إخفاء' : 'كشف أوراقي'}</span>
              </button>
            </div>

            {showHand ? (
              <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {room.myHand.map((card) => (
                  <CardVisual key={card.id} card={card} compact />
                ))}
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setShowHand(true)}
                className="mt-4 w-full rounded-xl border border-dashed border-white/15 bg-[#0B0F17] hover:bg-white/5 py-8 px-4 flex flex-col items-center gap-2 text-center transition-colors cursor-pointer"
              >
                <Lock className="w-6 h-6 text-slate-400" />
                <span className="font-display font-bold text-sm text-slate-200">
                  الأوراق مخفية لحمايتك من النظرات الجانبية
                </span>
                <span className="text-xs text-slate-400">اضغط هنا لعرض أوراقك الأربع</span>
              </button>
            )}
          </section>

          {/* Case Log */}
          <section
            className={`rounded-2xl border border-white/10 bg-[#131A26] p-4 sm:p-5 ${
              mobileTab !== 'log' ? 'hidden lg:block' : ''
            }`}
          >
            <div className="flex items-center gap-2 pb-3 border-b border-white/10">
              <History className="w-4 h-4 text-amber-400" />
              <h3 className="font-display font-bold text-base text-[#F3EFE6]">
                سجل التحقيقات
              </h3>
            </div>
            <div className="mt-3 space-y-2 max-h-[300px] overflow-y-auto pl-1">
              {room.caseLog.map((entry) => (
                <div
                  key={entry.id}
                  className="rounded-xl bg-[#0B0F17] border border-white/6 px-3.5 py-2.5 text-xs leading-relaxed"
                >
                  <span className="font-mono-num text-slate-500 ml-2">
                    [{entry.turnNumber}]
                  </span>
                  <span
                    className={
                      entry.type === 'no_objection'
                        ? 'text-amber-300 font-medium'
                        : entry.type === 'elimination'
                        ? 'text-rose-300 font-medium'
                        : entry.type === 'objection'
                        ? 'text-emerald-300'
                        : 'text-slate-300'
                    }
                  >
                    {entry.message}
                  </span>
                </div>
              ))}
            </div>
          </section>
        </div>

        {/* Interactive Detective Notebook */}
        <section
          className={`lg:col-span-7 rounded-2xl border border-white/10 bg-[#131A26] p-4 sm:p-5 ${
            mobileTab !== 'notebook' ? 'hidden lg:block' : ''
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-white/10">
            <div className="flex items-center gap-2">
              <BookOpenCheck className="w-5 h-5 text-amber-400" />
              <div>
                <h3 className="font-display font-bold text-base text-[#F3EFE6]">
                  دفتر المحقق السري
                </h3>
                <p className="text-xs text-slate-400">
                  اضغط على أي سطر لتغيير علامة الاستبعاد الخاصة بك
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setShowNotebook((v) => !v)}
              className="px-3.5 py-2 rounded-xl border border-white/12 bg-white/5 hover:bg-white/10 text-xs font-medium text-slate-200 flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
            >
              {showNotebook ? <EyeOff className="w-4 h-4 text-amber-300" /> : <Eye className="w-4 h-4 text-amber-300" />}
              <span>{showNotebook ? 'إخفاء الدفتر' : 'إظهار الدفتر'}</span>
            </button>
          </div>

          {!showNotebook ? (
            <button
              type="button"
              onClick={() => setShowNotebook(true)}
              className="mt-4 w-full rounded-xl border border-dashed border-white/15 bg-[#0B0F17] hover:bg-white/5 py-12 px-4 flex flex-col items-center gap-2 text-center transition-colors cursor-pointer"
            >
              <Lock className="w-6 h-6 text-slate-400" />
              <span className="font-display font-bold text-sm text-slate-200">
                دفتر الملاحظات مخفي
              </span>
              <span className="text-xs text-slate-400">اضغط هنا لعرض جدول الاستنتاجات</span>
            </button>
          ) : (
            <div className="mt-4 grid grid-cols-1 md:grid-cols-3 gap-4">
              {(['suspect', 'weapon', 'location'] as CardCategory[]).map((cat) => {
                const list: GameCard[] =
                  cat === 'suspect'
                    ? room.boardDeck.suspects
                    : cat === 'weapon'
                    ? room.boardDeck.weapons
                    : room.boardDeck.locations;

                return (
                  <div key={cat} className="space-y-2">
                    <div className="text-xs font-display font-bold text-slate-300 pb-1 border-b border-white/8">
                      {CATEGORY_LABELS[cat]} ({list.length})
                    </div>
                    <div className="space-y-1.5">
                      {list.map((card) => {
                        const inMyHand = myHandIds.has(card.id);
                        const eliminatedOwner = eliminatedRevealedMap.get(card.id);
                        const seenFrom = seenClues[card.id];
                        const autoInnocent =
                          inMyHand || Boolean(eliminatedOwner) || Boolean(seenFrom?.length);

                        const mark: ManualMark = autoInnocent
                          ? 'innocent'
                          : manualMarks[card.id] ?? 'none';
                        const badge = MARK_DISPLAY[mark];

                        const autoReason = inMyHand
                          ? 'في يدك'
                          : eliminatedOwner
                          ? `كُشفت (${eliminatedOwner})`
                          : seenFrom?.length
                          ? `عند ${seenFrom.join('، ')}`
                          : null;

                        return (
                          <button
                            key={card.id}
                            type="button"
                            disabled={autoInnocent}
                            onClick={() => toggleCardMark(card.id)}
                            className={`w-full text-right rounded-lg border px-3 py-2 flex items-center justify-between gap-2 transition-colors ${
                              autoInnocent
                                ? 'border-emerald-500/20 bg-emerald-950/15 cursor-default'
                                : 'border-white/8 bg-[#0B0F17] hover:border-white/20 cursor-pointer'
                            }`}
                          >
                            <div className="min-w-0">
                              <div
                                className={`text-xs font-medium truncate ${
                                  mark === 'innocent'
                                    ? 'line-through text-slate-400'
                                    : 'text-[#F3EFE6]'
                                }`}
                              >
                                {card.name}
                              </div>
                              {autoReason && (
                                <div className="text-[10px] text-emerald-300/90 truncate">
                                  {autoReason}
                                </div>
                              )}
                            </div>
                            <span
                              className={`shrink-0 text-[10px] px-2 py-0.5 rounded border ${badge.cls}`}
                            >
                              {badge.label}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* FINAL ACCUSATION CONFIRMATION MODAL */}
      {finalModalOpen && selectedSuspect && selectedWeapon && selectedLocation && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setFinalModalOpen(false)}
        >
          <div
            className="w-full max-w-lg rounded-2xl border border-rose-500/35 bg-[#131A26] p-6 space-y-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-rose-500/15 text-rose-300 flex items-center justify-center shrink-0">
                <ShieldAlert className="w-5 h-5" />
              </div>
              <div>
                <h2 className="font-display text-lg font-extrabold text-[#F3EFE6]">
                  تأكيد إعلان الحل النهائي
                </h2>
                <p className="text-xs text-slate-300 mt-1 leading-relaxed">
                  إذا تطابقت اختياراتك الثلاثة مع الظرف السري ستفوز فوراً! أما إذا أخطأت في أي
                  منها فسيتم <strong>استبعادك وكشف أوراقك الأربع أمام جميع اللاعبين</strong>.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <CardVisual card={selectedSuspect} compact />
              <CardVisual card={selectedWeapon} compact />
              <CardVisual card={selectedLocation} compact />
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setFinalModalOpen(false)}
                className="px-4 py-2.5 rounded-xl border border-white/10 text-sm text-slate-300 hover:text-white cursor-pointer"
              >
                تراجع
              </button>
              <button
                type="button"
                onClick={handleConfirmFinal}
                className="px-6 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-display font-extrabold text-sm flex items-center gap-2 transition-colors cursor-pointer"
              >
                <HelpCircle className="w-4 h-4" />
                <span>تأكيد الحل النهائي!</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
