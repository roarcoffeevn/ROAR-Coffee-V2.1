import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Check,
  Coffee,
  Flame,
  Nut,
  RefreshCw,
  ScanBarcode,
  Share2,
  ShoppingBag,
  Sparkles,
  Zap,
} from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { type Product, useStore } from '../context/StoreContext';
import { fetchProductsWithFallback } from '../lib/staticFallback';
import { copyShareText } from '../lib/socialShare';
import { MediaImage } from './MediaImage';
import { gameSound } from './games/RoarGamesSound';

type CoffeeStyleId = 'phin' | 'espresso' | 'pourover' | 'coldbrew' | 'drip' | 'instant';
type OccasionId = 'morning_focus' | 'afternoon_boost' | 'clean_gym' | 'gifting' | 'late_deadline';

interface StyleSpec {
  id: CoffeeStyleId;
  vi: string;
  en: string;
  subVi: string;
  subEn: string;
  categories: string[];
  keywords: string[];
  caffeineMg: number;
  focusHours: string;
}

interface OccasionSpec {
  id: OccasionId;
  vi: string;
  en: string;
  nutKeywords: string[];
  kcal: number;
  proteinG: number;
  rationaleVi: string;
  rationaleEn: string;
}

const COFFEE_STYLES: StyleSpec[] = [
  {
    id: 'phin',
    vi: 'Phin Truyền Thống',
    en: 'Vietnamese Phin',
    subVi: 'Đậm sâu · Sô-cô-la đen',
    subEn: 'Bold · Dark Chocolate',
    categories: ['roasted', 'roasted_beans'],
    keywords: ['robusta', 'đậm', 'bold', 'phin', 'culi', 'sói', 'rồng'],
    caffeineMg: 165,
    focusHours: '4.5h',
  },
  {
    id: 'espresso',
    vi: 'Espresso & Latte',
    en: 'Espresso & Latte',
    subVi: 'Crema dày · Cacao bơ',
    subEn: 'Thick Crema · Butter Cacao',
    categories: ['roasted_beans', 'roasted'],
    keywords: ['espresso', 'gold', 'blend', 'hổ', 'báo', 'rồng'],
    caffeineMg: 130,
    focusHours: '3.5h',
  },
  {
    id: 'pourover',
    vi: 'Pour-Over V60',
    en: 'Pour-Over V60',
    subVi: 'Hương hoa · Chua thanh',
    subEn: 'Floral · Crisp Acidity',
    categories: ['roasted_beans', 'roasted'],
    keywords: ['arabica', 'cầu đất', 'cau-dat', 'cú mèo', 'signature', 'reserve'],
    caffeineMg: 105,
    focusHours: '3.5h',
  },
  {
    id: 'coldbrew',
    vi: 'Cold Brew 16h',
    en: '16h Cold Brew',
    subVi: 'Êm mát · Ngọt hậu trái cây',
    subEn: 'Silky · Sweet Fruit Finish',
    categories: ['roasted_beans', 'roasted'],
    keywords: ['arabica', 'honey', 'hươu', 'sơn la', 'reserve'],
    caffeineMg: 145,
    focusHours: '5.0h',
  },
  {
    id: 'drip',
    vi: 'Phin Giấy Drip Bag',
    en: 'Drip Bag',
    subVi: 'Tiện lợi 2 phút · Nguyên chất',
    subEn: '2-Min Pour · Pure Roast',
    categories: ['drip_bag'],
    keywords: ['phin giấy', 'drip', 'túi lọc'],
    caffeineMg: 95,
    focusHours: '3.0h',
  },
  {
    id: 'instant',
    vi: 'Cà Phê Hòa Tan',
    en: 'Specialty Instant',
    subVi: 'Pha nhanh 15 giây · Văn phòng',
    subEn: '15s Brew · Office Ready',
    categories: ['instant'],
    keywords: ['hòa tan', 'instant', '3in1', 'sấy lạnh'],
    caffeineMg: 90,
    focusHours: '2.5h',
  },
];

