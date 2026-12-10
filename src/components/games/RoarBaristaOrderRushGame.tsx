import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Coffee, Flame, Gift, Play, RotateCcw, Sparkles, Timer, Trophy, Volume2, VolumeX, Zap } from 'lucide-react';
import type { GameConfigRecord, GameRewardRecord } from '../../lib/gamesCatalog';
import { FireworksOverlay } from './FireworksOverlay';

interface GameProps {
  lang: string;
  config?: GameConfigRecord;
  rewards: GameRewardRecord[];
  remainingFreeToday: number;
  isSignedIn: boolean;
  userPoints: number;
  savedProgress?: { current_level: number; max_level: number; best_score: number; state_json?: any };
  onSaveProgress?: (payload: { currentLevel: number; maxLevel: number; bestScore: number; incrementPlay?: boolean }) => void;
  onPlayReal: (useExtraPoints: boolean, score: number) => Promise<any>;
  onRequireLogin: () => void;
  onDemoResult: (reward: GameRewardRecord) => void;
}

type Phase = 'TITLE_MENU' | 'PLAYING' | 'GAME_OVER';

interface MenuDrink {
  id: number;
  keyHint: string;
  code: string;
  nameVi: string;
  nameEn: string;
  accent: string;
}

const MENU_DRINKS: MenuDrink[] = [
  { id: 0, keyHint: '1', code: 'PHIN', nameVi: 'Phin Sữa Đá', nameEn: 'Phin Milk Coffee', accent: 'border-[#C6A667] bg-[#3B2314]/85' },
  { id: 1, keyHint: '2', code: 'SALT', nameVi: 'Cà Phê Muối Huế', nameEn: 'Hue Salted Coffee', accent: 'border-amber-400 bg-[#5C2D0C]/85' },
  { id: 2, keyHint: '3', code: 'ESPR', nameVi: 'Espresso 9-Bar', nameEn: '9-Bar Espresso', accent: 'border-stone-400 bg-[#231F1D]/90' },
  { id: 3, keyHint: '4', code: 'COLD', nameVi: 'Cold Brew Cam Sả', nameEn: 'Citrus Cold Brew', accent: 'border-teal-400 bg-[#0D3B38]/85' },
  { id: 4, keyHint: '5', code: 'BACX', nameVi: 'Bạc Xỉu Kem Béo', nameEn: 'Creamy Bac Xiu', accent: 'border-orange-300 bg-[#4A321F]/85' },
  { id: 5, keyHint: '6', code: 'MTCH', nameVi: 'Matcha Kem Muối', nameEn: 'Salted Matcha Latte', accent: 'border-emerald-400 bg-[#0B3A26]/85' },
];

interface OrderTicket {
  id: number;
  drinkId: number;
  customerVi: string;
  customerEn: string;
  noteVi: string;
  noteEn: string;
  rushBonus: boolean;
}

const CUSTOMERS = [
  { vi: 'Anh Minh · Bàn 2', en: 'Minh · Table 2' },
  { vi: 'Chị Lan · Mang đi', en: 'Lan · Takeaway' },
  { vi: 'Bạn Huy · Quầy Bar', en: 'Huy · Bar Counter' },
  { vi: 'Cô Thảo · Hàng Xóm', en: 'Thao · Neighbor' },
  { vi: 'Team Văn Phòng · 3 ly', en: 'Office Desk · Quick' },
  { vi: 'Khách VIP · ROAR Gold', en: 'VIP · ROAR Gold' },
];

const NOTES = [
  { vi: 'Ít ngọt · Đá riêng', en: 'Less sweet · Ice side' },
  { vi: 'Đậm gu Tây Nguyên', en: 'Extra bold roast' },
  { vi: 'Giao nóng nội khu', en: 'Hot local order' },
  { vi: 'Chuẩn vị ROAR', en: 'ROAR signature' },
];

function createTicket(seqId: number): OrderTicket {
  const cust = CUSTOMERS[Math.floor(Math.random() * CUSTOMERS.length)];
  const note = NOTES[Math.floor(Math.random() * NOTES.length)];
  return {
    id: seqId,
    drinkId: Math.floor(Math.random() * MENU_DRINKS.length),
    customerVi: cust.vi,
    customerEn: cust.en,
    noteVi: note.vi,
    noteEn: note.en,
    rushBonus: Math.random() < 0.24,
  };
}

