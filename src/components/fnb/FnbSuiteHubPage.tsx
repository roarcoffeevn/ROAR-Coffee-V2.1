import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  ArrowUpRight,
  BarChart3,
  Building2,
  Calculator,
  CalendarClock,
  ClipboardCheck,
  Coffee,
  LayoutGrid,
  Package,
  Percent,
  QrCode,
  Stamp,
  Star,
  Tag,
  Trash2,
  UtensilsCrossed,
  Wifi,
} from 'lucide-react';
import { AdaptiveLogo } from '../AdaptiveLogo';
import {
  ParLevelReorderPlanner,
  ShiftChecklistInventoryTool,
  StaffShiftPayrollTool,
} from './FnbOpsToolsPart1';
import {
  DeliveryAppPricingTool,
  LoyaltyStampVoucherBuilder,
  WifiVietQrStandeeBuilder,
} from './FnbGrowthToolsPart2';
import {
  CafeCapexPaybackPlanner,
  DailyDialInLogTool,
} from './FnbQualityLaunchToolsPart3';
import {
  FifoShelfLifeLabelTool,
  MenuEngineeringMatrixTool,
  PromoHappyHourSimulatorTool,
} from './FnbAdvancedToolsPart4';
import {
  GoogleReviewFeedbackStandeeTool,
  MiniCafePnlTool,
  WasteShrinkageLogTool,
} from './FnbAdvancedToolsPart5';

export type FnbToolKey =
  | 'par_reorder'
  | 'shift_checklist'
  | 'staff_payroll'
  | 'app_pricing'
  | 'stamp_voucher'
  | 'wifi_vietqr'
  | 'espresso_dialin'
  | 'capex_payback'
  | 'menu_engineering'
  | 'fifo_labels'
  | 'promo_simulator'
  | 'waste_log'
  | 'review_standee'
  | 'mini_pnl';

type ToolGroup = 'Tất cả' | 'Vận hành' | 'Tăng trưởng' | 'Tài chính' | 'Chất lượng Bar';

interface FnbToolMeta {
  key: FnbToolKey;
  path: string;
  shortLabel: string;
  title: string;
  group: Exclude<ToolGroup, 'Tất cả'>;
  icon: React.ComponentType<{ className?: string }>;
}

const FNB_TOOLS: FnbToolMeta[] = [
  {
    key: 'par_reorder',
    path: '/du-bao-nguyen-lieu',
    shortLabel: 'Dự báo nguyên liệu',
    title: 'Dự Báo Hết Hàng & Kế Hoạch Nhập Nguyên Liệu (Par-Level)',
    group: 'Vận hành',
    icon: Package,
  },
  {
    key: 'shift_checklist',
    path: '/checklist-giao-ca',
    shortLabel: 'Checklist & Giao ca',
    title: 'Checklist Mở/Đóng Ca & Kiểm Kê Quầy Bar',
    group: 'Vận hành',
    icon: ClipboardCheck,
  },
  {
    key: 'staff_payroll',
    path: '/lich-ca-tinh-luong',
    shortLabel: 'Lịch ca & Tính lương',
    title: 'Xếp Lịch Ca Nhân Viên & Bảng Lương Quán Mini',
    group: 'Vận hành',
    icon: CalendarClock,
  },
  {
    key: 'fifo_labels',
    path: '/tem-han-dung-quay-bar',
    shortLabel: 'Tem hạn dùng FIFO',
    title: 'Trình Tạo Tem Hạn Dùng Quầy Bar & Kiểm Soát FIFO (A4 / 50×30mm)',
    group: 'Chất lượng Bar',
    icon: Tag,
  },
  {
    key: 'waste_log',
    path: '/nhat-ky-huy-hang',
    shortLabel: 'Sổ hủy & Thất thoát',
    title: 'Sổ Ghi Nhận Hủy Hàng & Thất Thoát Quầy Bar',
    group: 'Vận hành',
    icon: Trash2,
  },
  {
    key: 'espresso_dialin',
    path: '/so-dial-in-espresso',
    shortLabel: 'Sổ Dial-In Espresso',
    title: 'Sổ Dial-In Espresso Hằng Ngày & Trợ Lý Chỉnh Vị Quầy Bar',
    group: 'Chất lượng Bar',
    icon: Coffee,
  },
  {
    key: 'app_pricing',
    path: '/tinh-gia-app-giao-hang',
    shortLabel: 'Giá Grab / Shopee',
    title: 'Tính Giá Bán App Giao Hàng (GrabFood · ShopeeFood · BeFood)',
    group: 'Tăng trưởng',
    icon: Calculator,
  },
  {
    key: 'menu_engineering',
    path: '/ma-tran-menu',
    shortLabel: 'Ma trận Menu 4 góc',
    title: 'Ma Trận Tối Ưu Thực Đơn (Star / Plowhorse / Puzzle / Dog)',
    group: 'Tăng trưởng',
    icon: LayoutGrid,
  },
  {
    key: 'promo_simulator',
    path: '/mo-phong-khuyen-mai',
    shortLabel: 'Mô phỏng Khuyến mãi',
    title: 'Mô Phỏng Lãi/Lỗ Khuyến Mãi & Combo Giờ Vàng',
    group: 'Tăng trưởng',
    icon: Percent,
  },
  {
    key: 'stamp_voucher',
    path: '/tao-the-tich-diem',
    shortLabel: 'Thẻ tích điểm & Voucher',
    title: 'Trình Tạo Thẻ Tích Điểm & Standee Khuyến Mãi Có QR',
    group: 'Tăng trưởng',
    icon: Stamp,
  },
  {
    key: 'wifi_vietqr',
    path: '/tao-bien-qr-wifi-vietqr',
    shortLabel: 'Biển QR Wi-Fi + VietQR',
    title: 'Trình Tạo Biển QR Wi-Fi Tự Động & VietQR Chuyển Khoản 2-trong-1',
    group: 'Tăng trưởng',
    icon: Wifi,
  },
  {
    key: 'review_standee',
    path: '/tao-bien-danh-gia-qr',
    shortLabel: 'Biển QR Đánh giá 5★',
    title: 'Biển QR Đánh Giá 5★ Google Maps & Thu Góp Ý Riêng',
    group: 'Tăng trưởng',
    icon: Star,
  },
  {
    key: 'mini_pnl',
    path: '/bao-cao-lai-lo-quan',
    shortLabel: 'Báo cáo Lãi/Lỗ P&L',
    title: 'Báo Cáo Lãi/Lỗ Quán Nhanh Theo Tháng (Mini Café P&L)',
    group: 'Tài chính',
    icon: BarChart3,
  },
  {
    key: 'capex_payback',
    path: '/du-toan-mo-quan-capex',
    shortLabel: 'Dự toán mở quán CAPEX',
    title: 'Dự Toán Đầu Tư Mở Quán (CAPEX) & Thời Gian Hoàn Vốn',
    group: 'Tài chính',
    icon: Building2,
  },
];

