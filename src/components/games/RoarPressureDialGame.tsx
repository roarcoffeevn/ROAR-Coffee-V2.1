import React, { useEffect, useRef, useState } from 'react';
import { Coffee, Flame, Gauge, Gift, Play, RotateCcw, Sparkles, Trophy } from 'lucide-react';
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

interface EspressoOrder {
  nameVi: string;
  nameEn: string;
  minBar: number;
  maxBar: number;
  targetMl: number;
  volatility: number;
}

const ORDERS: EspressoOrder[] = [
  { nameVi: 'Espresso Cổ Điển 9-Bar', nameEn: 'Classic 9-Bar Espresso', minBar: 8.0, maxBar: 10.0, targetMl: 36, volatility: 1.0 },
  { nameVi: 'Ristretto Đậm Đặc Bazan', nameEn: 'Basalt Ristretto', minBar: 8.3, maxBar: 9.8, targetMl: 28, volatility: 1.25 },
  { nameVi: 'Double Crema Robusta Honey', nameEn: 'Double Crema Honey', minBar: 8.4, maxBar: 9.6, targetMl: 42, volatility: 1.45 },
  { nameVi: 'Single Origin Cầu Đất SOE', nameEn: 'Cau Dat Single Origin', minBar: 8.5, maxBar: 9.5, targetMl: 38, volatility: 1.65 },
  { nameVi: 'ROAR Reserve Signature Shot', nameEn: 'ROAR Reserve Signature', minBar: 8.6, maxBar: 9.4, targetMl: 45, volatility: 1.85 },
];

