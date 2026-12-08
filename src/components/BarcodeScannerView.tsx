import { useEffect, useRef, useState } from 'react';
import { Html5Qrcode, Html5QrcodeSupportedFormats } from 'html5-qrcode';
import {
  Camera,
  CameraOff,
  CheckCircle2,
  ImageUp,
  Minus,
  PackagePlus,
  Plus,
  QrCode,
  Search,
  AlertTriangle,
} from 'lucide-react';
import {
  getStockStatus,
  MOVEMENT_REASONS,
  MovementType,
  Product,
} from '../types/inventory';

interface BarcodeScannerViewProps {
  products: Product[];
  onQuickMovement: (params: {
    product: Product;
    type: MovementType;
    amount: number;
    reason: string;
    note: string;
  }) => Promise<void>;
  onCreateFromBarcode: (barcode: string) => void;
}

const SUPPORTED_FORMATS = [
  Html5QrcodeSupportedFormats.QR_CODE,
  Html5QrcodeSupportedFormats.EAN_13,
  Html5QrcodeSupportedFormats.EAN_8,
  Html5QrcodeSupportedFormats.UPC_A,
  Html5QrcodeSupportedFormats.UPC_E,
  Html5QrcodeSupportedFormats.CODE_128,
  Html5QrcodeSupportedFormats.CODE_39,
];