function buildLocalizedPath(pathname: string, targetPath: string): string {
  if (pathname.startsWith('/en/') || pathname === '/en') {
    return `/en${targetPath}`;
  }
  if (pathname.startsWith('/vi/') || pathname === '/vi') {
    return `/vi${targetPath}`;
  }
  return targetPath;
}

export const FnbSuiteHubPage: React.FC<{ initialTool?: FnbToolKey }> = ({
  initialTool = 'par_reorder',
}) => {
  const [activeTool, setActiveTool] = useState<FnbToolKey>(initialTool);
  const [activeGroup, setActiveGroup] = useState<ToolGroup>('Tất cả');
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    setActiveTool(initialTool);
  }, [initialTool]);

  const currentMeta = FNB_TOOLS.find((t) => t.key === activeTool) ?? FNB_TOOLS[0];
  const visibleTools =
    activeGroup === 'Tất cả' ? FNB_TOOLS : FNB_TOOLS.filter((t) => t.group === activeGroup);

  const handleSelectTool = (tool: FnbToolMeta) => {
    setActiveTool(tool.key);
    const nextPath = buildLocalizedPath(location.pathname, tool.path);
    if (location.pathname !== nextPath) {
      navigate(nextPath);
    }
  };

  return (
    <div className="max-w-[1240px] mx-auto px-4 sm:px-6 py-6 sm:py-9 space-y-6">
      {/* Unified F&B Suite Header (hidden when printing sheets/standees) */}
      <section className="print:hidden rounded-2xl bg-[#003D1F] text-[#F8F5EF] border border-[#C6A667]/30 overflow-hidden shadow-lg">
        <div className="p-5 sm:p-7 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5 border-b border-white/10">
          <div className="space-y-2.5 max-w-2xl">
            <div className="flex flex-wrap items-center gap-3">
              <AdaptiveLogo variant="horizontal" surface="dark" darkTone="gold" size="2xs" />
              <span className="h-4 w-px bg-[#C6A667]/35" />
              <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#E6CB8A]">
                <img
                  src="/favicon.svg"
                  alt="ROAR Coffee"
                  className="w-4 h-4 rounded-sm object-contain"
                />
                ROAR F&amp;B Owner Toolkit · 14 Công Cụ Quán
              </span>
            </div>
            <h1 className="text-xl sm:text-2xl lg:text-[28px] font-serif font-bold tracking-tight text-white leading-snug">
              Bộ Công Cụ Vận Hành &amp; Tăng Trưởng Quán F&amp;B
            </h1>
            <p className="text-xs sm:text-sm text-[#D6E4DC] leading-relaxed">
              Trọn bộ 14 công cụ thực chiến cho chủ quán cà phê: tồn kho Par-Level, giao ca, xếp ca &amp; lương,
              tem FIFO, sổ hủy hàng, ma trận menu, mô phỏng khuyến mãi, định giá Grab/Shopee, biển QR Wi-Fi/VietQR/Đánh giá 5★,
              P&amp;L tháng &amp; dự toán CAPEX — hỗ trợ in A4 và máy in nhiệt K80/K58/50×30mm.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <Link
              to={buildLocalizedPath(location.pathname, '/tao-menu-quan')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#C6A667] text-[#112419] text-xs font-bold hover:bg-[#D6B97D] transition-colors"
            >
              <UtensilsCrossed className="w-3.5 h-3.5" />
              Menu A4/A5 &amp; QR Bàn
              <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
            <Link
              to={buildLocalizedPath(location.pathname, '/dat-nhanh')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/10 text-white text-xs font-semibold border border-white/15 hover:bg-white/15 transition-colors"
            >
              <QrCode className="w-3.5 h-3.5 text-[#E6CB8A]" />
              Đặt Nhanh + In Nhiệt
            </Link>
          </div>
        </div>

        {/* Group Filter + 14-Tool Switcher Strip */}
        <div className="p-3 sm:p-4 bg-[#002E17]/70 space-y-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {(['Tất cả', 'Vận hành', 'Tăng trưởng', 'Tài chính', 'Chất lượng Bar'] as ToolGroup[]).map((grp) => (
              <button
                key={grp}
                type="button"
                onClick={() => setActiveGroup(grp)}
                className={`px-3 py-1 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer ${
                  activeGroup === grp
                    ? 'bg-[#C6A667] text-[#112419]'
                    : 'bg-white/8 text-[#D6E4DC] hover:bg-white/15'
                }`}
              >
                {grp}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2">
            {visibleTools.map((tool) => {
              const Icon = tool.icon;
              const isActive = tool.key === activeTool;
              return (
                <button
                  key={tool.key}
                  type="button"
                  onClick={() => handleSelectTool(tool)}
                  className={`group text-left px-3 py-2 rounded-xl border transition-all flex items-center gap-2 cursor-pointer ${
                    isActive
                      ? 'bg-[#F8F5EF] text-[#003D1F] border-[#C6A667] shadow-sm'
                      : 'bg-white/5 text-[#E4EFE8] border-white/10 hover:bg-white/10 hover:border-[#C6A667]/40'
                  }`}
                >
                  <span
                    className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 transition-colors ${
                      isActive
                        ? 'bg-[#00552B] text-[#E6CB8A]'
                        : 'bg-white/10 text-[#C6A667] group-hover:bg-[#00552B]/60'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                  </span>
                  <div className="min-w-0">
                    <div
                      className={`text-[9.5px] uppercase tracking-wider font-semibold truncate ${
                        isActive ? 'text-[#00552B]/75' : 'text-[#C6A667]/85'
                      }`}
                    >
                      {tool.group}
                    </div>
                    <div className="text-[11.5px] font-bold truncate">{tool.shortLabel}</div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Active Tool Context Bar (hidden on print) */}
      <div className="print:hidden flex flex-wrap items-center justify-between gap-2 px-1">
        <div className="flex items-center gap-2 text-xs text-[#202020]/70 dark:text-[#F1EFEA]/70">
          <span className="font-semibold text-[#00552B] dark:text-[#C6A667]">
            {currentMeta.group}
          </span>
          <span>/</span>
          <span className="font-medium text-[#202020] dark:text-white">{currentMeta.title}</span>
        </div>
        <Link
          to={buildLocalizedPath(location.pathname, '/tien-ich')}
          className="text-xs font-semibold text-[#00552B] dark:text-[#C6A667] hover:underline"
        >
          ← Xem tất cả tiện ích ROAR
        </Link>
      </div>

      {/* Active Tool Panel */}
      <div>
        {activeTool === 'par_reorder' && <ParLevelReorderPlanner />}
        {activeTool === 'shift_checklist' && <ShiftChecklistInventoryTool />}
        {activeTool === 'staff_payroll' && <StaffShiftPayrollTool />}
        {activeTool === 'app_pricing' && <DeliveryAppPricingTool />}
        {activeTool === 'stamp_voucher' && <LoyaltyStampVoucherBuilder />}
        {activeTool === 'wifi_vietqr' && <WifiVietQrStandeeBuilder />}
        {activeTool === 'espresso_dialin' && <DailyDialInLogTool />}
        {activeTool === 'capex_payback' && <CafeCapexPaybackPlanner />}
        {activeTool === 'menu_engineering' && <MenuEngineeringMatrixTool />}
        {activeTool === 'fifo_labels' && <FifoShelfLifeLabelTool />}
        {activeTool === 'promo_simulator' && <PromoHappyHourSimulatorTool />}
        {activeTool === 'waste_log' && <WasteShrinkageLogTool />}
        {activeTool === 'review_standee' && <GoogleReviewFeedbackStandeeTool />}
        {activeTool === 'mini_pnl' && <MiniCafePnlTool />}
      </div>
    </div>
  );
};