export const RoarPressureDialGame: React.FC<GameProps> = ({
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
  const [orderIdx, setOrderIdx] = useState(0);
  const [pressure, setPressure] = useState(4.5);
  const [yieldMl, setYieldMl] = useState(0);
  const [quality, setQuality] = useState(100);
  const [score, setScore] = useState(0);
  const [pumping, setPumping] = useState(false);
  const [shotNote, setShotNote] = useState('');
  const [claiming, setClaiming] = useState(false);
  const [showFireworks, setShowFireworks] = useState(false);

  const pumpingRef = useRef(false);
  const pressureRef = useRef(4.5);
  const yieldRef = useRef(0);
  const qualityRef = useRef(100);
  const orderIdxRef = useRef(0);
  const scoreRef = useRef(0);

  const currentOrder = ORDERS[orderIdx] || ORDERS[0];

  useEffect(() => {
    pumpingRef.current = pumping;
  }, [pumping]);

  useEffect(() => {
    if (phase !== 'PLAYING') return;
    let rafId = 0;
    let last = performance.now();

    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const ord = ORDERS[orderIdxRef.current] || ORDERS[0];

      // Pressure physics: hold valve to build pressure, release to bleed pressure + gentle grind resistance wave
      const wave = Math.sin(now / 380) * 1.45 * ord.volatility;
      const deltaBar = (pumpingRef.current ? 7.6 : -6.2) * dt + wave * dt;
      pressureRef.current = Math.max(0, Math.min(15, pressureRef.current + deltaBar));

      const inSweet = pressureRef.current >= ord.minBar && pressureRef.current <= ord.maxBar;
      if (inSweet) {
        yieldRef.current = Math.min(ord.targetMl, yieldRef.current + 12.5 * dt);
        qualityRef.current = Math.min(100, qualityRef.current + 3.5 * dt);
      } else {
        if (pressureRef.current > 4) {
          yieldRef.current = Math.min(ord.targetMl, yieldRef.current + 4.5 * dt);
        }
        const dist =
          pressureRef.current < ord.minBar
            ? ord.minBar - pressureRef.current
            : pressureRef.current - ord.maxBar;
        qualityRef.current = Math.max(0, qualityRef.current - (6 + dist * 3.8) * dt);
      }

      setPressure(pressureRef.current);
      setYieldMl(yieldRef.current);
      setQuality(qualityRef.current);

      if (yieldRef.current >= ord.targetMl) {
        const shotScore = Math.round(180 + qualityRef.current * 4.5);
        scoreRef.current += shotScore;
        setScore(scoreRef.current);
        setShotNote(
          isEn
            ? `${ord.nameEn} pulled at ${Math.round(qualityRef.current)}% crema (+${shotScore} pts)`
            : `Chiết xuất ${ord.nameVi} đạt ${Math.round(qualityRef.current)}% Crema (+${shotScore}đ)`
        );

        if (orderIdxRef.current >= ORDERS.length - 1) {
          setPhase('GAME_OVER');
          if (scoreRef.current >= 2200) setShowFireworks(true);
          onSaveProgress?.({
            currentLevel: ORDERS.length,
            maxLevel: Math.max(savedProgress?.max_level || 1, ORDERS.length),
            bestScore: Math.max(savedProgress?.best_score || 0, scoreRef.current),
            incrementPlay: true,
          });
          return;
        } else {
          orderIdxRef.current += 1;
          setOrderIdx(orderIdxRef.current);
          pressureRef.current = 5.0;
          yieldRef.current = 0;
          qualityRef.current = 100;
        }
      }

      rafId = window.requestAnimationFrame(loop);
    };

    rafId = window.requestAnimationFrame(loop);
    return () => window.cancelAnimationFrame(rafId);
  }, [phase, isEn, onSaveProgress, savedProgress?.best_score, savedProgress?.max_level]);

  const startMatch = () => {
    orderIdxRef.current = 0;
    pressureRef.current = 5.0;
    yieldRef.current = 0;
    qualityRef.current = 100;
    scoreRef.current = 0;
    setOrderIdx(0);
    setPressure(5.0);
    setYieldMl(0);
    setQuality(100);
    setScore(0);
    setShotNote('');
    setShowFireworks(false);
    setPhase('PLAYING');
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

  const inZone = pressure >= currentOrder.minBar && pressure <= currentOrder.maxBar;
  const pctPressure = Math.min(100, Math.max(0, (pressure / 15) * 100));
  const minPct = (currentOrder.minBar / 15) * 100;
  const maxPct = (currentOrder.maxBar / 15) * 100;
  const fillPct = Math.min(100, (yieldMl / currentOrder.targetMl) * 100);

  return (
    <div className="relative rounded-2xl bg-[#111915] text-[#F8F5EF] border border-[#C6A667]/40 overflow-hidden shadow-xl">
      <FireworksOverlay active={showFireworks} />

      <div className="px-4 sm:px-6 py-3 bg-[#09100D] border-b border-white/10 flex flex-wrap items-center justify-between gap-2 text-xs font-mono tabular-nums">
        <span className="font-bold text-[#C6A667] inline-flex items-center gap-1.5">
          <Gauge className="w-4 h-4" /> {isEn ? `Shot ${orderIdx + 1}/${ORDERS.length}` : `Ly ${orderIdx + 1}/${ORDERS.length}`}
        </span>
        <span>{isEn ? `Score: ${score}` : `Điểm: ${score}`}</span>
        <span className={quality >= 75 ? 'text-emerald-300' : 'text-amber-300'}>
          {isEn ? `Crema: ${Math.round(quality)}%` : `Crema: ${Math.round(quality)}%`}
        </span>
      </div>

      <div className="p-5 sm:p-7 min-h-[430px] flex flex-col items-center justify-center">
        {phase === 'TITLE_MENU' ? (
          <div className="max-w-md text-center space-y-4">
            <p className="text-xs font-mono tracking-[0.2em] uppercase text-[#C6A667]">
              ROAR ESPRESSO LAB · 9-BAR DIAL
            </p>
            <h3 className="font-serif text-2xl sm:text-3xl font-bold">
              {isEn ? '9-Bar Espresso Pressure Master' : 'Săn Đỉnh Áp Suất 9-Bar ROAR'}
            </h3>
            <p className="text-sm text-white/80 leading-relaxed">
              {isEn
                ? 'Press and hold the pump valve to keep extraction pressure inside the golden 9-Bar sweet spot across 5 specialty espresso shots.'
                : 'Giữ và nhả van bơm áp suất để kim đồng hồ nằm gọn trong vùng vàng 9-Bar, chiết xuất đủ 5 ly Espresso lớp Crema hoàn hảo.'}
            </p>
            <button
              type="button"
              onClick={startMatch}
              className="px-6 py-3 rounded-xl bg-[#C6A667] hover:bg-[#D8BB80] text-[#141A16] font-bold text-sm inline-flex items-center gap-2 cursor-pointer"
            >
              <Play className="w-4 h-4" />
              <span>{isEn ? 'Start Extraction' : 'Bắt Đầu Chiết Xuất'}</span>
            </button>
          </div>
        ) : phase === 'GAME_OVER' ? (
          <div className="max-w-md text-center space-y-4">
            <Trophy className="w-10 h-10 mx-auto text-[#C6A667]" />
            <h3 className="font-serif text-2xl font-bold">
              {isEn ? 'All 5 Espresso Shots Served!' : 'Hoàn Thành 5 Ly Espresso Chuẩn 9-Bar!'}
            </h3>
            <p className="font-mono text-2xl font-bold text-[#C6A667] tabular-nums">{score.toLocaleString('vi-VN')} pts</p>
            <div className="flex flex-wrap justify-center gap-2.5 pt-2">
              <button
                type="button"
                disabled={claiming}
                onClick={handleClaim}
                className="px-5 py-2.5 rounded-xl bg-[#C6A667] text-[#141A16] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Gift className="w-4 h-4" />
                <span>{claiming ? (isEn ? 'Claiming...' : 'Đang nhận...') : isEn ? 'Claim Reward' : 'Nhận Thưởng ROAR'}</span>
              </button>
              <button
                type="button"
                onClick={() => rewards[0] && onDemoResult(rewards[0])}
                className="px-4 py-2.5 rounded-xl bg-white/10 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Sparkles className="w-4 h-4 text-[#C6A667]" />
                <span>{isEn ? 'Demo Prize' : 'Quay thử quà'}</span>
              </button>
              <button
                type="button"
                onClick={startMatch}
                className="px-4 py-2.5 rounded-xl border border-white/25 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                <span>{isEn ? 'Play Again' : 'Chơi lại'}</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="w-full max-w-md space-y-6">
            <div className="text-center space-y-1">
              <p className="text-xs font-mono text-[#C6A667]">
                {isEn ? currentOrder.nameEn : currentOrder.nameVi}
              </p>
              <p className="font-mono text-3xl font-bold tabular-nums">
                {pressure.toFixed(1)} <span className="text-sm text-white/60">BAR</span>
              </p>
              <p className={`text-xs font-semibold ${inZone ? 'text-emerald-400' : 'text-amber-300'}`}>
                {inZone
                  ? isEn
                    ? 'SWEET SPOT · GOLDEN CREMA FLOWING'
                    : 'CHUẨN 9-BAR · DÒNG CREMA VÀNG ÓNG'
                  : pressure < currentOrder.minBar
                    ? isEn
                      ? 'UNDER-EXTRACTED · HOLD VALVE'
                      : 'THIẾU ÁP · GIỮ NÚT BƠM ÁP'
                    : isEn
                      ? 'OVER-PRESSURE · RELEASE VALVE'
                      : 'QUÁ ÁP · NHẢ NÚT XẢ ÁP'}
              </p>
            </div>

            {/* Pressure Bar Meter */}
            <div className="space-y-1.5">
              <div className="relative h-8 rounded-xl bg-black/50 border border-white/15 overflow-hidden">
                <div
                  className="absolute top-0 bottom-0 bg-[#C6A667]/35 border-x-2 border-[#C6A667]"
                  style={{ left: `${minPct}%`, width: `${maxPct - minPct}%` }}
                />
                <div
                  className={`absolute top-1 bottom-1 w-2.5 -ml-1.5 rounded-full transition-colors ${
                    inZone ? 'bg-emerald-400 shadow-[0_0_12px_#34d399]' : 'bg-white'
                  }`}
                  style={{ left: `${pctPressure}%` }}
                />
              </div>
              <div className="flex justify-between font-mono text-[10px] text-white/50 tabular-nums">
                <span>0 BAR</span>
                <span className="text-[#C6A667] font-bold">
                  {currentOrder.minBar.toFixed(1)}–{currentOrder.maxBar.toFixed(1)} BAR
                </span>
                <span>15 BAR</span>
              </div>
            </div>

            {/* Espresso Cup Fill */}
            <div className="space-y-1.5">
              <div className="flex justify-between text-xs font-mono text-white/75 tabular-nums">
                <span className="inline-flex items-center gap-1.5">
                  <Coffee className="w-3.5 h-3.5 text-[#C6A667]" />
                  {isEn ? 'Yield Extracted' : 'Cốt Espresso'}
                </span>
                <span>
                  {yieldMl.toFixed(0)} / {currentOrder.targetMl} ml
                </span>
              </div>
              <div className="h-3 rounded-full bg-white/10 overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-[#5C2E14] via-[#A96A2A] to-[#E6C987]"
                  style={{ width: `${fillPct}%` }}
                />
              </div>
            </div>

            {shotNote && <p className="text-center text-xs text-emerald-300 font-medium">{shotNote}</p>}

            {/* Big Tactile Hold Button */}
            <button
              type="button"
              onMouseDown={() => setPumping(true)}
              onMouseUp={() => setPumping(false)}
              onMouseLeave={() => setPumping(false)}
              onTouchStart={(e) => {
                e.preventDefault();
                setPumping(true);
              }}
              onTouchEnd={() => setPumping(false)}
              className={`w-full py-4 rounded-2xl font-bold text-sm inline-flex items-center justify-center gap-2 cursor-pointer select-none transition-transform active:scale-[0.98] ${
                pumping
                  ? 'bg-[#C6A667] text-[#141A16] shadow-[0_0_24px_rgba(198,166,103,0.45)]'
                  : 'bg-[#00552B] text-white border border-[#C6A667]/50'
              }`}
            >
              <Flame className="w-4 h-4" />
              <span>
                {pumping
                  ? isEn
                    ? 'PUMPING PRESSURE...'
                    : 'ĐANG BƠM ÁP SUẤT...'
                  : isEn
                    ? 'HOLD TO PUMP PRESSURE'
                    : 'NHẤN GIỮ ĐỂ BƠM ÁP · NHẢ ĐỂ GIẢM'}
              </span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