const OCCASIONS: OccasionSpec[] = [
  {
    id: 'morning_focus',
    vi: 'Sáng Tập Trung Cao Độ',
    en: 'Deep Morning Focus',
    nutKeywords: ['mắc ca', 'macadamia', 'óc chó', 'hạnh nhân', 'điều', 'cashew'],
    kcal: 185,
    proteinG: 6.8,
    rationaleVi: 'Chất béo tốt Omega-3/9 từ hạt rang mộc giúp làm chậm hấp thu caffeine, tạo sóng năng lượng êm bền 4–5 giờ không run tay.',
    rationaleEn: 'Healthy Omega-3/9 fats from slow-roasted nuts smooth out caffeine release for 4–5 hours of jitter-free focus.',
  },
  {
    id: 'afternoon_boost',
    vi: 'Chiều Chống Đói & Tỉnh Táo',
    en: 'Afternoon Recharge',
    nutKeywords: ['cacao', 'sô-cô-la', 'chocolate', 'granola', 'rong biển', 'bánh', 'điều'],
    kcal: 210,
    proteinG: 7.4,
    rationaleVi: 'Theobromine trong cacao nguyên chất Tây Nguyên cộng hưởng cùng caffeine giúp đánh tan cơn buồn ngủ 15h mà không cần đường tinh luyện.',
    rationaleEn: 'Natural theobromine from Highland cacao pairs with coffee caffeine to crush the 3 PM slump without refined sugar crashes.',
  },
  {
    id: 'clean_gym',
    vi: 'Eat Clean · Trước Tập Gym',
    en: 'Eat Clean · Pre-Workout',
    nutKeywords: ['hạnh nhân', 'almond', 'bí xanh', 'hạt điều', 'granola', 'không đường', 'mộc', 'nguyên vị'],
    kcal: 160,
    proteinG: 8.5,
    rationaleVi: 'Bổ sung đạm thực vật sạch cùng chất xơ tự nhiên, giữ đường huyết ổn định và đốt mỡ tốt hơn khi kết hợp cà phê đen không đường.',
    rationaleEn: 'Clean plant protein and fiber keep blood sugar steady while black coffee supports metabolic energy during training.',
  },
  {
    id: 'gifting',
    vi: 'Tiếp Khách & Quà Biếu Sang',
    en: 'Hosting & Refined Gifting',
    nutKeywords: ['mắc ca', 'macadamia', 'điều vỏ lụa', 'cacao', 'hộp', 'set', 'tuyển chọn'],
    kcal: 195,
    proteinG: 6.2,
    rationaleVi: 'Hương vị bùi béo thanh tao của đặc sản Tây Nguyên nâng tầm hậu vị cà phê rang mới — chuẩn mực bàn trà tiếp khách doanh nhân.',
    rationaleEn: 'Buttery Central Highlands delicacy nuts elevate fresh-roasted coffee aromatics for memorable client hosting and gifting.',
  },
  {
    id: 'late_deadline',
    vi: 'Chạy Deadline Bền Bỉ',
    en: 'Late Deadline Sprint',
    nutKeywords: ['cacao', 'bơ', 'điều', 'hạnh nhân', 'óc chó', 'mix', 'thập cẩm'],
    kcal: 225,
    proteinG: 7.9,
    rationaleVi: 'Cặp đôi chống đói gọn bàn làm việc: vị bùi mặn dịu hoặc đắng nhẹ cacao cân bằng hoàn hảo độ đậm của Robusta/Espresso.',
    rationaleEn: 'Desk-friendly sustained fuel: savory roasted crunch or dark cacao balances bold Robusta & Espresso intensity.',
  },
];

interface PairingCombo {
  id: string;
  coffee: Product;
  snack: Product;
  matchScore: number;
  tagVi: string;
  tagEn: string;
  synergyVi: string;
  synergyEn: string;
  caffeineMg: number;
  kcal: number;
  proteinG: number;
  focusHours: string;
}

function getEffectiveVnd(p: Product): number {
  const firstVar = Array.isArray(p.variants) && p.variants.length > 0 ? p.variants[0] : null;
  return Number(firstVar?.priceVnd || p.price_vnd || 0);
}

function getEffectiveUsd(p: Product): number {
  const firstVar = Array.isArray(p.variants) && p.variants.length > 0 ? p.variants[0] : null;
  return Number(firstVar?.priceUsd || p.price_usd || 0);
}

