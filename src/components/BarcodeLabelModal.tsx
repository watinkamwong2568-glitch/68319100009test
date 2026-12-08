import { Printer, X } from 'lucide-react';
import { Product } from '../types/inventory';
import { LinearBarcodeSVG, QRCodePreview } from './BarcodeGraphic';

interface BarcodeLabelModalProps {
  product: Product | null;
  onClose: () => void;
}

export function BarcodeLabelModal({ product, onClose }: BarcodeLabelModalProps) {
  if (!product) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
      <div className="bg-white border border-slate-200 rounded-xl w-full max-w-md">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 no-print">
          <h2 className="text-base font-semibold text-slate-900">
            ป้ายฉลาก Barcode &amp; QR Code สินค้า
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg transition-colors cursor-pointer"
            aria-label="ปิดหน้าต่าง"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6">
          <div className="border border-slate-300 rounded-lg p-5 text-center bg-white">
            <div className="text-xs font-mono text-slate-500 mb-1">
              {product.sku} · {product.location || 'คลังหลัก'}
            </div>
            <h3 className="text-base font-semibold text-slate-900 mb-1">
              {product.name}
            </h3>
            <div className="text-lg font-bold font-mono tabular-nums text-slate-900 mb-4">
              ฿{product.sellPrice.toLocaleString('th-TH', { minimumFractionDigits: 2 })} /{' '}
              {product.unit}
            </div>

            <div className="flex flex-col items-center gap-4">
              <QRCodePreview value={product.barcode} size={132} />
              <LinearBarcodeSVG value={product.barcode} height={46} />
            </div>
          </div>
        </div>

        <div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-slate-200 no-print">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer"
          >
            ปิด
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            พิมพ์ป้ายฉลาก
          </button>
        </div>
      </div>
    </div>
  );
}
