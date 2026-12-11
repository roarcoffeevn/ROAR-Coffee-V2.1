import React, { useEffect, useMemo, useState } from 'react';
import { BookOpen, Download, Plus, Star, Trash2 } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';

interface BrewEntry {
  id: string;
  date: string;
  beanName: string;
  method: 'V60' | 'Phin' | 'Espresso' | 'Aeropress' | 'Cold Brew';
  doseG: number;
  yieldG: number;
  tdsPct: number;
  eyPct: number;
  tempC: number;
  brewTimeSec: number;
  acidity: number; // 1-5
  sweetness: number; // 1-5
  body: number; // 1-5
  rating: number; // 1-5
  note: string;
}

const STORAGE_KEY = 'roar_personal_brew_journal_v1';

const SAMPLE_ENTRIES: BrewEntry[] = [
  {
    id: 'sample-1',
    date: new Date().toISOString().slice(0, 10),
    beanName: 'ROAR Arabica Cầu Đất Honey',
    method: 'V60',
    doseG: 15,
    yieldG: 240,
    tdsPct: 1.32,
    eyPct: 21.1,
    tempC: 92,
    brewTimeSec: 165,
    acidity: 4,
    sweetness: 5,
    body: 3,
    rating: 5,
    note: 'Hương hoa cam rõ, hậu vị ngọt mật ong rất trong.',
  },
  {
    id: 'sample-2',
    date: new Date().toISOString().slice(0, 10),
    beanName: 'ROAR Fine Robusta Đắk Lắk',
    method: 'Phin',
    doseG: 25,
    yieldG: 80,
    tdsPct: 6.1,
    eyPct: 19.5,
    tempC: 93,
    brewTimeSec: 360,
    acidity: 2,
    sweetness: 4,
    body: 5,
    rating: 5,
    note: 'Cốt dày sô-cô-la đen, pha sữa đá cực mượt.',
  },
];

function computeEY(doseG: number, yieldG: number, tdsPct: number): number {
  if (doseG <= 0 || yieldG <= 0 || tdsPct <= 0) return 0;
  return Number(((yieldG * tdsPct) / doseG).toFixed(2));
}

function diagnoseExtraction(ey: number, vi: boolean): { label: string; tip: string; tone: 'good' | 'under' | 'over' } {
  if (ey < 18) {
    return {
      label: vi ? 'Chiết xuất thiếu (Under-Extracted)' : 'Under-Extracted',
      tip: vi ? 'Vị có thể hơi chua gắt / loãng — thử xay mịn hơn 2–3 click hoặc tăng nhiệt nước +2°C.' : 'May taste sour/thin — try grinding finer or raising water temp +2°C.',
      tone: 'under',
    };
  }
  if (ey > 22) {
    return {
      label: vi ? 'Chiết xuất quá mức (Over-Extracted)' : 'Over-Extracted',
      tip: vi ? 'Vị dễ đắng chát/khô hậu — thử xay thô hơn 2–3 click hoặc rút ngắn thời gian rót.' : 'May taste bitter/dry — try grinding coarser or shortening brew time.',
      tone: 'over',
    };
  }
  return {
    label: vi ? 'Vùng Vàng SCA (18% – 22% Chuẩn Ngọt)' : 'SCA Golden Sweet Spot (18–22%)',
    tip: vi ? 'Độ chiết xuất cân bằng hoàn hảo — lưu lại công thức này cho các mẻ pha sau!' : 'Balanced ideal extraction — bookmark this recipe!',
    tone: 'good',
  };
}