function playBeep(freq: number, dur = 0.08, type: OscillatorType = 'triangle', muted = false) {
  if (muted || typeof window === 'undefined') return;
  try {
    const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + dur);
    window.setTimeout(() => ctx.close().catch(() => {}), (dur + 0.05) * 1000);
  } catch {}
}

const MATCH_SECONDS = 45;

export const RoarBaristaOrderRushGame: React.FC<GameProps> = ({
  lang,
  config,
  rewards,
  remainingFreeToday,
  isSignedIn,
  userPoints,
  savedProgress,
  onSaveProgress,
  onPlayReal,
  onRequireLogin,
  onDemoResult,
}) => {
  const vi = lang === 'vi';
  const [phase, setPhase] = useState<Phase>('TITLE_MENU');
  const [mode, setMode] = useState<'demo' | 'real'>('demo');
  const [muted, setMuted] = useState(false);

  const [timeLeft, setTimeLeft] = useState(MATCH_SECONDS);
  const [queue, setQueue] = useState<OrderTicket[]>([]);
  const [score, setScore] = useState(0);
  const [combo, setCombo] = useState(0);
  const [maxCombo, setMaxCombo] = useState(0);
  const [served, setServed] = useState(0);
  const [mistakes, setMistakes] = useState(0);
  const [feedback, setFeedback] = useState<{ text: string; ok: boolean } | null>(null);
  const [claiming, setClaiming] = useState(false);
  const [rewardClaimed, setRewardClaimed] = useState(false);
  const [showFireworks, setShowFireworks] = useState(false);

  const nextTicketIdRef = useRef(1);
  const scoreRef = useRef(0);
  const servedRef = useRef(0);

  const minWin = config?.min_score_to_win ?? 450;
  const extraCost = config?.extra_play_cost_points ?? 15;
  const bestScore = Math.max(savedProgress?.best_score ?? 0, score);

  const finishMatch = useCallback(() => {
    setPhase('GAME_OVER');
    const finalScore = scoreRef.current;
    if (finalScore >= minWin) {
      setShowFireworks(true);
      playBeep(659, 0.14, 'triangle', muted);
      window.setTimeout(() => playBeep(880, 0.22, 'triangle', muted), 130);
    } else {
      playBeep(220, 0.2, 'sawtooth', muted);
    }
    onSaveProgress?.({
      currentLevel: Math.max(1, Math.floor(servedRef.current / 8)),
      maxLevel: Math.max(savedProgress?.max_level ?? 1, Math.floor(servedRef.current / 8) + 1),
      bestScore: Math.max(savedProgress?.best_score ?? 0, finalScore),
      incrementPlay: true,
    });
  }, [minWin, muted, onSaveProgress, savedProgress]);

  useEffect(() => {
    if (phase !== 'PLAYING') return;
    const id = window.setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(id);
          window.setTimeout(finishMatch, 0);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [phase, finishMatch]);

  const startGame = (playMode: 'demo' | 'real') => {
    if (playMode === 'real' && !isSignedIn) {
      onRequireLogin();
      return;
    }
    nextTicketIdRef.current = 1;
    const initialQueue = [
      createTicket(nextTicketIdRef.current++),
      createTicket(nextTicketIdRef.current++),
      createTicket(nextTicketIdRef.current++),
    ];
    scoreRef.current = 0;
    servedRef.current = 0;
    setMode(playMode);
    setQueue(initialQueue);
    setTimeLeft(MATCH_SECONDS);
    setScore(0);
    setCombo(0);
    setMaxCombo(0);
    setServed(0);
    setMistakes(0);
    setFeedback(null);
    setRewardClaimed(false);
    setShowFireworks(false);
    setPhase('PLAYING');
    playBeep(523, 0.08, 'triangle', muted);
  };

  const handleServeDrink = useCallback(
    (drinkId: number) => {
      if (phase !== 'PLAYING' || queue.length === 0) return;
      const active = queue[0];
      if (active.drinkId === drinkId) {
        const nextCombo = combo + 1;
        const mult = nextCombo >= 12 ? 4 : nextCombo >= 7 ? 3 : nextCombo >= 3 ? 2 : 1;
        const basePts = active.rushBonus ? 35 : 20;
        const earned = basePts * mult;
        scoreRef.current += earned;
        servedRef.current += 1;

        setScore(scoreRef.current);
        setServed(servedRef.current);
        setCombo(nextCombo);
        setMaxCombo((m) => Math.max(m, nextCombo));

        let timeMsg = '';
        if (nextCombo % 6 === 0) {
          setTimeLeft((t) => Math.min(MATCH_SECONDS, t + 2));
          timeMsg = ' · +2s!';
        }

        setFeedback({
          text: `+${earned}đ${mult > 1 ? ` (x${mult})` : ''}${timeMsg}`,
          ok: true,
        });
        playBeep(520 + Math.min(nextCombo, 12) * 32, 0.07, 'triangle', muted);
        setQueue((prev) => [...prev.slice(1), createTicket(nextTicketIdRef.current++)]);
      } else {
        setCombo(0);
        setMistakes((m) => m + 1);
        scoreRef.current = Math.max(0, scoreRef.current - 15);
        setScore(scoreRef.current);
        setFeedback({
          text: vi ? 'Nhầm món! -15đ & mất combo' : 'Wrong drink! -15 pts & combo reset',
          ok: false,
        });
        playBeep(175, 0.14, 'sawtooth', muted);
      }
    },
    [phase, queue, combo, muted, vi]
  );

  // Keyboard 1-6 shortcuts
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (phase !== 'PLAYING') return;
      const idx = Number(e.key) - 1;
      if (idx >= 0 && idx < MENU_DRINKS.length) {
        handleServeDrink(idx);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [phase, handleServeDrink]);

  const handleClaimReward = async () => {
    if (claiming || rewardClaimed) return;
    if (mode === 'demo') {
      const sample = rewards[Math.floor(Math.random() * Math.max(1, rewards.length))];
      if (sample) onDemoResult(sample);
      setRewardClaimed(true);
      return;
    }
    setClaiming(true);
    try {
      await onPlayReal(remainingFreeToday <= 0, score);
      setRewardClaimed(true);
    } finally {
      setClaiming(false);
    }
  };

  const activeTicket = queue[0];
  const nextTicket = queue[1];
  const activeDrink = activeTicket ? MENU_DRINKS[activeTicket.drinkId] : null;
  const accuracy = served + mistakes > 0 ? Math.round((served / (served + mistakes)) * 100) : 100;
  const multiplier = combo >= 12 ? 4 : combo >= 7 ? 3 : combo >= 3 ? 2 : 1;

  return (
    <div className="relative rounded-2xl overflow-hidden bg-gradient-to-b from-[#1A130D] via-[#261B13] to-[#120D09] border border-[#C6A667]/35 text-[#F8F5EF] p-4 sm:p-6 min-h-[530px] flex flex-col justify-between gap-4">
      <FireworksOverlay active={showFireworks} />

      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-white/10">
        <div>
          <p className="text-[11px] font-mono uppercase tracking-[0.16em] text-[#E3B873]">
            {vi ? 'CAFÉ RUSH 45S · CHẠM HOẶC PHÍM 1–6' : '45S CAFÉ ORDER BLITZ · TAP OR KEYS 1–6'}
          </p>
          <h3 className="text-lg sm:text-xl font-bold">
            {vi ? 'ROAR Phản Xạ Gọi Món (Order Blitz)' : 'ROAR Barista Order Blitz'}
          </h3>
        </div>
        <div className="flex items-center gap-2 text-xs font-mono tabular-nums">
          <div
            className={`px-2.5 py-1.5 rounded-lg border flex items-center gap-1 ${
              timeLeft <= 10 && phase === 'PLAYING'
                ? 'bg-red-500/25 border-red-400 text-red-200 animate-pulse'
                : 'bg-white/8 border-white/10'
            }`}
          >
            <Timer className="w-3.5 h-3.5" />
            <strong>{timeLeft}s</strong>
          </div>
          <div className="px-2.5 py-1.5 rounded-lg bg-white/8 border border-white/10">
            {vi ? 'Điểm' : 'Score'}: <strong className="text-[#E3B873]">{score}</strong>
          </div>
          <div className="px-2.5 py-1.5 rounded-lg bg-white/8 border border-white/10">
            {vi ? 'Kỷ lục' : 'Best'}: <strong className="text-emerald-300">{bestScore}</strong>
          </div>
          <button
            type="button"
            onClick={() => setMuted((m) => !m)}
            className="p-2 rounded-lg bg-white/10 hover:bg-white/20 cursor-pointer"
            aria-label="Toggle Sound"
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {phase === 'TITLE_MENU' && (
        <div className="flex-1 flex flex-col items-center justify-center text-center gap-5 py-6">
          <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-[#C6A667] to-[#8C6A29] text-[#18110B] flex items-center justify-center shadow-xl">
            <Coffee className="w-8 h-8" />
          </div>
          <div className="max-w-md space-y-1.5">
            <h4 className="text-xl font-bold text-[#F3D79B]">
              {vi ? 'Ca Cao Điểm Quầy ROAR — Ra Món Thần Tốc Trong 45 Giây!' : 'ROAR Morning Rush — Serve Orders Fast in 45s!'}
            </h4>
            <p className="text-xs sm:text-sm text-white/75 leading-relaxed">
              {vi
                ? `Đọc phiếu order của khách và bấm đúng nút món (hoặc nhấn phím 1–6) thật nhanh để kích hoạt Combo x4 & cộng +2s mỗi 6 đơn chuẩn. Đạt ${minWin}+ điểm mở quà!`
                : `Read incoming café tickets and tap the matching drink (or press 1–6) fast to build x4 Fever combos and +2s bonuses every 6 orders. Score ${minWin}+ for ROAR rewards!`}
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => startGame('real')}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#C6A667] hover:bg-[#d8b878] text-[#111] font-bold text-sm cursor-pointer shadow-lg"
            >
              <Play className="w-4 h-4 fill-current" />
              <span>
                {remainingFreeToday > 0
                  ? vi
                    ? `Vào Ca Săn Quà (Còn ${remainingFreeToday} lượt)`
                    : `Start Shift (${remainingFreeToday} free)`
                  : vi
                    ? `Vào Ca Săn Quà (${extraCost}đ · Ví ${userPoints}đ)`
                    : `Start Shift (${extraCost} pts)`}
              </span>
            </button>
            <button
              type="button"
              onClick={() => startGame('demo')}
              className="inline-flex items-center gap-2 px-4 py-3 rounded-xl bg-white/10 hover:bg-white/20 text-white font-semibold text-sm cursor-pointer border border-white/15"
            >
              <Sparkles className="w-4 h-4 text-[#C6A667]" />
              <span>{vi ? 'Luyện Tay Miễn Phí' : 'Free Practice'}</span>
            </button>
          </div>
        </div>
      )}

      {phase === 'PLAYING' && activeTicket && activeDrink && (
        <div className="flex-1 flex flex-col justify-between gap-4">
          {/* Combo & Live Feedback Strip */}
          <div className="flex items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2">
              <span
                className={`px-2.5 py-1 rounded-lg font-mono font-bold tabular-nums inline-flex items-center gap-1 ${
                  multiplier >= 3
                    ? 'bg-amber-500/25 text-amber-300 border border-amber-400/50'
                    : 'bg-white/8 text-white/85 border border-white/10'
                }`}
              >
                <Flame className="w-3.5 h-3.5" />
                <span>
                  Combo {combo} · x{multiplier}
                </span>
              </span>
              <span className="font-mono text-white/70 tabular-nums">
                {vi ? 'Đã ra' : 'Served'}: <strong>{served}</strong>
              </span>
            </div>
            {feedback && (
              <span className={`font-bold ${feedback.ok ? 'text-emerald-300' : 'text-red-300'}`}>
                {feedback.text}
              </span>
            )}
          </div>

          {/* Active Order Ticket + Up Next Preview */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-stretch">
            <div
              className={`sm:col-span-8 rounded-2xl p-4 sm:p-5 border-2 flex flex-col justify-between gap-2 shadow-xl ${
                activeTicket.rushBonus
                  ? 'bg-gradient-to-br from-[#3D250F] to-[#261608] border-[#F59E0B]'
                  : 'bg-[#FAF5E8] text-[#1A130D] border-[#C6A667]'
              }`}
            >
              <div className="flex items-center justify-between text-[11px] font-mono font-bold uppercase tracking-wider">
                <span className={activeTicket.rushBonus ? 'text-[#FCD34D]' : 'text-[#00552B]'}>
                  {activeTicket.rushBonus
                    ? vi
                      ? '⚡ ĐƠN GẤP VIP (+35đ × COMBO)'
                      : '⚡ VIP RUSH ORDER (+35 × COMBO)'
                    : vi
                      ? 'ORDER ĐANG CHỜ PHỤC VỤ'
                      : 'ACTIVE ORDER TICKET'}
                </span>
                <span className={activeTicket.rushBonus ? 'text-white/75' : 'text-[#1A130D]/60'}>
                  #{activeTicket.id}
                </span>
              </div>
              <div>
                <p className={`text-2xl sm:text-3xl font-black tracking-tight ${activeTicket.rushBonus ? 'text-white' : 'text-[#1A130D]'}`}>
                  {vi ? activeDrink.nameVi : activeDrink.nameEn}
                </p>
                <p className={`text-xs mt-1 font-medium ${activeTicket.rushBonus ? 'text-white/80' : 'text-[#1A130D]/70'}`}>
                  {vi ? activeTicket.customerVi : activeTicket.customerEn} · {vi ? activeTicket.noteVi : activeTicket.noteEn}
                </p>
              </div>
            </div>

            {nextTicket && (
              <div className="sm:col-span-4 rounded-2xl p-3.5 bg-white/6 border border-white/12 flex flex-col justify-center gap-1">
                <span className="text-[10px] font-mono uppercase tracking-wider text-white/55">
                  {vi ? 'Kế tiếp trong hàng chờ' : 'Up Next'}
                </span>
                <p className="text-sm font-bold text-[#F3D79B]">
                  {vi ? MENU_DRINKS[nextTicket.drinkId].nameVi : MENU_DRINKS[nextTicket.drinkId].nameEn}
                </p>
                <p className="text-[11px] text-white/60">
                  {vi ? nextTicket.customerVi : nextTicket.customerEn}
                </p>
              </div>
            )}
          </div>

          {/* 6-Button Barista Quick Serve Pad */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
            {MENU_DRINKS.map((drink) => (
              <button
                key={drink.id}
                type="button"
                onClick={() => handleServeDrink(drink.id)}
                className={`min-h-[68px] rounded-xl border-2 px-3 py-2.5 text-left transition-transform active:scale-95 hover:brightness-115 cursor-pointer flex flex-col justify-between ${drink.accent}`}
              >
                <div className="flex items-center justify-between text-[10px] font-mono text-white/75">
                  <span>{drink.code}</span>
                  <span className="px-1.5 py-0.5 rounded bg-black/30">[{drink.keyHint}]</span>
                </div>
                <span className="text-xs sm:text-sm font-bold text-white leading-tight mt-1">
                  {vi ? drink.nameVi : drink.nameEn}
                </span>
              </button>
            ))}
          </div>
        </div>
      )}

      {phase === 'GAME_OVER' && (
        <div className="flex-1 flex flex-col items-center justify-center text-center gap-4 py-6">
          <div className="w-14 h-14 rounded-2xl bg-[#C6A667]/20 border border-[#C6A667] flex items-center justify-center">
            <Trophy className="w-7 h-7 text-[#C6A667]" />
          </div>
          <div className="space-y-1">
            <h4 className="text-2xl font-bold text-[#F3D79B]">
              {score >= minWin
                ? vi
                  ? 'Barista Tốc Độ Hoàng Kim!'
                  : 'Speed Barista Champion!'
                : vi
                  ? 'Hết Giờ Ca Cao Điểm!'
                  : 'Rush Shift Complete!'}
            </h4>
            <p className="text-sm text-white/80 font-mono tabular-nums">
              {vi
                ? `Phục vụ ${served} ly · Chính xác ${accuracy}% · Combo tối đa x${maxCombo}`
                : `Served ${served} drinks · ${accuracy}% accuracy · Best Combo ${maxCombo}`}
            </p>
            <p className="text-xl font-mono font-bold text-[#C6A667] tabular-nums pt-1">
              {vi ? 'Tổng điểm' : 'Total Score'}: {score}
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            {score >= minWin && !rewardClaimed && (
              <button
                type="button"
                disabled={claiming}
                onClick={handleClaimReward}
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#C6A667] hover:bg-[#d8b878] text-[#111] font-bold text-sm cursor-pointer"
              >
                <Gift className="w-4 h-4" />
                <span>{claiming ? (vi ? 'Đang mở quà...' : 'Claiming...') : vi ? 'Nhận Thưởng ROAR' : 'Claim Reward'}</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => startGame(mode)}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-white/12 hover:bg-white/20 text-white font-bold text-sm cursor-pointer border border-white/15"
            >
              <RotateCcw className="w-4 h-4" />
              <span>{vi ? 'Chơi Ca Mới' : 'Play Again'}</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
