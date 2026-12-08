import React, { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Coffee, Home, ScanBarcode, ShoppingBag, User } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { useStore } from '../context/StoreContext';
import { BarcodeScannerModal } from './BarcodeScannerModal';

export const MobileBottomNav: React.FC = () => {
  const { t, localePath, stripLocale } = useI18n();
  const { cartCount, setCartOpen, user } = useStore();
  const [scannerOpen, setScannerOpen] = useState(false);
  const location = useLocation();
  const current = stripLocale(location.pathname);

  if (current.startsWith('/admin')) return null;

  const isActive = (path: string) => {
    if (path === '/') return current === '/';
    return current.startsWith(path);
  };

  return (
    <>
      <nav
        aria-label="Mobile bottom navigation"
        className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-white/96 dark:bg-[#131F19]/96 backdrop-blur-md border-t border-[#202020]/10 dark:border-white/10 shadow-[0_-4px_20px_rgba(0,0,0,0.06)] pb-safe transition-colors"
      >
        <div className="grid grid-cols-5 h-[60px] px-1">
          <Link
            to={localePath('/')}
            className={`relative flex flex-col items-center justify-center gap-0.5 min-h-[48px] text-[10.5px] font-semibold transition-colors ${
              isActive('/') ? 'text-[#00552B] dark:text-[#C6A667]' : 'text-[#202020]/58 dark:text-[#F1EFEA]/58'
            }`}
          >
            {isActive('/') && (
              <span aria-hidden="true" className="absolute top-0 left-1/2 -translate-x-1/2 w-7 h-[2.5px] rounded-b-full bg-[#00552B] dark:bg-[#C6A667]" />
            )}
            <Home className="w-[19px] h-[19px]" />
            <span className="truncate">{t('Trang chủ', 'Home')}</span>
          </Link>

          <Link
            to={localePath('/shop')}
            className={`relative flex flex-col items-center justify-center gap-0.5 min-h-[48px] text-[10.5px] font-semibold transition-colors ${
              isActive('/shop') || isActive('/coffee') || isActive('/product')
                ? 'text-[#00552B] dark:text-[#C6A667]'
                : 'text-[#202020]/58 dark:text-[#F1EFEA]/58'
            }`}
          >
            {(isActive('/shop') || isActive('/coffee') || isActive('/product')) && (
              <span aria-hidden="true" className="absolute top-0 left-1/2 -translate-x-1/2 w-7 h-[2.5px] rounded-b-full bg-[#00552B] dark:bg-[#C6A667]" />
            )}
            <Coffee className="w-[19px] h-[19px]" />
            <span className="truncate">{t('Sản phẩm', 'Shop')}</span>
          </Link>

          <button
            type="button"
            onClick={() => setScannerOpen(true)}
            aria-label={t('Quét mã vạch GS1 trên gói ROAR', 'Scan ROAR GS1 Barcode')}
            className="relative flex flex-col items-center justify-center gap-0.5 min-h-[48px] text-[10.5px] font-bold text-[#00552B] dark:text-[#C6A667] cursor-pointer"
          >
            <span className="-mt-4 w-11 h-11 rounded-full bg-[#00552B] text-white border-2 border-[#C6A667] shadow-lg flex items-center justify-center active:scale-95 transition-transform">
              <ScanBarcode className="w-5 h-5 text-[#F3D79B]" />
            </span>
            <span className="truncate leading-none">{t('Quét GS1', 'Scan GS1')}</span>
          </button>

          <button
            type="button"
            onClick={() => setCartOpen(true)}
            className={`relative flex flex-col items-center justify-center gap-0.5 min-h-[48px] text-[10.5px] font-semibold transition-colors cursor-pointer ${
              isActive('/cart') || isActive('/checkout') ? 'text-[#00552B] dark:text-[#C6A667]' : 'text-[#202020]/58 dark:text-[#F1EFEA]/58'
            }`}
          >
            {(isActive('/cart') || isActive('/checkout')) && (
              <span aria-hidden="true" className="absolute top-0 left-1/2 -translate-x-1/2 w-7 h-[2.5px] rounded-b-full bg-[#00552B] dark:bg-[#C6A667]" />
            )}
            <div className="relative">
              <ShoppingBag className="w-[19px] h-[19px]" />
              {cartCount > 0 && (
                <span className="absolute -top-1.5 -right-2 min-w-[16px] h-[16px] px-1 rounded-full bg-[#00552B] text-white text-[9px] font-bold flex items-center justify-center tabular-nums">
                  {cartCount}
                </span>
              )}
            </div>
            <span className="truncate">{t('Giỏ hàng', 'Cart')}</span>
          </button>

          <Link
            to={localePath('/account')}
            className={`relative flex flex-col items-center justify-center gap-0.5 min-h-[48px] text-[10.5px] font-semibold transition-colors ${
              isActive('/account') ? 'text-[#00552B] dark:text-[#C6A667]' : 'text-[#202020]/58 dark:text-[#F1EFEA]/58'
            }`}
          >
            {isActive('/account') && (
              <span aria-hidden="true" className="absolute top-0 left-1/2 -translate-x-1/2 w-7 h-[2.5px] rounded-b-full bg-[#00552B] dark:bg-[#C6A667]" />
            )}
            <div className="relative">
              <User className="w-[19px] h-[19px]" />
              {(user?.unreadNotifications ?? 0) > 0 && (
                <span className="absolute -top-1.5 -right-2 min-w-[16px] h-[16px] px-1 rounded-full bg-[#C6A667] text-[#111111] text-[9px] font-bold flex items-center justify-center tabular-nums">
                  {user!.unreadNotifications}
                </span>
              )}
            </div>
            <span className="truncate">{t('Tài khoản', 'Account')}</span>
          </Link>
        </div>
      </nav>

      <BarcodeScannerModal open={scannerOpen} onClose={() => setScannerOpen(false)} />
    </>
  );
};
