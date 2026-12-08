import { useMemo } from 'react';
import { AlertTriangle, CheckCircle2, Download, PackagePlus } from 'lucide-react';
import {
  getRecommendedReorderQty,
  getStockStatus,
  MovementType,
  Product,
} from '../types/inventory';

interface LowStockAlertsViewProps {
  products: Product[];
  onQuickRestock: (product: Product, type: MovementType) => void;
}

export function LowStockAlertsView({
  products,
  onQuickRestock,
}: LowStockAlertsViewProps) {
  const alertItems = useMemo(() => {
    return products
      .filter((p) => p.quantity <= p.minStock)
      .sort((a, b) => {
        if (a.quantity === 0 && b.quantity > 0) return -1;
        if (b.quantity === 0 && a.quantity > 0) return 1;
        return a.quantity - a.minStock - (b.quantity - b.minStock);
      });
  }, [products]);

  const outCount = alertItems.filter((p) => p.quantity === 0).length;
  const lowCount = alertItems.length - outCount;
  const totalEstimatedOrderCost = alertItems.reduce((sum, p) => {
    const qty = getRecommendedReorderQty(p.quantity, p.minStock);
    return sum + qty * p.costPrice;
  }, 0);

  const handleExportPurchasePlan = () => {
    const headers = [
      'รหัส SKU',
      'Barcode',
      'ชื่อสินค้า',
      'สถานะ',
      'คงเหลือ',
      'จุดสั่งซื้อขั้นต่ำ',
      'จำนวนแนะนำสั่งซื้อ',
      'หน่วย',
      'ราคาทุน/หน่วย',
      'งบประมาณโดยประมาณ',
      'ซัพพลายเออร์',
    ];
    const rows = alertItems.map((p) => {
      const recQty = getRecommendedReorderQty(p.quantity, p.minStock);
      return [
        p.sku,
        p.barcode,
        `"${p.name.replace(/"/g, '""')}"`,
        p.quantity === 0 ? 'หมดสต็อก' : 'ใกล้หมด',
        p.quantity,
        p.minStock,
        recQty,
        p.unit,
        p.costPrice,
        (recQty * p.costPrice).toFixed(2),
        `"${(p.supplier || '-').replace(/"/g, '""')}"`,
      ];
    });
    const csv = '\uFEFF' + [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `reorder-plan-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* Reorder Summary Strip */}
      <div className="bg-white border border-slate-200 rounded-xl grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-slate-200">
        <div className="p-5">
          <div className="text-xs font-medium text-slate-500">สินค้าหมดสต็อก (ต้องสั่งด่วน)</div>
          <div className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-red-700">
            {outCount.toLocaleString('th-TH')} <span className="text-sm font-normal text-slate-500">รายการ</span>
          </div>
        </div>
        <div className="p-5">
          <div className="text-xs font-medium text-slate-500">สินค้าใกล้หมด (ต่ำกว่าเกณฑ์)</div>
          <div className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-amber-700">
            {lowCount.toLocaleString('th-TH')} <span className="text-sm font-normal text-slate-500">รายการ</span>
          </div>
        </div>
        <div className="p-5 flex items-center justify-between gap-4">
          <div>
            <div className="text-xs font-medium text-slate-500">งบประมาณสั่งซื้อแนะนำ</div>
            <div className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-slate-900">
              ฿{totalEstimatedOrderCost.toLocaleString('th-TH', { minimumFractionDigits: 0, maximumFractionDigits: 2 })}
            </div>
          </div>
          <button
            type="button"
            disabled={alertItems.length === 0}
            onClick={handleExportPurchasePlan}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 disabled:opacity-40 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            ใบสั่งซื้อ CSV
          </button>
        </div>
      </div>

      {/* Alert List */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              รายการแจ้งเตือนสินค้าใกล้หมดและแผนสั่งซื้อล่วงหน้า
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              คำนวณรายการที่คงเหลือเท่ากับหรือน้อยกว่าจุดสั่งซื้อขั้นต่ำโดยอัตโนมัติ
            </p>
          </div>
        </div>

        {alertItems.length === 0 ? (
          <div className="py-14 px-6 text-center">
            <CheckCircle2 className="w-9 h-9 text-emerald-600 mx-auto mb-3" />
            <p className="text-sm font-semibold text-slate-900">
              สต็อกสินค้าทุกรายการอยู่ในเกณฑ์ปกติ
            </p>
            <p className="text-xs text-slate-500 mt-1">
              ไม่มีสินค้าที่ต่ำกว่าจุดแจ้งเตือนขั้นต่ำในขณะนี้
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                  <th className="py-3 px-4">สินค้า / ซัพพลายเออร์</th>
                  <th className="py-3 px-4 whitespace-nowrap">สถานะ</th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">คงเหลือ / ขั้นต่ำ</th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">แนะนำสั่งเพิ่ม</th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">ต้นทุนประเมิน</th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">ดำเนินการ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {alertItems.map((p) => {
                  const status = getStockStatus(p.quantity, p.minStock);
                  const recQty = getRecommendedReorderQty(p.quantity, p.minStock);
                  const estCost = recQty * p.costPrice;

                  return (
                    <tr key={p.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-3.5 px-4">
                        <div className="font-medium text-slate-900">{p.name}</div>
                        <div className="text-xs text-slate-500 mt-0.5">
                          <span className="font-mono">{p.sku}</span>
                          <span aria-hidden="true" className="mx-1.5">·</span>
                          <span>ผู้จัดส่ง: {p.supplier || 'ยังไม่ระบุซัพพลายเออร์'}</span>
                        </div>
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        {status === 'out' ? (
                          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-red-700">
                            <AlertTriangle className="w-3.5 h-3.5" />
                            หมดสต็อก
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-700">
                            <AlertTriangle className="w-3.5 h-3.5" />
                            ใกล้หมด
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono tabular-nums whitespace-nowrap">
                        <span
                          className={`font-semibold ${
                            status === 'out' ? 'text-red-700' : 'text-amber-700'
                          }`}
                        >
                          {p.quantity.toLocaleString('th-TH')}
                        </span>
                        <span className="text-slate-400">
                          {' '}
                          / {p.minStock.toLocaleString('th-TH')} {p.unit}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono tabular-nums font-semibold text-blue-700 whitespace-nowrap">
                        +{recQty.toLocaleString('th-TH')} {p.unit}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                        ฿{estCost.toLocaleString('th-TH', { minimumFractionDigits: 2 })}
                      </td>
                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => onQuickRestock(p, 'in')}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-emerald-700 rounded-lg hover:bg-emerald-800 transition-colors cursor-pointer"
                        >
                          <PackagePlus className="w-3.5 h-3.5" />
                          รับเข้าสต็อก
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
