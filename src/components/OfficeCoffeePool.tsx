import React, { useEffect, useMemo, useState } from 'react';
import QRCode from 'qrcode';
import {
  Calendar,
  Check,
  Coffee,
  Copy,
  Plus,
  ShoppingBag,
  Trash2,
  Users,
  Wallet,
} from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { type Product, useStore } from '../context/StoreContext';
import { fetchProductsWithFallback } from '../lib/staticFallback';

type BrewStyle = 'phin' | 'espresso' | 'v60' | 'coldbrew';

interface OfficeMember {
  id: string;
  name: string;
  cupsPerDay: number;
  brewStyle: BrewStyle;
}

const DOSE_GRAMS: Record<BrewStyle, { g: number; labelVi: string; labelEn: string }> = {
  phin: { g: 22, labelVi: 'Phin (22g)', labelEn: 'Phin (22g)' },
  espresso: { g: 18, labelVi: 'Espresso (18g)', labelEn: 'Espresso (18g)' },
  v60: { g: 15, labelVi: 'Pour-Over (15g)', labelEn: 'V60 (15g)' },
  coldbrew: { g: 20, labelVi: 'Cold Brew (20g)', labelEn: 'Cold Brew (20g)' },
};

const DEFAULT_MEMBERS: OfficeMember[] = [
  { id: 'u1', name: 'Minh Anh (Lead)', cupsPerDay: 2, brewStyle: 'espresso' },
  { id: 'u2', name: 'Hoàng Nam (Dev)', cupsPerDay: 2, brewStyle: 'phin' },
  { id: 'u3', name: 'Thảo Vy (Design)', cupsPerDay: 1, brewStyle: 'v60' },
  { id: 'u4', name: 'Quốc Bảo (Ops)', cupsPerDay: 1, brewStyle: 'phin' },
];

