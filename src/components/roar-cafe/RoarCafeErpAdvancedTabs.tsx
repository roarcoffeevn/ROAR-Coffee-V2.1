import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import QRCode from 'qrcode';
import {
  AlertTriangle,
  ArrowLeftRight,
  BarChart3,
  CheckCircle2,
  ExternalLink,
  Printer,
  QrCode,
  Scale,
  X,
} from 'lucide-react';

export interface ErpMaterialRow {
  id: number;
  material_code: string;
  name_vi: string;
  category: string;
  base_unit: string;
  pack_label: string;
  conversion_factor: number;
  pack_price_vnd: number;
}

export interface ErpStoreInventoryItem {
  materialId: number;
  materialCode: string;
  nameVi: string;
  baseUnit: string;
  packLabel: string;
  conversionFactor: number;
  packPriceVnd: number;
  stockBaseQty: number;
  minStockBase: number;
  dailyBurnBase?: number;
  daysOfCover?: number;
  forecast7dPacks?: number;
}

export interface ErpCafeStore {
  id: number;
  store_code: string;
  store_name: string;
  store_type: 'cafe' | 'cart' | 'kiosk';
  address: string;
  inventory: ErpStoreInventoryItem[];
}

export interface TransferRow {
  id: number;
  transfer_code: string;
  from_store_id: number;
  from_store_name: string;
  to_store_id: number;
  to_store_name: string;
  material_id: number;
  material_name_vi: string;
  base_unit: string;
  qty_base: number;
  notes: string;
  created_at: string;
}

export interface WastageAuditRow {
  id: number;
  store_id: number;
  store_name: string;
  material_id: number;
  material_name_vi: string;
  base_unit: string;
  theoretical_base: number;
  actual_base: number;
  variance_base: number;
  variance_pct: number;
  loss_vnd: number;
  reason: string;
  notes: string;
  alert_flag: number;
  created_at: string;
}

export interface QrOrderRow {
  id: number;
  store_id: number;
  store_code: string;
  store_name: string;
  order_code: string;
  customer_name: string;
  customer_note: string;
  payment_method: string;
  total_cups: number;
  total_vnd: number;
  status: string;
  bom_deducted: number;
  created_at: string;
  completed_at: string | null;
  items: Array<{
    recipeId: number;
    nameVi: string;
    qty: number;
    unitPriceVnd: number;
    lineTotalVnd: number;
    iceLevel?: string;
    sugarLevel?: string;
  }>;
}

export interface StoreRankingRow {
  storeId: number;
  storeCode: string;
  storeName: string;
  storeType: string;
  cupsSold: number;
  revenueVnd: number;
  cogsVnd: number;
  wastageLossVnd: number;
  wastageAlerts: number;
  grossProfitVnd: number;
  marginPct: number;
  lowStockCount: number;
  minDaysOfCover: number;
}

const REASON_LABELS: Record<string, string> = {
  test_shot: 'Chỉnh máy / Test shot Barista',
  spillage: 'Đổ vỡ / Hư hỏng pha chế',
  expired: 'Hết hạn sử dụng / Hủy cuối ngày',
  unexplained: 'Chênh lệch chưa rõ nguyên nhân',
};

const STORE_TYPE_LABEL: Record<string, string> = {
  cafe: 'Quán Café',
  cart: 'Xe Cà Phê',
  kiosk: 'Kiosk / Booth',
};

function fmtVnd(v: number): string {
  return `${Math.round(v || 0).toLocaleString('vi-VN')} ₫`;
}

function fmtNum(v: number): string {
  return Number(v || 0).toLocaleString('vi-VN', { maximumFractionDigits: 1 });
}

/* ==================== TAB 5: INTER-STORE TRANSFER & BOM WASTAGE AUDIT ==================== */
interface TransferAuditProps {
  stores: ErpCafeStore[];
  activeStore: ErpCafeStore;
  materials: ErpMaterialRow[];
  transfers: TransferRow[];
  wastageAudits: WastageAuditRow[];
  apiFetch: (url: string, init?: RequestInit) => Promise<Response>;
  showToast: (msg: string) => void;
  onReload: () => Promise<void>;
}

