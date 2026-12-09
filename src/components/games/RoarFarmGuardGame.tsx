import React, { useEffect, useRef, useState } from 'react';
import { Bug, Flame, Gift, Play, RotateCcw, ShieldAlert, Sparkles, Sprout, Trophy } from 'lucide-react';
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

type CritterKind = 'borer' | 'golden' | 'bee';
interface SlotState {
  kind: CritterKind;
  expiresAt: number;
}

const ROUND_SECONDS = 40;

export const RoarFarmGuardGame: React.FC<GameProps> = ({
  lang,
  rewards,
  remainingFreeToday,
  isSignedIn,
  savedProgress,
  onSaveProgress,
  onPlayReal,
  onRequireLogin,
  onDemoResult,
}) => {
  const isEn = lang === 'en';
  const [phase, setPhase] = useState<'TITLE_MENU' | 'PLAYING' | 'GAME_OVER'>('TITLE_MENU');
  const [timeLeft, setTimeLeft] = useState(ROUND_SECONDS);
  const [score, setScore] = useState(0);
  const [combo, setCombo] = useState(0);
  const [hits, setHits] = useState(0);
  const [slots, setSlots] = useState<Array<SlotState | null>>(() => Array(9).fill(null));
  const [feedback, setFeedback] = useState('');
  const [claiming, setClaiming] = useState(false);
  const [showFireworks, setShowFireworks] = useState(false);

  const scoreRef = useRef(0);
  const timeLeftRef = useRef(ROUND_SECONDS);

  useEffect(() => {
    if (phase !== 'PLAYING') return;

    const countdown = window.setInterval(() => {
      timeLeftRef.current -= 1;
      setTimeLeft(timeLeftRef.current);
      if (timeLeftRef.current <= 0) {
        window.clearInterval(countdown);
        setPhase('GAME_OVER');
        setSlots(Array(9).fill(null));
        if (scoreRef.current >= 800) setShowFireworks(true);
        onSaveProgress?.({
          currentLevel: 1,
          maxLevel: Math.max(savedProgress?.max_level || 1, 1),
          bestScore: Math.max(savedProgress?.best_score || 0, scoreRef.current),
          incrementPlay: true,
        });
      }
    }, 1000);

    const spawner = window.setInterval(() => {
      const now = Date.now();
      setSlots((prev) => {
        const next = prev.map((s) => (s && s.expiresAt <= now ? null : s));
        const activeCount = next.filter(Boolean).length;
        const maxActive = timeLeftRef.current < 15 ? 3 : 2;
        if (activeCount < maxActive) {
          const emptyIdxs = next.map((v, idx) => (v ? -1 : idx)).filter((i) => i >= 0);
          if (emptyIdxs.length > 0) {
            const pickIdx = emptyIdxs[Math.floor(Math.random() * emptyIdxs.length)];
            const roll = Math.random();
            const kind: CritterKind = roll < 0.18 ? 'golden' : roll < 0.34 ? 'bee' : 'borer';
            const lifeMs = kind === 'golden' ? 900 : timeLeftRef.current < 15 ? 1050 : 1300;
            next[pickIdx] = { kind, expiresAt: now + lifeMs };
          }
        }
        return next;
      });
    }, 340);

    return () => {
      window.clearInterval(countdown);
      window.clearInterval(spawner);
    };
  }, [phase, onSaveProgress, savedProgress?.best_score, savedProgress?.max_level]);

  const startMatch = () => {
    scoreRef.current = 0;
    timeLeftRef.current = ROUND_SECONDS;
    setScore(0);
    setCombo(0);
    setHits(0);
    setTimeLeft(ROUND_SECONDS);
    setSlots(Array(9).fill(null));
    setFeedback('');
    setShowFireworks(false);
    setPhase('PLAYING');
  };

  const handleWhack = (idx: number) => {
    if (phase !== 'PLAYING') return;
    const item = slots[idx];
    if (!item) return;

    setSlots((prev) => prev.map((s, i) => (i === idx ? null : s)));

    if (item.kind === 'bee') {
      scoreRef.current = Math.max(0, scoreRef.current - 80);
      setScore(scoreRef.current);
      setCombo(0);
      setFeedback(isEn ? 'Oops! Protect the pollinating bees (-80)' : 'Ôi! Đừng đập Ong thụ phấn hoa cà phê (-80đ)');
      return;
    }

    const nextCombo = combo + 1;
    setCombo(nextCombo);
    setHits((h) => h + 1);
    const base = item.kind === 'golden' ? 150 : 50;
    const bonus = Math.min(4, Math.floor(nextCombo / 3)) * 20;
    const gained = base + bonus;
    scoreRef.current += gained;
    setScore(scoreRef.current);
    setFeedback(
      item.kind === 'golden'
        ? isEn
          ? `Golden Beetle caught! +${gained} pts`
          : `Bắt Bọ Vàng Quý Hiếm! +${gained}đ`
        : isEn
          ? `Berry Borer cleared! +${gained} pts`
          : `Đã bảo vệ chùm quả chín! +${gained}đ`
    );
  };

  const handleClaim = async () => {
    if (claiming) return;
    if (!isSignedIn) {
      onRequireLogin();
      return;
    }
    setClaiming(true);
    try {
      await onPlayReal(remainingFreeToday <= 0, score);
    } finally {
      setClaiming(false);
    }
  };

  return (
    <div className="relative rounded-2xl bg-[#FAF8F3] dark:bg-[#111A16] text-[#202020] dark:text-[#F1EFEA] border border-[#202020]/12 dark:border-white/12 overflow-hidden shadow-lg">
      <FireworksOverlay active={showFireworks} />

      <div className="px-4 sm:px-6 py-3 bg-[#003D25] text-[#F8F5EF] flex flex-wrap items-center justify-between gap-2 text-xs font-mono tabular-nums">
        <span className="font-bold text-[#C6A667] inline-flex items-center gap-1.5">
          <Sprout className="w-4 h-4" /> {isEn ? `Time: ${timeLeft}s` : `Thời gian: ${timeLeft}s`}
        </span>
        <span>{isEn ? `Score: ${score}` : `Điểm: ${score}`}</span>
        <span className="text-amber-300 font-bold">{combo >= 2 ? `${combo}× Combo` : `${hits} Hits`}</span>
      </div>

      <div className="p-5 sm:p-7 min-h-[430px] flex flex-col items-center justify-center">
        {phase === 'TITLE_MENU' ? (
          <div className="max-w-md text-center space-y-4">
            <p className="text-xs font-mono tracking-[0.2em] uppercase text-[#00552B] dark:text-[#C6A667] font-bold">
              ROAR HIGHLAND FARM · REFLEX ARCADE
            </p>
            <h3 className="font-serif text-2xl sm:text-3xl font-bold">
              {isEn ? 'Highland Farm Guard' : 'Bảo Vệ Vườn Cà Phê Cầu Đất'}
            </h3>
            <p className="text-sm text-[#202020]/75 dark:text-[#F1EFEA]/75 leading-relaxed">
              {isEn
                ? 'Tap Coffee Berry Borers (+50) and Golden Beetles (+150) popping out of the basalt plots in 40s. Avoid tapping friendly Honeybees (-80)!'
                : 'Phản xạ nhanh trong 40 giây: đập Sâu Đục Quả (+50đ) & Bọ Vàng (+150đ) để bảo vệ hạt chín đỏ. Tuyệt đối tránh Ong thụ phấn (-80đ)!'}
            </p>
            <button
              type="button"
              onClick={startMatch}
              className="px-6 py-3 rounded-xl bg-[#00552B] hover:bg-[#003D25] text-white font-bold text-sm inline-flex items-center gap-2 cursor-pointer"
            >
              <Play className="w-4 h-4 text-[#C6A667]" />
              <span>{isEn ? 'Start Patrol (40s)' : 'Bắt Đầu Canh Vườn (40s)'}</span>
            </button>
          </div>
        ) : phase === 'GAME_OVER' ? (
          <div className="max-w-md text-center space-y-4">
            <Trophy className="w-10 h-10 mx-auto text-[#C6A667]" />
            <h3 className="font-serif text-2xl font-bold">
              {isEn ? 'Harvest Protected!' : 'Hoàn Thành Ca Bảo Vệ Vườn!'}
            </h3>
            <p className="font-mono text-2xl font-bold text-[#00552B] dark:text-[#C6A667] tabular-nums">
              {score.toLocaleString('vi-VN')} pts
            </p>
            <p className="text-xs text-[#202020]/65 dark:text-[#F1EFEA]/65">
              {isEn ? `Cleared ${hits} pests across 9 highland coffee plots.` : `Đã xử lý ${hits} sâu hại bảo vệ 9 luống cà phê chín đỏ.`}
            </p>
            <div className="flex flex-wrap justify-center gap-2.5 pt-2">
              <button
                type="button"
                disabled={claiming}
                onClick={handleClaim}
                className="px-5 py-2.5 rounded-xl bg-[#00552B] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Gift className="w-4 h-4 text-[#C6A667]" />
                <span>{claiming ? (isEn ? 'Claiming...' : 'Đang nhận...') : isEn ? 'Claim Reward' : 'Nhận Thưởng ROAR'}</span>
              </button>
              <button
                type="button"
                onClick={() => rewards[0] && onDemoResult(rewards[0])}
                className="px-4 py-2.5 rounded-xl border border-[#202020]/15 dark:border-white/15 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Sparkles className="w-4 h-4 text-[#C6A667]" />
                <span>{isEn ? 'Demo Prize' : 'Quay thử quà'}</span>
              </button>
              <button
                type="button"
                onClick={startMatch}
                className="px-4 py-2.5 rounded-xl border border-[#202020]/15 dark:border-white/15 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                <span>{isEn ? 'Play Again' : 'Chơi lại'}</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="w-full max-w-sm space-y-4">
            <p className="text-center text-xs font-semibold min-h-[20px] text-[#00552B] dark:text-[#C6A667]">
              {feedback || (isEn ? 'Tap pests fast — spare the honeybees!' : 'Đập nhanh Sâu & Bọ Vàng — tránh Ong mật!')}
            </p>
            <div className="grid grid-cols-3 gap-3">
              {slots.map((slot, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => handleWhack(idx)}
                  className={`h-24 sm:h-28 rounded-2xl border-2 flex flex-col items-center justify-center gap-1 cursor-pointer select-none transition-transform active:scale-95 ${
                    !slot
                      ? 'bg-[#EAE3D5] dark:bg-[#19251F] border-[#C6A667]/25'
                      : slot.kind === 'golden'
                        ? 'bg-gradient-to-br from-[#F3D79B] to-[#C6A667] border-[#FFF3D1] text-[#1A1308] shadow-lg'
                        : slot.kind === 'bee'
                          ? 'bg-amber-100 dark:bg-amber-900/40 border-amber-400 text-amber-900 dark:text-amber-200'
                          : 'bg-[#003D25] border-[#C6A667] text-white shadow-md'
                  }`}
                >
                  {!slot ? (
                    <Sprout className="w-5 h-5 text-[#00552B]/35 dark:text-[#C6A667]/30" />
                  ) : slot.kind === 'golden' ? (
                    <>
                      <Flame className="w-7 h-7" />
                      <span className="text-[11px] font-bold">{isEn ? 'Golden +150' : 'Bọ Vàng +150'}</span>
                    </>
                  ) : slot.kind === 'bee' ? (
                    <>
                      <ShieldAlert className="w-7 h-7" />
                      <span className="text-[11px] font-bold">{isEn ? 'Bee! Skip' : 'Ong Mật! Tránh'}</span>
                    </>
                  ) : (
                    <>
                      <Bug className="w-7 h-7 text-[#E6C987]" />
                      <span className="text-[11px] font-bold">{isEn ? 'Borer +50' : 'Sâu Hại +50'}</span>
                    </>
                  )}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
