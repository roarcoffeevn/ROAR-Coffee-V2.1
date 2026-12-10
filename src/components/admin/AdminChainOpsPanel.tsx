import React, { useCallback, useEffect, useState } from 'react';
import { Bell, Briefcase, Building2, CheckCircle2, Flame, PackageCheck, RefreshCw, Store, Truck } from 'lucide-react';
import { useStore } from '../../context/StoreContext';

function fmtVnd(v: number): string {
  return `${Math.round(v || 0).toLocaleString('vi-VN')} ₫`;
}

function fmtNum(v: number): string {
  return Number(v || 0).toLocaleString('vi-VN', { maximumFractionDigits: 1 });
}

export function AdminChainOpsPanel() {
  const { apiFetch, showToast } = useStore();
  const [tab, setTab] = useState<
    'hq_orders' | 'branch_pos' | 'roast_preorders' | 'waitlist' | 'franchise' | 'office_catering'
  >('hq_orders');
  const [loading, setLoading] = useState(true);

  const [hqOrders, setHqOrders] = useState<any[]>([]);
  const [branchOrders, setBranchOrders] = useState<any[]>([]);
  const [stats, setStats] = useState({
    totalStores: 0,
    pendingHqOrders: 0,
    hqRevenueVnd: 0,
    pendingBranchPos: 0,
  });

  const [roastPreorders, setRoastPreorders] = useState<any[]>([]);
  const [waitlistRows, setWaitlistRows] = useState<any[]>([]);
  const [franchiseApps, setFranchiseApps] = useState<any[]>([]);
  const [cateringInquiries, setCateringInquiries] = useState<any[]>([]);
  const [batchNotifying, setBatchNotifying] = useState(false);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [chainRes, roastRes, waitRes, leadsRes] = await Promise.all([
        apiFetch('/api/admin/chain-ops/overview'),
        apiFetch('/api/admin/roast-schedule/overview'),
        apiFetch('/api/admin/restock-alerts'),
        apiFetch('/api/admin/expansion-leads'),
      ]);
      if (chainRes.ok) {
        const d = await chainRes.json();
        setHqOrders(d.hqOrders || []);
        setBranchOrders(d.branchOrders || []);
        if (d.stats) setStats(d.stats);
      }
      if (roastRes.ok) {
        const d = await roastRes.json();
        setRoastPreorders(d.preorders || []);
      }
      if (waitRes.ok) {
        const d = await waitRes.json();
        setWaitlistRows(d.alerts || d || []);
      }
      if (leadsRes.ok) {
        const d = await leadsRes.json();
        setFranchiseApps(d.franchiseApps || []);
        setCateringInquiries(d.cateringInquiries || []);
      }
    } catch {
      showToast('Không thể tải dữ liệu Trung tâm Chuỗi & Cung ứng.');
    } finally {
      setLoading(false);
    }
  }, [apiFetch, showToast]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const updateHqOrderStatus = async (id: number, status: string) => {
    const res = await apiFetch(`/api/admin/chain-ops/hq-orders/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status }),
    });
    const d = await res.json();
    if (!res.ok) {
      showToast(d.error || 'Lỗi cập nhật trạng thái đơn cung ứng.');
      return;
    }
    showToast(
      d.inventoryCredited
        ? 'Đã đánh dấu Đã giao & tự động quy đổi cộng tồn kho BOM vào điểm bán!'
        : `Đã cập nhật đơn HQ sang trạng thái: ${status}`
    );
    await loadAll();
  };

  const updateBranchPoStatus = async (id: number, status: string) => {
    const res = await apiFetch(`/api/admin/chain-ops/branch-orders/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status }),
    });
    if (res.ok) {
      showToast(`Đã cập nhật PO chi nhánh → ${status}`);
      await loadAll();
    }
  };

  const updateRoastPreorderStatus = async (id: number, status: string) => {
    const res = await apiFetch(`/api/admin/roast-schedule/preorders/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status }),
    });
    if (res.ok) {
      showToast(`Đã cập nhật đặt trước mẻ rang → ${status}`);
      await loadAll();
    }
  };

  const updateFranchiseStatus = async (id: number, status: string) => {
    const res = await apiFetch(`/api/admin/franchise/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status }),
    });
    if (res.ok) {
      showToast(`Đã cập nhật hồ sơ nhượng quyền → ${status}`);
      await loadAll();
    }
  };

  const updateCateringStatus = async (id: number, status: string) => {
    const res = await apiFetch(`/api/admin/office-catering/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status }),
    });
    if (res.ok) {
      showToast(`Đã cập nhật yêu cầu Văn phòng / Sự kiện → ${status}`);
      await loadAll();
    }
  };

  const handleBatchNotifyWaitlist = async (sku?: string) => {
    setBatchNotifying(true);
    try {
      const res = await apiFetch('/api/admin/restock-alerts/notify-batch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sku: sku || '' }),
      });
      const d = await res.json();
      if (res.ok) {
        showToast(`Đã báo hàng về cho ${d.notifiedCount || 0} khách chờ (Zalo ZNS: ${d.znsSentCount || 0}).`);
        await loadAll();
      } else {
        showToast(d.error || 'Không thể gửi thông báo hàng loạt.');
      }
    } finally {
      setBatchNotifying(false);
    }
  };

  const pendingWaitlist = waitlistRows.filter((w) => w.status === 'pending');

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-[#1A1F1C] dark:text-[#F4F1EA]">
            Trung Tâm Chuỗi Quán ROAR Café (BOM/HQ), PO Chi Nhánh &amp; Mẻ Rang
          </h2>
          <p className="text-xs text-[#202020]/65 dark:text-[#F4F1EA]/65">
            Duyệt đơn cung ứng nguyên vật liệu từ Quán / Xe / Kiosk (tự cộng kho BOM khi giao), duyệt PO đại lý chuỗi, quản lý đặt trước lịch rang và báo hàng về 1 chạm.
          </p>
        </div>
        <button
          type="button"
          onClick={loadAll}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 text-xs font-semibold cursor-pointer"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          Làm mới
        </button>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-xl border border-[#202020]/10 dark:border-white/10 bg-white dark:bg-[#141E19] p-4">
          <p className="text-xs text-[#202020]/60 dark:text-white/60">Điểm bán ROAR Café</p>
          <p className="text-2xl font-bold tabular-nums mt-1">{stats.totalStores}</p>
        </div>
        <div className="rounded-xl border border-[#202020]/10 dark:border-white/10 bg-white dark:bg-[#141E19] p-4">
          <p className="text-xs text-[#202020]/60 dark:text-white/60">Đơn HQ BOM chờ xử lý</p>
          <p className="text-2xl font-bold tabular-nums mt-1 text-amber-600 dark:text-amber-400">
            {stats.pendingHqOrders}
          </p>
        </div>
        <div className="rounded-xl border border-[#202020]/10 dark:border-white/10 bg-white dark:bg-[#141E19] p-4">
          <p className="text-xs text-[#202020]/60 dark:text-white/60">Doanh số cung ứng chuỗi</p>
          <p className="text-xl font-bold tabular-nums mt-1 text-[#00552B] dark:text-[#C6A667]">
            {fmtVnd(stats.hqRevenueVnd)}
          </p>
        </div>
        <div className="rounded-xl border border-[#202020]/10 dark:border-white/10 bg-white dark:bg-[#141E19] p-4">
          <p className="text-xs text-[#202020]/60 dark:text-white/60">Khách chờ hàng về (Pending)</p>
          <p className="text-2xl font-bold tabular-nums mt-1">{pendingWaitlist.length}</p>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-1 p-1 rounded-xl bg-[#202020]/6 dark:bg-white/6 w-fit max-w-full">
        {[
          { id: 'hq_orders', label: `Đơn NVL Chuỗi ROAR Café (${hqOrders.length})`, icon: Store },
          { id: 'branch_pos', label: `PO Chi Nhánh B2B (${branchOrders.length})`, icon: Truck },
          { id: 'roast_preorders', label: `Đặt Trước Lịch Rang (${roastPreorders.length})`, icon: Flame },
          { id: 'waitlist', label: `Chờ Hàng Về (${pendingWaitlist.length})`, icon: Bell },
          { id: 'franchise', label: `Hồ Sơ Nhượng Quyền (${franchiseApps.length})`, icon: Building2 },
          { id: 'office_catering', label: `Văn Phòng & Sự Kiện (${cateringInquiries.length})`, icon: Briefcase },
        ].map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id as any)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0 ${
                active
                  ? 'bg-white dark:bg-[#0D1511] text-[#00552B] dark:text-[#C6A667] shadow-sm'
                  : 'text-[#202020]/70 dark:text-white/70'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {item.label}
            </button>
          );
        })}
      </div>

      {loading ? (
        <div className="h-40 rounded-xl border border-[#202020]/10 dark:border-white/10 animate-pulse bg-[#202020]/5" />
      ) : (
        <>
          {/* TAB 1: ROAR CAFÉ CHAIN HQ ORDERS */}
          {tab === 'hq_orders' && (
            <div className="space-y-3">
              {hqOrders.length === 0 ? (
                <div className="rounded-xl border border-[#202020]/10 dark:border-white/10 bg-white dark:bg-[#141E19] p-8 text-center text-sm text-[#202020]/60">
                  Chưa có đơn cung ứng nguyên vật liệu nào từ chuỗi Quán / Xe / Kiosk ROAR Café.
                </div>
              ) : (
                hqOrders.map((ord) => (
                  <div
                    key={ord.id}
                    className="rounded-xl border border-[#202020]/10 dark:border-white/10 bg-white dark:bg-[#141E19] p-5 space-y-3"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <p className="text-xs font-mono font-bold text-[#00552B] dark:text-[#C6A667]">
                          {ord.order_code} · {ord.store_name} ({ord.store_code})
                        </p>
                        <p className="text-xs text-[#202020]/65 dark:text-white/65 mt-0.5">
                          Chủ chuỗi: {ord.owner_name || ord.owner_email || '—'} · Quản lý: {ord.manager_name || '—'}{' '}
                          {ord.manager_phone ? `(${ord.manager_phone})` : ''}
                        </p>
                        {ord.store_address && (
                          <p className="text-xs text-[#202020]/55 dark:text-white/55">Giao tới: {ord.store_address}</p>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-bold tabular-nums">{fmtVnd(ord.total_vnd)}</span>
                        <select
                          value={ord.status}
                          onChange={(e) => updateHqOrderStatus(ord.id, e.target.value)}
                          className="px-2.5 py-1.5 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-white dark:bg-[#0D1511] text-xs font-semibold"
                        >
                          <option value="submitted">Chờ duyệt</option>
                          <option value="approved">Đã duyệt</option>
                          <option value="preparing">Đang soạn hàng</option>
                          <option value="shipped">Đang giao</option>
                          <option value="delivered">Đã giao (Tự cộng kho BOM)</option>
                          <option value="cancelled">Hủy đơn</option>
                        </select>
                        {ord.inventory_credited ? (
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#00552B] dark:text-[#7CE0AD]">
                            <PackageCheck className="w-3.5 h-3.5" />
                            Đã cộng kho BOM
                          </span>
                        ) : null}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 text-xs">
                      {(ord.items || []).map((it: any, i: number) => (
                        <div
                          key={i}
                          className="px-3 py-2 rounded-lg bg-[#F7F5F0] dark:bg-[#0D1511] flex justify-between gap-2 tabular-nums"
                        >
                          <span className="truncate">{it.nameVi}</span>
                          <span className="font-mono text-[#00552B] dark:text-[#C6A667] shrink-0">
                            {it.packQty} {it.packLabel} (+{fmtNum(it.totalBaseQty)}{it.baseUnit})
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {/* TAB 2: MULTI-BRANCH B2B POS */}
          {tab === 'branch_pos' && (
            <div className="space-y-3">
              {branchOrders.length === 0 ? (
                <div className="rounded-xl border border-[#202020]/10 dark:border-white/10 bg-white dark:bg-[#141E19] p-8 text-center text-sm text-[#202020]/60">
                  Chưa có PO chi nhánh B2B nào từ cổng /chuoi-quan-chi-nhanh.
                </div>
              ) : (
                branchOrders.map((po) => (
                  <div
                    key={po.id}
                    className="rounded-xl border border-[#202020]/10 dark:border-white/10 bg-white dark:bg-[#141E19] p-4 flex flex-wrap items-center justify-between gap-3"
                  >
                    <div className="space-y-1 text-xs">
                      <p className="font-mono font-bold text-[#00552B] dark:text-[#C6A667]">
                        {po.po_number} · {po.branch_name} ({po.branch_code})
                      </p>
                      <p className="text-[#202020]/65 dark:text-white/65 tabular-nums">
                        {po.total_kg} kg · {fmtVnd(po.total_vnd)} · Chủ tài khoản: {po.owner_name || po.owner_email}
                      </p>
                    </div>
                    <select
                      value={po.status}
                      onChange={(e) => updateBranchPoStatus(po.id, e.target.value)}
                      className="px-2.5 py-1.5 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-white dark:bg-[#0D1511] text-xs font-semibold"
                    >
                      <option value="submitted">Đã tiếp nhận</option>
                      <option value="roasting">Đang rang</option>
                      <option value="shipped">Đang giao hàng</option>
                      <option value="completed">Hoàn tất</option>
                      <option value="cancelled">Đã hủy</option>
                    </select>
                  </div>
                ))
              )}
            </div>
          )}

          {/* TAB 3: ROAST SCHEDULE PRE-ORDERS */}
          {tab === 'roast_preorders' && (
            <div className="space-y-3">
              {roastPreorders.length === 0 ? (
                <div className="rounded-xl border border-[#202020]/10 dark:border-white/10 bg-white dark:bg-[#141E19] p-8 text-center text-sm text-[#202020]/60">
                  Chưa có khách đặt trước mẻ rang tuần này.
                </div>
              ) : (
                roastPreorders.map((rp) => (
                  <div
                    key={rp.id}
                    className="rounded-xl border border-[#202020]/10 dark:border-white/10 bg-white dark:bg-[#141E19] p-4 flex flex-wrap items-center justify-between gap-3 text-xs"
                  >
                    <div className="space-y-0.5">
                      <p className="font-mono font-bold text-[#00552B] dark:text-[#C6A667]">
                        {rp.preorder_code} · {rp.product_name_vi}
                      </p>
                      <p className="text-[#202020]/70 dark:text-white/70 tabular-nums">
                        {rp.customer_name} ({rp.customer_phone}) · {rp.quantity_kg} kg · {rp.grind_option} · {fmtVnd(rp.total_vnd)}
                      </p>
                    </div>
                    <select
                      value={rp.status}
                      onChange={(e) => updateRoastPreorderStatus(rp.id, e.target.value)}
                      className="px-2.5 py-1.5 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-white dark:bg-[#0D1511] text-xs font-semibold"
                    >
                      <option value="reserved">Đã giữ suất</option>
                      <option value="roasting">Đang rang</option>
                      <option value="shipped">Đã gửi ĐVVC</option>
                      <option value="completed">Hoàn tất</option>
                      <option value="cancelled">Đã hủy</option>
                    </select>
                  </div>
                ))
              )}
            </div>
          )}

          {/* TAB 4: BACK-IN-STOCK WAITLIST 1-CLICK BATCH NOTIFY */}
          {tab === 'waitlist' && (
            <div className="rounded-xl border border-[#202020]/10 dark:border-white/10 bg-white dark:bg-[#141E19] overflow-hidden">
              <div className="px-5 py-4 border-b border-[#202020]/10 dark:border-white/10 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-bold text-[#1A1F1C] dark:text-[#F4F1EA]">
                    Danh Sách Khách Chờ Hàng Về / Mẻ Rang Mới ({pendingWaitlist.length} đang chờ)
                  </h3>
                  <p className="text-xs text-[#202020]/60 dark:text-white/60">
                    Bấm 1 lần để gửi thông báo hàng loạt qua Zalo ZNS cho toàn bộ khách đang chờ.
                  </p>
                </div>
                <button
                  type="button"
                  disabled={batchNotifying || pendingWaitlist.length === 0}
                  onClick={() => handleBatchNotifyWaitlist()}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#00552B] hover:bg-[#003D25] disabled:opacity-50 text-white text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Bell className="w-3.5 h-3.5" />
                  {batchNotifying ? 'Đang gửi hàng loạt...' : `Báo hàng loạt (${pendingWaitlist.length} khách)`}
                </button>
              </div>
              {waitlistRows.length === 0 ? (
                <div className="p-8 text-center text-xs text-[#202020]/60">Chưa có đăng ký chờ hàng về nào.</div>
              ) : (
                <div className="divide-y divide-[#202020]/8 dark:divide-white/8 text-xs">
                  {waitlistRows.slice(0, 50).map((w: any) => (
                    <div key={w.id} className="px-5 py-3 flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="font-semibold text-[#1A1F1C] dark:text-[#F4F1EA]">
                          {w.product_name || w.sku} <span className="font-mono text-[#202020]/55">({w.sku})</span>
                        </p>
                        <p className="text-[#202020]/65 dark:text-white/65">
                          SĐT: {w.contact_phone || '—'} · Email: {w.contact_email || '—'}
                        </p>
                      </div>
                      <span
                        className={`inline-flex items-center gap-1 font-semibold ${
                          w.status === 'notified' ? 'text-[#00552B] dark:text-[#7CE0AD]' : 'text-amber-700 dark:text-amber-400'
                        }`}
                      >
                        {w.status === 'notified' ? <CheckCircle2 className="w-3.5 h-3.5" /> : null}
                        {w.status === 'notified' ? 'Đã báo khách' : 'Đang chờ hàng'}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* TAB 5: FRANCHISE APPLICATIONS */}
          {tab === 'franchise' && (
            <div className="space-y-3">
              {franchiseApps.length === 0 ? (
                <div className="rounded-xl border border-[#202020]/10 dark:border-white/10 bg-white dark:bg-[#141E19] p-8 text-center text-sm text-[#202020]/60">
                  Chưa có hồ sơ đăng ký nhượng quyền ROAR Café nào.
                </div>
              ) : (
                franchiseApps.map((fa) => (
                  <div
                    key={fa.id}
                    className="rounded-xl border border-[#202020]/10 dark:border-white/10 bg-white dark:bg-[#141E19] p-4 flex flex-wrap items-start justify-between gap-3 text-xs"
                  >
                    <div className="space-y-1">
                      <p className="font-mono font-bold text-[#00552B] dark:text-[#C6A667]">
                        {fa.application_code} · Gói {String(fa.package_tier || '').toUpperCase()} · {fa.city || '—'}
                      </p>
                      <p className="font-semibold text-[#1A1F1C] dark:text-[#F4F1EA]">
                        {fa.full_name} · {fa.phone} {fa.email ? `· ${fa.email}` : ''}
                      </p>
                      <p className="text-[#202020]/65 dark:text-white/65 tabular-nums">
                        Ngân sách: {fmtVnd(fa.expected_budget_vnd)} · Dự kiến {fa.est_daily_cups} ly/ngày · Hoàn vốn ~{fa.est_payback_months} tháng
                      </p>
                      {fa.notes && <p className="text-[#202020]/60 dark:text-white/60">Ghi chú: {fa.notes}</p>}
                    </div>
                    <select
                      value={fa.status}
                      onChange={(e) => updateFranchiseStatus(fa.id, e.target.value)}
                      className="px-2.5 py-1.5 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-white dark:bg-[#0D1511] text-xs font-semibold"
                    >
                      <option value="new">Hồ sơ mới</option>
                      <option value="consulting">Đang tư vấn</option>
                      <option value="site_survey">Đang khảo sát mặt bằng</option>
                      <option value="signed">Đã ký hợp đồng</option>
                      <option value="archived">Lưu trữ</option>
                    </select>
                  </div>
                ))
              )}
            </div>
          )}

          {/* TAB 6: OFFICE PANTRY & COFFEE BREAK INQUIRIES */}
          {tab === 'office_catering' && (
            <div className="space-y-3">
              {cateringInquiries.length === 0 ? (
                <div className="rounded-xl border border-[#202020]/10 dark:border-white/10 bg-white dark:bg-[#141E19] p-8 text-center text-sm text-[#202020]/60">
                  Chưa có yêu cầu báo giá Cà phê Văn phòng / Tiệc Coffee Break nào.
                </div>
              ) : (
                cateringInquiries.map((ci) => (
                  <div
                    key={ci.id}
                    className="rounded-xl border border-[#202020]/10 dark:border-white/10 bg-white dark:bg-[#141E19] p-4 flex flex-wrap items-start justify-between gap-3 text-xs"
                  >
                    <div className="space-y-1">
                      <p className="font-mono font-bold text-[#00552B] dark:text-[#C6A667]">
                        {ci.inquiry_code} · {ci.service_mode === 'event_break' ? 'Tiệc Coffee Break' : 'Pantry Văn Phòng'}
                      </p>
                      <p className="font-semibold text-[#1A1F1C] dark:text-[#F4F1EA]">
                        {ci.company_name} — {ci.contact_name} ({ci.phone}) {ci.email ? `· ${ci.email}` : ''}
                      </p>
                      <p className="text-[#202020]/65 dark:text-white/65 tabular-nums">
                        Quy mô: {ci.headcount} người · {ci.estimated_monthly_kg} kg · Dự toán: <strong>{fmtVnd(ci.estimated_total_vnd)}</strong>
                        {ci.event_date ? ` · Ngày: ${ci.event_date}` : ''}
                      </p>
                      {ci.notes && <p className="text-[#202020]/60 dark:text-white/60">Ghi chú: {ci.notes}</p>}
                    </div>
                    <select
                      value={ci.status}
                      onChange={(e) => updateCateringStatus(ci.id, e.target.value)}
                      className="px-2.5 py-1.5 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-white dark:bg-[#0D1511] text-xs font-semibold"
                    >
                      <option value="new">Yêu cầu mới</option>
                      <option value="quoted">Đã gửi báo giá</option>
                      <option value="tasting">Đang hẹn Tasting</option>
                      <option value="confirmed">Đã chốt hợp đồng</option>
                      <option value="completed">Đã hoàn tất</option>
                      <option value="archived">Lưu trữ</option>
                    </select>
                  </div>
                ))
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}
