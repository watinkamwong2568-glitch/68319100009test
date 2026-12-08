import { useMemo, useState } from 'react';
import { ArrowDownLeft, ArrowUpRight, Download, RefreshCw, Search } from 'lucide-react';
import { MovementType, Product, StockMovement } from '../types/inventory';

interface MovementHistoryViewProps {
  movements: StockMovement[];
  products: Product[];
  loading: boolean;
  onOpenMovementModal: (product: Product, type: MovementType) => void;
}

function formatThaiDateTime(ts: string | undefined): string {
  if (!ts) return 'กำลังบันทึก...';
  const d = new Date(ts);
  if (Number.isNaN(d.getTime())) return 'กำลังบันทึก...';
  return d.toLocaleString('th-TH', {
    day: '2-digit',
    month: 'short',
    year: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function MovementHistoryView({
  movements,
  products,
  loading,
  onOpenMovementModal,
}: MovementHistoryViewProps) {
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | MovementType>('all');
  const [selectedProductId, setSelectedProductId] = useState<string>('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return movements.filter((m) => {
      if (typeFilter !== 'all' && m.type !== typeFilter) return false;
      if (!q) return true;
      return (
        m.productName.toLowerCase().includes(q) ||
        m.barcode.toLowerCase().includes(q) ||
        m.performedByName.toLowerCase().includes(q) ||
        m.reason.toLowerCase().includes(q) ||
        m.note.toLowerCase().includes(q)
      );
    });
  }, [movements, search, typeFilter]);

  const handleExportCSV = () => {
    const headers = [
      'วันเวลา',
      'ประเภท',
      'สินค้า',
      'รหัส Barcode',
      'จำนวนเปลี่ยนแปลง',
      'ยอดเดิม',
      'ยอดใหม่',
      'หน่วย',
      'เหตุผล',
      'หมายเหตุ',
      'ผู้ดำเนินการ',
    ];
    const rows = filtered.map((m) => [
      formatThaiDateTime(m.createdAt),
      m.type === 'in' ? 'รับเข้า' : m.type === 'out' ? 'เบิกจ่าย' : 'ปรับยอด',
      `"${m.productName.replace(/"/g, '""')}"`,
      m.barcode,
      m.type === 'in'
        ? `+${m.quantityChange}`
        : m.type === 'out'
          ? `-${m.quantityChange}`
          : `${m.newQty - m.previousQty >= 0 ? '+' : ''}${m.newQty - m.previousQty}`,
      m.previousQty,
      m.newQty,
      m.unit,
      `"${m.reason.replace(/"/g, '""')}"`,
      `"${m.note.replace(/"/g, '""')}"`,
      `"${m.performedByName.replace(/"/g, '""')}"`,
    ]);

    const csvContent =
      '\uFEFF' + [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `stock-movements-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleQuickTrigger = (type: MovementType) => {
    const target = products.find((p) => p.id === selectedProductId) || products[0];
    if (!target) return;
    onOpenMovementModal(target, type);
  };

  return (
    <div className="space-y-6">
      {/* Quick Movement Trigger Bar */}
      {products.length > 0 && (
        <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex-1 min-w-0">
            <label
              htmlFor="quick-movement-product"
              className="block text-xs font-medium text-slate-700 mb-1.5"
            >
              เลือกสินค้าเพื่อบันทึกรับเข้าหรือเบิกจ่ายทันที
            </label>
            <select
              id="quick-movement-product"
              value={selectedProductId || products[0]?.id || ''}
              onChange={(e) => setSelectedProductId(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
            >
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.sku}) — คงเหลือ {p.quantity} {p.unit}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-2 shrink-0 lg:pt-5">
            <button
              type="button"
              onClick={() => handleQuickTrigger('in')}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-emerald-700 rounded-lg hover:bg-emerald-800 transition-colors cursor-pointer whitespace-nowrap"
            >
              <ArrowDownLeft className="w-4 h-4" />
              รับเข้าสินค้า
            </button>
            <button
              type="button"
              onClick={() => handleQuickTrigger('out')}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap"
            >
              <ArrowUpRight className="w-4 h-4" />
              เบิกจ่ายสินค้า
            </button>
          </div>
        </div>
      )}

      {/* History Table Card */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="p-5 border-b border-slate-200 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg w-fit">
            {(
              [
                { id: 'all', label: 'ทั้งหมด' },
                { id: 'in', label: 'รับเข้า' },
                { id: 'out', label: 'เบิกจ่าย' },
                { id: 'adjust', label: 'ปรับยอด' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setTypeFilter(tab.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  typeFilter === tab.id
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="ค้นหาชื่อสินค้า, พนักงาน, เหตุผล..."
                className="pl-9 pr-3 py-1.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600 w-64"
              />
            </div>

            <button
              type="button"
              onClick={handleExportCSV}
              disabled={filtered.length === 0}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 disabled:opacity-40 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              ส่งออก CSV
            </button>
          </div>
        </div>

        {loading ? (
          <div className="p-6 space-y-3">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-10 bg-slate-100 rounded animate-pulse" />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="py-14 px-6 text-center">
            <RefreshCw className="w-8 h-8 text-slate-300 mx-auto mb-3" />
            <p className="text-sm font-medium text-slate-700">
              ยังไม่มีประวัติการรับเข้าและเบิกจ่ายสินค้า
            </p>
            <p className="text-xs text-slate-500 mt-1">
              เมื่อพนักงานบันทึกรับเข้า เบิกจ่าย หรือสแกนสินค้า รายการจะถูกบันทึกไว้ที่นี่แบบเรียลไทม์
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                  <th className="py-3 px-4 whitespace-nowrap">วันเวลา</th>
                  <th className="py-3 px-4 whitespace-nowrap">ประเภท</th>
                  <th className="py-3 px-4">สินค้า</th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">เปลี่ยนแปลง</th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">ยอดเดิม → ใหม่</th>
                  <th className="py-3 px-4">เหตุผล / หมายเหตุ</th>
                  <th className="py-3 px-4 whitespace-nowrap">ผู้บันทึก</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filtered.map((m) => (
                  <tr key={m.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-3 px-4 text-xs font-mono tabular-nums text-slate-500 whitespace-nowrap">
                      {formatThaiDateTime(m.createdAt)}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      {m.type === 'in' && (
                        <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700">
                          <ArrowDownLeft className="w-3.5 h-3.5" />
                          รับเข้า
                        </span>
                      )}
                      {m.type === 'out' && (
                        <span className="inline-flex items-center gap-1 text-xs font-medium text-red-700">
                          <ArrowUpRight className="w-3.5 h-3.5" />
                          เบิกจ่าย
                        </span>
                      )}
                      {m.type === 'adjust' && (
                        <span className="inline-flex items-center gap-1 text-xs font-medium text-amber-700">
                          <RefreshCw className="w-3.5 h-3.5" />
                          ปรับยอด
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-medium text-slate-900">{m.productName}</div>
                      <div className="text-xs font-mono text-slate-400">{m.barcode}</div>
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold whitespace-nowrap">
                      {m.type === 'in' && (
                        <span className="text-emerald-700">
                          +{m.quantityChange.toLocaleString('th-TH')} {m.unit}
                        </span>
                      )}
                      {m.type === 'out' && (
                        <span className="text-red-700">
                          -{m.quantityChange.toLocaleString('th-TH')} {m.unit}
                        </span>
                      )}
                      {m.type === 'adjust' && (
                        <span className="text-amber-700">
                          {m.newQty - m.previousQty >= 0 ? '+' : ''}
                          {(m.newQty - m.previousQty).toLocaleString('th-TH')} {m.unit}
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-xs text-slate-600 whitespace-nowrap">
                      {m.previousQty.toLocaleString('th-TH')} →{' '}
                      <span className="font-semibold text-slate-900">
                        {m.newQty.toLocaleString('th-TH')}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600 max-w-xs">
                      <div className="font-medium text-slate-800">{m.reason}</div>
                      {m.note && <div className="text-slate-500 truncate">{m.note}</div>}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-700 whitespace-nowrap">
                      {m.performedByName}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
