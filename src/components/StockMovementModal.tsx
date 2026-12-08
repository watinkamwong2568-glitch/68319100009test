import { useEffect, useState } from 'react';
import { ArrowRight, X } from 'lucide-react';
import {
  FIELD_LIMITS,
  MOVEMENT_REASONS,
  MovementType,
  Product,
} from '../types/inventory';

interface StockMovementModalProps {
  open: boolean;
  product: Product | null;
  initialType?: MovementType;
  onClose: () => void;
  onSubmit: (params: {
    product: Product;
    type: MovementType;
    amount: number;
    reason: string;
    note: string;
  }) => Promise<void>;
}

export function StockMovementModal({
  open,
  product,
  initialType = 'in',
  onClose,
  onSubmit,
}: StockMovementModalProps) {
  const [type, setType] = useState<MovementType>(initialType);
  const [amount, setAmount] = useState<number>(1);
  const [reason, setReason] = useState<string>(MOVEMENT_REASONS[initialType][0]);
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open || !product) return;
    setType(initialType);
    setReason(MOVEMENT_REASONS[initialType][0]);
    setAmount(initialType === 'adjust' ? product.quantity : 1);
    setNote('');
    setError('');
  }, [open, product, initialType]);

  if (!open || !product) return null;

  const handleTypeChange = (nextType: MovementType) => {
    setType(nextType);
    setReason(MOVEMENT_REASONS[nextType][0]);
    setAmount(nextType === 'adjust' ? product.quantity : 1);
    setError('');
  };

  const previewNewQty =
    type === 'in'
      ? product.quantity + (Number.isFinite(amount) ? Math.max(0, Math.floor(amount)) : 0)
      : type === 'out'
        ? product.quantity - (Number.isFinite(amount) ? Math.max(0, Math.floor(amount)) : 0)
        : Number.isFinite(amount)
          ? Math.max(0, Math.floor(amount))
          : product.quantity;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (type !== 'adjust' && amount <= 0) {
      setError('กรุณาระบุจำนวนมากกว่า 0');
      return;
    }
    if (type === 'out' && amount > product.quantity) {
      setError(`สินค้าคงเหลือไม่เพียงพอ (มีอยู่ ${product.quantity} ${product.unit})`);
      return;
    }

    setSaving(true);
    try {
      await onSubmit({
        product,
        type,
        amount,
        reason,
        note: note.trim(),
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'ไม่สามารถบันทึกข้อมูลได้');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
      <div className="bg-white border border-slate-200 rounded-xl w-full max-w-lg">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              บันทึกการรับเข้า / เบิกจ่ายสินค้า
            </h2>
            <p className="text-xs text-slate-500 mt-0.5 truncate max-w-sm">
              {product.name} ({product.sku})
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg transition-colors cursor-pointer"
            aria-label="ปิดหน้าต่าง"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {/* Segmented Operation Type */}
          <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 rounded-lg">
            <button
              type="button"
              onClick={() => handleTypeChange('in')}
              className={`py-2 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                type === 'in'
                  ? 'bg-white text-emerald-700 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              รับเข้า (+)
            </button>
            <button
              type="button"
              onClick={() => handleTypeChange('out')}
              className={`py-2 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                type === 'out'
                  ? 'bg-white text-red-700 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              เบิกจ่าย (-)
            </button>
            <button
              type="button"
              onClick={() => handleTypeChange('adjust')}
              className={`py-2 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                type === 'adjust'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              ปรับยอดตรวจนับ
            </button>
          </div>

          {/* Quantity Preview */}
          <div className="flex items-center justify-between px-4 py-3 bg-slate-50 border border-slate-200 rounded-lg">
            <div>
              <span className="text-xs text-slate-500 block">คงเหลือปัจจุบัน</span>
              <span className="text-lg font-semibold font-mono tabular-nums text-slate-900">
                {product.quantity.toLocaleString('th-TH')} {product.unit}
              </span>
            </div>
            <ArrowRight className="w-4 h-4 text-slate-400" />
            <div className="text-right">
              <span className="text-xs text-slate-500 block">ยอดใหม่หลังบันทึก</span>
              <span
                className={`text-lg font-semibold font-mono tabular-nums ${
                  previewNewQty < 0
                    ? 'text-red-700'
                    : previewNewQty <= product.minStock
                      ? 'text-amber-700'
                      : 'text-emerald-700'
                }`}
              >
                {previewNewQty.toLocaleString('th-TH')} {product.unit}
              </span>
            </div>
          </div>

          {error && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700">
              {error}
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              {type === 'adjust'
                ? `จำนวนที่ตรวจนับได้จริง (${product.unit})`
                : `จำนวนที่${type === 'in' ? 'รับเข้า' : 'เบิกจ่าย'} (${product.unit})`}
            </label>
            <input
              type="number"
              min={type === 'adjust' ? 0 : 1}
              max={FIELD_LIMITS.qtyMax}
              required
              value={amount}
              onChange={(e) => setAmount(Math.max(0, Number(e.target.value)))}
              className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              เหตุผล / ประเภทรายการ
            </label>
            <select
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
            >
              {MOVEMENT_REASONS[type].map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              หมายเหตุ / เลขที่เอกสารอ้างอิง (ถ้ามี)
            </label>
            <textarea
              rows={2}
              maxLength={FIELD_LIMITS.noteMax}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="เช่น เลขที่ใบส่งของ INV-2026-089 หรือชื่อผู้เบิก"
              className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>

          <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-200">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer"
            >
              ยกเลิก
            </button>
            <button
              type="submit"
              disabled={saving || previewNewQty < 0}
              className="px-4 py-2 text-sm font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 disabled:opacity-50 transition-colors cursor-pointer"
            >
              {saving ? 'กำลังบันทึก...' : 'ยืนยันบันทึกรายการ'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