export const OfficeCoffeePool: React.FC = () => {
  const { lang, t } = useI18n();
  const isVi = lang === 'vi';
  const { addToCart, showToast } = useStore();

  const [teamName, setTeamName] = useState('Team Product & Tech');
  const [workDays, setWorkDays] = useState(22);
  const [splitMode, setSplitMode] = useState<'proportional' | 'equal'>('proportional');
  const [bankNote, setBankNote] = useState('Vietcombank 0123456789 - NGUYEN MINH ANH');
  const [members, setMembers] = useState<OfficeMember[]>(DEFAULT_MEMBERS);
  const [newMemberName, setNewMemberName] = useState('');
  const [newCups, setNewCups] = useState(1);
  const [newStyle, setNewStyle] = useState<BrewStyle>('espresso');

  const [products, setProducts] = useState<Product[]>([]);
  const [selectedSlug, setSelectedSlug] = useState<string>('');
  const [copiedSummary, setCopiedSummary] = useState(false);
  const [qrUrl, setQrUrl] = useState('');

  useEffect(() => {
    fetchProductsWithFallback()
      .then((list) => {
        const coffeeBeans = (Array.isArray(list) ? list : []).filter(
          (p) => p.status === 'active' && (p.category === 'roasted' || p.price_vnd >= 150000) && p.sub_category !== 'Gift Voucher'
        );
        setProducts(coffeeBeans);
        if (coffeeBeans.length > 0) setSelectedSlug(coffeeBeans[0].slug);
      })
      .catch(() => {});
  }, []);

  const selectedProduct = useMemo(
    () => products.find((p) => p.slug === selectedSlug) || products[0] || null,
    [products, selectedSlug]
  );

  // Calculations
  const calc = useMemo(() => {
    const memberStats = members.map((m) => {
      const dose = DOSE_GRAMS[m.brewStyle].g;
      const monthlyCups = m.cupsPerDay * workDays;
      const monthlyGrams = monthlyCups * dose;
      return { ...m, dose, monthlyCups, monthlyGrams };
    });

    const totalGrams = memberStats.reduce((s, m) => s + m.monthlyGrams, 0);
    const totalCups = memberStats.reduce((s, m) => s + m.monthlyCups, 0);
    const recommendedKg = Math.max(1, Math.ceil((totalGrams * 1.08) / 1000)); // +8% safety buffer

    // Determine unit price per kg (support bulk pricing tiers if present)
    let unitPriceVnd = selectedProduct?.price_vnd || 360000;
    if (selectedProduct?.pricing_tiers && selectedProduct.pricing_tiers.length > 0) {
      const sorted = [...selectedProduct.pricing_tiers].sort((a, b) => b.minKg - a.minKg);
      const matchedTier = sorted.find((tier) => recommendedKg >= tier.minKg);
      if (matchedTier) unitPriceVnd = matchedTier.priceVnd;
    }

    const totalBillVnd = recommendedKg * unitPriceVnd;
    const costPerCupVnd = totalCups > 0 ? Math.round(totalBillVnd / totalCups) : 0;
    const daysPerKg = totalGrams > 0 ? Math.max(3, Math.round((1000 / (totalGrams / workDays)))) : 10;

    const shares = memberStats.map((m) => {
      const ratio =
        splitMode === 'equal' || totalGrams === 0
          ? 1 / Math.max(1, members.length)
          : m.monthlyGrams / totalGrams;
      return {
        ...m,
        sharePct: Math.round(ratio * 100),
        shareVnd: Math.round((totalBillVnd * ratio) / 1000) * 1000,
      };
    });

    return {
      totalGrams,
      totalCups,
      recommendedKg,
      unitPriceVnd,
      totalBillVnd,
      costPerCupVnd,
      daysPerKg,
      shares,
    };
  }, [members, workDays, selectedProduct, splitMode]);

  const summaryText = useMemo(() => {
    const productTitle = selectedProduct ? (isVi ? selectedProduct.name_vi : selectedProduct.name_en) : 'ROAR Coffee 1kg';
    const lines = [
      `☕ CHỐT KÈO CÀ PHÊ THÁNG — ${teamName.toUpperCase()}`,
      `• Dòng hạt: ${productTitle} × ${calc.recommendedKg} kg (${calc.unitPriceVnd.toLocaleString('vi-VN')}₫/kg)`,
      `• Tổng bill: ${calc.totalBillVnd.toLocaleString('vi-VN')}₫ (~${calc.costPerCupVnd.toLocaleString('vi-VN')}₫/ly cho ${calc.totalCups} ly/${workDays} ngày)`,
      `• Nhịp tiếp hạt: cứ ${calc.daysPerKg} ngày làm việc hết 1kg`,
      `---`,
      ...calc.shares.map(
        (m) => `• ${m.name}: ${m.shareVnd.toLocaleString('vi-VN')}₫ (${m.monthlyCups} ly · ${m.sharePct}%)`
      ),
      `---`,
      `💳 Chuyển khoản quỹ: ${bankNote}`,
    ];
    return lines.join('\n');
  }, [bankNote, calc, isVi, selectedProduct, teamName, workDays]);

  useEffect(() => {
    QRCode.toDataURL(summaryText.slice(0, 420), { width: 150, margin: 1, color: { dark: '#003D25', light: '#FFFFFF' } })
      .then((u) => setQrUrl(u))
      .catch(() => {});
  }, [summaryText]);

  const addMember = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMemberName.trim()) return;
    setMembers((prev) => [
      ...prev,
      {
        id: `m-${Date.now().toString(36)}`,
        name: newMemberName.trim(),
        cupsPerDay: Math.max(0.5, Number(newCups) || 1),
        brewStyle: newStyle,
      },
    ]);
    setNewMemberName('');
  };

  const handleCopySummary = () => {
    navigator.clipboard?.writeText(summaryText).catch(() => {});
    setCopiedSummary(true);
    showToast(t('Đã chép bảng chia bill — dán thẳng vào nhóm Zalo/Slack văn phòng!', 'Copied bill breakdown for Zalo/Slack!'));
    window.setTimeout(() => setCopiedSummary(false), 2200);
  };

  const handleAddTeamOrderToCart = () => {
    if (!selectedProduct) return;
    addToCart({
      productId: selectedProduct.id,
      slug: selectedProduct.slug,
      sku: selectedProduct.sku,
      nameVi: selectedProduct.name_vi,
      nameEn: selectedProduct.name_en,
      variantLabel: '1 kg',
      unitPriceVnd: calc.unitPriceVnd,
      unitPriceUsd: selectedProduct.price_usd,
      quantity: calc.recommendedKg,
      imageKey: selectedProduct.image_key,
      unit: 'kg',
      pricingTiers: selectedProduct.pricing_tiers,
    });
    showToast(
      t(
        `Đã nạp ${calc.recommendedKg}kg ${selectedProduct.name_vi} cho ${teamName} vào giỏ hàng!`,
        `Added ${calc.recommendedKg}kg of ${selectedProduct.name_en} to cart!`
      )
    );
  };

  return (
    <section className="space-y-6">
      <div className="bg-white dark:bg-[#16221C] rounded-2xl border border-[#202020]/10 dark:border-white/10 overflow-hidden grid grid-cols-1 lg:grid-cols-12">
        {/* LEFT: Team Roster & Coffee Selection */}
        <div className="lg:col-span-7 p-6 sm:p-8 space-y-6 border-b lg:border-b-0 lg:border-r border-[#202020]/10 dark:border-white/10">
          <div className="space-y-1.5">
            <p className="text-xs font-mono font-semibold uppercase tracking-[0.15em] text-[#00552B] dark:text-[#C6A667] inline-flex items-center gap-1.5">
              <Users className="w-3.5 h-3.5" />
              <span>{t('Office Coffee Pool · Quỹ Cà Phê Văn Phòng', 'Office Coffee Pool · Team Bill & Restock Splitter')}</span>
            </p>
            <h2 className="text-xl sm:text-2xl font-bold text-[#202020] dark:text-[#F1EFEA]">
              {t('Chia Bill Đều & Tính Lịch Tiếp Hạt Cho Nhóm Văn Phòng', 'Split Monthly Bean Bills & Plan Office Restocks')}
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            <div className="sm:col-span-2">
              <label className="block font-semibold opacity-75 mb-1">{t('Tên phòng ban / nhóm', 'Team / Department Name')}</label>
              <input
                value={teamName}
                onChange={(e) => setTeamName(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-[#FAF7F0] dark:bg-[#0E1512] border border-[#202020]/15 dark:border-white/15 font-semibold"
              />
            </div>
            <div>
              <label className="block font-semibold opacity-75 mb-1">{t('Ngày làm việc / tháng', 'Workdays / Month')}</label>
              <input
                type="number"
                min={10}
                max={30}
                value={workDays}
                onChange={(e) => setWorkDays(Math.max(10, Math.min(30, Number(e.target.value) || 22)))}
                className="w-full px-3 py-2 rounded-lg bg-[#FAF7F0] dark:bg-[#0E1512] border border-[#202020]/15 dark:border-white/15 font-mono font-bold tabular-nums"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div>
              <label className="block font-semibold opacity-75 mb-1">{t('Chọn dòng hạt ROAR cho team', 'Select ROAR Coffee Lot')}</label>
              <select
                value={selectedSlug}
                onChange={(e) => setSelectedSlug(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-[#FAF7F0] dark:bg-[#0E1512] border border-[#202020]/15 dark:border-white/15 font-semibold"
              >
                {products.map((p) => (
                  <option key={p.slug} value={p.slug}>
                    {isVi ? p.name_vi : p.name_en} ({p.price_vnd.toLocaleString('vi-VN')}₫)
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-semibold opacity-75 mb-1">{t('Cách chia quỹ đóng góp', 'Split Mode')}</label>
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => setSplitMode('proportional')}
                  className={`py-2 px-2.5 rounded-lg border font-semibold cursor-pointer ${
                    splitMode === 'proportional'
                      ? 'bg-[#00552B] text-white border-[#00552B]'
                      : 'bg-[#FAF7F0] dark:bg-[#0E1512] border-[#202020]/15 dark:border-white/15'
                  }`}
                >
                  {t('Theo số ly uống', 'By Consumption')}
                </button>
                <button
                  type="button"
                  onClick={() => setSplitMode('equal')}
                  className={`py-2 px-2.5 rounded-lg border font-semibold cursor-pointer ${
                    splitMode === 'equal'
                      ? 'bg-[#00552B] text-white border-[#00552B]'
                      : 'bg-[#FAF7F0] dark:bg-[#0E1512] border-[#202020]/15 dark:border-white/15'
                  }`}
                >
                  {t('Chia đều đầu người', 'Equal Split')}
                </button>
              </div>
            </div>
          </div>

          {/* Add Member Form */}
          <form onSubmit={addMember} className="grid grid-cols-1 sm:grid-cols-12 gap-2 text-xs pt-2 border-t border-[#202020]/10 dark:border-white/10">
            <input
              value={newMemberName}
              onChange={(e) => setNewMemberName(e.target.value)}
              placeholder={t('Thêm thành viên (VD: Anh Tuấn)', 'Add teammate name')}
              className="sm:col-span-5 px-3 py-2 rounded-lg bg-[#FAF7F0] dark:bg-[#0E1512] border border-[#202020]/15 dark:border-white/15"
            />
            <select
              value={newStyle}
              onChange={(e) => setNewStyle(e.target.value as BrewStyle)}
              className="sm:col-span-3 px-2 py-2 rounded-lg bg-[#FAF7F0] dark:bg-[#0E1512] border border-[#202020]/15 dark:border-white/15"
            >
              {(Object.keys(DOSE_GRAMS) as BrewStyle[]).map((k) => (
                <option key={k} value={k}>
                  {isVi ? DOSE_GRAMS[k].labelVi : DOSE_GRAMS[k].labelEn}
                </option>
              ))}
            </select>
            <input
              type="number"
              min={1}
              max={6}
              value={newCups}
              onChange={(e) => setNewCups(Number(e.target.value))}
              aria-label="Cups per day"
              className="sm:col-span-2 px-2 py-2 rounded-lg bg-[#FAF7F0] dark:bg-[#0E1512] border border-[#202020]/15 dark:border-white/15 font-mono font-bold text-center"
            />
            <button
              type="submit"
              className="sm:col-span-2 py-2 px-3 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white font-bold inline-flex items-center justify-center gap-1 cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{t('Thêm', 'Add')}</span>
            </button>
          </form>

          {/* Member Table */}
          <div className="space-y-2">
            {calc.shares.map((m) => (
              <div
                key={m.id}
                className="rounded-xl bg-[#FAF7F0] dark:bg-[#0E1512] border border-[#202020]/10 dark:border-white/10 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs"
              >
                <div className="min-w-0">
                  <p className="font-bold text-[#202020] dark:text-[#F1EFEA]">{m.name}</p>
                  <p className="text-[11px] opacity-65 tabular-nums">
                    {m.cupsPerDay} {t('ly/ngày', 'cups/day')} · {isVi ? DOSE_GRAMS[m.brewStyle].labelVi : DOSE_GRAMS[m.brewStyle].labelEn} · {(m.monthlyGrams / 1000).toFixed(2)}kg
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <div className="text-right tabular-nums">
                    <p className="font-mono font-extrabold text-sm text-[#00552B] dark:text-[#C6A667]">
                      {m.shareVnd.toLocaleString('vi-VN')} ₫
                    </p>
                    <p className="text-[10px] opacity-60">{m.sharePct}% quỹ</p>
                  </div>
                  {members.length > 1 && (
                    <button
                      type="button"
                      onClick={() => setMembers((prev) => prev.filter((item) => item.id !== m.id))}
                      className="p-1.5 rounded border border-[#202020]/12 dark:border-white/12 hover:text-red-600 cursor-pointer"
                      aria-label="Remove member"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>

          <div className="text-xs">
            <label className="block font-semibold opacity-75 mb-1">{t('Tài khoản thủ quỹ nhận chia bill', 'Collector Bank / Momo Info')}</label>
            <input
              value={bankNote}
              onChange={(e) => setBankNote(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-[#FAF7F0] dark:bg-[#0E1512] border border-[#202020]/15 dark:border-white/15 font-mono"
            />
          </div>
        </div>

        {/* RIGHT: Live Monthly Pool Receipt & 1-Tap Cart/Zalo Actions */}
        <div className="lg:col-span-5 bg-gradient-to-br from-[#00331E] via-[#004425] to-[#0D2118] text-[#F8F5EF] p-6 sm:p-8 flex flex-col justify-between gap-6">
          <div className="space-y-5">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-mono uppercase tracking-[0.15em] text-[#C6A667] inline-flex items-center gap-1.5">
                <Wallet className="w-3.5 h-3.5" />
                {t('TỔNG KẾT QUỸ THÁNG', 'MONTHLY POOL SUMMARY')}
              </span>
              <span className="text-xs font-mono text-[#F8F5EF]/70 tabular-nums">{members.length} {t('người', 'members')}</span>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-xl bg-black/25 border border-white/12 p-3.5">
                <span className="text-[10px] font-mono uppercase text-[#C6A667] block">{t('Nên đặt mỗi tháng', 'Monthly Order')}</span>
                <p className="text-2xl font-mono font-extrabold tabular-nums mt-0.5">{calc.recommendedKg} kg</p>
                <span className="text-[11px] opacity-70 tabular-nums">({(calc.totalGrams / 1000).toFixed(2)}kg + 8% dự phòng)</span>
              </div>
              <div className="rounded-xl bg-black/25 border border-white/12 p-3.5">
                <span className="text-[10px] font-mono uppercase text-[#C6A667] block">{t('Giá chỉ còn / ly', 'Cost Per Cup')}</span>
                <p className="text-2xl font-mono font-extrabold tabular-nums mt-0.5 text-[#E7C983]">
                  {calc.costPerCupVnd.toLocaleString('vi-VN')}₫
                </p>
                <span className="text-[11px] opacity-70 tabular-nums">{calc.totalCups} {t('ly/tháng', 'cups/mo')}</span>
              </div>
            </div>

            <div className="rounded-xl bg-black/25 border border-[#C6A667]/35 p-4 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="opacity-75">{t('Tổng quỹ cà phê cả nhóm', 'Total Monthly Team Bill')}</span>
                <span className="font-mono text-xl font-extrabold text-[#E7C983] tabular-nums">
                  {calc.totalBillVnd.toLocaleString('vi-VN')} ₫
                </span>
              </div>
              <div className="flex items-center justify-between text-xs pt-2 border-t border-white/10">
                <span className="inline-flex items-center gap-1.5 opacity-80">
                  <Calendar className="w-3.5 h-3.5 text-[#C6A667]" />
                  {t('Nhịp tiếp hạt định kỳ', 'Restock Cadence')}
                </span>
                <span className="font-mono font-bold tabular-nums">
                  {t(`Mỗi ${calc.daysPerKg} ngày hết 1kg`, `1kg every ${calc.daysPerKg} days`)}
                </span>
              </div>
            </div>

            <div className="rounded-xl bg-black/20 border border-white/12 p-3.5 flex items-center gap-3.5">
              {qrUrl && <img src={qrUrl} alt="Bill QR" className="w-20 h-20 rounded-lg bg-white p-1 shrink-0" />}
              <div className="text-xs space-y-1">
                <p className="font-bold text-[#E7C983] inline-flex items-center gap-1">
                  <Coffee className="w-3.5 h-3.5" />
                  {t('Mã QR tóm tắt kèo quỹ', 'Team Pool QR Summary')}
                </p>
                <p className="opacity-75 leading-relaxed">
                  {t('Quét hoặc chép tin nhắn bên dưới gửi thẳng vào nhóm Zalo/Slack để mọi người chuyển khoản nhanh.', 'Scan or copy the itemized breakdown below straight into your team chat.')}
                </p>
              </div>
            </div>
          </div>

          <div className="space-y-2.5">
            <button
              type="button"
              onClick={handleAddTeamOrderToCart}
              className="w-full py-3 px-4 rounded-xl bg-[#C6A667] hover:bg-[#b59556] text-[#111111] font-extrabold text-xs sm:text-sm inline-flex items-center justify-center gap-2 cursor-pointer transition-colors whitespace-nowrap"
            >
              <ShoppingBag className="w-4 h-4" />
              <span>{t(`Đặt gộp ${calc.recommendedKg}kg cho cả nhóm ngay`, `Add Team Order (${calc.recommendedKg}kg) to Cart`)}</span>
            </button>
            <button
              type="button"
              onClick={handleCopySummary}
              className="w-full py-2.5 px-4 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 text-white font-bold text-xs inline-flex items-center justify-center gap-2 cursor-pointer transition-colors whitespace-nowrap"
            >
              {copiedSummary ? <Check className="w-4 h-4 text-[#C6A667]" /> : <Copy className="w-4 h-4 text-[#C6A667]" />}
              <span>{copiedSummary ? t('Đã chép bảng chia tiền!', 'Copied Breakdown!') : t('Chép bảng chia bill gửi Zalo / Slack', 'Copy Bill Summary for Team Chat')}</span>
            </button>
          </div>
        </div>
      </div>
    </section>
  );
};
