import { useEffect, useState } from 'react';
import { RefreshCw, X } from 'lucide-react';
import {
  FIELD_LIMITS,
  PRODUCT_CATEGORIES,
  PRODUCT_UNITS,
  Product,
} from '../types/inventory';
import { ProductInput } from '../lib/inventoryService';

interface ProductFormModalProps {
  open: boolean;
  editingProduct: Product | null;
  initialBarcode?: string;
  onClose: () => void;
  onSubmit: (input: ProductInput) => Promise<void>;
}

function generateEAN13(): string {
  const prefix = '885';
  let body = prefix;
  for (let i = 0; i < 9; i++) {
    body += Math.floor(Math.random() * 10).toString();
  }
  let sum = 0;
  for (let i = 0; i < 12; i++) {
    sum += Number(body[i]) * (i % 2 === 0 ? 1 : 3);
  }
  const checkDigit = (10 - (sum % 10)) % 10;
  return body + checkDigit.toString();
}

export function ProductFormModal({
  open,
  editingProduct,
  initialBarcode,
  onClose,
  onSubmit,
}: ProductFormModalProps) {
  const [sku, setSku] = useState('');
  const [barcode, setBarcode] = useState('');
  const [name, setName] = useState('');
  const [category, setCategory] = useState<string>(PRODUCT_CATEGORIES[0]);
  const [unit, setUnit] = useState<string>(PRODUCT_UNITS[0]);
  const [quantity, setQuantity] = useState<number>(0);
  const [minStock, setMinStock] = useState<number>(10);
  const [costPrice, setCostPrice] = useState<number>(0);
  const [sellPrice, setSellPrice] = useState<number>(0);
  const [location, setLocation] = useState('');
  const [supplier, setSupplier] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setError('');
    if (editingProduct) {
      setSku(editingProduct.sku);
      setBarcode(editingProduct.barcode);
      setName(editingProduct.name);
      setCategory(editingProduct.category);
      setUnit(editingProduct.unit);
      setQuantity(editingProduct.quantity);
      setMinStock(editingProduct.minStock);
      setCostPrice(editingProduct.costPrice);
      setSellPrice(editingProduct.sellPrice);
      setLocation(editingProduct.location);
      setSupplier(editingProduct.supplier);
    } else {
      setSku(`SKU-${Date.now().toString().slice(-5)}`);
      setBarcode(initialBarcode || generateEAN13());
      setName('');
      setCategory(PRODUCT_CATEGORIES[0]);
      setUnit(PRODUCT_UNITS[0]);
      setQuantity(0);
      setMinStock(10);
      setCostPrice(0);
      setSellPrice(0);
      setLocation('');
      setSupplier('');
    }
  }, [open, editingProduct, initialBarcode]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!name.trim()) {
      setError('กรุณาระบุชื่อสินค้า');
      return;
    }
    if (!barcode.trim()) {
      setError('กรุณาระบุรหัส Barcode / QR Code');
      return;
    }

    setSaving(true);
    try {
      await onSubmit({
        sku: sku.trim() || `SKU-${Date.now().toString().slice(-5)}`,
        barcode: barcode.trim(),
        name: name.trim(),
        category,
        unit,
        quantity,
        minStock,
        costPrice,
        sellPrice,
        location: location.trim(),
        supplier: supplier.trim(),
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'ไม่สามารถบันทึกข้อมูลสินค้าได้');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
      <div className="bg-white border border-slate-200 rounded-xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
          <h2 className="text-base font-semibold text-slate-900">
            {editingProduct ? 'แก้ไขข้อมูลสินค้า' : 'เพิ่มสินค้าใหม่เข้าคลัง'}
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

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                รหัส SKU
              </label>
              <input
                type="text"
                required
                maxLength={FIELD_LIMITS.skuMax}
                value={sku}
                onChange={(e) => setSku(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                รหัส Barcode / QR Code
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  required
                  maxLength={FIELD_LIMITS.barcodeMax}
                  value={barcode}
                  onChange={(e) => setBarcode(e.target.value)}
                  className="flex-1 px-3 py-2 text-sm font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
                <button
                  type="button"
                  onClick={() => setBarcode(generateEAN13())}
                  title="สุ่มรหัส EAN-13 ใหม่"
                  className="px-2.5 py-2 text-xs text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer shrink-0"
                >
                  <RefreshCw className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              ชื่อสินค้า
            </label>
            <input
              type="text"
              required
              maxLength={FIELD_LIMITS.productNameMax}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="เช่น น้ำดื่มบริสุทธิ์ 600 มล. (แพ็ค 12 ขวด)"
              className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                หมวดหมู่
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
              >
                {PRODUCT_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                หน่วยนับ
              </label>
              <select
                value={unit}
                onChange={(e) => setUnit(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
              >
                {PRODUCT_UNITS.map((u) => (
                  <option key={u} value={u}>
                    {u}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                จำนวนคงเหลือ
              </label>
              <input
                type="number"
                min={0}
                max={FIELD_LIMITS.qtyMax}
                value={quantity}
                onChange={(e) => setQuantity(Math.max(0, Number(e.target.value)))}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                จุดแจ้งเตือนใกล้หมด
              </label>
              <input
                type="number"
                min={0}
                max={FIELD_LIMITS.qtyMax}
                value={minStock}
                onChange={(e) => setMinStock(Math.max(0, Number(e.target.value)))}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                ราคาทุน (บาท)
              </label>
              <input
                type="number"
                min={0}
                step="0.01"
                max={FIELD_LIMITS.priceMax}
                value={costPrice}
                onChange={(e) => setCostPrice(Math.max(0, Number(e.target.value)))}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                ราคาขาย (บาท)
              </label>
              <input
                type="number"
                min={0}
                step="0.01"
                max={FIELD_LIMITS.priceMax}
                value={sellPrice}
                onChange={(e) => setSellPrice(Math.max(0, Number(e.target.value)))}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                ตำแหน่งจัดเก็บ / ชั้นวาง
              </label>
              <input
                type="text"
                maxLength={FIELD_LIMITS.locationMax}
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="เช่น โซน A-01"
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                ซัพพลายเออร์ / ผู้จัดส่ง
              </label>
              <input
                type="text"
                maxLength={FIELD_LIMITS.supplierMax}
                value={supplier}
                onChange={(e) => setSupplier(e.target.value)}
                placeholder="เช่น บจก. สยามเบฟเวอเรจ"
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>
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
              disabled={saving}
              className="px-4 py-2 text-sm font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 disabled:opacity-50 transition-colors cursor-pointer"
            >
              {saving ? 'กำลังบันทึก...' : editingProduct ? 'บันทึกการแก้ไข' : 'เพิ่มสินค้า'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
