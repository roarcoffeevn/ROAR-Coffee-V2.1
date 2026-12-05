import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  BarChart3,
  BookOpen,
  CheckCircle2,
  Download,
  ExternalLink,
  Flag,
  Gift,
  Layers,
  Megaphone,
  Plus,
  RefreshCw,
  Search,
  Shield,
  ShieldAlert,
  Sparkles,
  ToggleLeft,
  ToggleRight,
  Trash2,
} from 'lucide-react';
import { useI18n } from '../../i18n/I18nContext';
import { useStore } from '../../context/StoreContext';
import { ROAR_8_PERSONALITIES } from '../../lib/roarGiftCatalog';

type GiftAdminTab = 'dashboard' | 'cards' | 'catalog' | 'greetings_campaigns' | 'flags_audit';

interface GiftDashboardResponse {
  kpis: {
    totalCreated: number;
    totalV2: number;
    totalLegacy: number;
    uniqueSenders: number;
    openedCards: number;
    totalOpens: number;
    openRatePct: number;
    sealBrokenCards: number;
    scratchCards: number;
    claimedCards: number;
    thankYouCards: number;
    viralKFactor: number;
    shareClicks: number;
    qrDownloads: number;
    aiGenerations: number;
    productClicks: number;
    addToCartCount: number;
  };
  byOccasion: Array<{ occasion_code: string; count: number }>;
  byTemplate: Array<{ template_code: string; count: number }>;
  byPersonality: Array<{ personality_id: string; count: number }>;
  recentCards: Array<{
    gift_id: string;
    sender_name: string;
    recipient_name: string;
    occasion_code: string;
    template_code: string;
    personality_id: string | null;
    seal_code: string;
    gift_mode: string;
    voucher_code: string;
    status: string;
    opened_count: number;
    seal_broken_count: number;
    claimed_at: string | null;
    created_at: string;
  }>;
  occasions: Array<{
    code: string;
    name_vi: string;
    name_en: string;
    occasion_group: string;
    default_template_code: string;
    default_seal_code: string;
    sort_order: number;
    is_active: number;
  }>;
  templates: Array<{
    code: string;
    nameVi: string;
    nameEn: string;
    category: string;
    isSpecial: boolean;
    isActive: boolean;
  }>;
  waxSeals: Array<{
    code: string;
    name_vi: string;
    name_en: string;
    motif: string;
    category: string;
    is_active: number;
  }>;
  greetingLibrary: Array<{
    id: number;
    occasion_code: string;
    relationship: string;
    style: string;
    personality_id: string;
    title_vi: string;
    title_en: string;
    message_vi: string;
    message_en: string;
  }>;
  campaigns: Array<{
    campaign_code: string;
    name_vi: string;
    name_en: string;
    subtitle_vi: string;
    template_code: string;
    seal_code: string;
    voucher_code: string;
    is_active: number;
  }>;
  featureFlags: Array<{
    flag_key: string;
    enabled: number;
    description: string;
    updated_at: string;
  }>;
  auditLogs: Array<{
    id: number;
    admin_email: string;
    module_code: string;
    action: string;
    target_id: string;
    details_json: string;
    created_at: string;
  }>;
  reports: Array<{
    id: number;
    gift_id: string;
    reason: string;
    details: string;
    status: string;
    created_at: string;
  }>;
}

