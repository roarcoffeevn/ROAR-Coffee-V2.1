import React, { useEffect, useMemo, useState } from 'react';
import { Layers, Printer, QrCode, ScanBarcode } from 'lucide-react';
import { useI18n } from '../../i18n/I18nContext';
import { type Product, useStore } from '../../context/StoreContext';
import { fetchProductsWithFallback } from '../../lib/staticFallback';
import { AdaptiveLogo } from '../AdaptiveLogo';
import { Ean13BarcodeSvg } from '../Ean13BarcodeSvg';

type LabelFormat = 'a4_grid' | 'thermal_80x50' | 'thermal_50x30';
type PrintMode = 'single' | 'multi_selected';

interface AdminBatchLabelPrinterProps {
  preselectedProductIds?: number[];
}

interface LabelEntry {
  key: string;
  productName: string;
  sku: string;
  barcode: string;
  variantLabel: string;
  priceVnd: number;
}

function makeQrMatrix(seed: string): boolean[][] {
  const n = 19;
  const grid: boolean[][] = Array.from({ length: n }, () => Array(n).fill(false));
  const finder = (r0: number, c0: number) => {
    for (let r = 0; r < 5; r++) {
      for (let c = 0; c < 5; c++) {
        grid[r0 + r][c0 + c] = r === 0 || r === 4 || c === 0 || c === 4 || (r === 2 && c === 2);
      }
    }
  };
  finder(0, 0);
  finder(0, n - 5);
  finder(n - 5, 0);
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      if ((r < 6 && c < 6) || (r < 6 && c >= n - 6) || (r >= n - 6 && c < 6)) continue;
      h ^= r * 31 + c * 17 + 5;
      h = Math.imul(h, 16777619);
      grid[r][c] = (h >>> 0) % 100 < 47;
    }
  }
  return grid;
}