export function BarcodeScannerView({
  products,
  onQuickMovement,
  onCreateFromBarcode,
}: BarcodeScannerViewProps) {
  const scannerRef = useRef<Html5Qrcode | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string>('');
  const [manualCode, setManualCode] = useState('');
  const [scannedCode, setScannedCode] = useState('');
  const [quickQty, setQuickQty] = useState<number>(1);
  const [quickNote, setQuickNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [actionMessage, setActionMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(
    null
  );

  const matchedProduct = scannedCode
    ? products.find(
        (p) =>
          p.barcode.toLowerCase() === scannedCode.trim().toLowerCase() ||
          p.sku.toLowerCase() === scannedCode.trim().toLowerCase()
      ) || null
    : null;

  const stopCamera = async () => {
    if (scannerRef.current) {
      try {
        if (scannerRef.current.isScanning) {
          await scannerRef.current.stop();
        }
        scannerRef.current.clear();
      } catch {
        // Ignore cleanup error
      }
      scannerRef.current = null;
    }
    setCameraActive(false);
  };

  useEffect(() => {
    return () => {
      void stopCamera();
    };
  }, []);

  const handleDetectedCode = (code: string) => {
    const clean = code.trim();
    if (!clean) return;
    setScannedCode(clean);
    setManualCode(clean);
    setActionMessage(null);
  };

  const startCamera = async () => {
    setCameraError('');
    setActionMessage(null);
    try {
      await stopCamera();
      const html5QrCode = new Html5Qrcode('reader-viewport', {
        formatsToSupport: SUPPORTED_FORMATS,
        verbose: false,
      });
      scannerRef.current = html5QrCode;
      await html5QrCode.start(
        { facingMode: 'environment' },
        {
          fps: 10,
          qrbox: { width: 250, height: 150 },
        },
        (decodedText) => {
          handleDetectedCode(decodedText);
        },
        () => {
          // Ignore per-frame decode misses
        }
      );
      setCameraActive(true);
    } catch {
      setCameraActive(false);
      setCameraError(
        'ไม่สามารถเปิดกล้องได้ (อาจไม่ได้เชื่อมต่อกล้องหรือยังไม่ได้อนุญาตสิทธิ์กล้อง) สามารถใช้ช่องพิมพ์/เครื่องยิง Barcode หรืออัปโหลดภาพแทนได้'
      );
    }
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setCameraError('');
    setActionMessage(null);
    try {
      const tempScanner = new Html5Qrcode('reader-file-helper', {
        formatsToSupport: SUPPORTED_FORMATS,
        verbose: false,
      });
      const result = await tempScanner.scanFile(file, false);
      tempScanner.clear();
      handleDetectedCode(result);
    } catch {
      setCameraError('ไม่พบ Barcode หรือ QR Code ที่ชัดเจนในรูปภาพที่เลือก');
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualCode.trim()) return;
    handleDetectedCode(manualCode);
  };

  const executeMovement = async (type: 'in' | 'out') => {
    if (!matchedProduct) return;
    if (!Number.isFinite(quickQty) || quickQty <= 0) {
      setActionMessage({ type: 'err', text: 'กรุณาระบุจำนวนมากกว่า 0' });
      return;
    }
    setSubmitting(true);
    setActionMessage(null);
    try {
      await onQuickMovement({
        product: matchedProduct,
        type,
        amount: quickQty,
        reason: type === 'in' ? MOVEMENT_REASONS.in[0] : MOVEMENT_REASONS.out[0],
        note: quickNote.trim() || 'บันทึกผ่านหน้าสแกน Barcode/QR',
      });
      setActionMessage({
        type: 'ok',
        text:
          type === 'in'
            ? `รับเข้า ${matchedProduct.name} +${quickQty} ${matchedProduct.unit} เรียบร้อยแล้ว`
            : `เบิกจ่าย ${matchedProduct.name} -${quickQty} ${matchedProduct.unit} เรียบร้อยแล้ว`,
      });
      setQuickQty(1);
      setQuickNote('');
    } catch (err) {
      setActionMessage({
        type: 'err',
        text: err instanceof Error ? err.message : 'ไม่สามารถบันทึกข้อมูลได้',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const status = matchedProduct
    ? getStockStatus(matchedProduct.quantity, matchedProduct.minStock)
    : null;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left column: Camera & Manual Scanner Input */}
      <div className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-6">
        <div className="flex items-center justify-between gap-4 mb-5">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              จุดสแกน Barcode และ QR Code
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              รองรับกล้องมือถือ/เว็บแคม เครื่องยิง USB Barcode และอัปโหลดภาพ
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {cameraActive ? (
              <button
                type="button"
                onClick={() => void stopCamera()}
                className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-lg hover:bg-red-100 transition-colors cursor-pointer whitespace-nowrap"
              >
                <CameraOff className="w-4 h-4" />
                ปิดกล้อง
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void startCamera()}
                className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Camera className="w-4 h-4" />
                เปิดกล้องสแกน
              </button>
            )}
          </div>
        </div>

        {/* Camera Viewport */}
        <div className="relative bg-slate-950 rounded-lg overflow-hidden border border-slate-200 min-h-[240px] flex items-center justify-center mb-5">
          <div id="reader-viewport" className="w-full" />
          <div id="reader-file-helper" className="hidden" />
          {!cameraActive && (
            <div className="absolute inset-0 flex flex-col items-center justify-center text-center p-6 bg-slate-900/95">
              <QrCode className="w-10 h-10 text-slate-400 mb-3" />
              <p className="text-sm font-medium text-slate-200">
                กดปุ่ม &quot;เปิดกล้องสแกน&quot; เพื่อสแกนสินค้าจากกล้อง
              </p>
              <p className="text-xs text-slate-400 mt-1 max-w-xs">
                รองรับ EAN-13, EAN-8, UPC, Code-128 และ QR Code หรือใช้เครื่องยิง Barcode ด้านล่างได้ทันที
              </p>
              <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-200 bg-slate-800 border border-slate-700 rounded-lg hover:bg-slate-700 transition-colors cursor-pointer"
                >
                  <ImageUp className="w-3.5 h-3.5" />
                  สแกนจากไฟล์รูปภาพ
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleImageUpload}
                  className="hidden"
                />
              </div>
            </div>
          )}
        </div>

        {cameraError && (
          <div className="mb-4 p-3 bg-amber-50 border border-amber-200 rounded-lg flex items-start gap-2.5 text-xs text-amber-900">
            <AlertTriangle className="w-4 h-4 shrink-0 text-amber-600 mt-0.5" />
            <span>{cameraError}</span>
          </div>
        )}

        {/* Handheld / Manual Barcode Input */}
        <form onSubmit={handleManualSubmit} className="space-y-2">
          <label htmlFor="manual-barcode" className="block text-xs font-medium text-slate-700">
            ยิงรหัสจากเครื่องอ่าน Barcode หรือกรอกรหัสสินค้า / SKU
          </label>
          <div className="flex gap-2">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                id="manual-barcode"
                type="text"
                value={manualCode}
                onChange={(e) => setManualCode(e.target.value)}
                placeholder="เช่น 8850999320101 หรือ BEV-001"
                className="w-full pl-9 pr-3 py-2 text-sm font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600"
              />
            </div>
            <button
              type="submit"
              className="px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              ค้นหา
            </button>
          </div>
        </form>

        {/* Quick Sample Barcodes from Current Inventory */}
        {products.length > 0 && (
          <div className="mt-5 pt-4 border-t border-slate-200">
            <p className="text-xs font-medium text-slate-600 mb-2">
              ทดสอบสแกนรหัสด่วนจากคลังสินค้า
            </p>
            <div className="flex flex-wrap gap-2">
              {products.slice(0, 5).map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => handleDetectedCode(p.barcode)}
                  className="px-2.5 py-1.5 text-xs font-mono text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors cursor-pointer truncate max-w-[200px]"
                  title={`${p.name} (${p.barcode})`}
                >
                  {p.barcode}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Right column: Live Scan Result & Quick Stock Action */}
      <div className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-6">
        <h2 className="text-base font-semibold text-slate-900 mb-1">
          ผลการค้นหาและปรับสต็อกด่วน
        </h2>
        <p className="text-xs text-slate-500 mb-5">
          แสดงจำนวนคงเหลือแบบ Real-time ทันทีหลังสแกน พร้อมบันทึกรับเข้าหรือเบิกจ่าย
        </p>

        {!scannedCode ? (
          <div className="py-12 px-4 text-center border border-dashed border-slate-200 rounded-lg">
            <QrCode className="w-8 h-8 text-slate-300 mx-auto mb-2.5" />
            <p className="text-sm font-medium text-slate-700">รอรับรหัส Barcode / QR Code</p>
            <p className="text-xs text-slate-500 mt-1">
              สแกนผ่านกล้องหรือพิมพ์รหัสสินค้าทางด้านซ้ายเพื่อดูสต็อกปัจจุบัน
            </p>
          </div>
        ) : !matchedProduct ? (
          <div className="py-8 px-5 border border-amber-200 bg-amber-50/50 rounded-lg">
            <div className="flex items-start gap-3">
              <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold text-slate-900">
                  ไม่พบสินค้าที่ตรงกับรหัส{' '}
                  <span className="font-mono text-slate-800">{scannedCode}</span>
                </p>
                <p className="text-xs text-slate-600 mt-1">
                  สินค้านี้ยังไม่ได้ลงทะเบียนในคลัง คุณสามารถเพิ่มเป็นสินค้าใหม่โดยใช้รหัสนี้ได้ทันที
                </p>
                <button
                  type="button"
                  onClick={() => onCreateFromBarcode(scannedCode)}
                  className="mt-4 inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors cursor-pointer"
                >
                  <PackagePlus className="w-4 h-4" />
                  เพิ่มสินค้าใหม่ด้วยรหัสนี้
                </button>
              </div>
            </div>
          </div>
        ) : (
          <div className="space-y-5">
            {/* Matched Product Header */}
            <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg">
              <div className="flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 text-xs text-slate-500 mb-1">
                    <span className="font-mono">{matchedProduct.sku}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono">{matchedProduct.barcode}</span>
                    <span aria-hidden="true">·</span>
                    <span>{matchedProduct.category}</span>
                  </div>
                  <h3 className="text-lg font-semibold text-slate-900">
                    {matchedProduct.name}
                  </h3>
                  <div className="flex items-center gap-3 text-xs text-slate-600 mt-1.5">
                    <span>ตำแหน่ง: {matchedProduct.location || 'ไม่ระบุ'}</span>
                    <span aria-hidden="true">·</span>
                    <span>ราคาขาย ฿{matchedProduct.sellPrice.toLocaleString('th-TH')}</span>
                  </div>
                </div>

                <div className="text-right shrink-0">
                  <div className="text-2xl font-bold font-mono tabular-nums text-slate-900">
                    {matchedProduct.quantity.toLocaleString('th-TH')}
                  </div>
                  <div className="text-xs text-slate-500">{matchedProduct.unit}</div>
                  {status === 'out' && (
                    <div className="text-xs font-semibold text-red-700 mt-1">หมดสต็อก</div>
                  )}
                  {status === 'low' && (
                    <div className="text-xs font-semibold text-amber-700 mt-1">
                      ใกล้หมด (ขั้นต่ำ {matchedProduct.minStock})
                    </div>
                  )}
                  {status === 'normal' && (
                    <div className="text-xs font-medium text-emerald-700 mt-1">สต็อกปกติ</div>
                  )}
                </div>
              </div>
            </div>

            {/* Quick Movement Controls */}
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="scanner-qty"
                    className="block text-xs font-medium text-slate-700 mb-1"
                  >
                    จำนวน ({matchedProduct.unit})
                  </label>
                  <input
                    id="scanner-qty"
                    type="number"
                    min={1}
                    max={100000}
                    value={quickQty}
                    onChange={(e) => setQuickQty(Math.max(1, Number(e.target.value)))}
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </div>
                <div>
                  <label
                    htmlFor="scanner-note"
                    className="block text-xs font-medium text-slate-700 mb-1"
                  >
                    หมายเหตุ / เลขอ้างอิง (ถ้ามี)
                  </label>
                  <input
                    id="scanner-note"
                    type="text"
                    maxLength={200}
                    value={quickNote}
                    onChange={(e) => setQuickNote(e.target.value)}
                    placeholder="เช่น ใบส่งของ PO-104"
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </div>
              </div>

              {actionMessage && (
                <div
                  className={`p-3 rounded-lg border text-xs flex items-center gap-2 ${
                    actionMessage.type === 'ok'
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                      : 'bg-red-50 border-red-200 text-red-800'
                  }`}
                >
                  {actionMessage.type === 'ok' ? (
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                  ) : (
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                  )}
                  <span>{actionMessage.text}</span>
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => void executeMovement('in')}
                  className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-emerald-700 rounded-lg hover:bg-emerald-800 disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Plus className="w-4 h-4" />
                  รับเข้า (+{quickQty})
                </button>
                <button
                  type="button"
                  disabled={submitting || matchedProduct.quantity === 0}
                  onClick={() => void executeMovement('out')}
                  className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Minus className="w-4 h-4" />
                  เบิกจ่าย (-{quickQty})
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
