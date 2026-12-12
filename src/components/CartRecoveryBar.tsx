import React, { useMemo, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ArrowRight, Check, Copy, ShoppingBag, Truck, X } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { useStore } from '../context/StoreContext';

const FREESHIP_THRESHOLD_VND = 500000;

export const CartRecoveryBar: React.FC = () => {
  const { pathname } = useLocation();
  const { t, localePath } = useI18n();
  const { cart, cartOpen, setCartOpen, formatPrice, showToast } = useStore();
  const [dismissed, setDismissed] = useState(false);
  const [copiedZalo, setCopiedZalo] = useState(false);

  const cleanPath = pathname.replace(/^\/en(?=\/|$)/, '') || '/';

  const hiddenRoute =
    cleanPath.startsWith('/admin') ||
    cleanPath.startsWith('/ops') ||
    cleanPath === '/cart' ||
    cleanPath === '/checkout';

  const summary = useMemo(() => {
    const count = cart.reduce((sum, item) => sum + item.quantity, 0);
    const subtotalVnd = cart.reduce((sum, item) => sum + item.unitPriceVnd * item.quantity, 0);
    const remainingFreeship = Math.max(0, FREESHIP_THRESHOLD_VND - subtotalVnd);
    return { count, subtotalVnd, remainingFreeship };
  }, [cart]);

  if (dismissed || hiddenRoute || cartOpen || summary.count === 0) {
    return null;
  }

  const handleCopyCartForZalo = async () => {
    const lines = [
      '🛒 GIỎ HÀNG ĐÃ LƯU — ROAR COFFEE®',
      ...cart.map(
        (item) =>
          `• ${item.nameVi} (${item.variantLabel}) × ${item.quantity} = ${Math.round(
            item.unitPriceVnd * item.quantity
          ).toLocaleString('vi-VN')}₫`
      ),
      `👉 Tạm tính: ${Math.round(summary.subtotalVnd).toLocaleString('vi-VN')}₫`,
      '🔗 Quay lại thanh toán nhanh: https://roarcoffee.vn/checkout',
    ];
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      setCopiedZalo(true);
      showToast(
        t(
          'Đã sao chép giỏ hàng — dán lưu vào Zalo hoặc gửi đồng nghiệp đặt chung ngay!',
          'Cart summary copied — paste into Zalo or share with your team!'
        )
      );
      setTimeout(() => setCopiedZalo(false), 2200);
    } catch {
      showToast(t('Không thể sao chép tự động lúc này.', 'Could not copy automatically.'));
    }
  };

  return (
    <div
      role="region"
      aria-label={t('Thanh nhắc giỏ hàng chưa thanh toán', 'Saved cart recovery bar')}
      className="fixed bottom-3 left-3 right-3 sm:left-1/2 sm:right-auto sm:-translate-x-1/2 z-40 sm:w-[min(760px,calc(100vw-2rem))] rounded-2xl bg-[#071A12]/95 backdrop-blur-md text-white border border-[#C6A667]/45 shadow-2xl px-3.5 py-2.5 sm:px-4 sm:py-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <button
          type="button"
          onClick={() => setCartOpen(true)}
          className="flex items-center gap-2.5 text-left min-w-0 cursor-pointer group"
        >
          <div className="w-9 h-9 rounded-xl bg-[#00552B] border border-[#C6A667]/40 flex items-center justify-center shrink-0 relative">
            <ShoppingBag className="w-4 h-4 text-[#E5C98B]" />
            <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[#C6A667] text-[#111111] font-mono text-[10px] font-extrabold flex items-center justify-center">
              {summary.count}
            </span>
          </div>
          <div className="min-w-0">
            <p className="text-xs font-bold text-white truncate tabular-nums">
              {t('Giỏ đang giữ', 'Saved cart')}: <span className="text-[#E5C98B]">{formatPrice(summary.subtotalVnd)}</span>
            </p>
            <p className="text-[11px] text-emerald-200/85 truncate flex items-center gap-1 tabular-nums">
              <Truck className="w-3 h-3 shrink-0 text-[#C6A667]" />
              {summary.remainingFreeship > 0
                ? t(
                    `Thêm ${formatPrice(summary.remainingFreeship)} để nhận Freeship 0₫`,
                    `Add ${formatPrice(summary.remainingFreeship)} for Free Shipping`
                  )
                : t('Đã đạt Freeship 0₫ toàn quốc!', 'Qualified for Free Shipping!')}
            </p>
          </div>
        </button>

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0 ml-auto">
          <button
            type="button"
            onClick={handleCopyCartForZalo}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-[11px] font-semibold text-emerald-100 cursor-pointer transition-colors"
            title={t('Sao chép tóm tắt giỏ hàng gửi qua Zalo', 'Copy cart summary for Zalo')}
          >
            {copiedZalo ? <Check className="w-3.5 h-3.5 text-[#C6A667]" /> : <Copy className="w-3.5 h-3.5 text-[#C6A667]" />}
            <span className="hidden sm:inline">{copiedZalo ? t('Đã lưu Zalo', 'Copied') : t('Gửi giỏ Zalo', 'Save to Zalo')}</span>
          </button>
          <Link
            to={localePath('/checkout')}
            className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-xl bg-[#C6A667] hover:bg-[#d8b878] text-[#111111] text-[11.5px] font-extrabold transition-colors"
          >
            <span>{t('Thanh toán', 'Checkout')}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
          <button
            type="button"
            onClick={() => setDismissed(true)}
            aria-label={t('Ẩn thanh nhắc giỏ hàng', 'Dismiss cart bar')}
            className="p-1.5 rounded-lg text-white/60 hover:text-white hover:bg-white/10 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
};