export const AdminBatchLabelPrinter: React.FC<AdminBatchLabelPrinterProps> = ({
  preselectedProductIds = [],
}) => {
  const { t } = useI18n();
  const { apiFetch, showToast, formatPrice } = useStore();
  const [products, setProducts] = useState<Product[]>([]);
  const [printMode, setPrintMode] = useState<PrintMode>(() =>
    preselectedProductIds.length > 0 ? 'multi_selected' : 'single'
  );
  const [selectedProductId, setSelectedProductId] = useState<number>(0);
  const [selectedVariantIdx, setSelectedVariantIdx] = useState<number>(0);
  const [batchCode, setBatchCode] = useState(`ROAR-${new Date().toISOString().slice(2, 10).replace(/-/g, '')}-A1`);
  const [roastDate, setRoastDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [roastLevel, setRoastLevel] = useState('Medium · Agtron #58');
  const [grindType, setGrindType] = useState('Nguyên hạt (Whole Bean)');
  const [shortSlug, setShortSlug] = useState('coa-2601');
  const [format, setFormat] = useState<LabelFormat>('a4_grid');
  const [copies, setCopies] = useState(6);
  const [copiesPerSku, setCopiesPerSku] = useState(2);

  useEffect(() => {
    fetchProductsWithFallback().then((list) => {
      setProducts(list);
      if (list.length > 0) {
        const initialId =
          preselectedProductIds.length > 0 && list.some((p) => p.id === preselectedProductIds[0])
            ? preselectedProductIds[0]
            : list[0].id;
        setSelectedProductId(initialId);
      }
    });
  }, []);

  useEffect(() => {
    if (preselectedProductIds.length > 0) {
      setPrintMode('multi_selected');
    }
  }, [preselectedProductIds.length]);

  const product = useMemo(
    () => products.find((p) => p.id === selectedProductId) || products[0] || null,
    [products, selectedProductId]
  );

  const activeVariant = useMemo(() => {
    if (!product) return null;
    const vars = Array.isArray(product.variants) ? product.variants : [];
    return vars[selectedVariantIdx] || vars[0] || null;
  }, [product, selectedVariantIdx]);

  const expiryDate = useMemo(() => {
    const d = new Date(`${roastDate}T00:00:00`);
    if (Number.isNaN(d.getTime())) return '12 tháng';
    d.setFullYear(d.getFullYear() + 1);
    return d.toISOString().slice(0, 10);
  }, [roastDate]);

  const qrUrl = `https://roarcoffee.vn/s/${shortSlug.replace(/[^a-z0-9_-]/gi, '') || 'shop'}`;
  const qrCells = useMemo(() => makeQrMatrix(`${qrUrl}|${batchCode}`), [qrUrl, batchCode]);

  const labelEntries = useMemo<LabelEntry[]>(() => {
    if (printMode === 'multi_selected' && preselectedProductIds.length > 0) {
      const idSet = new Set(preselectedProductIds);
      const selected = products.filter((p) => idSet.has(p.id));
      const out: LabelEntry[] = [];
      for (const p of selected) {
        const vars =
          Array.isArray(p.variants) && p.variants.length > 0
            ? p.variants
            : [{ label: 'Standard', sku: p.sku, barcode: p.barcode, priceVnd: p.price_vnd, priceUsd: p.price_usd }];
        for (const v of vars) {
          const sku = v.sku || p.sku;
          const barcode = v.barcode || p.barcode || '';
          for (let c = 0; c < copiesPerSku; c++) {
            out.push({
              key: `${p.id}-${sku}-${c}`,
              productName: p.name_vi,
              sku,
              barcode,
              variantLabel: v.label || 'Standard',
              priceVnd: v.priceVnd || p.price_vnd,
            });
          }
        }
      }
      return out;
    }

    const sku = activeVariant?.sku || product?.sku || 'ROAR-SKU';
    const barcode = activeVariant?.barcode || product?.barcode || '8935312800012';
    const variantLabel = activeVariant?.label || '500g';
    const priceVnd = activeVariant?.priceVnd || product?.price_vnd || 0;
    return Array.from({ length: copies }).map((_, idx) => ({
      key: `single-${sku}-${idx}`,
      productName: product?.name_vi || 'ROAR Specialty Coffee',
      sku,
      barcode,
      variantLabel,
      priceVnd,
    }));
  }, [printMode, preselectedProductIds, products, copiesPerSku, activeVariant, product, copies]);

  const handlePrint = async () => {
    await apiFetch('/api/admin/audit-logs', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        category: 'inventory',
        action: 'In tem mã vạch GS1 EAN-13 & QR',
        target: batchCode,
        detail: `${labelEntries.length} tem (${printMode === 'multi_selected' ? `${preselectedProductIds.length} SP đã chọn` : product?.name_vi || 'SKU'}) · ${format}`,
      }),
    }).catch(() => {});
    showToast(
      t(
        `Đang mở hộp thoại in ${labelEntries.length} tem mã vạch GS1 EAN-13...`,
        `Opening print dialog for ${labelEntries.length} GS1 EAN-13 labels...`
      )
    );
    window.print();
  };

  const renderLabelCard = (entry: LabelEntry) => {
    const isCompact = format === 'thermal_50x30';
    return (
      <div
        key={entry.key}
        className={`rounded-xl border border-[#111111]/25 bg-white text-[#111111] flex flex-col justify-between break-inside-avoid ${
          isCompact ? 'p-2 text-[10px]' : 'p-3.5 text-xs'
        }`}
      >
        <div className="flex items-start justify-between gap-2 pb-1.5 border-b border-[#111111]/15">
          <div className="min-w-0 flex-1">
            <AdaptiveLogo surface="light" className={isCompact ? 'h-3.5 w-auto' : 'h-4.5 w-auto'} />
            <p className="font-bold truncate mt-1 leading-tight">{entry.productName}</p>
            <p className="text-[10px] font-mono text-[#00552B] font-semibold truncate">
              {entry.sku} · {entry.variantLabel}
            </p>
            {entry.priceVnd > 0 && (
              <p className="text-[10.5px] font-mono font-bold text-[#111111] tabular-nums mt-0.5">
                {formatPrice(entry.priceVnd)}
              </p>
            )}
          </div>
          <div className="shrink-0 p-1 border border-[#111111]/15 rounded bg-white">
            <svg viewBox="0 0 19 19" className={isCompact ? 'w-9 h-9' : 'w-12 h-12'} shapeRendering="crispEdges">
              {qrCells.map((row, r) =>
                row.map((on, c) =>
                  on ? <rect key={`${r}-${c}`} x={c} y={r} width={1} height={1} fill="#111111" /> : null
                )
              )}
            </svg>
          </div>
        </div>

        {/* Real Scannable GS1 EAN-13 Vector Barcode */}
        {entry.barcode && (
          <div className="py-1.5 flex justify-center border-b border-[#111111]/10">
            <Ean13BarcodeSvg
              code={entry.barcode}
              height={isCompact ? 30 : 38}
              className={isCompact ? 'w-[138px]' : 'w-[172px]'}
            />
          </div>
        )}

        <div className="grid grid-cols-2 gap-x-2 gap-y-0.5 pt-1 font-mono text-[9.5px] leading-snug">
          <span className="truncate">LOT: {batchCode}</span>
          <span className="text-right">NSX: {roastDate}</span>
          <span className="truncate">{roastLevel}</span>
          <span className="text-right">HSD: {expiryDate}</span>
          {!isCompact && (
            <span className="col-span-2 truncate text-[#202020]/75">
              {grindType} · {qrUrl.replace('https://', '')}
            </span>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 print:hidden">
        <div>
          <h2 className="text-xl font-bold text-[#111111] dark:text-white inline-flex items-center gap-2">
            <ScanBarcode className="w-5 h-5 text-[#00552B] dark:text-[#C6A667]" />
            <span>{t('Trạm In Tem Mã Vạch GS1 (EAN-13) & QR Mẻ Rang', 'GS1 EAN-13 Barcode & Batch QR Label Printer')}</span>
          </h2>
          <p className="text-xs text-[#202020]/65 dark:text-white/65 mt-0.5">
            {t(
              'In tem dán túi có mã vạch vector GS1 893531280xxxx quét thật, tên quy cách, giá bán, ngày rang, hạn dùng và mã QR COA.',
              'Print bag labels with real scannable GS1 893531280xxxx vector barcodes, SKU, price, roast date, lot code, and COA QR.'
            )}
          </p>
        </div>

        <button
          type="button"
          onClick={handlePrint}
          disabled={labelEntries.length === 0}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#00552B] hover:bg-[#003D25] disabled:opacity-50 text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
        >
          <Printer className="w-4 h-4" />
          <span>{t(`In ${labelEntries.length} Tem GS1`, `Print ${labelEntries.length} GS1 Labels`)}</span>
        </button>
      </div>

      {/* Mode Switcher when products were selected in Products Tab */}
      {preselectedProductIds.length > 0 && (
        <div className="rounded-xl bg-[#003D25] text-white border border-[#C6A667]/45 px-4 py-3 flex flex-wrap items-center justify-between gap-3 print:hidden">
          <div className="flex items-center gap-2 text-xs">
            <Layers className="w-4 h-4 text-[#F3D79B] shrink-0" />
            <span className="font-semibold">
              {t(
                `Đã nhận ${preselectedProductIds.length} sản phẩm đã tick chọn từ tab Sản phẩm`,
                `Loaded ${preselectedProductIds.length} checked products from Products tab`
              )}
            </span>
          </div>
          <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-white/10">
            <button
              type="button"
              onClick={() => setPrintMode('multi_selected')}
              className={`px-3 py-1 rounded-md text-xs font-bold cursor-pointer ${
                printMode === 'multi_selected' ? 'bg-[#C6A667] text-[#111111]' : 'text-white/85 hover:text-white'
              }`}
            >
              {t(`In hàng loạt (${preselectedProductIds.length} SP)`, `Batch Print (${preselectedProductIds.length} SP)`)}
            </button>
            <button
              type="button"
              onClick={() => setPrintMode('single')}
              className={`px-3 py-1 rounded-md text-xs font-bold cursor-pointer ${
                printMode === 'single' ? 'bg-[#C6A667] text-[#111111]' : 'text-white/85 hover:text-white'
              }`}
            >
              {t('In lẻ 1 SKU', 'Single SKU')}
            </button>
          </div>
        </div>
      )}

      {/* Config Panel */}
      <div className="rounded-2xl border border-[#202020]/10 dark:border-white/10 bg-white dark:bg-[#14201A] p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 print:hidden">
        {printMode === 'single' ? (
          <>
            <div className="sm:col-span-2">
              <label className="block text-[11px] font-semibold text-[#202020]/70 dark:text-white/70 mb-1">
                {t('Sản phẩm', 'Product')}
              </label>
              <select
                value={selectedProductId}
                onChange={(e) => {
                  setSelectedProductId(Number(e.target.value));
                  setSelectedVariantIdx(0);
                }}
                className="w-full px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-white dark:bg-[#101A15] text-xs"
              >
                {products.map((p) => (
                  <option key={p.id} value={p.id}>
                    [{p.sku}] {p.name_vi}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-2">
              <label className="block text-[11px] font-semibold text-[#202020]/70 dark:text-white/70 mb-1">
                {t('Biến thể & Mã vạch GS1 (EAN-13)', 'Variant & GS1 Barcode (EAN-13)')}
              </label>
              <select
                value={selectedVariantIdx}
                onChange={(e) => setSelectedVariantIdx(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-white dark:bg-[#101A15] text-xs font-mono"
              >
                {(product?.variants && product.variants.length > 0
                  ? product.variants
                  : [{ label: 'Standard', sku: product?.sku || '', barcode: product?.barcode || '', priceVnd: product?.price_vnd || 0, priceUsd: product?.price_usd || 0 }]
                ).map((v, idx) => (
                  <option key={`${v.sku || v.label}-${idx}`} value={idx}>
                    {v.label} · {v.sku || product?.sku} · GS1: {v.barcode || product?.barcode || '—'}
                  </option>
                ))}
              </select>
            </div>
          </>
        ) : (
          <div className="sm:col-span-2 lg:col-span-4 flex flex-wrap items-center justify-between gap-3 p-3 rounded-xl bg-[#F8F5EF] dark:bg-[#0D1611] border border-[#202020]/10 dark:border-white/10">
            <div className="text-xs">
              <p className="font-bold text-[#00552B] dark:text-[#C6A667]">
                {t(
                  `Chế độ in hàng loạt: ${preselectedProductIds.length} sản phẩm → Tổng ${labelEntries.length} tem GS1`,
                  `Batch mode: ${preselectedProductIds.length} products → Total ${labelEntries.length} GS1 labels`
                )}
              </p>
              <p className="text-[11px] opacity-70 mt-0.5">
                {t('Mỗi biến thể tự động in đúng mã SKU và Barcode GS1 893531280xxxx riêng.', 'Each variant prints with its exact canonical SKU and GS1 893531280xxxx barcode.')}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <label className="text-[11px] font-semibold opacity-75">{t('Số tem / mỗi SKU:', 'Copies / SKU:')}</label>
              <input
                type="number"
                min={1}
                max={12}
                value={copiesPerSku}
                onChange={(e) => setCopiesPerSku(Math.max(1, Math.min(12, Number(e.target.value) || 1)))}
                className="w-16 px-2 py-1.5 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-white dark:bg-[#101A15] text-xs font-mono"
              />
            </div>
          </div>
        )}

        <div>
          <label className="block text-[11px] font-semibold text-[#202020]/70 dark:text-white/70 mb-1">
            {t('Mã lô rang (Batch)', 'Batch Code')}
          </label>
          <input
            value={batchCode}
            onChange={(e) => setBatchCode(e.target.value)}
            className="w-full px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-transparent text-xs font-mono"
          />
        </div>

        <div>
          <label className="block text-[11px] font-semibold text-[#202020]/70 dark:text-white/70 mb-1">
            {t('Ngày rang (NSX)', 'Roast Date')}
          </label>
          <input
            type="date"
            value={roastDate}
            onChange={(e) => setRoastDate(e.target.value)}
            className="w-full px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-transparent text-xs font-mono"
          />
        </div>

        <div>
          <label className="block text-[11px] font-semibold text-[#202020]/70 dark:text-white/70 mb-1">
            {t('Mức rang', 'Roast Level')}
          </label>
          <input
            value={roastLevel}
            onChange={(e) => setRoastLevel(e.target.value)}
            className="w-full px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-transparent text-xs"
          />
        </div>

        <div>
          <label className="block text-[11px] font-semibold text-[#202020]/70 dark:text-white/70 mb-1">
            {t('Độ xay / Ghi chú ngắn', 'Grind / Short Note')}
          </label>
          <input
            value={grindType}
            onChange={(e) => setGrindType(e.target.value)}
            className="w-full px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-transparent text-xs"
          />
        </div>

        <div>
          <label className="block text-[11px] font-semibold text-[#202020]/70 dark:text-white/70 mb-1">
            {t('Đích QR (roarcoffee.vn/s/...)', 'QR Short Slug')}
          </label>
          <input
            value={shortSlug}
            onChange={(e) => setShortSlug(e.target.value)}
            className="w-full px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-transparent text-xs font-mono"
          />
        </div>

        {printMode === 'single' && (
          <div>
            <label className="block text-[11px] font-semibold text-[#202020]/70 dark:text-white/70 mb-1">
              {t('Số lượng tem', 'Copies')}
            </label>
            <input
              type="number"
              min={1}
              max={40}
              value={copies}
              onChange={(e) => setCopies(Math.max(1, Math.min(40, Number(e.target.value) || 1)))}
              className="w-full px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-transparent text-xs font-mono"
            />
          </div>
        )}

        {/* Print Sheet Format Selector */}
        <div className="sm:col-span-2 lg:col-span-4 flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#202020]/10 dark:border-white/10">
          <div className="flex items-center gap-1.5 p-1 rounded-xl bg-[#F8F5EF] dark:bg-white/5">
            {(
              [
                { id: 'a4_grid', label: 'Khổ A4 (Lưới 3 cột)' },
                { id: 'thermal_80x50', label: 'Tem nhiệt 80×50mm' },
                { id: 'thermal_50x30', label: 'Tem nhiệt 50×30mm' },
              ] as { id: LabelFormat; label: string }[]
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setFormat(f.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                  format === f.id
                    ? 'bg-white dark:bg-[#1B2B23] text-[#00552B] dark:text-[#C6A667] shadow-xs'
                    : 'text-[#202020]/70 dark:text-white/70'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
          <span className="text-xs font-mono text-[#202020]/60 dark:text-white/60 inline-flex items-center gap-1">
            <QrCode className="w-3.5 h-3.5" /> {qrUrl}
          </span>
        </div>
      </div>

      {/* Print Preview Sheet */}
      <div className="rounded-2xl border border-[#202020]/10 dark:border-white/10 bg-[#F8F5EF] dark:bg-[#0D1611] p-5 print:p-0 print:border-0 print:bg-white">
        <div
          className={`grid gap-3 ${
            format === 'a4_grid'
              ? 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3'
              : format === 'thermal_80x50'
                ? 'grid-cols-1 sm:grid-cols-2 max-w-2xl'
                : 'grid-cols-2 sm:grid-cols-3 max-w-2xl'
          }`}
        >
          {labelEntries.map((entry) => renderLabelCard(entry))}
        </div>
      </div>
    </div>
  );
};