export function TransferAndAuditTab({
  stores,
  activeStore,
  materials,
  transfers,
  wastageAudits,
  apiFetch,
  showToast,
  onReload,
}: TransferAuditProps) {
  // Inter-store transfer state
  const [fromStoreId, setFromStoreId] = useState<number>(activeStore.id);
  const [toStoreId, setToStoreId] = useState<number>(() => stores.find((s) => s.id !== activeStore.id)?.id || 0);
  const [transferMatId, setTransferMatId] = useState<number>(materials[0]?.id || 0);
  const [transferQty, setTransferQty] = useState<number>(500);
  const [transferNotes, setTransferNotes] = useState('');
  const [submittingTransfer, setSubmittingTransfer] = useState(false);
  const [printSlip, setPrintSlip] = useState<TransferRow | null>(null);

  // BOM Wastage Audit state
  const [auditMatId, setAuditMatId] = useState<number>(activeStore.inventory[0]?.materialId || materials[0]?.id || 0);
  const [actualBase, setActualBase] = useState<number>(0);
  const [auditReason, setAuditReason] = useState<string>('test_shot');
  const [auditNotes, setAuditNotes] = useState('');
  const [applyToStock, setApplyToStock] = useState(true);
  const [submittingAudit, setSubmittingAudit] = useState(false);

  useEffect(() => {
    setFromStoreId(activeStore.id);
    setToStoreId((prev) => {
      if (prev && prev !== activeStore.id && stores.some((s) => s.id === prev)) return prev;
      return stores.find((s) => s.id !== activeStore.id)?.id || 0;
    });
  }, [activeStore.id, stores]);

  const sourceStore = useMemo(() => stores.find((s) => s.id === fromStoreId), [stores, fromStoreId]);
  const sourceMatInv = useMemo(
    () => sourceStore?.inventory.find((i) => i.materialId === transferMatId),
    [sourceStore, transferMatId]
  );

  const selectedAuditInv = useMemo(
    () => activeStore.inventory.find((i) => i.materialId === auditMatId),
    [activeStore, auditMatId]
  );

  useEffect(() => {
    if (selectedAuditInv) {
      setActualBase(selectedAuditInv.stockBaseQty);
    }
  }, [selectedAuditInv?.materialId, activeStore.id]);

  const auditPreview = useMemo(() => {
    if (!selectedAuditInv) return { varianceBase: 0, variancePct: 0, lossVnd: 0, isAlert: false };
    const theo = selectedAuditInv.stockBaseQty;
    const varianceBase = Number((actualBase - theo).toFixed(1));
    const variancePct = theo > 0 ? Number(((varianceBase / theo) * 100).toFixed(1)) : 0;
    const unitCost = selectedAuditInv.packPriceVnd / Math.max(1, selectedAuditInv.conversionFactor);
    const lossVnd = varianceBase < 0 ? Math.round(Math.abs(varianceBase) * unitCost) : 0;
    return { varianceBase, variancePct, lossVnd, isAlert: variancePct < -3 };
  }, [selectedAuditInv, actualBase]);

  const handleTransferSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fromStoreId || !toStoreId || fromStoreId === toStoreId) {
      showToast('Cần ít nhất 2 điểm bán khác nhau để điều chuyển nguyên vật liệu.');
      return;
    }
    setSubmittingTransfer(true);
    try {
      const res = await apiFetch('/api/roar-cafe/transfers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fromStoreId,
          toStoreId,
          materialId: transferMatId,
          qtyBase: transferQty,
          notes: transferNotes,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || 'Không thể điều chuyển kho.');
        return;
      }
      showToast(`Đã lập phiếu điều chuyển ${data.transferCode} & đồng bộ tồn 2 điểm bán.`);
      setTransferNotes('');
      await onReload();
    } finally {
      setSubmittingTransfer(false);
    }
  };

  const handleAuditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!auditMatId) return;
    setSubmittingAudit(true);
    try {
      const res = await apiFetch(`/api/roar-cafe/stores/${activeStore.id}/audit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          materialId: auditMatId,
          actualBase,
          reason: auditReason,
          notes: auditNotes,
          applyToStock,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || 'Không thể lưu phiếu kiểm kê hao hụt.');
        return;
      }
      showToast(
        data.alertFlag
          ? `Cảnh báo hao hụt ${data.variancePct}% (${fmtVnd(data.lossVnd)}) đã được ghi nhận!`
          : `Đã đối soát kiểm kê BOM (${data.variancePct}%) thành công.`
      );
      setAuditNotes('');
      await onReload();
    } finally {
      setSubmittingAudit(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6 items-start">
        {/* Left: Inter-Store Transfer */}
        <form
          onSubmit={handleTransferSubmit}
          className="rounded-xl border border-[#202020]/10 dark:border-white/10 bg-white dark:bg-[#141E19] p-5 space-y-4"
        >
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-[#1A1F1C] dark:text-[#F4F1EA] flex items-center gap-2">
                <ArrowLeftRight className="w-4 h-4 text-[#00552B] dark:text-[#C6A667]" />
                Điều Chuyển Nguyên Vật Liệu Nội Bộ
              </h2>
              <p className="text-xs text-[#202020]/60 dark:text-[#F4F1EA]/60 mt-0.5">
                Trừ kho điểm xuất và cộng ngay vào điểm nhận trong 1 giao dịch nguyên tử.
              </p>
            </div>
          </div>

          {stores.length < 2 ? (
            <div className="rounded-lg bg-[#F8F6F0] dark:bg-[#0E1612] p-4 text-xs text-[#202020]/70 dark:text-[#F4F1EA]/70">
              Cần có ít nhất 2 điểm bán (VD: Quán chính và Xe cà phê / Kiosk) để sử dụng điều chuyển nội bộ. Hãy bấm nút <strong>"Thêm Quán / Xe / Kiosk"</strong> ở góc trên.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block font-medium text-[#202020]/70 dark:text-white/70 mb-1">
                  Điểm bán xuất kho
                </label>
                <select
                  value={fromStoreId}
                  onChange={(e) => setFromStoreId(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-lg bg-[#F8F6F0] dark:bg-[#0D1511] border border-[#202020]/15 dark:border-white/15"
                >
                  {stores.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.store_name} ({s.store_code})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-medium text-[#202020]/70 dark:text-white/70 mb-1">
                  Điểm bán nhận kho
                </label>
                <select
                  value={toStoreId}
                  onChange={(e) => setToStoreId(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-lg bg-[#F8F6F0] dark:bg-[#0D1511] border border-[#202020]/15 dark:border-white/15"
                >
                  {stores
                    .filter((s) => s.id !== fromStoreId)
                    .map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.store_name} ({s.store_code})
                      </option>
                    ))}
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="block font-medium text-[#202020]/70 dark:text-white/70 mb-1">
                  Nguyên vật liệu điều chuyển
                </label>
                <select
                  value={transferMatId}
                  onChange={(e) => setTransferMatId(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-lg bg-[#F8F6F0] dark:bg-[#0D1511] border border-[#202020]/15 dark:border-white/15"
                >
                  {materials.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name_vi} ({m.base_unit})
                    </option>
                  ))}
                </select>
                {sourceMatInv && (
                  <p className="mt-1 text-[11px] text-[#00552B] dark:text-[#C6A667] tabular-nums">
                    Tồn khả dụng tại điểm xuất: <strong>{fmtNum(sourceMatInv.stockBaseQty)} {sourceMatInv.baseUnit}</strong>
                  </p>
                )}
              </div>
              <div>
                <label className="block font-medium text-[#202020]/70 dark:text-white/70 mb-1">
                  Số lượng xuất ({sourceMatInv?.baseUnit || 'đơn vị BOM'})
                </label>
                <input
                  type="number"
                  min={1}
                  max={sourceMatInv?.stockBaseQty || 1000000}
                  value={transferQty}
                  onChange={(e) => setTransferQty(Math.max(1, Number(e.target.value || 1)))}
                  className="w-full px-3 py-2 rounded-lg bg-[#F8F6F0] dark:bg-[#0D1511] border border-[#202020]/15 dark:border-white/15 tabular-nums"
                />
              </div>
              <div>
                <label className="block font-medium text-[#202020]/70 dark:text-white/70 mb-1">
                  Ghi chú điều phối
                </label>
                <input
                  value={transferNotes}
                  onChange={(e) => setTransferNotes(e.target.value)}
                  placeholder="VD: Chuyển gấp ca sáng xe Q1"
                  className="w-full px-3 py-2 rounded-lg bg-[#F8F6F0] dark:bg-[#0D1511] border border-[#202020]/15 dark:border-white/15"
                />
              </div>
              <div className="sm:col-span-2 pt-1">
                <button
                  type="submit"
                  disabled={submittingTransfer}
                  className="w-full py-2.5 rounded-lg bg-[#00552B] hover:bg-[#003D25] disabled:opacity-60 text-white text-xs font-bold cursor-pointer"
                >
                  {submittingTransfer ? 'Đang thực hiện điều chuyển...' : 'Xác nhận xuất & cộng tồn kho điểm nhận'}
                </button>
              </div>
            </div>
          )}
        </form>

        {/* Right: BOM Variance & Wastage Audit */}
        <form
          onSubmit={handleAuditSubmit}
          className="rounded-xl border border-[#202020]/10 dark:border-white/10 bg-white dark:bg-[#141E19] p-5 space-y-4"
        >
          <div>
            <h2 className="text-base font-bold text-[#1A1F1C] dark:text-[#F4F1EA] flex items-center gap-2">
              <Scale className="w-4 h-4 text-[#00552B] dark:text-[#C6A667]" />
              Đối Soát Hao Hụt BOM — {activeStore.store_name}
            </h2>
            <p className="text-xs text-[#202020]/60 dark:text-[#F4F1EA]/60 mt-0.5">
              So sánh tồn lý thuyết (sau trừ BOM) với cân đếm thực tế. Tự động cảnh báo đỏ nếu thất thoát &gt; 3%.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div className="sm:col-span-2">
              <label className="block font-medium text-[#202020]/70 dark:text-white/70 mb-1">
                Nguyên vật liệu kiểm kê
              </label>
              <select
                value={auditMatId}
                onChange={(e) => setAuditMatId(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-lg bg-[#F8F6F0] dark:bg-[#0D1511] border border-[#202020]/15 dark:border-white/15"
              >
                {activeStore.inventory.map((inv) => (
                  <option key={inv.materialId} value={inv.materialId}>
                    {inv.nameVi} — Tồn BOM: {fmtNum(inv.stockBaseQty)} {inv.baseUnit}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-medium text-[#202020]/70 dark:text-white/70 mb-1">
                Tồn cân đếm thực tế ({selectedAuditInv?.baseUnit || 'g'})
              </label>
              <input
                type="number"
                min={0}
                step="any"
                value={actualBase}
                onChange={(e) => setActualBase(Math.max(0, Number(e.target.value || 0)))}
                className="w-full px-3 py-2 rounded-lg bg-[#F8F6F0] dark:bg-[#0D1511] border border-[#202020]/15 dark:border-white/15 tabular-nums font-semibold"
              />
            </div>
            <div>
              <label className="block font-medium text-[#202020]/70 dark:text-white/70 mb-1">
                Nguyên nhân chênh lệch
              </label>
              <select
                value={auditReason}
                onChange={(e) => setAuditReason(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-[#F8F6F0] dark:bg-[#0D1511] border border-[#202020]/15 dark:border-white/15"
              >
                {Object.entries(REASON_LABELS).map(([k, label]) => (
                  <option key={k} value={k}>
                    {label}
                  </option>
                ))}
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className="block font-medium text-[#202020]/70 dark:text-white/70 mb-1">
                Ghi chú ca kiểm kê
              </label>
              <input
                value={auditNotes}
                onChange={(e) => setAuditNotes(e.target.value)}
                placeholder="VD: Chỉnh cỡ xay đầu ca sáng / sữa hết date"
                className="w-full px-3 py-2 rounded-lg bg-[#F8F6F0] dark:bg-[#0D1511] border border-[#202020]/15 dark:border-white/15"
              />
            </div>

            {selectedAuditInv && (
              <div
                className={`sm:col-span-2 rounded-lg p-3 border text-xs flex flex-wrap items-center justify-between gap-2 tabular-nums ${
                  auditPreview.isAlert
                    ? 'bg-red-500/8 border-red-500/30 text-red-700 dark:text-red-300'
                    : 'bg-[#F8F6F0] dark:bg-[#0E1612] border-[#202020]/10 dark:border-white/10'
                }`}
              >
                <span>
                  Chênh lệch:{' '}
                  <strong>
                    {auditPreview.varianceBase > 0 ? '+' : ''}
                    {fmtNum(auditPreview.varianceBase)} {selectedAuditInv.baseUnit} ({auditPreview.variancePct}%)
                  </strong>
                </span>
                <span>
                  Giá trị hao hụt: <strong>{fmtVnd(auditPreview.lossVnd)}</strong>
                  {auditPreview.isAlert ? ' · Vượt ngưỡng 3%!' : ''}
                </span>
              </div>
            )}

            <label className="sm:col-span-2 flex items-center gap-2 text-xs text-[#202020]/75 dark:text-[#F4F1EA]/75 cursor-pointer">
              <input
                type="checkbox"
                checked={applyToStock}
                onChange={(e) => setApplyToStock(e.target.checked)}
                className="rounded border-[#202020]/30"
              />
              <span>Tự động cập nhật tồn kho điểm bán bằng số lượng thực tế sau kiểm kê</span>
            </label>

            <div className="sm:col-span-2">
              <button
                type="submit"
                disabled={submittingAudit}
                className="w-full py-2.5 rounded-lg bg-[#00552B] hover:bg-[#003D25] disabled:opacity-60 text-white text-xs font-bold cursor-pointer"
              >
                {submittingAudit ? 'Đang ghi sổ kiểm kê...' : 'Lưu biên bản đối soát hao hụt BOM'}
              </button>
            </div>
          </div>
        </form>
      </div>

      {/* History Tables */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        {/* Transfer History */}
        <div className="rounded-xl border border-[#202020]/10 dark:border-white/10 bg-white dark:bg-[#141E19] overflow-hidden">
          <div className="px-5 py-3.5 border-b border-[#202020]/10 dark:border-white/10 flex items-center justify-between">
            <h3 className="text-sm font-bold text-[#1A1F1C] dark:text-[#F4F1EA]">
              Lịch sử điều chuyển nội bộ ({transfers.length})
            </h3>
          </div>
          {transfers.length === 0 ? (
            <p className="p-6 text-center text-xs text-[#202020]/60 dark:text-[#F4F1EA]/60">
              Chưa có phiếu điều chuyển kho nào giữa các điểm bán.
            </p>
          ) : (
            <div className="divide-y divide-[#202020]/8 dark:divide-white/8 max-h-96 overflow-y-auto">
              {transfers.map((tr) => (
                <div key={tr.id} className="p-4 flex items-start justify-between gap-3 text-xs">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-mono font-bold text-[#00552B] dark:text-[#C6A667]">{tr.transfer_code}</span>
                      <span>·</span>
                      <span className="font-semibold text-[#1A1F1C] dark:text-[#F4F1EA]">{tr.material_name_vi}</span>
                    </div>
                    <p className="text-[#202020]/70 dark:text-[#F4F1EA]/70">
                      {tr.from_store_name} → <strong>{tr.to_store_name}</strong> ·{' '}
                      <span className="font-mono font-bold tabular-nums">
                        {fmtNum(tr.qty_base)} {tr.base_unit}
                      </span>
                    </p>
                    <p className="text-[11px] text-[#202020]/50 dark:text-white/50">
                      {tr.created_at?.slice(0, 16)}
                      {tr.notes ? ` · ${tr.notes}` : ''}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setPrintSlip(tr)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#202020]/15 dark:border-white/15 hover:border-[#00552B] text-[11px] font-semibold cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    In phiếu
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Wastage Audit History */}
        <div className="rounded-xl border border-[#202020]/10 dark:border-white/10 bg-white dark:bg-[#141E19] overflow-hidden">
          <div className="px-5 py-3.5 border-b border-[#202020]/10 dark:border-white/10 flex items-center justify-between">
            <h3 className="text-sm font-bold text-[#1A1F1C] dark:text-[#F4F1EA]">
              Nhật ký đối soát hao hụt BOM ({wastageAudits.length})
            </h3>
          </div>
          {wastageAudits.length === 0 ? (
            <p className="p-6 text-center text-xs text-[#202020]/60 dark:text-[#F4F1EA]/60">
              Chưa có biên bản kiểm kê hao hụt nào.
            </p>
          ) : (
            <div className="divide-y divide-[#202020]/8 dark:divide-white/8 max-h-96 overflow-y-auto">
              {wastageAudits.map((a) => (
                <div key={a.id} className="p-4 flex items-start justify-between gap-3 text-xs">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-semibold text-[#1A1F1C] dark:text-[#F4F1EA]">{a.store_name}</span>
                      <span>·</span>
                      <span className="font-medium">{a.material_name_vi}</span>
                      {a.alert_flag ? (
                        <span className="inline-flex items-center gap-0.5 text-red-600 dark:text-red-400 font-bold">
                          <AlertTriangle className="w-3 h-3" />
                          Vượt 3%
                        </span>
                      ) : null}
                    </div>
                    <p className="text-[#202020]/70 dark:text-[#F4F1EA]/70 tabular-nums">
                      Lý thuyết: {fmtNum(a.theoretical_base)} · Thực tế: {fmtNum(a.actual_base)} {a.base_unit} · Lệch{' '}
                      <strong className={a.variance_base < 0 ? 'text-red-600 dark:text-red-400' : 'text-[#00552B] dark:text-[#7CE0AD]'}>
                        {a.variance_pct}%
                      </strong>
                    </p>
                    <p className="text-[11px] text-[#202020]/50 dark:text-white/50">
                      {REASON_LABELS[a.reason] || a.reason} · {a.created_at?.slice(0, 16)}
                    </p>
                  </div>
                  <div className="text-right shrink-0 tabular-nums">
                    <p className="font-bold text-red-600 dark:text-red-400">
                      {a.loss_vnd > 0 ? `-${fmtVnd(a.loss_vnd)}` : '0 ₫'}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Inline Iframe-safe Printable Transfer Slip Modal */}
      {printSlip && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white text-[#1A1F1C] p-6 space-y-4 shadow-xl">
            <div className="flex items-start justify-between border-b border-black/10 pb-3">
              <div>
                <p className="text-[11px] uppercase tracking-wider text-[#00552B] font-bold">
                  ROAR CAFÉ CHAIN · PHIẾU ĐIỀU CHUYỂN KHO NỘI BỘ
                </p>
                <h3 className="text-lg font-bold font-mono mt-0.5">{printSlip.transfer_code}</h3>
                <p className="text-xs text-black/60">Ngày lập: {printSlip.created_at?.slice(0, 16)}</p>
              </div>
              <button
                type="button"
                onClick={() => setPrintSlip(null)}
                className="p-1.5 rounded-lg hover:bg-black/5 cursor-pointer print:hidden"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3 text-xs bg-[#F8F6F0] rounded-xl p-4">
              <div>
                <p className="text-black/55">Kho xuất hàng</p>
                <p className="font-bold mt-0.5">{printSlip.from_store_name}</p>
              </div>
              <div>
                <p className="text-black/55">Kho nhận hàng</p>
                <p className="font-bold mt-0.5">{printSlip.to_store_name}</p>
              </div>
              <div>
                <p className="text-black/55">Nguyên vật liệu</p>
                <p className="font-bold mt-0.5">{printSlip.material_name_vi}</p>
              </div>
              <div>
                <p className="text-black/55">Số lượng quy đổi BOM</p>
                <p className="font-bold font-mono text-[#00552B] mt-0.5">
                  {fmtNum(printSlip.qty_base)} {printSlip.base_unit}
                </p>
              </div>
            </div>
            {printSlip.notes && <p className="text-xs text-black/75">Ghi chú: {printSlip.notes}</p>}
            <div className="grid grid-cols-2 gap-6 pt-6 text-center text-xs text-black/65">
              <div className="border-t border-black/15 pt-2">Cửa hàng trưởng xuất</div>
              <div className="border-t border-black/15 pt-2">Nhân sự điểm nhận ký</div>
            </div>
            <div className="flex justify-end gap-2 pt-2 print:hidden">
              <button
                type="button"
                onClick={() => setPrintSlip(null)}
                className="px-4 py-2 rounded-lg border border-black/15 text-xs font-semibold cursor-pointer"
              >
                Đóng
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#00552B] text-white text-xs font-semibold cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                In phiếu điều chuyển (PDF)
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/* ==================== TAB 6: QR SELF-ORDER QUEUE & STANDEE GENERATOR ==================== */
interface QrCounterProps {
  activeStore: ErpCafeStore;
  qrOrders: QrOrderRow[];
  apiFetch: (url: string, init?: RequestInit) => Promise<Response>;
  showToast: (msg: string) => void;
  onReload: () => Promise<void>;
}

export function QrCounterTab({ activeStore, qrOrders, apiFetch, showToast, onReload }: QrCounterProps) {
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [filterOnlyActiveStore, setFilterOnlyActiveStore] = useState(false);
  const [completingId, setCompletingId] = useState<number | null>(null);
  const [showStandeeModal, setShowStandeeModal] = useState(false);

  const qrPublicPath = `/dat-mon/${encodeURIComponent(activeStore.store_code)}`;
  const qrFullUrl =
    typeof window !== 'undefined' ? `${window.location.origin}${qrPublicPath}` : qrPublicPath;

  useEffect(() => {
    QRCode.toDataURL(qrFullUrl, { width: 260, margin: 1 })
      .then((url) => setQrDataUrl(url))
      .catch(() => setQrDataUrl(''));
  }, [qrFullUrl]);

  const visibleOrders = useMemo(
    () => (filterOnlyActiveStore ? qrOrders.filter((q) => q.store_id === activeStore.id) : qrOrders),
    [qrOrders, filterOnlyActiveStore, activeStore.id]
  );

  const handleCompleteQrOrder = async (orderId: number) => {
    setCompletingId(orderId);
    try {
      const res = await apiFetch(`/api/roar-cafe/qr-orders/${orderId}/complete`, { method: 'POST' });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || 'Không thể hoàn tất đơn QR.');
        return;
      }
      showToast('Đã hoàn tất pha chế & tự động trừ tồn kho BOM theo công thức từng món!');
      await onReload();
    } finally {
      setCompletingId(null);
    }
  };

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
      {/* Left: QR Code Standee Card */}
      <div className="xl:col-span-4 rounded-xl border border-[#202020]/10 dark:border-white/10 bg-white dark:bg-[#141E19] p-5 space-y-4">
        <div>
          <p className="text-xs font-medium text-[#00552B] dark:text-[#C6A667] flex items-center gap-1.5">
            <QrCode className="w-3.5 h-3.5" />
            QR Đặt Món Tại Quầy / Xe Cà Phê
          </p>
          <h2 className="text-base font-bold text-[#1A1F1C] dark:text-[#F4F1EA] mt-0.5">
            {activeStore.store_name} ({activeStore.store_code})
          </h2>
          <p className="text-xs text-[#202020]/60 dark:text-[#F4F1EA]/60 mt-1">
            In mã QR đặt tại quầy hoặc dán trên xe cà phê. Khách tự chọn món → đơn đổ thẳng về hàng đợi bên phải → Barista bấm 1 nút là tự động trừ kho BOM.
          </p>
        </div>

        {qrDataUrl && (
          <div className="rounded-xl bg-[#F8F6F0] dark:bg-[#0D1511] p-4 text-center space-y-2">
            <img
              src={qrDataUrl}
              alt={`QR tự đặt món ${activeStore.store_code}`}
              className="w-48 h-48 mx-auto rounded-lg bg-white p-2 border border-[#202020]/10"
            />
            <p className="text-[11px] font-mono text-[#202020]/65 dark:text-[#F4F1EA]/65 break-all">
              {qrFullUrl}
            </p>
          </div>
        )}

        <div className="flex flex-wrap gap-2">
          <Link
            to={qrPublicPath}
            className="flex-1 inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white text-xs font-semibold whitespace-nowrap"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            Mở trang khách quét QR
          </Link>
          <button
            type="button"
            onClick={() => setShowStandeeModal(true)}
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-lg border border-[#202020]/15 dark:border-white/15 text-xs font-semibold cursor-pointer whitespace-nowrap"
          >
            <Printer className="w-3.5 h-3.5" />
            In Standee
          </button>
        </div>
      </div>

      {/* Right: Live QR Orders Queue */}
      <div className="xl:col-span-8 rounded-xl border border-[#202020]/10 dark:border-white/10 bg-white dark:bg-[#141E19] overflow-hidden">
        <div className="px-5 py-4 border-b border-[#202020]/10 dark:border-white/10 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-[#1A1F1C] dark:text-[#F4F1EA]">
              Hàng Đợi Đơn Khách Quét QR ({visibleOrders.length})
            </h2>
            <p className="text-xs text-[#202020]/60 dark:text-[#F4F1EA]/60">
              Bấm "Hoàn tất &amp; Trừ kho BOM" khi giao nước để tự động ghi nhận doanh thu và trừ tồn nguyên vật liệu.
            </p>
          </div>
          <label className="inline-flex items-center gap-2 text-xs cursor-pointer">
            <input
              type="checkbox"
              checked={filterOnlyActiveStore}
              onChange={(e) => setFilterOnlyActiveStore(e.target.checked)}
            />
            <span>Chỉ xem {activeStore.store_code}</span>
          </label>
        </div>

        {visibleOrders.length === 0 ? (
          <div className="p-8 text-center text-xs text-[#202020]/60 dark:text-[#F4F1EA]/60 space-y-2">
            <p>Chưa có đơn QR tự đặt món nào.</p>
            <p>
              Hãy thử bấm <strong>"Mở trang khách quét QR"</strong> bên trái để đặt thử 1 ly và trải nghiệm luồng tự động trừ kho BOM.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-[#202020]/8 dark:divide-white/8">
            {visibleOrders.map((ord) => {
              const isPending = ord.status === 'pending' && !ord.bom_deducted;
              return (
                <div key={ord.id} className="p-4 sm:p-5 space-y-3">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className="font-mono font-bold text-[#00552B] dark:text-[#C6A667]">
                          {ord.order_code}
                        </span>
                        <span>·</span>
                        <span className="font-semibold text-[#1A1F1C] dark:text-[#F4F1EA]">
                          {ord.store_name}
                        </span>
                        <span>·</span>
                        <span className="text-[#202020]/70 dark:text-[#F4F1EA]/70">
                          Khách: <strong>{ord.customer_name}</strong>
                        </span>
                        <span>·</span>
                        <span
                          className={`font-semibold ${
                            isPending ? 'text-amber-600 dark:text-amber-400' : 'text-[#00552B] dark:text-[#7CE0AD]'
                          }`}
                        >
                          {isPending ? 'Chờ pha chế' : 'Đã xong · Đã trừ BOM'}
                        </span>
                      </div>
                      <p className="text-[11px] text-[#202020]/55 dark:text-white/55 mt-1 tabular-nums">
                        {ord.created_at?.slice(0, 16)} · {ord.payment_method === 'vietqr' ? 'VietQR' : 'Tiền mặt'}
                        {ord.customer_note ? ` · Ghi chú: ${ord.customer_note}` : ''}
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <div className="text-right tabular-nums">
                        <p className="text-sm font-bold text-[#1A1F1C] dark:text-[#F4F1EA]">
                          {fmtVnd(ord.total_vnd)}
                        </p>
                        <p className="text-[11px] text-[#202020]/55 dark:text-white/55">{ord.total_cups} ly</p>
                      </div>
                      {isPending ? (
                        <button
                          type="button"
                          disabled={completingId === ord.id}
                          onClick={() => handleCompleteQrOrder(ord.id)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#00552B] hover:bg-[#003D25] disabled:opacity-60 text-white text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          {completingId === ord.id ? 'Đang trừ kho...' : 'Hoàn tất & Trừ kho BOM'}
                        </button>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#00552B] dark:text-[#7CE0AD] whitespace-nowrap">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Đã khấu trừ BOM
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2 text-xs">
                    {ord.items.map((it, idx) => (
                      <span
                        key={idx}
                        className="px-2.5 py-1 rounded-lg bg-[#F8F6F0] dark:bg-[#0E1612] text-[#1A1F1C] dark:text-[#F4F1EA]"
                      >
                        <strong>{it.qty}×</strong> {it.nameVi} ({it.iceLevel || 'Đá vừa'} · {it.sugarLevel || '100%'})
                      </span>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Inline Printable QR Standee Modal */}
      {showStandeeModal && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="w-full max-w-sm rounded-2xl bg-[#0B2217] text-[#F4F1EA] p-6 text-center space-y-4 border border-[#C6A667]/40">
            <p className="text-xs uppercase tracking-[0.2em] text-[#C6A667] font-semibold">
              ROAR CAFÉ · ĐẶT NƯỚC NHANH
            </p>
            <h3 className="text-xl font-bold">{activeStore.store_name}</h3>
            <p className="text-xs text-[#F4F1EA]/75">
              Quét mã QR để xem thực đơn, tùy chọn đá đường và thanh toán VietQR không cần chờ đợi.
            </p>
            {qrDataUrl && (
              <div className="bg-white rounded-xl p-4 w-56 mx-auto">
                <img src={qrDataUrl} alt="Standee QR" className="w-48 h-48 mx-auto" />
                <p className="mt-2 text-xs font-mono font-bold text-[#00552B]">{activeStore.store_code}</p>
              </div>
            )}
            <div className="flex justify-center gap-2 pt-2 print:hidden">
              <button
                type="button"
                onClick={() => setShowStandeeModal(false)}
                className="px-4 py-2 rounded-lg border border-white/20 text-xs font-semibold cursor-pointer"
              >
                Đóng
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#C6A667] text-[#0B2217] text-xs font-bold cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                In Standee QR
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/* ==================== TAB 7: CHAIN P&L STORE PERFORMANCE RANKING ==================== */
export function ChainRankingTab({ storeRanking }: { storeRanking: StoreRankingRow[] }) {
  const totals = useMemo(
    () =>
      storeRanking.reduce(
        (acc, r) => ({
          cups: acc.cups + r.cupsSold,
          revenue: acc.revenue + r.revenueVnd,
          cogs: acc.cogs + r.cogsVnd,
          wastage: acc.wastage + r.wastageLossVnd,
          profit: acc.profit + r.grossProfitVnd,
        }),
        { cups: 0, revenue: 0, cogs: 0, wastage: 0, profit: 0 }
      ),
    [storeRanking]
  );

  const avgMargin = totals.revenue > 0 ? Math.round((totals.profit / totals.revenue) * 100) : 0;

  return (
    <div className="rounded-xl border border-[#202020]/10 dark:border-white/10 bg-white dark:bg-[#141E19] overflow-hidden">
      <div className="px-5 py-4 border-b border-[#202020]/10 dark:border-white/10 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-[#1A1F1C] dark:text-[#F4F1EA] flex items-center gap-2">
            <BarChart3 className="w-4 h-4 text-[#00552B] dark:text-[#C6A667]" />
            Bảng Xếp Hạng Hiệu Suất &amp; Lãi Gộp Chuỗi ROAR Café
          </h2>
          <p className="text-xs text-[#202020]/60 dark:text-[#F4F1EA]/60 mt-0.5">
            So sánh trực tiếp doanh thu, giá vốn BOM, thất thoát kiểm kê, biên lãi gộp và số ngày phủ kho an toàn giữa tất cả Quán / Xe / Kiosk.
          </p>
        </div>
        <div className="text-xs font-semibold tabular-nums text-[#00552B] dark:text-[#C6A667]">
          Lãi gộp toàn chuỗi: {fmtVnd(totals.profit)} ({avgMargin}%)
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse text-xs sm:text-sm">
          <thead>
            <tr className="border-b border-[#202020]/10 dark:border-white/10 text-[11px] uppercase tracking-wider text-[#202020]/55 dark:text-[#F4F1EA]/55">
              <th className="py-3 px-4">#</th>
              <th className="py-3 px-3">Điểm bán &amp; Mô hình</th>
              <th className="py-3 px-3 text-right">Số ly bán</th>
              <th className="py-3 px-3 text-right">Doanh thu</th>
              <th className="py-3 px-3 text-right">Giá vốn BOM</th>
              <th className="py-3 px-3 text-right">Hao hụt kiểm kê</th>
              <th className="py-3 px-3 text-right">Lãi gộp ròng</th>
              <th className="py-3 px-3 text-right">Biên lãi</th>
              <th className="py-3 px-4 text-right">Phủ kho thấp nhất</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#202020]/8 dark:divide-white/8">
            {storeRanking.map((row, idx) => (
              <tr key={row.storeId} className="hover:bg-[#202020]/[0.02] dark:hover:bg-white/[0.02]">
                <td className="py-3 px-4 font-mono font-bold text-[#00552B] dark:text-[#C6A667]">
                  #{idx + 1}
                </td>
                <td className="py-3 px-3">
                  <p className="font-semibold text-[#1A1F1C] dark:text-[#F4F1EA]">{row.storeName}</p>
                  <p className="text-[11px] text-[#202020]/55 dark:text-white/55">
                    {STORE_TYPE_LABEL[row.storeType] || row.storeType} · {row.storeCode}
                    {row.lowStockCount > 0 ? ` · ${row.lowStockCount} mã sắp hết` : ''}
                  </p>
                </td>
                <td className="py-3 px-3 text-right tabular-nums font-medium">{fmtNum(row.cupsSold)}</td>
                <td className="py-3 px-3 text-right tabular-nums font-semibold">{fmtVnd(row.revenueVnd)}</td>
                <td className="py-3 px-3 text-right tabular-nums text-[#202020]/70 dark:text-[#F4F1EA]/70">
                  {fmtVnd(row.cogsVnd)}
                </td>
                <td className="py-3 px-3 text-right tabular-nums">
                  <span className={row.wastageLossVnd > 0 ? 'text-red-600 dark:text-red-400 font-semibold' : 'text-[#202020]/50'}>
                    {row.wastageLossVnd > 0 ? `-${fmtVnd(row.wastageLossVnd)}` : '0 ₫'}
                  </span>
                </td>
                <td className="py-3 px-3 text-right tabular-nums font-bold text-[#00552B] dark:text-[#7CE0AD]">
                  {fmtVnd(row.grossProfitVnd)}
                </td>
                <td className="py-3 px-3 text-right tabular-nums font-bold">{row.marginPct}%</td>
                <td className="py-3 px-4 text-right tabular-nums">
                  <span
                    className={`font-semibold ${
                      row.minDaysOfCover <= 3
                        ? 'text-red-600 dark:text-red-400'
                        : row.minDaysOfCover <= 6
                        ? 'text-amber-600 dark:text-amber-400'
                        : 'text-[#00552B] dark:text-[#7CE0AD]'
                    }`}
                  >
                    Còn {row.minDaysOfCover} ngày
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="border-t-2 border-[#202020]/15 dark:border-white/15 bg-[#F8F6F0] dark:bg-[#0E1612] font-bold text-xs sm:text-sm tabular-nums">
              <td colSpan={2} className="py-3 px-4">
                Tổng cộng toàn chuỗi ({storeRanking.length} điểm bán)
              </td>
              <td className="py-3 px-3 text-right">{fmtNum(totals.cups)}</td>
              <td className="py-3 px-3 text-right">{fmtVnd(totals.revenue)}</td>
              <td className="py-3 px-3 text-right">{fmtVnd(totals.cogs)}</td>
              <td className="py-3 px-3 text-right text-red-600 dark:text-red-400">
                {totals.wastage > 0 ? `-${fmtVnd(totals.wastage)}` : '0 ₫'}
              </td>
              <td className="py-3 px-3 text-right text-[#00552B] dark:text-[#7CE0AD]">{fmtVnd(totals.profit)}</td>
              <td className="py-3 px-3 text-right">{avgMargin}%</td>
              <td className="py-3 px-4 text-right">—</td>
            </tr>
          </tfoot>
        </table>
      </div>
    </div>
  );
}
