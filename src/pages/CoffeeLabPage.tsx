import React, { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { BellRing, Check, Clock, Coffee, Compass, Flame, Gift, Nut, Share2, Sliders, Sparkles, Stethoscope, Timer } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { useStore } from '../context/StoreContext';
import { copyShareText } from '../lib/socialShare';
import { BaristaTroubleshooter } from '../components/BaristaTroubleshooter';
import { CaffeineSleepPlanner } from '../components/CaffeineSleepPlanner';
import { CoffeeTasteQuiz } from '../components/CoffeeTasteQuizModal';
import { FlavorWheelExplorer } from '../components/FlavorWheelExplorer';
import { GiftBoxBuilder } from '../components/GiftBoxBuilder';
import { LiveBrewTimer } from '../components/LiveBrewTimer';
import { MoodPairingPicker } from '../components/MoodPairingPicker';
import { SmartVoiceReminderHub } from '../components/SmartVoiceReminderHub';
import { EcosystemInterlinkHub } from '../components/EcosystemInterlinkHub';

const CoffeeNutsPairingLab = lazy(() =>
  import('../components/CoffeeNutsPairingLab').then((m) => ({ default: m.CoffeeNutsPairingLab }))
);
const InteractiveRoastLab = lazy(() =>
  import('../components/InteractiveRoastLab').then((m) => ({ default: m.InteractiveRoastLab }))
);
const CustomBlendStudio = lazy(() =>
  import('../components/CustomBlendStudio').then((m) => ({ default: m.CustomBlendStudio }))
);

export type LabTab = 'reminders' | 'roast' | 'mood' | 'pairing' | 'quiz' | 'blend' | 'troubleshoot' | 'caffeine' | 'wheel' | 'giftbox' | 'timer';

const LAB_CANONICAL_PATH: Record<LabTab, string> = {
  reminders: '/lich-nhac-giong-noi',
  roast: '/phong-rang-ao',
  mood: '/hom-nay-uong-gi',
  pairing: '/ghep-cap-ca-phe-hat',
  quiz: '/tim-gu-ca-phe',
  blend: '/tu-phoi-tron',
  troubleshoot: '/bac-si-pha-che',
  caffeine: '/lich-caffeine',
  wheel: '/banh-xe-huong-vi',
  giftbox: '/hop-qua-tang',
  timer: '/dong-ho-pha-che',
};

const VALID_LAB_TABS: LabTab[] = ['reminders', 'roast', 'mood', 'pairing', 'quiz', 'blend', 'troubleshoot', 'caffeine', 'wheel', 'giftbox', 'timer'];

export const CoffeeLabPage: React.FC<{ defaultTab?: LabTab }> = ({ defaultTab = 'quiz' }) => {
  const { t, localePath } = useI18n();
  const { showToast } = useStore();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const tabParam = searchParams.get('tab') as LabTab | null;
  const activeTabBtnRef = useRef<HTMLButtonElement | null>(null);

  const [activeTab, setActiveTab] = useState<LabTab>(() => {
    if (tabParam && VALID_LAB_TABS.includes(tabParam)) return tabParam;
    return defaultTab;
  });
  const [copiedLink, setCopiedLink] = useState(false);

  useEffect(() => {
    if (tabParam && VALID_LAB_TABS.includes(tabParam)) {
      setActiveTab(tabParam);
    } else {
      setActiveTab(defaultTab);
    }
  }, [tabParam, defaultTab]);

  useEffect(() => {
    activeTabBtnRef.current?.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
  }, [activeTab]);

  const selectTab = (tab: LabTab) => {
    setActiveTab(tab);
    navigate(localePath(LAB_CANONICAL_PATH[tab]), { replace: false });
  };

  const shareUrl = useMemo(() => {
    if (typeof window === 'undefined') return '';
    return `${window.location.origin}${localePath(LAB_CANONICAL_PATH[activeTab])}`;
  }, [activeTab, localePath]);

  const tabs: Array<{ key: LabTab; icon: React.ComponentType<{ className?: string }>; labelVi: string; labelEn: string }> = [
    { key: 'reminders', icon: BellRing, labelVi: 'Lịch Nhắc Giọng Nói', labelEn: 'Voice Reminders' },
    { key: 'roast', icon: Flame, labelVi: 'Phòng Rang Ảo', labelEn: 'Roast Curve Lab' },
    { key: 'mood', icon: Coffee, labelVi: 'Hôm Nay Uống Gì?', labelEn: 'Mood & Pairing' },
    { key: 'pairing', icon: Nut, labelVi: 'Ghép Cặp Cà Phê × Hạt', labelEn: 'Coffee × Nuts Pairing' },
    { key: 'quiz', icon: Sparkles, labelVi: 'Tìm Gu 30s', labelEn: '30s Taste Quiz' },
    { key: 'blend', icon: Sliders, labelVi: 'Tự Phối Trộn 3D', labelEn: '3D Custom Blend' },
    { key: 'troubleshoot', icon: Stethoscope, labelVi: 'La Bàn Chiết Xuất', labelEn: 'Extraction Compass' },
    { key: 'caffeine', icon: Clock, labelVi: 'Lịch Caffeine & Ngủ', labelEn: 'Caffeine Planner' },
    { key: 'wheel', icon: Compass, labelVi: 'Bánh Xe Hương Vị', labelEn: 'Flavor Wheel' },
    { key: 'giftbox', icon: Gift, labelVi: 'Thiết Kế Hộp Quà', labelEn: 'Custom Gift Box' },
    { key: 'timer', icon: Timer, labelVi: 'Đồng Hồ Pha Chế', labelEn: 'Live Brew Timer' },
  ];

  const currentTabMeta = tabs.find((item) => item.key === activeTab) || tabs[0];

  return (
    <div className="bg-[#F8F5EF] dark:bg-[#0E1512] text-[#202020] dark:text-[#F1EFEA] min-h-[75vh]">
      <div className="bg-[#003D25] text-[#F8F5EF] border-b border-[#C6A667]/25">
        <div className="max-w-[1280px] mx-auto px-3 sm:px-6 py-3 sm:py-4 space-y-2.5">
          <div className="flex items-center justify-between gap-2.5">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-mono uppercase tracking-[0.18em] text-[#C6A667] shrink-0">
                  ROAR COFFEE LAB
                </span>
                <span className="hidden sm:inline text-[#F8F5EF]/35">·</span>
                <span className="hidden sm:inline text-[11px] text-[#F8F5EF]/75 truncate">
                  {t('11 công cụ cảm quan, ghép cặp & pha chế', '11 sensory, pairing & brewing tools')}
                </span>
              </div>
              <h1 className="text-base sm:text-xl font-bold tracking-tight truncate">
                {t(currentTabMeta.labelVi, currentTabMeta.labelEn)}
              </h1>
            </div>

            <button
              type="button"
              onClick={async () => {
                await copyShareText(shareUrl);
                setCopiedLink(true);
                showToast(
                  t(
                    `Đã sao chép đường dẫn riêng: ${LAB_CANONICAL_PATH[activeTab]}`,
                    `Copied direct URL: ${LAB_CANONICAL_PATH[activeTab]}`
                  )
                );
                window.setTimeout(() => setCopiedLink(false), 2200);
              }}
              title={shareUrl}
              className="px-2.5 sm:px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 border border-white/20 text-white text-[11px] sm:text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 transition-colors"
            >
              {copiedLink ? <Check className="w-3.5 h-3.5 text-[#C6A667]" /> : <Share2 className="w-3.5 h-3.5 text-[#C6A667]" />}
              <span>
                {copiedLink
                  ? t('Đã chép!', 'Copied!')
                  : t('Chép link', 'Share')}
              </span>
            </button>
          </div>

          <div
            role="tablist"
            aria-label={t('Công cụ ROAR Coffee Lab', 'ROAR Coffee Lab tools')}
            className="flex flex-nowrap items-center gap-1.5 overflow-x-auto no-scrollbar -mx-3 px-3 sm:mx-0 sm:px-0 pb-0.5"
          >
            {tabs.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.key;
              return (
                <button
                  key={item.key}
                  ref={active ? activeTabBtnRef : null}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => selectTab(item.key)}
                  className={`inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-[#C6A667] text-[#111111]'
                      : 'bg-white/10 text-[#F8F5EF] hover:bg-white/18'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span>{t(item.labelVi, item.labelEn)}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <div className="max-w-[1280px] mx-auto px-3 sm:px-6 py-3.5 sm:py-6">
        <Suspense
          fallback={
            <div className="rounded-2xl bg-white dark:bg-[#16221C] border border-[#202020]/10 dark:border-white/10 p-10 text-center space-y-2">
              <div className="w-7 h-7 mx-auto rounded-full border-2 border-[#00552B] dark:border-[#C6A667] border-t-transparent animate-spin" />
              <p className="text-xs font-medium text-[#202020]/65 dark:text-[#F1EFEA]/65">
                {t('Đang tải công cụ ROAR Coffee Lab...', 'Loading ROAR Coffee Lab studio...')}
              </p>
            </div>
          }
        >
          {activeTab === 'reminders' && <SmartVoiceReminderHub />}
          {activeTab === 'roast' && <InteractiveRoastLab />}
          {activeTab === 'mood' && <MoodPairingPicker />}
          {activeTab === 'pairing' && <CoffeeNutsPairingLab />}
          {activeTab === 'quiz' && <CoffeeTasteQuiz />}
          {activeTab === 'blend' && <CustomBlendStudio />}
          {activeTab === 'troubleshoot' && <BaristaTroubleshooter />}
          {activeTab === 'caffeine' && <CaffeineSleepPlanner />}
          {activeTab === 'wheel' && <FlavorWheelExplorer />}
          {activeTab === 'giftbox' && <GiftBoxBuilder />}
          {activeTab === 'timer' && <LiveBrewTimer />}
        </Suspense>

        <EcosystemInterlinkHub context="explore" currentId="lab" />
      </div>
    </div>
  );
};
