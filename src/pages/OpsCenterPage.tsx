import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, LayoutDashboard, Lock } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { useStore } from '../context/StoreContext';
import { RealtimeOpsDashboard } from '../components/admin/RealtimeOpsDashboard';

export const OpsCenterPage: React.FC = () => {
  const { t, localePath } = useI18n();
  const { user } = useStore();

  if (!user || user.role !== 'admin') {
    return (
      <div className="max-w-lg mx-auto px-4 py-16">
        <div className="bg-white dark:bg-[#16221C] rounded-2xl border border-[#202020]/10 dark:border-white/10 p-6 sm:p-8 text-center space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-[#00552B]/10 dark:bg-[#C6A667]/15 text-[#00552B] dark:text-[#C6A667] mx-auto flex items-center justify-center">
            <Lock className="w-6 h-6" />
          </div>
          <div className="space-y-1.5">
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#00552B] dark:text-[#C6A667]">
              ROAR COFFEE® OPS CENTER
            </p>
            <h1 className="text-xl font-bold text-[#202020] dark:text-[#F1EFEA]">
              {t('Yêu cầu quyền Quản trị viên', 'Administrator Access Required')}
            </h1>
            <p className="text-xs text-[#202020]/70 dark:text-[#F1EFEA]/70 leading-relaxed">
              {t(
                'Trung tâm Vận hành Tồn kho & Doanh thu Thời gian thực chỉ dành cho tài khoản quản trị ROAR COFFEE®. Vui lòng đăng nhập tại cổng Admin CMS.',
                'The Real-Time Inventory & Revenue Operations Center is restricted to authorized ROAR COFFEE® administrators. Please sign in via Admin CMS.'
              )}
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
            <Link
              to={localePath('/admin?section=ops_center')}
              className="px-4 py-2.5 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white text-xs font-semibold"
            >
              {t('Đăng nhập Admin CMS →', 'Sign in to Admin CMS →')}
            </Link>
            <Link
              to={localePath('/shop')}
              className="px-4 py-2.5 rounded-lg border border-[#202020]/15 dark:border-white/15 text-xs font-semibold text-[#202020] dark:text-[#F1EFEA]"
            >
              {t('Về Cửa hàng', 'Back to Shop')}
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-[1360px] mx-auto px-4 sm:px-6 py-5 sm:py-7 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link
          to={localePath('/admin')}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#00552B] dark:text-[#C6A667] hover:underline"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>{t('Quay lại Admin CMS', 'Back to Admin CMS')}</span>
        </Link>
        <Link
          to={localePath('/admin?section=inventory')}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-white dark:bg-[#16221C] text-xs font-semibold text-[#202020] dark:text-[#F1EFEA] hover:border-[#00552B]"
        >
          <LayoutDashboard className="w-3.5 h-3.5 text-[#00552B] dark:text-[#C6A667]" />
          <span>{t('Mở CMS Quản trị Toàn diện', 'Open Full Admin CMS')}</span>
        </Link>
      </div>

      <RealtimeOpsDashboard />
    </div>
  );
};