function getProductBarcode(p: Product): string {
  const firstVar = Array.isArray(p.variants) && p.variants.length > 0 ? p.variants[0] : null;
  return firstVar?.barcode || p.barcode || '';
}

function scoreProduct(p: Product, keywords: string[], preferredCats?: string[]): number {
  const hay = `${p.name_vi} ${p.name_en} ${p.slug} ${p.tasting_notes_vi || ''} ${p.origin_region || ''}`.toLowerCase();
  let score = 0;
  if (preferredCats && preferredCats.includes(p.category)) score += 12;
  keywords.forEach((kw) => {
    if (hay.includes(kw.toLowerCase())) score += 5;
  });
  if (p.featured) score += 2;
  return score;
}

export const CoffeeNutsPairingLab: React.FC = () => {
  const { lang, t, localePath } = useI18n();
  const { addToCart, setCartOpen, setPendingVoucherCode, formatPrice, showToast } = useStore();
  const isVi = lang === 'vi';

  const [catalog, setCatalog] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedStyle, setSelectedStyle] = useState<CoffeeStyleId>('phin');
  const [selectedOccasion, setSelectedOccasion] = useState<OccasionId>('morning_focus');
  const [shuffleOffset, setShuffleOffset] = useState(0);
  const [addedComboId, setAddedComboId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetchProductsWithFallback()
      .then((list) => {
        if (active) setCatalog(list);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const styleSpec = useMemo(
    () => COFFEE_STYLES.find((s) => s.id === selectedStyle) || COFFEE_STYLES[0],
    [selectedStyle]
  );

  const occasionSpec = useMemo(
    () => OCCASIONS.find((o) => o.id === selectedOccasion) || OCCASIONS[0],
    [selectedOccasion]
  );

  const combos = useMemo<PairingCombo[]>(() => {
    const coffeePool = catalog.filter((p) =>
      ['roasted', 'roasted_beans', 'drip_bag', 'instant'].includes(p.category)
    );
    const snackPool = catalog.filter((p) => p.category === 'nuts_snacks_cacao');

    if (coffeePool.length === 0 || snackPool.length === 0) return [];

    const rankedCoffees = [...coffeePool].sort(
      (a, b) =>
        scoreProduct(b, styleSpec.keywords, styleSpec.categories) -
        scoreProduct(a, styleSpec.keywords, styleSpec.categories)
    );
    const rankedSnacks = [...snackPool].sort(
      (a, b) => scoreProduct(b, occasionSpec.nutKeywords) - scoreProduct(a, occasionSpec.nutKeywords)
    );

    const badges = [
      { vi: 'Cặp Đôi Hoàn Hảo #1', en: 'Best Match #1', score: 98 },
      { vi: 'Cân Bằng Dinh Dưỡng #2', en: 'Balanced Pick #2', score: 94 },
      { vi: 'Khám Phá Vị Mới #3', en: 'Explorer Pick #3', score: 91 },
    ];

    const out: PairingCombo[] = [];
    for (let i = 0; i < 3; i++) {
      const coffee = rankedCoffees[(i + shuffleOffset) % Math.min(rankedCoffees.length, 9)];
      const snack = rankedSnacks[(i + shuffleOffset) % Math.min(rankedSnacks.length, 10)];
      if (!coffee || !snack) continue;

      const snackHay = `${snack.name_vi} ${snack.slug}`.toLowerCase();
      const extraSynergyVi = snackHay.includes('cacao')
        ? 'Hậu vị cacao nguyên chất làm dịu vị đắng, kéo dài hương sô-cô-la mượt trên vòm miệng.'
        : snackHay.includes('mắc ca') || snackHay.includes('macadamia')
          ? 'Độ béo bơ tự nhiên của hạt mắc ca Đắk Lắk bọc lấy crema cà phê tạo cảm giác cực êm.'
          : occasionSpec.rationaleVi;
      const extraSynergyEn = snackHay.includes('cacao')
        ? 'Pure Highland cacao softens bitterness and extends a velvety chocolate finish.'
        : snackHay.includes('mắc ca') || snackHay.includes('macadamia')
          ? 'Buttery Dak Lak macadamia coats the palate and elevates coffee crema silkiness.'
          : occasionSpec.rationaleEn;

      out.push({
        id: `${coffee.id}-${snack.id}-${i}`,
        coffee,
        snack,
        matchScore: badges[i].score,
        tagVi: badges[i].vi,
        tagEn: badges[i].en,
        synergyVi: extraSynergyVi,
        synergyEn: extraSynergyEn,
        caffeineMg: styleSpec.caffeineMg + (i === 0 ? 0 : i === 1 ? -10 : 10),
        kcal: occasionSpec.kcal + i * 12,
        proteinG: Number((occasionSpec.proteinG + (i === 1 ? 0.6 : 0)).toFixed(1)),
        focusHours: styleSpec.focusHours,
      });
    }
    return out;
  }, [catalog, styleSpec, occasionSpec, shuffleOffset]);

  const handleAddComboToCart = (combo: PairingCombo) => {
    const coffeeVar = combo.coffee.variants?.[0];
    const snackVar = combo.snack.variants?.[0];

    addToCart({
      productId: combo.coffee.id,
      slug: combo.coffee.slug,
      sku: coffeeVar?.sku || combo.coffee.sku,
      nameVi: combo.coffee.name_vi,
      nameEn: combo.coffee.name_en,
      imageKey: coffeeVar?.imageKey || combo.coffee.image_key,
      variantLabel: coffeeVar?.label || '250g',
      unitPriceVnd: getEffectiveVnd(combo.coffee),
      unitPriceUsd: getEffectiveUsd(combo.coffee),
      quantity: 1,
      category: combo.coffee.category,
    });

    addToCart({
      productId: combo.snack.id,
      slug: combo.snack.slug,
      sku: snackVar?.sku || combo.snack.sku,
      nameVi: combo.snack.name_vi,
      nameEn: combo.snack.name_en,
      imageKey: snackVar?.imageKey || combo.snack.image_key,
      variantLabel: snackVar?.label || '250g',
      unitPriceVnd: getEffectiveVnd(combo.snack),
      unitPriceUsd: getEffectiveUsd(combo.snack),
      quantity: 1,
      category: combo.snack.category,
    });

    setPendingVoucherCode('ROARCOMBO10');
    setAddedComboId(combo.id);
    gameSound.playWin();
    showToast(
      t(
        'Đã thêm cả cặp Cà Phê + Hạt Dinh Dưỡng & tự động áp mã ROARCOMBO10 (-10%)!',
        'Added Coffee + Highland Nut Combo & applied ROARCOMBO10 (-10%)!'
      )
    );
    setCartOpen(true);
    window.setTimeout(() => setAddedComboId(null), 2400);
  };

  const handleShareCombo = async (combo: PairingCombo) => {
    const origin = typeof window !== 'undefined' ? window.location.origin : 'https://roarcoffee.vn';
    const text = isVi
      ? `Combo Pairing ROAR (${combo.matchScore}% khớp gu): ${combo.coffee.name_vi} × ${combo.snack.name_vi} (${combo.caffeineMg}mg Caffeine · ${combo.kcal} Kcal · ${combo.proteinG}g Protein). Khám phá tại: ${origin}${localePath('/ghep-cap-ca-phe-hat')}`
      : `ROAR Pairing Combo (${combo.matchScore}% Match): ${combo.coffee.name_en} × ${combo.snack.name_en} (${combo.caffeineMg}mg Caffeine · ${combo.kcal} Kcal · ${combo.proteinG}g Protein). Explore at: ${origin}${localePath('/coffee-pairing')}`;
    await copyShareText(text);
    setCopiedId(combo.id);
    showToast(t('Đã sao chép công thức ghép cặp Cà Phê × Hạt!', 'Copied Coffee × Nut pairing recipe!'));
    window.setTimeout(() => setCopiedId(null), 2000);
  };

  return (
    <section className="space-y-6">
      {/* Studio Hero Header */}
      <div className="rounded-2xl bg-gradient-to-br from-[#0B2218] via-[#0F2F21] to-[#081710] text-[#F8F5EF] border border-[#C6A667]/35 p-6 sm:p-8 shadow-xl space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-2 max-w-2xl">
            <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#E8CA86] flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5" />
              <span>{t('ROAR PAIRING LAB · CÀ PHÊ × 22 LOẠI HẠT DINH DƯỠNG & CACAO', 'ROAR PAIRING LAB · COFFEE × 22 HIGHLAND NUTS & CACAO')}</span>
            </p>
            <h2 className="text-2xl sm:text-3xl font-black tracking-tight text-balance">
              {t('Trạm Ghép Cặp Cà Phê × Hạt Dinh Dưỡng Chuẩn Dinh Dưỡng & Cảm Quan', 'Precision Coffee × Highland Nuts & Cacao Pairing Lab')}
            </h2>
            <p className="text-xs sm:text-sm text-[#F8F5EF]/75 leading-relaxed">
              {t(
                'Chọn cách pha cà phê và khung giờ thưởng thức — hệ thống ghép trực tiếp 2 sản phẩm thật từ kho ROAR kèm chỉ số Caffeine, Kcal, Protein và tự động kích hoạt mã ROARCOMBO10 (-10%) khi thêm cả cặp.',
                'Pick your brew style and moment — we pair two live ROAR catalog items with Caffeine, Kcal, and Protein metrics plus automatic ROARCOMBO10 (-10%) combo savings.'
              )}
            </p>
          </div>

          <button
            type="button"
            onClick={() => {
              setShuffleOffset((n) => n + 1);
              gameSound.playClick();
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/18 border border-white/15 text-xs font-bold text-[#F8F5EF] cursor-pointer transition shrink-0"
          >
            <RefreshCw className="w-3.5 h-3.5 text-[#E8CA86]" />
            <span>{t('Đổi cặp gợi ý khác', 'Shuffle Pairings')}</span>
          </button>
        </div>

        {/* Step 1: Coffee Style Picker */}
        <div className="space-y-2.5">
          <p className="text-xs font-bold text-[#E8CA86] flex items-center gap-1.5">
            <Coffee className="w-3.5 h-3.5" />
            <span>{t('1. Chọn kiểu pha cà phê bạn yêu thích', '1. Choose Your Coffee Style')}</span>
          </p>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
            {COFFEE_STYLES.map((style) => {
              const active = selectedStyle === style.id;
              return (
                <button
                  key={style.id}
                  type="button"
                  onClick={() => {
                    setSelectedStyle(style.id);
                    setShuffleOffset(0);
                    gameSound.playClick();
                  }}
                  className={`p-3 rounded-xl border text-left transition cursor-pointer ${
                    active
                      ? 'bg-[#C6A667] text-[#081710] border-[#E8CA86] shadow-md'
                      : 'bg-white/6 hover:bg-white/12 text-white border-white/12'
                  }`}
                >
                  <p className="text-xs font-black leading-tight">{t(style.vi, style.en)}</p>
                  <p className={`text-[10.5px] mt-1 leading-snug ${active ? 'text-[#081710]/75' : 'text-white/60'}`}>
                    {t(style.subVi, style.subEn)}
                  </p>
                </button>
              );
            })}
          </div>
        </div>

        {/* Step 2: Occasion Picker */}
        <div className="space-y-2.5">
          <p className="text-xs font-bold text-[#E8CA86] flex items-center gap-1.5">
            <Nut className="w-3.5 h-3.5" />
            <span>{t('2. Chọn mục tiêu & thời điểm thưởng thức', '2. Choose Occasion & Nutrition Goal')}</span>
          </p>
          <div className="flex flex-wrap gap-2">
            {OCCASIONS.map((occ) => {
              const active = selectedOccasion === occ.id;
              return (
                <button
                  key={occ.id}
                  type="button"
                  onClick={() => {
                    setSelectedOccasion(occ.id);
                    setShuffleOffset(0);
                    gameSound.playClick();
                  }}
                  className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition cursor-pointer ${
                    active
                      ? 'bg-emerald-400 text-[#071A12] border-emerald-300'
                      : 'bg-white/6 hover:bg-white/12 text-white/85 border-white/12'
                  }`}
                >
                  {t(occ.vi, occ.en)}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Results: Top 3 Live Pairings */}
      {loading ? (
        <div className="rounded-2xl border border-[#202020]/10 dark:border-white/10 bg-white dark:bg-[#131F19] p-8 text-center text-sm text-[#202020]/65 dark:text-white/65">
          {t('Đang đồng bộ kho Cà Phê & 22 dòng Hạt Dinh Dưỡng ROAR...', 'Syncing live Coffee & 22 Highland Nuts catalog...')}
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          {combos.map((combo, idx) => {
            const coffeeVnd = getEffectiveVnd(combo.coffee);
            const snackVnd = getEffectiveVnd(combo.snack);
            const coffeeUsd = getEffectiveUsd(combo.coffee);
            const snackUsd = getEffectiveUsd(combo.snack);
            const totalVnd = coffeeVnd + snackVnd;
            const totalUsd = Number((coffeeUsd + snackUsd).toFixed(2));
            const discountedVnd = Math.round(totalVnd * 0.9);
            const discountedUsd = Number((totalUsd * 0.9).toFixed(2));
            const isAdded = addedComboId === combo.id;
            const coffeeBarcode = getProductBarcode(combo.coffee);
            const snackBarcode = getProductBarcode(combo.snack);

            return (
              <article
                key={combo.id}
                className={`rounded-2xl bg-white dark:bg-[#131F19] border p-5 flex flex-col justify-between gap-4 shadow-sm transition hover:shadow-md ${
                  idx === 0
                    ? 'border-[#C6A667] ring-1 ring-[#C6A667]/35'
                    : 'border-[#202020]/10 dark:border-white/10'
                }`}
              >
                <div className="space-y-4">
                  {/* Top Header */}
                  <div className="flex items-center justify-between gap-2">
                    <span className="px-2.5 py-1 rounded-lg bg-[#00552B] text-white text-[11px] font-bold">
                      {t(combo.tagVi, combo.tagEn)}
                    </span>
                    <span className="text-xs font-black text-[#00552B] dark:text-[#E8CA86] tabular-nums">
                      {combo.matchScore}% {t('Khớp Gu', 'Match')}
                    </span>
                  </div>

                  {/* Paired 2 Real Products */}
                  <div className="grid grid-cols-2 gap-2.5">
                    {[
                      { item: combo.coffee, label: t('Cà Phê', 'Coffee'), barcode: coffeeBarcode },
                      { item: combo.snack, label: t('Hạt / Cacao', 'Nut / Cacao'), barcode: snackBarcode },
                    ].map(({ item, label, barcode }) => (
                      <Link
                        key={item.id}
                        to={localePath(`/product/${item.slug}`)}
                        className="group rounded-xl bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/8 dark:border-white/8 p-2.5 flex flex-col gap-2 hover:border-[#00552B] dark:hover:border-[#C6A667] transition"
                      >
                        <div className="relative aspect-square rounded-lg overflow-hidden bg-white dark:bg-[#16221C]">
                          <MediaImage
                            imageKey={item.image_key}
                            alt={isVi ? item.name_vi : item.name_en}
                            className="w-full h-full object-cover group-hover:scale-105 transition duration-300"
                          />
                          <span className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded bg-black/70 text-[9.5px] font-bold text-[#E8CA86]">
                            {label}
                          </span>
                        </div>
                        <div className="space-y-0.5 min-w-0">
                          <h3 className="text-xs font-bold text-[#202020] dark:text-[#F1EFEA] line-clamp-2 leading-snug">
                            {isVi ? item.name_vi : item.name_en}
                          </h3>
                          <p className="text-[11px] font-bold text-[#00552B] dark:text-[#C6A667] tabular-nums">
                            {formatPrice(getEffectiveVnd(item), getEffectiveUsd(item))}
                          </p>
                          {barcode && (
                            <p className="text-[9.5px] font-mono text-[#202020]/50 dark:text-white/45 flex items-center gap-1 truncate">
                              <ScanBarcode className="w-2.5 h-2.5 shrink-0" />
                              <span className="truncate">{barcode}</span>
                            </p>
                          )}
                        </div>
                      </Link>
                    ))}
                  </div>

                  {/* Sensory Synergy Note */}
                  <p className="text-xs text-[#202020]/75 dark:text-[#F1EFEA]/75 leading-relaxed bg-[#F8F5EF] dark:bg-[#0E1512] rounded-xl p-3 border border-[#202020]/8 dark:border-white/8">
                    {isVi ? combo.synergyVi : combo.synergyEn}
                  </p>

                  {/* 4 Nutrition & Energy Metrics */}
                  <div className="grid grid-cols-4 gap-1.5 text-center">
                    <div className="rounded-lg bg-[#00552B]/8 dark:bg-white/5 p-2">
                      <Zap className="w-3.5 h-3.5 mx-auto text-[#00552B] dark:text-[#C6A667]" />
                      <p className="text-xs font-black font-mono tabular-nums mt-0.5">{combo.caffeineMg}mg</p>
                      <p className="text-[9.5px] text-[#202020]/60 dark:text-white/55">Caffeine</p>
                    </div>
                    <div className="rounded-lg bg-[#00552B]/8 dark:bg-white/5 p-2">
                      <Flame className="w-3.5 h-3.5 mx-auto text-amber-600 dark:text-amber-400" />
                      <p className="text-xs font-black font-mono tabular-nums mt-0.5">{combo.kcal}</p>
                      <p className="text-[9.5px] text-[#202020]/60 dark:text-white/55">Kcal</p>
                    </div>
                    <div className="rounded-lg bg-[#00552B]/8 dark:bg-white/5 p-2">
                      <Nut className="w-3.5 h-3.5 mx-auto text-emerald-700 dark:text-emerald-400" />
                      <p className="text-xs font-black font-mono tabular-nums mt-0.5">{combo.proteinG}g</p>
                      <p className="text-[9.5px] text-[#202020]/60 dark:text-white/55">Protein</p>
                    </div>
                    <div className="rounded-lg bg-[#00552B]/8 dark:bg-white/5 p-2">
                      <Coffee className="w-3.5 h-3.5 mx-auto text-[#00552B] dark:text-[#C6A667]" />
                      <p className="text-xs font-black font-mono tabular-nums mt-0.5">{combo.focusHours}</p>
                      <p className="text-[9.5px] text-[#202020]/60 dark:text-white/55">{t('Tỉnh táo', 'Focus')}</p>
                    </div>
                  </div>
                </div>

                {/* Pricing & 1-Click Combo Cart CTA */}
                <div className="pt-3 border-t border-[#202020]/10 dark:border-white/10 space-y-2.5">
                  <div className="flex items-baseline justify-between gap-2">
                    <div>
                      <p className="text-[10.5px] text-[#202020]/55 dark:text-white/55">
                        {t('Giá Combo (-10% ROARCOMBO10)', 'Combo Price (-10% ROARCOMBO10)')}
                      </p>
                      <div className="flex items-baseline gap-2">
                        <span className="text-base font-black text-[#00552B] dark:text-[#E8CA86] tabular-nums">
                          {formatPrice(discountedVnd, discountedUsd)}
                        </span>
                        <span className="text-xs line-through text-[#202020]/45 dark:text-white/40 tabular-nums">
                          {formatPrice(totalVnd, totalUsd)}
                        </span>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleShareCombo(combo)}
                      title={t('Chia sẻ công thức Pairing', 'Share Pairing')}
                      className="p-2 rounded-lg border border-[#202020]/12 dark:border-white/12 hover:border-[#00552B] dark:hover:border-[#C6A667] text-[#202020]/70 dark:text-white/75 cursor-pointer"
                    >
                      {copiedId === combo.id ? (
                        <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                      ) : (
                        <Share2 className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleAddComboToCart(combo)}
                    className={`w-full py-2.5 px-4 rounded-xl text-xs font-black inline-flex items-center justify-center gap-2 cursor-pointer transition ${
                      isAdded
                        ? 'bg-emerald-600 text-white'
                        : 'bg-[#00552B] hover:bg-[#003D25] text-white'
                    }`}
                  >
                    {isAdded ? <Check className="w-4 h-4" /> : <ShoppingBag className="w-4 h-4 text-[#E8CA86]" />}
                    <span>
                      {isAdded
                        ? t('Đã thêm Combo vào giỏ!', 'Combo Added!')
                        : t('Thêm Combo Pairing (-10%) vào giỏ', 'Add Pairing Combo (-10%)')}
                    </span>
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
};

export default CoffeeNutsPairingLab;
