import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, Copy, CreditCard, Gift, Search } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { useI18n } from '../i18n/I18nContext';

const AMOUNTS = [200000, 500000, 1000000, 2000000] as const;

const THEMES = [
  {
    id: 'emerald_gold',
    label: 'Lục Bảo Ép Kim',
    surface: 'bg-gradient-to-br from-[#004422] via-[#00552B] to-[#002B16] text-white border-[#C6A667]/50',
    accent: 'text-[#E7C983]',
  },
  {
    id: 'obsidian_noir',
    label: 'Đen Huyền Reserve',
    surface: 'bg-gradient-to-br from-[#161918] via-[#222624] to-[#0E100F] text-white border-[#C6A667]/40',
    accent: 'text-[#D6B672]',
  },
  {
    id: 'highland_terracotta',
    label: 'Đất Đỏ Tây Nguyên',
    surface: 'bg-gradient-to-br from-[#5B2A1A] via-[#7A3A24] to-[#3B190E] text-white border-[#F3D79B]/40',
    accent: 'text-[#F5D89B]',
  },
  {
    id: 'champagne_festive',
    label: 'Vàng Champagne',
    surface: 'bg-gradient-to-br from-[#F4EAD2] via-[#EBD8AD] to-[#D4B473] text-[#1D241E] border-[#8A6B2F]/40',
    accent: 'text-[#004422]',
  },
] as const;

function fmtVnd(v: number): string {
  return `${Math.round(v || 0).toLocaleString('vi-VN')} ₫`;
}

