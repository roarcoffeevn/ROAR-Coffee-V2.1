import React, { Suspense, lazy, useEffect, useMemo, useState } from 'react';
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

  return (
    <div className="bg-[#F8F5EF] dark:bg-[#0E1512] text-[#202020] dark:text-[#F1EFEA] min-h-[75vh]">
      <div className="bg-[#003D25] text-[#F8F5EF] border-b border-[#C6A667]/25">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-9 space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="max-w-3xl space-y-2">
              <p className="text-[11px] font-mono uppercase tracking-[0.2em] text-[#C6A667]">
                ROAR COFFEE LAB · {t('TRẢI NGHIỆM CẢM QUAN & CÁ NHÂN HÓA', 'SENSORY LAB & PERSONALIZATION')}
              </p>
              <h1 className="text-2xl sm:text-4xl font-bold tracking-tight text-balance">
                {t('ROAR Coffee Lab: Ghép Cặp Cà Phê × Hạt, Phòng Rang Ảo & Phối Gu 3D', 'ROAR Coffee Lab: Coffee × Nuts Pairing, Roast Lab & 3D Blend')}
              </h1>
              <p className="text-xs sm:text-sm text-[#F8F5EF]/80 leading-relaxed">
                {t(
                  '11 công cụ tương tác chuyên sâu: ghép cặp Cà Phê × 22 dòng Hạt Dinh Dưỡng & Cacao (-10% combo), lịch nhắc giọng nói, phòng rang ảo, chọn món theo tâm trạng, tự phối túi 3D, la bàn chiết xuất, lịch caffeine, bánh xe hương vị và đồng hồ pha chế.',
                  '11 interactive craft tools each with a dedicated shareable URL: Coffee × 22 Highland Nuts & Cacao pairing lab (-10% combo), voice reminders, roast curve simulator, mood picker, 3D custom blend studio, extraction compass, caffeine planner, flavor wheel, and brew timer.'
                )}
              </p>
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
              className="px-3.5 py-2 rounded-lg bg-white/10 hover:bg-white/20 border border-white/20 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 transition-colors"
            >
              {copiedLink ? <Check className="w-3.5 h-3.5 text-[#C6A667]" /> : <Share2 className="w-3.5 h-3.5 text-[#C6A667]" />}
              <span>
                {copiedLink
                  ? t('Đã chép link!', 'Copied!')
                  : `${t('Chép link công cụ này', 'Share Tool URL')} (${LAB_CANONICAL_PATH[activeTab]})`}
              </span>
            </button>
          </div>

          <div className="flex flex-wrap gap-2">
            {tabs.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => selectTab(item.key)}
                  className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold cursor-pointer transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-[#C6A667] text-[#111111]'
                      : 'bg-white/10 text-[#F8F5EF] hover:bg-white/18'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{t(item.labelVi, item.labelEn)}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <div className="max-w-[1280px] mx-auto px-3 sm:px-6 py-5 sm:py-10">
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