export const BrewJournalPage: React.FC = () => {
  const { lang } = useI18n();
  const vi = lang === 'vi';

  const [entries, setEntries] = useState<BrewEntry[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) return JSON.parse(raw);
    } catch {}
    return SAMPLE_ENTRIES;
  });

  const [beanName, setBeanName] = useState('ROAR Arabica Cầu Đất');
  const [method, setMethod] = useState<BrewEntry['method']>('V60');
  const [doseG, setDoseG] = useState(15);
  const [yieldG, setYieldG] = useState(240);
  const [tdsPct, setTdsPct] = useState(1.28);
  const [tempC, setTempC] = useState(92);
  const [brewTimeSec, setBrewTimeSec] = useState(160);
  const [acidity, setAcidity] = useState(4);
  const [sweetness, setSweetness] = useState(4);
  const [body, setBody] = useState(3);
  const [rating, setRating] = useState(5);
  const [note, setNote] = useState('');
  const [filterMethod, setFilterMethod] = useState<string>('ALL');

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(entries));
    } catch {}
  }, [entries]);

  const liveEY = useMemo(() => computeEY(doseG, yieldG, tdsPct), [doseG, yieldG, tdsPct]);
  const liveRatio = useMemo(() => (doseG > 0 ? (yieldG / doseG).toFixed(1) : '0'), [doseG, yieldG]);
  const diagnosis = useMemo(() => diagnoseExtraction(liveEY, vi), [liveEY, vi]);

  const addEntry = (e: React.FormEvent) => {
    e.preventDefault();
    if (!beanName.trim()) return;
    const item: BrewEntry = {
      id: `brew-${Date.now()}`,
      date: new Date().toISOString().slice(0, 10),
      beanName: beanName.trim(),
      method,
      doseG,
      yieldG,
      tdsPct,
      eyPct: liveEY,
      tempC,
      brewTimeSec,
      acidity,
      sweetness,
      body,
      rating,
      note: note.trim(),
    };
    setEntries((prev) => [item, ...prev]);
    setNote('');
  };

  const removeEntry = (id: string) => setEntries((prev) => prev.filter((x) => x.id !== id));

  const exportCsv = () => {
    const header = 'Date,Bean,Method,Dose(g),Yield(g),TDS(%),EY(%),Temp(C),Time(s),Rating,Note';
    const rows = entries.map((e) =>
      [e.date, `"${e.beanName.replace(/"/g, '""')}"`, e.method, e.doseG, e.yieldG, e.tdsPct, e.eyPct, e.tempC, e.brewTimeSec, e.rating, `"${e.note.replace(/"/g, '""')}"`].join(',')
    );
    const blob = new Blob(['\uFEFF' + [header, ...rows].join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ROAR-Brew-Journal-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const filteredEntries = filterMethod === 'ALL' ? entries : entries.filter((e) => e.method === filterMethod);

  // Map EY% (14..26) -> SVG X (40..340), TDS (0.8..1.8) -> SVG Y (200..20)
  const plotX = (ey: number) => 40 + ((Math.max(14, Math.min(26, ey)) - 14) / 12) * 300;
  const plotY = (tds: number) => 200 - ((Math.max(0.8, Math.min(1.8, tds)) - 0.8) / 1.0) * 180;

  return (
    <div className="min-h-screen bg-[#FAF8F4] dark:bg-[#0A0F0C] text-[#1A1F1C] dark:text-[#F4F1EA] pb-20">
      <section className="bg-gradient-to-br from-[#12261E] via-[#0B1C16] to-[#07110D] text-white py-10 px-4">
        <div className="max-w-6xl mx-auto flex flex-wrap items-end justify-between gap-4">
          <div className="space-y-2 max-w-2xl">
            <p className="text-xs font-mono text-[#C6A667]">
              {vi ? 'PERSONAL BREW JOURNAL · BẢN ĐỒ CHIẾT XUẤT SCA' : 'PERSONAL BREW JOURNAL · SCA EXTRACTION CHART'}
            </p>
            <h1 className="font-serif text-3xl sm:text-4xl font-bold">
              {vi ? 'Sổ Nhật Ký Chiết Xuất & Chấm Điểm Tự Pha' : 'Personal Brew Journal & TDS Extraction Lab'}
            </h1>
            <p className="text-sm text-white/75">
              {vi
                ? 'Ghi chép mọi mẻ pha tại nhà (V60, Phin, Espresso, Cold Brew), tính tự động Extraction Yield % (EY%) và đối chiếu ngay trên biểu đồ SCA Brewing Control Chart.'
                : 'Log every home brew, calculate Extraction Yield % (EY%), and plot each cup live on the SCA Brewing Control Chart.'}
            </p>
          </div>
          <button
            type="button"
            onClick={exportCsv}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#C6A667] hover:bg-[#d8b878] text-[#111] font-bold text-xs cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>{vi ? `Xuất Nhật Ký CSV (${entries.length})` : `Export CSV (${entries.length})`}</span>
          </button>
        </div>
      </section>

      <div className="max-w-6xl mx-auto px-4 mt-8 grid grid-cols-1 lg:grid-cols-[1.05fr_0.95fr] gap-6">
        {/* Form Logging New Brew */}
        <form onSubmit={addEntry} className="rounded-2xl bg-white dark:bg-[#131C17] border border-[#202020]/10 dark:border-white/10 p-5 sm:p-6 space-y-4">
          <div className="flex items-center gap-2">
            <BookOpen className="w-5 h-5 text-[#00552B] dark:text-[#C6A667]" />
            <h2 className="font-serif text-xl font-bold">{vi ? 'Ghi Nhận Mẻ Pha Mới' : 'Log a New Brew'}</h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold mb-1">{vi ? 'Tên dòng hạt / Mẻ rang' : 'Coffee Bean / Lot'}</label>
              <input
                value={beanName}
                onChange={(e) => setBeanName(e.target.value)}
                required
                className="w-full px-3 py-2 rounded-lg bg-[#FAF8F4] dark:bg-[#0D1511] border border-[#202020]/15 dark:border-white/15 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">{vi ? 'Phương pháp pha' : 'Brew Method'}</label>
              <select
                value={method}
                onChange={(e) => setMethod(e.target.value as BrewEntry['method'])}
                className="w-full px-3 py-2 rounded-lg bg-[#FAF8F4] dark:bg-[#0D1511] border border-[#202020]/15 dark:border-white/15 text-sm"
              >
                <option value="V60">Pour-Over V60</option>
                <option value="Phin">Phin Việt Nam</option>
                <option value="Espresso">Espresso 9-Bar</option>
                <option value="Aeropress">AeroPress</option>
                <option value="Cold Brew">Cold Brew</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 font-mono tabular-nums">
            <div>
              <label className="block text-[11px] font-semibold mb-1">{vi ? 'Bột (g)' : 'Dose (g)'}</label>
              <input type="number" step="0.5" min="5" max="200" value={doseG} onChange={(e) => setDoseG(Number(e.target.value))} className="w-full px-2.5 py-2 rounded-lg bg-[#FAF8F4] dark:bg-[#0D1511] border border-[#202020]/15 dark:border-white/15 text-sm" />
            </div>
            <div>
              <label className="block text-[11px] font-semibold mb-1">{vi ? 'Nước ra (g)' : 'Yield (g)'}</label>
              <input type="number" step="1" min="20" max="2000" value={yieldG} onChange={(e) => setYieldG(Number(e.target.value))} className="w-full px-2.5 py-2 rounded-lg bg-[#FAF8F4] dark:bg-[#0D1511] border border-[#202020]/15 dark:border-white/15 text-sm" />
            </div>
            <div>
              <label className="block text-[11px] font-semibold mb-1">TDS (%)</label>
              <input type="number" step="0.02" min="0.5" max="14" value={tdsPct} onChange={(e) => setTdsPct(Number(e.target.value))} className="w-full px-2.5 py-2 rounded-lg bg-[#FAF8F4] dark:bg-[#0D1511] border border-[#202020]/15 dark:border-white/15 text-sm" />
            </div>
            <div>
              <label className="block text-[11px] font-semibold mb-1">{vi ? 'Nhiệt (°C)' : 'Temp (°C)'}</label>
              <input type="number" min="4" max="100" value={tempC} onChange={(e) => setTempC(Number(e.target.value))} className="w-full px-2.5 py-2 rounded-lg bg-[#FAF8F4] dark:bg-[#0D1511] border border-[#202020]/15 dark:border-white/15 text-sm" />
            </div>
          </div>

          {/* Live Computed Extraction Panel */}
          <div className="rounded-xl bg-[#FAF8F4] dark:bg-[#0D1511] border border-[#202020]/10 dark:border-white/10 p-3.5 space-y-1.5">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono tabular-nums">
              <span>
                {vi ? 'Tỷ lệ pha' : 'Ratio'}: <strong className="text-[#00552B] dark:text-[#C6A667]">1:{liveRatio}</strong>
              </span>
              <span>
                Extraction Yield: <strong className="text-base text-[#00552B] dark:text-[#C6A667]">{liveEY}%</strong>
              </span>
              <span className={diagnosis.tone === 'good' ? 'text-emerald-600 dark:text-emerald-400 font-bold' : 'text-amber-600 dark:text-amber-400 font-bold'}>
                {diagnosis.label}
              </span>
            </div>
            <p className="text-xs text-[#202020]/70 dark:text-[#F4F1EA]/70">{diagnosis.tip}</p>
          </div>

          {/* Sensory Sliders */}
          <div className="grid grid-cols-3 gap-3 text-xs">
            <label className="space-y-1">
              <span>{vi ? `Độ chua: ${acidity}/5` : `Acidity: ${acidity}/5`}</span>
              <input type="range" min="1" max="5" value={acidity} onChange={(e) => setAcidity(Number(e.target.value))} className="w-full accent-[#00552B]" />
            </label>
            <label className="space-y-1">
              <span>{vi ? `Độ ngọt: ${sweetness}/5` : `Sweetness: ${sweetness}/5`}</span>
              <input type="range" min="1" max="5" value={sweetness} onChange={(e) => setSweetness(Number(e.target.value))} className="w-full accent-[#00552B]" />
            </label>
            <label className="space-y-1">
              <span>{vi ? `Độ dày (Body): ${body}/5` : `Body: ${body}/5`}</span>
              <input type="range" min="1" max="5" value={body} onChange={(e) => setBody(Number(e.target.value))} className="w-full accent-[#00552B]" />
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-[120px_1fr] gap-3 items-end">
            <div>
              <label className="block text-xs font-semibold mb-1">{vi ? 'Thời gian (s)' : 'Time (s)'}</label>
              <input type="number" min="15" max="86400" value={brewTimeSec} onChange={(e) => setBrewTimeSec(Number(e.target.value))} className="w-full px-2.5 py-2 rounded-lg bg-[#FAF8F4] dark:bg-[#0D1511] border border-[#202020]/15 dark:border-white/15 text-sm font-mono" />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">{vi ? 'Ghi chú hương vị & đánh giá' : 'Tasting Notes'}</label>
              <input
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder={vi ? 'VD: Hương cam sành, ngọt hậu, lần sau xay mịn hơn 1 click...' : 'e.g. Citrus aroma, clean finish...'}
                className="w-full px-3 py-2 rounded-lg bg-[#FAF8F4] dark:bg-[#0D1511] border border-[#202020]/15 dark:border-white/15 text-sm"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <div className="flex items-center gap-1">
              {[1, 2, 3, 4, 5].map((st) => (
                <button key={st} type="button" onClick={() => setRating(st)} className="p-1 cursor-pointer" aria-label={`Rate ${st}`}>
                  <Star className={`w-5 h-5 ${st <= rating ? 'fill-[#C6A667] text-[#C6A667]' : 'text-gray-300 dark:text-white/20'}`} />
                </button>
              ))}
            </div>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-[#00552B] hover:bg-[#003D25] text-white font-bold text-xs cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>{vi ? 'Lưu Vào Sổ Nhật Ký' : 'Save Brew Entry'}</span>
            </button>
          </div>
        </form>

        {/* Live SCA Brewing Control Chart SVG */}
        <div className="rounded-2xl bg-white dark:bg-[#131C17] border border-[#202020]/10 dark:border-white/10 p-5 sm:p-6 flex flex-col justify-between gap-4">
          <div>
            <h2 className="font-serif text-xl font-bold">{vi ? 'Bản Đồ SCA Brewing Control Chart' : 'SCA Brewing Control Chart'}</h2>
            <p className="text-xs text-[#202020]/65 dark:text-[#F4F1EA]/65 mt-1">
              {vi ? 'Ô xanh ở giữa là Vùng Vàng Chuẩn Vị (18–22% EY · 1.15–1.45% TDS). Chấm vàng là mẻ pha đang nhập.' : 'Center emerald zone = Ideal SCA Sweet Spot (18–22% EY · 1.15–1.45% TDS). Gold dot = active entry.'}
            </p>
          </div>

          <svg viewBox="0 0 380 235" className="w-full h-auto rounded-xl bg-[#0C1712] border border-white/10">
            {/* Axes */}
            <line x1="40" y1="200" x2="345" y2="200" stroke="#64748B" strokeWidth="1.5" />
            <line x1="40" y1="20" x2="40" y2="200" stroke="#64748B" strokeWidth="1.5" />

            {/* Ideal Sweet Spot Zone (EY 18-22, TDS 1.15-1.45) */}
            <rect
              x={plotX(18)}
              y={plotY(1.45)}
              width={plotX(22) - plotX(18)}
              height={plotY(1.15) - plotY(1.45)}
              fill="rgba(16, 185, 129, 0.25)"
              stroke="#34D399"
              strokeWidth="1.5"
              strokeDasharray="4 3"
            />
            <text x={(plotX(18) + plotX(22)) / 2} y={(plotY(1.45) + plotY(1.15)) / 2 + 4} fill="#A7F3D0" fontSize="9" textAnchor="middle" fontWeight="bold">
              IDEAL SCA
            </text>

            {/* Quadrant labels */}
            <text x="85" y="40" fill="#94A3B8" fontSize="8" textAnchor="middle">{vi ? 'ĐẬM · CHUA' : 'STRONG · SOUR'}</text>
            <text x="295" y="40" fill="#94A3B8" fontSize="8" textAnchor="middle">{vi ? 'ĐẬM · ĐẮNG' : 'STRONG · BITTER'}</text>
            <text x="85" y="188" fill="#94A3B8" fontSize="8" textAnchor="middle">{vi ? 'LOÃNG · CHUA' : 'WEAK · SOUR'}</text>
            <text x="295" y="188" fill="#94A3B8" fontSize="8" textAnchor="middle">{vi ? 'LOÃNG · ĐẮNG' : 'WEAK · BITTER'}</text>

            {/* Axis captions */}
            <text x="192" y="224" fill="#CBD5E1" fontSize="10" textAnchor="middle" fontFamily="monospace">
              Extraction Yield (14% → 26%)
            </text>
            <text x="14" y="110" fill="#CBD5E1" fontSize="10" textAnchor="middle" fontFamily="monospace" transform="rotate(-90 14 110)">
              TDS (0.8% → 1.8%)
            </text>

            {/* Plotted saved filter brews */}
            {entries
              .filter((e) => e.tdsPct <= 2.2)
              .slice(0, 12)
              .map((e) => (
                <circle key={e.id} cx={plotX(e.eyPct)} cy={plotY(e.tdsPct)} r="4.5" fill="#38BDF8" opacity="0.8" />
              ))}

            {/* Current live brew dot */}
            {tdsPct <= 2.2 && (
              <g>
                <circle cx={plotX(liveEY)} cy={plotY(tdsPct)} r="7" fill="#F59E0B" stroke="#FFFFFF" strokeWidth="2" />
              </g>
            )}
          </svg>

          <div className="flex items-center justify-between text-xs font-mono text-[#202020]/65 dark:text-[#F4F1EA]/65">
            <span>● {vi ? 'Vàng: Mẻ hiện tại' : 'Amber: Current'}</span>
            <span>● {vi ? 'Xanh: Các mẻ đã lưu' : 'Blue: Logged Brews'}</span>
          </div>
        </div>
      </div>

      {/* Saved Entries History */}
      <section className="max-w-6xl mx-auto px-4 mt-8 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-serif text-xl font-bold">
            {vi ? `Lịch Sử Pha Chế (${filteredEntries.length} mẻ)` : `Brew History (${filteredEntries.length})`}
          </h2>
          <div className="flex flex-wrap gap-1.5">
            {['ALL', 'V60', 'Phin', 'Espresso', 'Aeropress', 'Cold Brew'].map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setFilterMethod(m)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                  filterMethod === m
                    ? 'bg-[#00552B] text-white'
                    : 'bg-white dark:bg-[#131C17] border border-[#202020]/12 dark:border-white/12'
                }`}
              >
                {m === 'ALL' ? (vi ? 'Tất cả' : 'All') : m}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredEntries.map((item) => (
            <article
              key={item.id}
              className="rounded-2xl bg-white dark:bg-[#131C17] border border-[#202020]/10 dark:border-white/10 p-4 space-y-2.5"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="text-xs font-mono text-[#00552B] dark:text-[#C6A667]">
                    {item.method} · {item.date} · {'★'.repeat(item.rating)}
                  </div>
                  <h3 className="font-bold text-base">{item.beanName}</h3>
                </div>
                <button
                  type="button"
                  onClick={() => removeEntry(item.id)}
                  className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-500/10 cursor-pointer"
                  aria-label="Delete brew log"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
              <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs font-mono tabular-nums text-[#202020]/75 dark:text-[#F4F1EA]/75">
                <span>{item.doseG}g → {item.yieldG}g</span>
                <span>TDS {item.tdsPct}%</span>
                <span className="font-bold text-[#00552B] dark:text-[#C6A667]">EY {item.eyPct}%</span>
                <span>{item.tempC}°C · {item.brewTimeSec}s</span>
              </div>
              <div className="text-xs text-[#202020]/65 dark:text-[#F4F1EA]/65">
                {vi ? `Chua ${item.acidity}/5 · Ngọt ${item.sweetness}/5 · Body ${item.body}/5` : `Acidity ${item.acidity}/5 · Sweetness ${item.sweetness}/5 · Body ${item.body}/5`}
              </div>
              {item.note && <p className="text-xs italic text-[#202020]/80 dark:text-[#F4F1EA]/80">"{item.note}"</p>}
            </article>
          ))}
        </div>
      </section>
    </div>
  );
};
