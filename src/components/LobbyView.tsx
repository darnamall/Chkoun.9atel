import { useEffect, useState } from 'react';
import {
  Check,
  Copy,
  Edit3,
  Link2,
  Play,
  RotateCcw,
  ShieldAlert,
  UserMinus,
  Users,
} from 'lucide-react';
import {
  DEFAULT_LOCATIONS,
  DEFAULT_SUSPECTS,
  DEFAULT_WEAPONS,
  MIN_PLAYERS,
  getRequiredCardCounts,
} from '../shared/gameData';
import type { ClientRoomState, CustomDeckInput } from '../shared/gameData';

interface LobbyViewProps {
  room: ClientRoomState | null;
  connected: boolean;
  initialJoinCode: string;
  onCreateRoom: (playerName: string) => void;
  onJoinRoom: (code: string, playerName: string) => void;
  onLeaveRoom: () => void;
  onUpdateSettings: (
    turnSeconds: number,
    objectionSeconds: number,
    customDeck?: CustomDeckInput
  ) => void;
  onKickPlayer: (targetId: string) => void;
  onStartGame: () => void;
  onOpenRules: () => void;
}

export function LobbyView({
  room,
  connected,
  initialJoinCode,
  onCreateRoom,
  onJoinRoom,
  onLeaveRoom,
  onUpdateSettings,
  onKickPlayer,
  onStartGame,
  onOpenRules,
}: LobbyViewProps) {
  const [tab, setTab] = useState<'create' | 'join'>(initialJoinCode ? 'join' : 'create');
  const [playerName, setPlayerName] = useState(() => {
    try {
      return localStorage.getItem('detective_player_name') || '';
    } catch {
      return '';
    }
  });
  const [joinCode, setJoinCode] = useState(initialJoinCode);
  const [copiedType, setCopiedType] = useState<'code' | 'link' | null>(null);
  const [showCustomDeck, setShowCustomDeck] = useState(false);
  const [deckDraft, setDeckDraft] = useState<CustomDeckInput>({
    suspects: DEFAULT_SUSPECTS.map((s) => s.name),
    weapons: DEFAULT_WEAPONS.map((w) => w.name),
    locations: DEFAULT_LOCATIONS.map((l) => l.name),
  });
  const [imgFailed, setImgFailed] = useState(false);

  const isDevPreviewHost =
    typeof window !== 'undefined' && window.location.hostname.startsWith('ais-dev-');

  const normalizeCodeInput = (raw: string) => {
    const arabicDigits = '٠١٢٣٤٥٦٧٨٩';
    const persianDigits = '۰۱۲۳۴۵۶۷۸۹';
    return raw
      .replace(/[٠-٩]/g, (d) => String(arabicDigits.indexOf(d)))
      .replace(/[۰-۹]/g, (d) => String(persianDigits.indexOf(d)))
      .replace(/\s+/g, '')
      .toUpperCase();
  };

  useEffect(() => {
    if (room?.customDeck) {
      setDeckDraft(room.customDeck);
    }
  }, [room?.customDeck]);

  const handleSaveName = (val: string) => {
    setPlayerName(val);
    try {
      localStorage.setItem('detective_player_name', val);
    } catch {
      // ignore storage errors
    }
  };

  const handleEntrySubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = playerName.trim() || 'محقق';
    if (tab === 'create') {
      onCreateRoom(cleanName);
    } else {
      const normalized = normalizeCodeInput(joinCode);
      if (!normalized) return;
      onJoinRoom(normalized, cleanName);
    }
  };

  const copyText = async (text: string, type: 'code' | 'link') => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedType(type);
      setTimeout(() => setCopiedType(null), 1800);
    } catch {
      // clipboard fallback omitted
    }
  };

  // --- WAITING ROOM VIEW ---
  if (room) {
    const isHost = room.hostId === room.myId;
    const connectedPlayers = room.players.filter((p) => p.connected);
    const cardMath = getRequiredCardCounts(Math.max(connectedPlayers.length, MIN_PLAYERS));
    const canStart = isHost && connectedPlayers.length >= MIN_PLAYERS;

    return (
      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-6 sm:py-10 space-y-6">
        {isDevPreviewHost && (
          <div className="rounded-xl border border-amber-500/35 bg-amber-500/10 px-4 py-3 text-xs sm:text-sm text-amber-200 flex items-start gap-2.5">
            <ShieldAlert className="w-5 h-5 shrink-0 text-amber-400 mt-0.5" />
            <span>
              أنت الآن على رابط المعاينة الخاص بالتطوير. للّعب مع أصدقائك من جوالات أخرى، افتحوا
              جميعاً <strong>رابط المشاركة العام (Shared App)</strong> نفسه عند إنشاء الغرفة
              والانضمام إليها.
            </span>
          </div>
        )}
        {/* Room Header Banner */}
        <div className="rounded-2xl border border-white/10 bg-[#131A26] p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-5">
          <div>
            <div className="text-xs text-slate-400 flex items-center gap-2">
              <span>غرفة التحقيق</span>
              <span aria-hidden="true">·</span>
              <span>{connectedPlayers.length} لاعبين متصلين</span>
            </div>
            <div className="mt-1.5 flex items-center gap-3 flex-wrap">
              <span className="font-mono-num text-3xl sm:text-4xl font-bold tracking-widest text-amber-400">
                {room.code}
              </span>
              <button
                type="button"
                onClick={() => copyText(room.code, 'code')}
                className="px-3 py-2 rounded-lg border border-white/10 bg-white/5 hover:bg-white/10 text-xs font-medium text-slate-200 flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
              >
                {copiedType === 'code' ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
                <span>{copiedType === 'code' ? 'تم النسخ' : 'نسخ الكود'}</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  copyText(`${window.location.origin}/?room=${room.code}`, 'link')
                }
                className="px-3 py-2 rounded-lg border border-white/10 bg-white/5 hover:bg-white/10 text-xs font-medium text-slate-200 flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
              >
                {copiedType === 'link' ? <Check className="w-4 h-4 text-emerald-400" /> : <Link2 className="w-4 h-4" />}
                <span>{copiedType === 'link' ? 'تم نسخ الرابط' : 'نسخ رابط الدعوة'}</span>
              </button>
            </div>
          </div>

          <div className="flex items-center gap-3 self-start md:self-center">
            <button
              type="button"
              onClick={onOpenRules}
              className="px-4 py-2.5 rounded-xl border border-white/10 text-sm text-slate-300 hover:text-white hover:bg-white/5 transition-colors cursor-pointer whitespace-nowrap"
            >
              قوانين اللعب
            </button>
            <button
              type="button"
              onClick={onLeaveRoom}
              className="px-4 py-2.5 rounded-xl border border-rose-500/30 text-sm text-rose-300 hover:bg-rose-500/10 transition-colors cursor-pointer whitespace-nowrap"
            >
              مغادرة
            </button>
          </div>
        </div>

        {/* Exact Card Distribution Formula Summary */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="rounded-xl border border-white/10 bg-[#131A26] p-4">
            <div className="text-xs text-slate-400">المشتبه بهم</div>
            <div className="font-mono-num text-2xl font-bold text-rose-300 mt-1">
              {cardMath.suspects}
            </div>
            <div className="text-xs text-slate-500 mt-0.5">ورقة لكل لاعب + 1 سري</div>
          </div>
          <div className="rounded-xl border border-white/10 bg-[#131A26] p-4">
            <div className="text-xs text-slate-400">أدوات الجريمة</div>
            <div className="font-mono-num text-2xl font-bold text-amber-300 mt-1">
              {cardMath.weapons}
            </div>
            <div className="text-xs text-slate-500 mt-0.5">ورقة لكل لاعب + 1 سري</div>
          </div>
          <div className="rounded-xl border border-white/10 bg-[#131A26] p-4">
            <div className="text-xs text-slate-400">أماكن الجريمة</div>
            <div className="font-mono-num text-2xl font-bold text-emerald-300 mt-1">
              {cardMath.locations}
            </div>
            <div className="text-xs text-slate-500 mt-0.5">ورقتان لكل لاعب + 1 سري</div>
          </div>
          <div className="rounded-xl border border-white/10 bg-[#131A26] p-4">
            <div className="text-xs text-slate-400">إجمالي الأوراق</div>
            <div className="font-mono-num text-2xl font-bold text-[#F3EFE6] mt-1">
              {cardMath.total}
            </div>
            <div className="text-xs text-slate-500 mt-0.5">4 أوراق بيد كل لاعب</div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Players Roster */}
          <div className="lg:col-span-7 rounded-2xl border border-white/10 bg-[#131A26] p-5 sm:p-6">
            <div className="flex items-center justify-between gap-4 pb-4 border-b border-white/10">
              <div className="flex items-center gap-2">
                <Users className="w-5 h-5 text-amber-400" />
                <h2 className="font-display text-lg font-bold text-[#F3EFE6]">
                  المحققون في الغرفة
                </h2>
              </div>
              <span className="font-mono-num text-xs text-slate-400">
                الحد الأدنى {MIN_PLAYERS} لاعبين
              </span>
            </div>

            <div className="mt-4 space-y-2.5">
              {room.players.map((p, index) => (
                <div
                  key={p.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-white/8 bg-[#192130] px-4 py-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="font-mono-num w-7 h-7 rounded-lg bg-white/5 text-slate-300 text-xs font-bold flex items-center justify-center shrink-0">
                      {index + 1}
                    </span>
                    <div className="min-w-0">
                      <div className="font-display font-bold text-sm text-[#F3EFE6] truncate">
                        {p.name}
                        {p.id === room.myId && (
                          <span className="text-xs font-normal text-amber-300 mr-2">(أنت)</span>
                        )}
                      </div>
                      <div className="text-xs text-slate-400 flex items-center gap-1.5">
                        <span>{p.id === room.hostId ? 'المضيف' : 'محقق'}</span>
                        <span aria-hidden="true">·</span>
                        <span className={p.connected ? 'text-emerald-400' : 'text-rose-400'}>
                          {p.connected ? 'متصل' : 'غير متصل'}
                        </span>
                      </div>
                    </div>
                  </div>

                  {isHost && p.id !== room.myId && (
                    <button
                      type="button"
                      onClick={() => onKickPlayer(p.id)}
                      className="p-2 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 transition-colors cursor-pointer"
                      title="إزالة اللاعب"
                      aria-label={`إزالة ${p.name}`}
                    >
                      <UserMinus className="w-4 h-4" />
                    </button>
                  )}
                </div>
              ))}
            </div>

            {connectedPlayers.length < MIN_PLAYERS && (
              <div className="mt-4 rounded-xl bg-amber-500/10 border border-amber-500/25 px-4 py-3 text-sm text-amber-200 flex items-center gap-2.5">
                <ShieldAlert className="w-5 h-5 shrink-0 text-amber-400" />
                <span>
                  أرسل كود الغرفة لأصدقائك — تحتاجون على الأقل إلى{' '}
                  <strong className="font-mono-num">{MIN_PLAYERS - connectedPlayers.length}</strong>{' '}
                  {MIN_PLAYERS - connectedPlayers.length === 1 ? 'لاعب إضافي' : 'لاعبين إضافيين'} للبدء.
                </span>
              </div>
            )}
          </div>

          {/* Room Settings & Start */}
          <div className="lg:col-span-5 space-y-5">
            <div className="rounded-2xl border border-white/10 bg-[#131A26] p-5 sm:p-6 space-y-5">
              <h2 className="font-display text-lg font-bold text-[#F3EFE6] pb-3 border-b border-white/10">
                إعدادات الجولة
              </h2>

              {/* Turn Timer */}
              <div>
                <div className="text-sm font-medium text-slate-300 mb-2">مؤقت دور الاتهام</div>
                <div className="grid grid-cols-5 gap-1.5 p-1 bg-[#0B0F17] rounded-xl">
                  {[
                    { value: 0, label: 'مفتوح' },
                    { value: 30, label: '30ث' },
                    { value: 45, label: '45ث' },
                    { value: 60, label: '60ث' },
                    { value: 90, label: '90ث' },
                  ].map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      disabled={!isHost}
                      onClick={() =>
                        onUpdateSettings(opt.value, room.settings.objectionSeconds)
                      }
                      className={`py-2 px-1 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                        room.settings.turnSeconds === opt.value
                          ? 'bg-amber-500 text-slate-950 font-bold'
                          : 'text-slate-400 hover:text-white'
                      } ${!isHost ? 'cursor-default opacity-80' : 'cursor-pointer'}`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Objection Timer */}
              <div>
                <div className="text-sm font-medium text-slate-300 mb-2">مهلة زر الاعتراض</div>
                <div className="grid grid-cols-3 gap-1.5 p-1 bg-[#0B0F17] rounded-xl">
                  {[15, 20, 30].map((sec) => (
                    <button
                      key={sec}
                      type="button"
                      disabled={!isHost}
                      onClick={() =>
                        onUpdateSettings(room.settings.turnSeconds, sec)
                      }
                      className={`py-2 px-2 rounded-lg text-xs font-medium font-mono-num transition-colors whitespace-nowrap ${
                        room.settings.objectionSeconds === sec
                          ? 'bg-amber-500 text-slate-950 font-bold'
                          : 'text-slate-400 hover:text-white'
                      } ${!isHost ? 'cursor-default opacity-80' : 'cursor-pointer'}`}
                    >
                      {sec} ثانية
                    </button>
                  ))}
                </div>
              </div>

              {/* Optional Custom Cards Trigger */}
              {isHost && (
                <div>
                  <button
                    type="button"
                    onClick={() => setShowCustomDeck((v) => !v)}
                    className="w-full py-2.5 px-4 rounded-xl border border-white/10 bg-white/5 hover:bg-white/10 text-xs font-medium text-slate-200 flex items-center justify-center gap-2 transition-colors cursor-pointer"
                  >
                    <Edit3 className="w-4 h-4 text-amber-400" />
                    <span>
                      {showCustomDeck ? 'إخفاء تخصيص الأسماء' : 'تخصيص أسماء المشتبهين والأدوات والأماكن'}
                    </span>
                  </button>
                </div>
              )}

              {/* Start CTA */}
              {isHost ? (
                <button
                  type="button"
                  disabled={!canStart}
                  onClick={onStartGame}
                  className="w-full py-3.5 px-6 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:bg-slate-700 disabled:text-slate-400 text-slate-950 font-display font-extrabold text-base flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:cursor-not-allowed"
                >
                  <Play className="w-5 h-5 fill-current" />
                  <span>بدء التحقيق الآن</span>
                </button>
              ) : (
                <div className="rounded-xl bg-white/5 border border-white/10 p-4 text-center text-sm text-slate-300">
                  بانتظار المضيف لبدء القضية وتوزيع الأوراق...
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Expandable Custom Deck Editor (Host only) */}
        {isHost && showCustomDeck && (
          <div className="rounded-2xl border border-white/10 bg-[#131A26] p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-white/10">
              <div>
                <h3 className="font-display font-bold text-base text-[#F3EFE6]">
                  تخصيص أوراق اللعبة (اختياري)
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  عدّل الأسماء لتناسب جلستكم (كل سطر يمثل بطاقة). يتم أخذ العدد المطلوب تلقائياً حسب عدد اللاعبين.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  const resetDeck: CustomDeckInput = {
                    suspects: DEFAULT_SUSPECTS.map((s) => s.name),
                    weapons: DEFAULT_WEAPONS.map((w) => w.name),
                    locations: DEFAULT_LOCATIONS.map((l) => l.name),
                  };
                  setDeckDraft(resetDeck);
                  onUpdateSettings(
                    room.settings.turnSeconds,
                    room.settings.objectionSeconds,
                    resetDeck
                  );
                }}
                className="px-3 py-1.5 rounded-lg border border-white/10 text-xs text-slate-300 hover:text-white flex items-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>استعادة الافتراضي</span>
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-medium text-rose-300 mb-1.5">
                  المشتبه بهم ({deckDraft.suspects.length})
                </label>
                <textarea
                  rows={6}
                  value={deckDraft.suspects.join('\n')}
                  onChange={(e) =>
                    setDeckDraft((d) => ({
                      ...d,
                      suspects: e.target.value.split('\n').map((x) => x.trim()).filter(Boolean),
                    }))
                  }
                  className="w-full rounded-xl border border-white/10 bg-[#0B0F17] p-3 text-sm text-[#F3EFE6] focus:outline-none focus:border-amber-400"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-amber-300 mb-1.5">
                  أدوات الجريمة ({deckDraft.weapons.length})
                </label>
                <textarea
                  rows={6}
                  value={deckDraft.weapons.join('\n')}
                  onChange={(e) =>
                    setDeckDraft((d) => ({
                      ...d,
                      weapons: e.target.value.split('\n').map((x) => x.trim()).filter(Boolean),
                    }))
                  }
                  className="w-full rounded-xl border border-white/10 bg-[#0B0F17] p-3 text-sm text-[#F3EFE6] focus:outline-none focus:border-amber-400"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-emerald-300 mb-1.5">
                  الأماكن ({deckDraft.locations.length})
                </label>
                <textarea
                  rows={6}
                  value={deckDraft.locations.join('\n')}
                  onChange={(e) =>
                    setDeckDraft((d) => ({
                      ...d,
                      locations: e.target.value.split('\n').map((x) => x.trim()).filter(Boolean),
                    }))
                  }
                  className="w-full rounded-xl border border-white/10 bg-[#0B0F17] p-3 text-sm text-[#F3EFE6] focus:outline-none focus:border-amber-400"
                />
              </div>
            </div>

            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => {
                  onUpdateSettings(
                    room.settings.turnSeconds,
                    room.settings.objectionSeconds,
                    deckDraft
                  );
                  setShowCustomDeck(false);
                }}
                className="px-5 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 text-sm font-display font-bold text-[#F3EFE6] transition-colors cursor-pointer"
              >
                حفظ الأسماء للغرفة
              </button>
            </div>
          </div>
        )}
      </div>
    );
  }

  // --- HOME / CREATE OR JOIN VIEW ---
  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 sm:py-12">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
        {/* Right Column (RTL Start): Title & Entry Form */}
        <div className="lg:col-span-6 flex flex-col justify-between rounded-2xl border border-white/10 bg-[#131A26] p-6 sm:p-8">
          <div>
            <div className="text-xs text-amber-300 font-medium flex items-center gap-2">
              <span>لعبة تحقيق جماعية أونلاين</span>
              <span aria-hidden="true">·</span>
              <span>3 إلى 11 لاعباً</span>
            </div>
            <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-[#F3EFE6] mt-3 leading-tight [text-wrap:balance]">
              اكتشف القاتل والأداة والمكان قبل أصدقائك
            </h1>
            <p className="mt-3 text-sm sm:text-base text-slate-300 leading-relaxed">
              تتوزع أوراق البراءة سراً على الجميع (شخصية، أداة، ومكانين لكل لاعب)، وتبقى 3 أوراق
              في الظرف السري. اطرح اتهامك، راقب زر الاعتراض الفوري، واستبعد الشبهات حتى تحسم القضية!
            </p>
          </div>

          <form onSubmit={handleEntrySubmit} className="mt-8 space-y-5">
            {/* Segmented Control */}
            <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#0B0F17] border border-white/8">
              <button
                type="button"
                onClick={() => setTab('create')}
                className={`py-2.5 px-4 rounded-lg text-sm font-display font-bold transition-colors cursor-pointer whitespace-nowrap ${
                  tab === 'create'
                    ? 'bg-amber-500 text-slate-950'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                إنشاء غرفة جديدة
              </button>
              <button
                type="button"
                onClick={() => setTab('join')}
                className={`py-2.5 px-4 rounded-lg text-sm font-display font-bold transition-colors cursor-pointer whitespace-nowrap ${
                  tab === 'join'
                    ? 'bg-amber-500 text-slate-950'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                الانضمام بكود غرفة
              </button>
            </div>

            <div>
              <label htmlFor="player-name" className="block text-sm font-medium text-slate-300 mb-1.5">
                اسمك في التحقيق
              </label>
              <input
                id="player-name"
                type="text"
                maxLength={24}
                required
                placeholder="مثال: أبو فهد"
                value={playerName}
                onChange={(e) => handleSaveName(e.target.value)}
                className="w-full rounded-xl border border-white/12 bg-[#0B0F17] px-4 py-3 text-base text-[#F3EFE6] placeholder:text-slate-500 focus:outline-none focus:border-amber-400"
              />
            </div>

            {tab === 'join' && (
              <div>
                <label htmlFor="room-code" className="block text-sm font-medium text-slate-300 mb-1.5">
                  كود الغرفة
                </label>
                <input
                  id="room-code"
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  required
                  placeholder="مثال: 4829"
                  value={joinCode}
                  onChange={(e) => setJoinCode(normalizeCodeInput(e.target.value))}
                  dir="ltr"
                  className="w-full rounded-xl border border-white/12 bg-[#0B0F17] px-4 py-3 text-center font-mono-num text-xl font-bold tracking-widest text-amber-300 placeholder:text-slate-600 focus:outline-none focus:border-amber-400 uppercase"
                />
              </div>
            )}

            <button
              type="submit"
              disabled={!connected}
              className="w-full py-3.5 px-6 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:bg-slate-700 disabled:text-slate-400 text-slate-950 font-display font-extrabold text-base transition-colors cursor-pointer disabled:cursor-not-allowed"
            >
              {!connected
                ? 'جاري الاتصال بالسيرفر...'
                : tab === 'create'
                ? 'فتح غرفة تحقيق'
                : 'دخول الغرفة'}
            </button>
          </form>
        </div>

        {/* Left Column (RTL End): Atmospheric Case Dossier Visual */}
        <div className="lg:col-span-6 relative rounded-2xl border border-white/10 bg-[#131A26] overflow-hidden min-h-[320px] flex flex-col justify-end">
          {!imgFailed ? (
            <img
              src="/src/assets/images/case_dossier_hero_1796900511953.jpg"
              alt="ملف القضية السري وأدلة التحقيق على طاولة خشبية"
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className="absolute inset-0 w-full h-full object-cover"
            />
          ) : (
            <div className="absolute inset-0 bg-gradient-to-br from-[#231915] via-[#131A26] to-[#0B0F17]" />
          )}

          <div className="absolute inset-0 bg-gradient-to-t from-[#0B0F17] via-[#0B0F17]/65 to-transparent" />

          <div className="relative z-10 p-6 sm:p-8 space-y-3">
            <div className="text-xs font-medium text-amber-300">
              ملف القضية السري · 3 أوراق مفقودة
            </div>
            <h2 className="font-display text-2xl font-bold text-[#F3EFE6]">
              طاولة التحقيق الذكية لجلستكم
            </h2>
            <p className="text-sm text-slate-300 leading-relaxed">
              تحدّثوا وجهاً لوجه بينما يتولى التطبيق توزيع الأوراق بعدالة، استقبال ضغطة الاعتراض
              الأولى، إظهار ورقة البراءة لصاحب الدور وحده، وحفظ دفتر الملاحظات بعيداً عن أعين البقية.
            </p>
            <div className="pt-2 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-slate-300">
              <span>توزيع تلقائي 4 أوراق لكل لاعب</span>
              <span aria-hidden="true">·</span>
              <span>زر اعتراض فوري لأول ضاغط</span>
              <span aria-hidden="true">·</span>
              <span>إخفاء الشاشة عن النظرات</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