export function DigitalGiftCardPage() {
  const { user, apiFetch, showToast } = useStore();
  const { t } = useI18n();
  const [amountVnd, setAmountVnd] = useState<number>(500000);
  const [themeId, setThemeId] = useState<(typeof THEMES)[number]['id']>('emerald_gold');
  const [senderName, setSenderName] = useState(user?.fullName || '');
  const [recipientName, setRecipientName] = useState('');
  const [recipientContact, setRecipientContact] = useState('');
  const [message, setMessage] = useState('Chúc bạn mỗi sáng thêm tỉnh táo và đậm bản lĩnh cùng ROAR COFFEE.');
  const [issuing, setIssuing] = useState(false);

  const [issuedCard, setIssuedCard] = useState<any | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);

  // Balance lookup state
  const [lookupCode, setLookupCode] = useState('');
  const [lookupResult, setLookupResult] = useState<any | null>(null);
  const [lookupError, setLookupError] = useState('');
  const [lookingUp, setLookingUp] = useState(false);

  const activeTheme = THEMES.find((th) => th.id === themeId) || THEMES[0];

  const handleIssue = async (e: React.FormEvent) => {
    e.preventDefault();
    setIssuing(true);
    try {
      const res = await apiFetch('/api/gift/digital-cards/issue', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          amountVnd,
          theme: themeId,
          senderName,
          recipientName,
          recipientContact,
          message,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || 'Không thể phát hành thẻ quà tặng.');
        return;
      }
      setIssuedCard(data.card);
      showToast(`Đã phát hành thẻ ${data.card.card_code} — sử dụng trực tiếp tại trang Thanh toán.`);
    } finally {
      setIssuing(false);
    }
  };

  const handleLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!lookupCode.trim()) return;
    setLookingUp(true);
    setLookupError('');
    setLookupResult(null);
    try {
      const res = await apiFetch('/api/gift/digital-cards/lookup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ cardCode: lookupCode.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        setLookupError(data.error || 'Không tìm thấy mã thẻ.');
        return;
      }
      setLookupResult(data.card);
    } finally {
      setLookingUp(false);
    }
  };

  const handleCopyCode = (code: string) => {
    navigator.clipboard?.writeText(code).catch(() => {});
    setCopiedCode(true);
    showToast(`Đã sao chép mã thẻ ${code}`);
    setTimeout(() => setCopiedCode(false), 2000);
  };

  return (
    <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-10 space-y-10">
      <div className="space-y-2 max-w-2xl border-b border-[#202020]/10 dark:border-white/10 pb-6">
        <p className="text-xs font-medium text-[#00552B] dark:text-[#C6A667]">
          ROAR Digital e-Gift Card · Mã Đổi Trực Tiếp Tại Giỏ Hàng
        </p>
        <h1 className="text-2xl sm:text-3xl font-bold text-[#1A1F1C] dark:text-[#F4F1EA] text-balance">
          {t('Thẻ Quà Tặng Điện Tử ROAR e-Gift Card', 'ROAR Digital e-Gift Card Studio')}
        </h1>
        <p className="text-sm text-[#202020]/70 dark:text-[#F4F1EA]/70">
          {t(
            'Tùy biến thiệp chúc mừng theo mệnh giá 200k – 2 triệu đồng. Mã thẻ ROAR-GC dùng trừ tiền trực tiếp trên toàn bộ sản phẩm tại trang Thanh toán và bảo lưu số dư còn lại.',
            'Customize a digital gift card from 200k to 2M VND. Recipients redeem ROAR-GC codes directly at checkout with automatic remaining balance tracking.'
          )}
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left: Live Card Preview + Lookup */}
        <div className="lg:col-span-6 space-y-6">
          {/* Interactive Card Preview */}
          <div className={`rounded-2xl border p-6 sm:p-8 aspect-[16/10] flex flex-col justify-between shadow-lg ${activeTheme.surface}`}>
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className={`text-xs font-semibold tracking-widest uppercase ${activeTheme.accent}`}>
                  ROAR COFFEE® VIETNAM
                </p>
                <p className="text-xs opacity-75 mt-0.5">Digital e-Gift Card</p>
              </div>
              <p className="text-xl sm:text-2xl font-bold tabular-nums">{fmtVnd(amountVnd)}</p>
            </div>

            <div className="space-y-1.5 my-3">
              <p className="text-xs opacity-75">
                Gửi tặng: <strong className="opacity-100">{recipientName || 'Người thương / Đối tác'}</strong>
              </p>
              <p className="text-sm italic opacity-90 line-clamp-2">“{message || '...'}”</p>
            </div>

            <div className="flex items-end justify-between gap-2 pt-3 border-t border-current/15 text-xs">
              <span>Từ: {senderName || 'Bạn của bạn'}</span>
              <span className="font-mono font-bold tracking-wider">
                {issuedCard?.card_code || 'ROAR-GC-XXXX-XXXX'}
              </span>
            </div>
          </div>

          {/* Balance Lookup Box */}
          <form
            onSubmit={handleLookup}
            className="rounded-xl border border-[#202020]/10 dark:border-white/10 bg-white dark:bg-[#141E19] p-5 space-y-3"
          >
            <h2 className="text-sm font-bold text-[#1A1F1C] dark:text-[#F4F1EA] inline-flex items-center gap-1.5">
              <Search className="w-4 h-4 text-[#00552B] dark:text-[#C6A667]" />
              Tra cứu số dư thẻ quà tặng (ROAR-GC)
            </h2>
            <div className="flex gap-2">
              <input
                value={lookupCode}
                onChange={(e) => setLookupCode(e.target.value)}
                placeholder="Nhập mã ROAR-GC-XXXX-XXXX"
                className="flex-1 px-3 py-2 rounded-lg bg-white dark:bg-[#0D1511] border border-[#202020]/15 dark:border-white/15 font-mono text-xs uppercase"
              />
              <button
                type="submit"
                disabled={lookingUp}
                className="px-4 py-2 rounded-lg bg-[#00552B] text-white text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0"
              >
                {lookingUp ? 'Đang tra...' : 'Kiểm tra'}
              </button>
            </div>
            {lookupError && <p className="text-xs text-red-600 dark:text-red-400">{lookupError}</p>}
            {lookupResult && (
              <div className="rounded-lg bg-[#F7F5F0] dark:bg-[#0D1511] p-3.5 text-xs space-y-1 tabular-nums">
                <div className="flex justify-between">
                  <span className="font-mono font-bold text-[#00552B] dark:text-[#C6A667]">{lookupResult.card_code}</span>
                  <span className="font-semibold">
                    {lookupResult.status === 'active' ? 'Đang hoạt động' : 'Đã dùng hết'}
                  </span>
                </div>
                <p>
                  Số dư còn lại: <strong className="text-sm">{fmtVnd(lookupResult.remaining_balance_vnd)}</strong> /{' '}
                  {fmtVnd(lookupResult.initial_balance_vnd)}
                </p>
                <p className="text-[#202020]/65 dark:text-white/65">
                  Tặng {lookupResult.recipient_name} · Từ {lookupResult.sender_name}
                </p>
              </div>
            )}
          </form>
        </div>

        {/* Right: Issue Form or Issued Card Confirmation */}
        <div className="lg:col-span-6 rounded-xl border border-[#202020]/10 dark:border-white/10 bg-white dark:bg-[#141E19] p-6 space-y-5">
          {issuedCard ? (
            <div className="space-y-4">
              <div className="flex items-center gap-2 text-[#00552B] dark:text-[#7CE0AD]">
                <Gift className="w-5 h-5" />
                <h2 className="text-base font-bold">Thẻ Quà Tặng Đã Sẵn Sàng Sử Dụng</h2>
              </div>
              <div className="rounded-xl border border-[#00552B]/25 bg-[#F8F6F0] dark:bg-[#0D1511] p-4 flex items-center justify-between gap-3">
                <div>
                  <p className="text-xs text-[#202020]/60 dark:text-white/60">Mã đổi trực tiếp tại giỏ hàng</p>
                  <p className="text-lg font-mono font-bold text-[#00552B] dark:text-[#C6A667]">
                    {issuedCard.card_code}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handleCopyCode(issuedCard.card_code)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#00552B] text-white text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0"
                >
                  {copiedCode ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  {copiedCode ? 'Đã chép' : 'Sao chép mã'}
                </button>
              </div>
              <p className="text-xs text-[#202020]/70 dark:text-[#F4F1EA]/70">
                Người nhận chỉ cần nhập mã <strong>{issuedCard.card_code}</strong> vào ô Mã giảm giá / Thẻ quà tặng ở trang Thanh toán để trừ trực tiếp {fmtVnd(issuedCard.initial_balance_vnd)}.
              </p>
              <div className="flex flex-wrap gap-3 pt-2">
                <Link
                  to="/checkout"
                  className="px-4 py-2 rounded-lg bg-[#00552B] text-white text-xs font-semibold"
                >
                  Dùng thử ngay tại Thanh toán
                </Link>
                <button
                  type="button"
                  onClick={() => setIssuedCard(null)}
                  className="px-4 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 text-xs font-semibold cursor-pointer"
                >
                  Tạo thêm thẻ mới
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleIssue} className="space-y-4">
              <div className="space-y-2">
                <label className="block text-xs font-semibold text-[#202020]/70 dark:text-white/70">
                  1. Chọn mệnh giá thẻ quà tặng
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {AMOUNTS.map((amt) => (
                    <button
                      key={amt}
                      type="button"
                      onClick={() => setAmountVnd(amt)}
                      className={`py-2.5 rounded-lg border text-xs font-bold tabular-nums cursor-pointer ${
                        amountVnd === amt
                          ? 'bg-[#00552B] text-white border-[#00552B]'
                          : 'bg-white dark:bg-[#0D1511] border-[#202020]/15 dark:border-white/15'
                      }`}
                    >
                      {fmtVnd(amt)}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <label className="block text-xs font-semibold text-[#202020]/70 dark:text-white/70">
                  2. Chọn phong cách thiết kế thiệp
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {THEMES.map((th) => (
                    <button
                      key={th.id}
                      type="button"
                      onClick={() => setThemeId(th.id)}
                      className={`py-2 px-3 rounded-lg border text-xs font-semibold cursor-pointer text-left ${
                        themeId === th.id
                          ? 'border-[#00552B] bg-[#00552B]/10 text-[#00552B] dark:text-[#C6A667]'
                          : 'border-[#202020]/15 dark:border-white/15'
                      }`}
                    >
                      {th.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                <div>
                  <label className="block text-xs font-medium text-[#202020]/70 dark:text-white/70 mb-1">
                    Tên người tặng *
                  </label>
                  <input
                    required
                    value={senderName}
                    onChange={(e) => setSenderName(e.target.value)}
                    placeholder="Nguyễn Hoàng Minh"
                    className="w-full px-3 py-2 rounded-lg bg-white dark:bg-[#0D1511] border border-[#202020]/15 dark:border-white/15"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#202020]/70 dark:text-white/70 mb-1">
                    Tên người nhận *
                  </label>
                  <input
                    required
                    value={recipientName}
                    onChange={(e) => setRecipientName(e.target.value)}
                    placeholder="Trần Thanh Thảo"
                    className="w-full px-3 py-2 rounded-lg bg-white dark:bg-[#0D1511] border border-[#202020]/15 dark:border-white/15"
                  />
                </div>
              </div>

              <div className="text-sm">
                <label className="block text-xs font-medium text-[#202020]/70 dark:text-white/70 mb-1">
                  Email hoặc SĐT Zalo người nhận (tùy chọn)
                </label>
                <input
                  value={recipientContact}
                  onChange={(e) => setRecipientContact(e.target.value)}
                  placeholder="0909 123 456 / email@domain.com"
                  className="w-full px-3 py-2 rounded-lg bg-white dark:bg-[#0D1511] border border-[#202020]/15 dark:border-white/15"
                />
              </div>

              <div className="text-sm">
                <label className="block text-xs font-medium text-[#202020]/70 dark:text-white/70 mb-1">
                  Lời chúc trên thiệp
                </label>
                <textarea
                  rows={2}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-white dark:bg-[#0D1511] border border-[#202020]/15 dark:border-white/15"
                />
              </div>

              <button
                type="submit"
                disabled={issuing}
                className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-[#00552B] hover:bg-[#003D25] disabled:opacity-50 text-white text-sm font-semibold cursor-pointer"
              >
                <CreditCard className="w-4 h-4" />
                {issuing ? 'Đang phát hành mã thẻ...' : `Phát Hành Thẻ Quà Tặng (${fmtVnd(amountVnd)})`}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