export const AdminRoarGiftCenter: React.FC = () => {
  const { lang, t } = useI18n();
  const { showToast } = useStore();

  const [activeTab, setActiveTab] = useState<GiftAdminTab>('dashboard');
  const [data, setData] = useState<GiftDashboardResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [cardSearch, setCardSearch] = useState('');
  const [cardStatusFilter, setCardStatusFilter] = useState<'all' | 'active' | 'revoked' | 'archived'>('all');

  // New occasion form
  const [newOccCode, setNewOccCode] = useState('');
  const [newOccVi, setNewOccVi] = useState('');
  const [newOccEn, setNewOccEn] = useState('');

  // New greeting preset form
  const [newGreetOcc, setNewGreetOcc] = useState('birthday');
  const [newGreetStyle, setNewGreetStyle] = useState('warm');
  const [newGreetTitleVi, setNewGreetTitleVi] = useState('');
  const [newGreetMsgVi, setNewGreetMsgVi] = useState('');
  const [newGreetMsgEn, setNewGreetMsgEn] = useState('');

  // New campaign form
  const [newCampCode, setNewCampCode] = useState('');
  const [newCampVi, setNewCampVi] = useState('');
  const [newCampEn, setNewCampEn] = useState('');
  const [newCampVoucher, setNewCampVoucher] = useState('');

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/gift/dashboard');
      if (!res.ok) throw new Error('Failed to load gift admin dashboard');
      const json = await res.json();
      setData(json);
    } catch {
      showToast(t('Không thể tải dữ liệu ROAR Gift Admin Center.', 'Could not load ROAR Gift Admin Center.'));
    } finally {
      setLoading(false);
    }
  }, [showToast, t]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const filteredCards = useMemo(() => {
    if (!data?.recentCards) return [];
    const q = cardSearch.trim().toLowerCase();
    return data.recentCards.filter((c) => {
      if (cardStatusFilter !== 'all' && c.status !== cardStatusFilter) return false;
      if (!q) return true;
      return (
        c.gift_id.toLowerCase().includes(q) ||
        c.sender_name.toLowerCase().includes(q) ||
        c.recipient_name.toLowerCase().includes(q) ||
        c.occasion_code.toLowerCase().includes(q)
      );
    });
  }, [data?.recentCards, cardSearch, cardStatusFilter]);

  const handleExportAnalyticsCsv = () => {
    if (!data) return;
    const rows = [
      ['Metric', 'Value'],
      ['Total Cards Created', String(data.kpis.totalCreated)],
      ['V2 Cards', String(data.kpis.totalV2)],
      ['Legacy Cards', String(data.kpis.totalLegacy)],
      ['Unique Senders', String(data.kpis.uniqueSenders)],
      ['Opened Cards', String(data.kpis.openedCards)],
      ['Open Rate (%)', String(data.kpis.openRatePct)],
      ['Seal Broken Cards', String(data.kpis.sealBrokenCards)],
      ['Scratch Played Cards', String(data.kpis.scratchCards)],
      ['Claimed Cards', String(data.kpis.claimedCards)],
      ['Thank-You Loop Cards', String(data.kpis.thankYouCards)],
      ['Viral K-Factor', String(data.kpis.viralKFactor)],
      ['AI Generations', String(data.kpis.aiGenerations)],
      ['QR Downloads', String(data.kpis.qrDownloads)],
      ['Share Clicks', String(data.kpis.shareClicks)],
    ];
    const csv = '\uFEFF' + rows.map((r) => r.join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `roar-gift-analytics-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleModerateCard = async (giftId: string, status: 'active' | 'revoked' | 'archived') => {
    const res = await fetch(`/api/admin/gift/cards/${encodeURIComponent(giftId)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status }),
    });
    if (res.ok) {
      showToast(t(`Đã chuyển trạng thái thiệp ${giftId} -> ${status}`, `Updated card ${giftId} -> ${status}`));
      loadDashboard();
    }
  };

  const handleToggleFlag = async (flagKey: string, currentEnabled: number) => {
    const res = await fetch(`/api/admin/gift/feature-flags/${encodeURIComponent(flagKey)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ enabled: currentEnabled !== 1 }),
    });
    if (res.ok) {
      showToast(t(`Đã cập nhật Feature Flag: ${flagKey}`, `Updated feature flag: ${flagKey}`));
      loadDashboard();
    }
  };

  const handleToggleOccasion = async (code: string, isActive: number) => {
    const res = await fetch(`/api/admin/gift/occasions/${encodeURIComponent(code)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ is_active: isActive !== 1 }),
    });
    if (res.ok) {
      showToast(t(`Đã cập nhật dịp ${code}`, `Updated occasion ${code}`));
      loadDashboard();
    }
  };

  const handleAddOccasion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newOccCode.trim() || !newOccVi.trim()) return;
    const res = await fetch('/api/admin/gift/occasions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        code: newOccCode.trim(),
        name_vi: newOccVi.trim(),
        name_en: newOccEn.trim() || newOccVi.trim(),
      }),
    });
    if (res.ok) {
      setNewOccCode('');
      setNewOccVi('');
      setNewOccEn('');
      showToast(t('Đã thêm dịp tặng mới!', 'New occasion created!'));
      loadDashboard();
    }
  };

  const handleToggleTemplate = async (code: string, field: 'is_active' | 'is_special', currentVal: boolean) => {
    const res = await fetch(`/api/admin/gift/templates/${encodeURIComponent(code)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ [field]: !currentVal }),
    });
    if (res.ok) {
      showToast(t(`Đã cập nhật mẫu thiệp ${code}`, `Updated template ${code}`));
      loadDashboard();
    }
  };

  const handleToggleWaxSeal = async (code: string, isActive: number) => {
    const res = await fetch(`/api/admin/gift/wax-seals/${encodeURIComponent(code)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ is_active: isActive !== 1 }),
    });
    if (res.ok) {
      showToast(t(`Đã cập nhật dấu sáp ${code}`, `Updated wax seal ${code}`));
      loadDashboard();
    }
  };

  const handleAddGreeting = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newGreetTitleVi.trim() || !newGreetMsgVi.trim()) return;
    const res = await fetch('/api/admin/gift/greetings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        occasion_code: newGreetOcc,
        style: newGreetStyle,
        title_vi: newGreetTitleVi.trim(),
        title_en: newGreetTitleVi.trim(),
        message_vi: newGreetMsgVi.trim(),
        message_en: newGreetMsgEn.trim() || newGreetMsgVi.trim(),
      }),
    });
    if (res.ok) {
      setNewGreetTitleVi('');
      setNewGreetMsgVi('');
      setNewGreetMsgEn('');
      showToast(t('Đã thêm lời chúc vào Thư Viện CMS!', 'Added greeting preset to CMS library!'));
      loadDashboard();
    }
  };

  const handleDeleteGreeting = async (id: number) => {
    const res = await fetch(`/api/admin/gift/greetings/${id}`, { method: 'DELETE' });
    if (res.ok) {
      showToast(t('Đã xóa lời chúc mẫu.', 'Deleted greeting preset.'));
      loadDashboard();
    }
  };

  const handleAddCampaign = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCampCode.trim() || !newCampVi.trim()) return;
    const res = await fetch('/api/admin/gift/campaigns', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        campaign_code: newCampCode.trim(),
        name_vi: newCampVi.trim(),
        name_en: newCampEn.trim() || newCampVi.trim(),
        voucher_code: newCampVoucher.trim().toUpperCase(),
      }),
    });
    if (res.ok) {
      setNewCampCode('');
      setNewCampVi('');
      setNewCampEn('');
      setNewCampVoucher('');
      showToast(t('Đã lưu chiến dịch quà tặng!', 'Gift campaign saved!'));
      loadDashboard();
    }
  };

  const handleToggleCampaign = async (code: string, isActive: number) => {
    const res = await fetch(`/api/admin/gift/campaigns/${encodeURIComponent(code)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ is_active: isActive !== 1 }),
    });
    if (res.ok) {
      showToast(t(`Đã cập nhật chiến dịch ${code}`, `Updated campaign ${code}`));
      loadDashboard();
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white dark:bg-[#16221C] border border-[#202020]/10 dark:border-white/10 rounded-2xl p-5">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#00552B] dark:text-[#C6A667]">
            ROAR GIFT ECOSYSTEM V2.0 · CMS ADMIN CENTER (G01–G23)
          </p>
          <h2 className="font-serif text-2xl font-bold mt-0.5">
            {t('Trung Tâm Quản Trị Quà Tặng & Thiệp Sáp Vàng', 'ROAR Gift & Wax-Seal Admin Center')}
          </h2>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link
            to="/gift/studio"
            target="_blank"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 text-xs font-semibold hover:bg-black/5"
          >
            <ExternalLink className="w-3.5 h-3.5" /> {t('Mở Studio', 'Open Studio')}
          </Link>
          <button
            type="button"
            onClick={handleExportAnalyticsCsv}
            disabled={!data}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#00552B] text-white text-xs font-bold cursor-pointer disabled:opacity-50"
          >
            <Download className="w-3.5 h-3.5" /> {t('Xuất CSV', 'Export CSV')}
          </button>
          <button
            type="button"
            onClick={loadDashboard}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 text-xs font-semibold cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} /> {t('Làm mới', 'Refresh')}
          </button>
        </div>
      </div>

      {/* Sub-Tabs */}
      <div className="flex flex-wrap gap-1.5">
        {(
          [
            { id: 'dashboard', icon: <BarChart3 className="w-3.5 h-3.5" />, vi: 'Tổng quan & Phân tích (G01/G18)', en: 'Analytics (G01/G18)' },
            { id: 'cards', icon: <Gift className="w-3.5 h-3.5" />, vi: 'Thiệp & Kiểm duyệt (G09)', en: 'Cards & Reports (G09)' },
            { id: 'catalog', icon: <Layers className="w-3.5 h-3.5" />, vi: 'Mẫu · Dịp · Dấu sáp (G02-G05)', en: 'Templates · Seals (G02-G05)' },
            { id: 'greetings_campaigns', icon: <Megaphone className="w-3.5 h-3.5" />, vi: 'Lời chúc & Chiến dịch (G06/G15)', en: 'Greetings & Campaigns' },
            { id: 'flags_audit', icon: <Flag className="w-3.5 h-3.5" />, vi: 'Feature Flags & Audit (G22/G23)', en: 'Flags & Audit (G22/G23)' },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold cursor-pointer transition-colors ${
              activeTab === tab.id
                ? 'bg-[#00552B] text-white'
                : 'bg-white dark:bg-[#16221C] border border-[#202020]/10 dark:border-white/10 hover:border-[#C6A667]'
            }`}
          >
            {tab.icon}
            <span>{lang === 'vi' ? tab.vi : tab.en}</span>
          </button>
        ))}
      </div>

      {loading && !data ? (
        <div className="p-10 text-center text-xs opacity-60">{t('Đang tải dữ liệu thực từ SQLite...', 'Loading live Gift Analytics...')}</div>
      ) : !data ? (
        <div className="p-10 text-center text-xs text-red-600">{t('Không có dữ liệu.', 'No data available.')}</div>
      ) : (
        <>
          {/* TAB 1: DASHBOARD & ANALYTICS (G01 / G18) */}
          {activeTab === 'dashboard' && (
            <div className="space-y-6">
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3">
                {[
                  { label: t('Tổng Thiệp Đã Tạo', 'Total Created'), value: data.kpis.totalCreated, sub: `V2: ${data.kpis.totalV2} · Legacy: ${data.kpis.totalLegacy}` },
                  { label: t('Tỷ Lệ Mở Thiệp', 'Open Rate'), value: `${data.kpis.openRatePct}%`, sub: `${data.kpis.openedCards} ${t('thiệp đã mở', 'opened')}` },
                  { label: t('Đã Bóc Dấu Sáp', 'Seal Broken'), value: data.kpis.sealBrokenCards, sub: `${data.kpis.scratchCards} ${t('lượt cào nhũ', 'scratches')}` },
                  { label: t('Viral K-Factor', 'Viral K-Factor'), value: data.kpis.viralKFactor, sub: `${data.kpis.thankYouCards} ${t('thiệp cảm ơn', 'thank-you loop')}` },
                  { label: t('ROAR AI & QR', 'AI & QR Usage'), value: data.kpis.aiGenerations, sub: `${data.kpis.qrDownloads} QR · ${data.kpis.shareClicks} Share` },
                ].map((kpi) => (
                  <div
                    key={kpi.label}
                    className="rounded-2xl border border-[#202020]/10 dark:border-white/10 bg-white dark:bg-[#16221C] p-4"
                  >
                    <p className="text-[11px] opacity-65 font-semibold">{kpi.label}</p>
                    <p className="font-serif text-2xl font-bold text-[#00552B] dark:text-[#E6C987] mt-1">{kpi.value}</p>
                    <p className="text-[11px] opacity-60 mt-1">{kpi.sub}</p>
                  </div>
                ))}
              </div>

              <div className="grid md:grid-cols-3 gap-4">
                <div className="rounded-2xl border border-[#202020]/10 dark:border-white/10 bg-white dark:bg-[#16221C] p-5 space-y-3">
                  <h3 className="font-bold text-sm">{t('Top Dịp Tặng Quà', 'Top Occasions')}</h3>
                  {data.byOccasion.length === 0 ? (
                    <p className="text-xs opacity-60">{t('Chưa có dữ liệu thiệp V2.', 'No V2 card data yet.')}</p>
                  ) : (
                    <div className="space-y-2">
                      {data.byOccasion.map((r) => (
                        <div key={r.occasion_code} className="flex items-center justify-between text-xs">
                          <span className="font-medium">{r.occasion_code}</span>
                          <span className="font-bold text-[#00552B] dark:text-[#E6C987]">{r.count}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="rounded-2xl border border-[#202020]/10 dark:border-white/10 bg-white dark:bg-[#16221C] p-5 space-y-3">
                  <h3 className="font-bold text-sm">{t('Top Mẫu Thiệp', 'Top Templates')}</h3>
                  {data.byTemplate.length === 0 ? (
                    <p className="text-xs opacity-60">{t('Chưa có dữ liệu.', 'No data yet.')}</p>
                  ) : (
                    <div className="space-y-2">
                      {data.byTemplate.map((r) => (
                        <div key={r.template_code} className="flex items-center justify-between text-xs">
                          <span className="font-medium">{r.template_code}</span>
                          <span className="font-bold text-[#00552B] dark:text-[#E6C987]">{r.count}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="rounded-2xl border border-[#202020]/10 dark:border-white/10 bg-white dark:bg-[#16221C] p-5 space-y-3">
                  <h3 className="font-bold text-sm">{t('Phân Bổ 8 Cá Tính ROAR', '8 Personalities Distribution')}</h3>
                  {data.byPersonality.length === 0 ? (
                    <p className="text-xs opacity-60">{t('Chưa có dữ liệu.', 'No data yet.')}</p>
                  ) : (
                    <div className="space-y-2">
                      {data.byPersonality.map((r) => {
                        const found = ROAR_8_PERSONALITIES.find((p) => p.id === r.personality_id);
                        return (
                          <div key={r.personality_id} className="flex items-center justify-between text-xs">
                            <span className="font-medium">
                              {found ? `${found.id} · ${lang === 'vi' ? found.name_vi : found.name_en}` : r.personality_id}
                            </span>
                            <span className="font-bold text-[#00552B] dark:text-[#E6C987]">{r.count}</span>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: CARDS & MODERATION (G09) */}
          {activeTab === 'cards' && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center gap-3">
                <div className="relative flex-1 min-w-[220px]">
                  <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 opacity-50" />
                  <input
                    type="text"
                    value={cardSearch}
                    onChange={(e) => setCardSearch(e.target.value)}
                    placeholder={t('Tìm theo Gift ID, người gửi, người nhận, dịp...', 'Search Gift ID, sender, recipient, occasion...')}
                    className="w-full pl-9 pr-3 py-2 rounded-xl border border-[#202020]/15 dark:border-white/15 bg-white dark:bg-[#16221C] text-xs"
                  />
                </div>
                <select
                  value={cardStatusFilter}
                  onChange={(e) => setCardStatusFilter(e.target.value as any)}
                  className="rounded-xl border border-[#202020]/15 dark:border-white/15 bg-white dark:bg-[#16221C] px-3 py-2 text-xs font-semibold"
                >
                  <option value="all">{t('Mọi trạng thái', 'All Status')}</option>
                  <option value="active">Active</option>
                  <option value="revoked">Revoked</option>
                  <option value="archived">Archived</option>
                </select>
              </div>

              <div className="rounded-2xl border border-[#202020]/10 dark:border-white/10 bg-white dark:bg-[#16221C] overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-black/5 dark:bg-white/5">
                    <tr>
                      <th className="px-4 py-3">Gift ID</th>
                      <th className="px-4 py-3">{t('Người gửi → Người nhận', 'Sender → Recipient')}</th>
                      <th className="px-4 py-3">{t('Dịp / Mẫu', 'Occasion / Template')}</th>
                      <th className="px-4 py-3">{t('Tương tác', 'Engagement')}</th>
                      <th className="px-4 py-3">{t('Trạng thái', 'Status')}</th>
                      <th className="px-4 py-3 text-right">{t('Kiểm duyệt', 'Moderation')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#202020]/5 dark:divide-white/5">
                    {filteredCards.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="px-4 py-8 text-center opacity-60">
                          {t('Không tìm thấy thiệp nào.', 'No matching gift cards found.')}
                        </td>
                      </tr>
                    ) : (
                      filteredCards.map((c) => (
                        <tr key={c.gift_id}>
                          <td className="px-4 py-3 font-mono text-[11px]">
                            <Link to={`/gift/${c.gift_id}`} target="_blank" className="text-[#00552B] dark:text-[#E6C987] hover:underline">
                              {c.gift_id.slice(0, 18)}…
                            </Link>
                          </td>
                          <td className="px-4 py-3 font-semibold">
                            {c.sender_name} → {c.recipient_name}
                          </td>
                          <td className="px-4 py-3 opacity-75">
                            {c.occasion_code} · {c.template_code}
                            {c.personality_id ? ` · ${c.personality_id}` : ''}
                          </td>
                          <td className="px-4 py-3 opacity-75">
                            Open: {c.opened_count} · Seal: {c.seal_broken_count}
                          </td>
                          <td className="px-4 py-3">
                            <span
                              className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded ${
                                c.status === 'active'
                                  ? 'bg-[#00552B]/15 text-[#00552B] dark:text-[#7CE0A6]'
                                  : c.status === 'revoked'
                                    ? 'bg-amber-500/20 text-amber-700 dark:text-amber-300'
                                    : 'bg-black/10 opacity-60'
                              }`}
                            >
                              {c.status}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-right space-x-1.5">
                            {c.status !== 'active' && (
                              <button
                                type="button"
                                onClick={() => handleModerateCard(c.gift_id, 'active')}
                                className="px-2.5 py-1 rounded bg-[#00552B] text-white text-[11px] font-bold cursor-pointer"
                              >
                                {t('Khôi phục', 'Restore')}
                              </button>
                            )}
                            {c.status === 'active' && (
                              <button
                                type="button"
                                onClick={() => handleModerateCard(c.gift_id, 'revoked')}
                                className="px-2.5 py-1 rounded bg-amber-600 text-white text-[11px] font-bold cursor-pointer"
                              >
                                {t('Thu hồi', 'Revoke')}
                              </button>
                            )}
                            {c.status !== 'archived' && (
                              <button
                                type="button"
                                onClick={() => handleModerateCard(c.gift_id, 'archived')}
                                className="px-2.5 py-1 rounded border border-red-500/30 text-red-600 text-[11px] font-bold cursor-pointer"
                              >
                                {t('Lưu trữ', 'Archive')}
                              </button>
                            )}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>

              {/* Abuse Reports */}
              <div className="rounded-2xl border border-[#202020]/10 dark:border-white/10 bg-white dark:bg-[#16221C] p-5 space-y-3">
                <h3 className="font-bold text-sm flex items-center gap-2">
                  <ShieldAlert className="w-4 h-4 text-amber-600" />
                  {t(`Báo Cáo Lạm Dụng (${data.reports.length})`, `Abuse Reports (${data.reports.length})`)}
                </h3>
                {data.reports.length === 0 ? (
                  <p className="text-xs opacity-60">{t('Không có báo cáo vi phạm nào.', 'No abuse reports recorded.')}</p>
                ) : (
                  <div className="space-y-2">
                    {data.reports.map((rep) => (
                      <div key={rep.id} className="rounded-xl border border-amber-500/25 bg-amber-500/5 p-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                        <div>
                          <span className="font-mono font-bold">{rep.gift_id}</span> · <span className="font-semibold">{rep.reason}</span>
                          {rep.details && <p className="opacity-75 mt-0.5">{rep.details}</p>}
                        </div>
                        <button
                          type="button"
                          onClick={() => handleModerateCard(rep.gift_id, 'revoked')}
                          className="px-3 py-1 rounded-lg bg-red-600 text-white font-bold text-[11px] cursor-pointer"
                        >
                          {t('Thu hồi thiệp này', 'Revoke Card')}
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 3: TEMPLATES, OCCASIONS, WAX SEALS, 8 PERSONALITIES (G02-G05) */}
          {activeTab === 'catalog' && (
            <div className="space-y-6">
              {/* G05 Link to Brand 8 Personalities */}
              <div className="rounded-2xl border border-[#C6A667]/40 bg-[#C6A667]/10 p-4 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 text-xs">
                  <Sparkles className="w-4 h-4 text-[#00552B] dark:text-[#E6C987]" />
                  <span>
                    <strong>G05 — ROAR 8 Personalities (gồm Rồng Việt Nam P08):</strong>{' '}
                    {t('Đồng bộ trực tiếp với bảng Linh vật & Vùng trồng trong Admin CMS.', 'Synced live with Mascots & Origins in Admin CMS.')}
                  </span>
                </div>
                <Link
                  to="/admin?section=brand"
                  className="px-3.5 py-1.5 rounded-lg bg-[#00552B] text-white text-xs font-bold"
                >
                  {t('Quản lý 8 Linh Vật →', 'Manage 8 Mascots →')}
                </Link>
              </div>

              {/* G02 Templates */}
              <div className="rounded-2xl border border-[#202020]/10 dark:border-white/10 bg-white dark:bg-[#16221C] p-5 space-y-3">
                <h3 className="font-bold text-sm">{t(`G02 · Mẫu Thiệp (${data.templates.length})`, `G02 · Card Templates (${data.templates.length})`)}</h3>
                <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                  {data.templates.map((tpl) => (
                    <div
                      key={tpl.code}
                      className="rounded-xl border border-[#202020]/10 dark:border-white/10 p-3 flex items-center justify-between gap-2 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="font-bold truncate">{lang === 'vi' ? tpl.nameVi : tpl.nameEn}</p>
                        <p className="text-[11px] opacity-60">{tpl.code} · {tpl.category}</p>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleToggleTemplate(tpl.code, 'is_special', tpl.isSpecial)}
                          className={`px-2 py-1 rounded text-[10px] font-bold cursor-pointer ${
                            tpl.isSpecial ? 'bg-[#C6A667] text-[#141414]' : 'bg-black/5 dark:bg-white/10 opacity-60'
                          }`}
                        >
                          ★
                        </button>
                        <button
                          type="button"
                          onClick={() => handleToggleTemplate(tpl.code, 'is_active', tpl.isActive)}
                          className={`px-2 py-1 rounded text-[10px] font-bold cursor-pointer ${
                            tpl.isActive ? 'bg-[#00552B] text-white' : 'bg-red-500/15 text-red-600'
                          }`}
                        >
                          {tpl.isActive ? 'ON' : 'OFF'}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* G03 Occasions */}
              <div className="rounded-2xl border border-[#202020]/10 dark:border-white/10 bg-white dark:bg-[#16221C] p-5 space-y-4">
                <h3 className="font-bold text-sm">{t(`G03 · Dịp Tặng Quà (${data.occasions.length})`, `G03 · Occasions (${data.occasions.length})`)}</h3>
                <form onSubmit={handleAddOccasion} className="grid sm:grid-cols-4 gap-2">
                  <input
                    type="text"
                    value={newOccCode}
                    onChange={(e) => setNewOccCode(e.target.value)}
                    placeholder="code (vd: housewarming)"
                    className="rounded-lg border border-[#202020]/15 dark:border-white/15 bg-transparent px-3 py-1.5 text-xs"
                  />
                  <input
                    type="text"
                    value={newOccVi}
                    onChange={(e) => setNewOccVi(e.target.value)}
                    placeholder={t('Tên tiếng Việt', 'Vietnamese Name')}
                    className="rounded-lg border border-[#202020]/15 dark:border-white/15 bg-transparent px-3 py-1.5 text-xs"
                  />
                  <input
                    type="text"
                    value={newOccEn}
                    onChange={(e) => setNewOccEn(e.target.value)}
                    placeholder={t('Tên tiếng Anh', 'English Name')}
                    className="rounded-lg border border-[#202020]/15 dark:border-white/15 bg-transparent px-3 py-1.5 text-xs"
                  />
                  <button type="submit" className="inline-flex items-center justify-center gap-1 px-3 py-1.5 rounded-lg bg-[#00552B] text-white text-xs font-bold cursor-pointer">
                    <Plus className="w-3.5 h-3.5" /> {t('Thêm Dịp', 'Add Occasion')}
                  </button>
                </form>
                <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-2">
                  {data.occasions.map((occ) => (
                    <div
                      key={occ.code}
                      className="rounded-xl border border-[#202020]/10 dark:border-white/10 px-3 py-2 flex items-center justify-between gap-2 text-xs"
                    >
                      <span className="truncate font-medium">{lang === 'vi' ? occ.name_vi : occ.name_en}</span>
                      <button
                        type="button"
                        onClick={() => handleToggleOccasion(occ.code, occ.is_active)}
                        className={`px-2 py-0.5 rounded text-[10px] font-bold cursor-pointer ${
                          occ.is_active ? 'bg-[#00552B] text-white' : 'bg-black/10 opacity-60'
                        }`}
                      >
                        {occ.is_active ? 'ON' : 'OFF'}
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              {/* G04 Wax Seals */}
              <div className="rounded-2xl border border-[#202020]/10 dark:border-white/10 bg-white dark:bg-[#16221C] p-5 space-y-3">
                <h3 className="font-bold text-sm">{t(`G04 · Thư Viện Dấu Sáp (${data.waxSeals.length})`, `G04 · Wax Seals (${data.waxSeals.length})`)}</h3>
                <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-2">
                  {data.waxSeals.map((seal) => (
                    <div
                      key={seal.code}
                      className="rounded-xl border border-[#202020]/10 dark:border-white/10 px-3 py-2 flex items-center justify-between gap-2 text-xs"
                    >
                      <span className="truncate font-medium">{lang === 'vi' ? seal.name_vi : seal.name_en}</span>
                      <button
                        type="button"
                        onClick={() => handleToggleWaxSeal(seal.code, seal.is_active)}
                        className={`px-2 py-0.5 rounded text-[10px] font-bold cursor-pointer ${
                          seal.is_active ? 'bg-[#00552B] text-white' : 'bg-black/10 opacity-60'
                        }`}
                      >
                        {seal.is_active ? 'ON' : 'OFF'}
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* TAB 4: GREETING LIBRARY & CAMPAIGNS (G06 / G15) */}
          {activeTab === 'greetings_campaigns' && (
            <div className="grid lg:grid-cols-2 gap-6">
              {/* G06 Greeting Library */}
              <div className="rounded-2xl border border-[#202020]/10 dark:border-white/10 bg-white dark:bg-[#16221C] p-5 space-y-4">
                <h3 className="font-bold text-sm flex items-center gap-2">
                  <BookOpen className="w-4 h-4 text-[#C6A667]" />
                  {t(`G06 · Thư Viện Lời Chúc (${data.greetingLibrary.length})`, `G06 · Greeting Library (${data.greetingLibrary.length})`)}
                </h3>
                <form onSubmit={handleAddGreeting} className="space-y-2.5 border-b border-[#202020]/10 dark:border-white/10 pb-4">
                  <div className="grid grid-cols-2 gap-2">
                    <select
                      value={newGreetOcc}
                      onChange={(e) => setNewGreetOcc(e.target.value)}
                      className="rounded-lg border border-[#202020]/15 dark:border-white/15 bg-white dark:bg-[#16221C] px-2.5 py-1.5 text-xs"
                    >
                      {data.occasions.map((o) => (
                        <option key={o.code} value={o.code}>
                          {o.name_vi}
                        </option>
                      ))}
                    </select>
                    <select
                      value={newGreetStyle}
                      onChange={(e) => setNewGreetStyle(e.target.value)}
                      className="rounded-lg border border-[#202020]/15 dark:border-white/15 bg-white dark:bg-[#16221C] px-2.5 py-1.5 text-xs"
                    >
                      <option value="warm">Warm</option>
                      <option value="luxury">Luxury</option>
                      <option value="inspiring">Inspiring</option>
                      <option value="professional">Professional</option>
                      <option value="witty">Witty</option>
                    </select>
                  </div>
                  <input
                    type="text"
                    value={newGreetTitleVi}
                    onChange={(e) => setNewGreetTitleVi(e.target.value)}
                    placeholder={t('Tiêu đề lời chúc *', 'Greeting title *')}
                    className="w-full rounded-lg border border-[#202020]/15 dark:border-white/15 bg-transparent px-3 py-1.5 text-xs"
                  />
                  <textarea
                    value={newGreetMsgVi}
                    onChange={(e) => setNewGreetMsgVi(e.target.value)}
                    rows={2}
                    placeholder={t('Nội dung lời chúc tiếng Việt *', 'Vietnamese greeting message *')}
                    className="w-full rounded-lg border border-[#202020]/15 dark:border-white/15 bg-transparent px-3 py-1.5 text-xs"
                  />
                  <textarea
                    value={newGreetMsgEn}
                    onChange={(e) => setNewGreetMsgEn(e.target.value)}
                    rows={2}
                    placeholder={t('Nội dung tiếng Anh (tùy chọn)', 'English message (optional)')}
                    className="w-full rounded-lg border border-[#202020]/15 dark:border-white/15 bg-transparent px-3 py-1.5 text-xs"
                  />
                  <button type="submit" className="w-full py-2 rounded-lg bg-[#00552B] text-white text-xs font-bold cursor-pointer">
                    + {t('Thêm Lời Chúc Mẫu', 'Add Greeting Preset')}
                  </button>
                </form>

                <div className="space-y-2 max-h-[360px] overflow-auto pr-1">
                  {data.greetingLibrary.map((g) => (
                    <div key={g.id} className="rounded-xl border border-[#202020]/10 dark:border-white/10 p-3 text-xs space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold">{g.title_vi}</span>
                        <button
                          type="button"
                          onClick={() => handleDeleteGreeting(g.id)}
                          className="text-red-600 hover:bg-red-500/10 p-1 rounded cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <p className="opacity-75">{g.message_vi}</p>
                      <p className="text-[10px] opacity-55">
                        {g.occasion_code} · {g.style}
                      </p>
                    </div>
                  ))}
                </div>
              </div>

              {/* G15 Campaigns */}
              <div className="rounded-2xl border border-[#202020]/10 dark:border-white/10 bg-white dark:bg-[#16221C] p-5 space-y-4">
                <h3 className="font-bold text-sm flex items-center gap-2">
                  <Megaphone className="w-4 h-4 text-[#C6A667]" />
                  {t(`G15 · Chiến Dịch Quà Tặng (${data.campaigns.length})`, `G15 · Gift Campaigns (${data.campaigns.length})`)}
                </h3>
                <form onSubmit={handleAddCampaign} className="space-y-2.5 border-b border-[#202020]/10 dark:border-white/10 pb-4">
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      value={newCampCode}
                      onChange={(e) => setNewCampCode(e.target.value)}
                      placeholder="campaign-code (vd: tet-2027)"
                      className="rounded-lg border border-[#202020]/15 dark:border-white/15 bg-transparent px-3 py-1.5 text-xs"
                    />
                    <input
                      type="text"
                      value={newCampVoucher}
                      onChange={(e) => setNewCampVoucher(e.target.value)}
                      placeholder={t('Mã CMS Voucher (nếu có)', 'CMS Voucher Code (opt)')}
                      className="rounded-lg border border-[#202020]/15 dark:border-white/15 bg-transparent px-3 py-1.5 text-xs uppercase"
                    />
                  </div>
                  <input
                    type="text"
                    value={newCampVi}
                    onChange={(e) => setNewCampVi(e.target.value)}
                    placeholder={t('Tên chiến dịch tiếng Việt *', 'Campaign Name VI *')}
                    className="w-full rounded-lg border border-[#202020]/15 dark:border-white/15 bg-transparent px-3 py-1.5 text-xs"
                  />
                  <input
                    type="text"
                    value={newCampEn}
                    onChange={(e) => setNewCampEn(e.target.value)}
                    placeholder={t('Tên chiến dịch tiếng Anh', 'Campaign Name EN')}
                    className="w-full rounded-lg border border-[#202020]/15 dark:border-white/15 bg-transparent px-3 py-1.5 text-xs"
                  />
                  <button type="submit" className="w-full py-2 rounded-lg bg-[#00552B] text-white text-xs font-bold cursor-pointer">
                    + {t('Lưu Chiến Dịch', 'Save Campaign')}
                  </button>
                </form>

                <div className="space-y-2">
                  {data.campaigns.length === 0 ? (
                    <p className="text-xs opacity-60">{t('Chưa có chiến dịch quà tặng nào.', 'No campaigns created yet.')}</p>
                  ) : (
                    data.campaigns.map((camp) => (
                      <div key={camp.campaign_code} className="rounded-xl border border-[#202020]/10 dark:border-white/10 p-3 flex items-center justify-between gap-2 text-xs">
                        <div>
                          <p className="font-bold">{lang === 'vi' ? camp.name_vi : camp.name_en}</p>
                          <p className="text-[11px] opacity-65">
                            {camp.campaign_code} {camp.voucher_code ? `· Voucher: ${camp.voucher_code}` : ''}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleToggleCampaign(camp.campaign_code, camp.is_active)}
                          className={`px-2.5 py-1 rounded text-[10px] font-bold cursor-pointer ${
                            camp.is_active ? 'bg-[#00552B] text-white' : 'bg-black/10 opacity-60'
                          }`}
                        >
                          {camp.is_active ? 'ACTIVE' : 'PAUSED'}
                        </button>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          )}

          {/* TAB 5: FEATURE FLAGS & AUDIT LOGS (G22 / G23) */}
          {activeTab === 'flags_audit' && (
            <div className="grid lg:grid-cols-12 gap-6">
              {/* G22 Feature Flags */}
              <div className="lg:col-span-6 rounded-2xl border border-[#202020]/10 dark:border-white/10 bg-white dark:bg-[#16221C] p-5 space-y-3">
                <h3 className="font-bold text-sm flex items-center gap-2">
                  <Flag className="w-4 h-4 text-[#C6A667]" />
                  {t('G22 · Quản Trị Feature Flags Theo Phase', 'G22 · Phased Rollout Feature Flags')}
                </h3>
                <div className="space-y-2">
                  {data.featureFlags.map((flag) => (
                    <div
                      key={flag.flag_key}
                      className="rounded-xl border border-[#202020]/10 dark:border-white/10 p-3 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <p className="font-mono text-xs font-bold">{flag.flag_key}</p>
                        <p className="text-[11px] opacity-65">{flag.description}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleToggleFlag(flag.flag_key, flag.enabled)}
                        className="shrink-0 cursor-pointer"
                        aria-label={`Toggle ${flag.flag_key}`}
                      >
                        {flag.enabled === 1 ? (
                          <ToggleRight className="w-7 h-7 text-[#00552B] dark:text-[#7CE0A6]" />
                        ) : (
                          <ToggleLeft className="w-7 h-7 opacity-40" />
                        )}
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              {/* G23 Audit Logs */}
              <div className="lg:col-span-6 rounded-2xl border border-[#202020]/10 dark:border-white/10 bg-white dark:bg-[#16221C] p-5 space-y-3">
                <h3 className="font-bold text-sm flex items-center gap-2">
                  <Activity className="w-4 h-4 text-[#C6A667]" />
                  {t('G23 · Nhật Ký Kiểm Toán ROAR Gift', 'G23 · Gift Admin Audit Logs')}
                </h3>
                {data.auditLogs.length === 0 ? (
                  <p className="text-xs opacity-60">{t('Chưa có thao tác quản trị nào được ghi nhận.', 'No admin actions logged yet.')}</p>
                ) : (
                  <div className="space-y-2 max-h-[460px] overflow-auto pr-1">
                    {data.auditLogs.map((log) => (
                      <div key={log.id} className="rounded-xl border border-[#202020]/10 dark:border-white/10 p-3 text-xs space-y-0.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-[#00552B] dark:text-[#E6C987]">
                            [{log.module_code}] {log.action}
                          </span>
                          <span className="text-[10px] opacity-55">{log.created_at}</span>
                        </div>
                        <p className="text-[11px] opacity-75">
                          Target: <span className="font-mono">{log.target_id}</span> · By: {log.admin_email || 'admin'}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
};
