import { useState } from 'react';
import { Award, RotateCcw, Skull } from 'lucide-react';
import type { ClientRoomState } from '../shared/gameData';
import { CardVisual } from './CardVisual';

interface GameOverViewProps {
  room: ClientRoomState;
  onPlayAgain: () => void;
  onLeaveRoom: () => void;
}

export function GameOverView({ room, onPlayAgain, onLeaveRoom }: GameOverViewProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const gameOver = room.gameOver;
  if (!gameOver) return null;

  const isHost = room.hostId === room.myId;
  const hasWinner = Boolean(gameOver.winnerId);

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-6 sm:py-10 space-y-6">
      {/* Secret Envelope Reveal Hero */}
      <div className="rounded-2xl border border-white/12 bg-[#131A26] overflow-hidden">
        <div className="grid grid-cols-1 md:grid-cols-12 items-stretch">
          <div className="md:col-span-4 relative min-h-[200px] bg-[#0B0F17]">
            {!imgFailed ? (
              <img
                src="/src/assets/images/secret_envelope_seal_1796900510116.jpg"
                alt="الظرف السري المختوم بالشمع"
                referrerPolicy="no-referrer"
                onError={() => setImgFailed(true)}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full bg-gradient-to-br from-rose-950/60 via-[#131A26] to-[#0B0F17]" />
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-[#131A26] via-transparent to-transparent md:bg-gradient-to-l" />
          </div>

          <div className="md:col-span-8 p-6 sm:p-8 flex flex-col justify-center space-y-4">
            <div className="flex items-center gap-2 text-sm font-medium">
              {hasWinner ? (
                <Award className="w-5 h-5 text-amber-400" />
              ) : (
                <Skull className="w-5 h-5 text-rose-400" />
              )}
              <span className={hasWinner ? 'text-amber-300' : 'text-rose-300'}>
                {hasWinner ? 'انتهت القضية · تم كشف الجريمة' : 'انتهت القضية · أخطأ جميع المحققين'}
              </span>
            </div>

            <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#F3EFE6]">
              {hasWinner
                ? `فاز المحقق ${gameOver.winnerName}!`
                : 'هرب القاتل هذه المرة!'}
            </h1>
            <p className="text-sm text-slate-300">{gameOver.reason}</p>

            {/* The 3 Secret Envelope Cards */}
            <div className="pt-2">
              <div className="text-xs text-slate-400 mb-2.5">محتوى الظرف السري الحقيقي</div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <CardVisual card={gameOver.secretEnvelope.suspect} />
                <CardVisual card={gameOver.secretEnvelope.weapon} />
                <CardVisual card={gameOver.secretEnvelope.location} />
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* All Players' Revealed Hands */}
      <div className="rounded-2xl border border-white/10 bg-[#131A26] p-5 sm:p-6">
        <h2 className="font-display text-lg font-bold text-[#F3EFE6] pb-3 border-b border-white/10">
          أوراق جميع اللاعبين في هذه الجولة
        </h2>
        <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-4">
          {room.players.map((p) => (
            <div
              key={p.id}
              className="rounded-xl border border-white/8 bg-[#0B0F17] p-4 space-y-3"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-display font-bold text-sm text-[#F3EFE6]">
                  {p.name}
                  {p.id === room.myId && (
                    <span className="text-xs font-normal text-amber-300 mr-1.5">(أنت)</span>
                  )}
                </span>
                <span className="text-xs text-slate-400">
                  {p.id === gameOver.winnerId
                    ? 'الفائز'
                    : p.eliminated
                    ? 'استُبعد'
                    : 'محقق'}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                {p.revealedCards.map((card) => (
                  <CardVisual key={card.id} card={card} compact />
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Actions */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <button
          type="button"
          onClick={onLeaveRoom}
          className="px-5 py-3 rounded-xl border border-white/10 text-sm text-slate-300 hover:text-white hover:bg-white/5 transition-colors cursor-pointer"
        >
          مغادرة الغرفة
        </button>

        {isHost ? (
          <button
            type="button"
            onClick={onPlayAgain}
            className="px-7 py-3.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-display font-extrabold text-sm flex items-center gap-2 transition-colors cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            <span>جولة جديدة في نفس الغرفة</span>
          </button>
        ) : (
          <div className="text-sm text-slate-400">
            بانتظار المضيف لفتح جولة جديدة...
          </div>
        )}
      </div>
    </div>
  );
}
