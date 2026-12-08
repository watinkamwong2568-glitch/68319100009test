import { useEffect, useState } from 'react';
import QRCode from 'qrcode';

interface BarcodeGraphicProps {
  value: string;
  height?: number;
}

export function LinearBarcodeSVG({ value, height = 48 }: BarcodeGraphicProps) {
  const clean = value || '0000000000000';
  // Deterministic visual bar pattern derived from characters for crisp label preview
  const bars: { x: number; w: number }[] = [];
  let cursor = 4;

  // Start guard
  bars.push({ x: cursor, w: 2 });
  cursor += 4;
  bars.push({ x: cursor, w: 2 });
  cursor += 5;

  for (let i = 0; i < clean.length; i++) {
    const code = clean.charCodeAt(i);
    const w1 = ((code % 3) + 1) * 1.5;
    const g1 = (((code >> 2) % 2) + 1) * 1.5;
    const w2 = (((code >> 4) % 3) + 1) * 1.5;
    const g2 = (((code >> 5) % 2) + 1) * 1.5;

    bars.push({ x: cursor, w: w1 });
    cursor += w1 + g1;
    bars.push({ x: cursor, w: w2 });
    cursor += w2 + g2;
  }

  // End guard
  bars.push({ x: cursor, w: 2 });
  cursor += 4;
  bars.push({ x: cursor, w: 2 });
  cursor += 6;

  return (
    <div className="inline-flex flex-col items-center bg-white px-3 py-2 border border-slate-200 rounded-lg">
      <svg
        viewBox={`0 0 ${cursor} ${height}`}
        className="w-full max-w-[220px]"
        style={{ height }}
        aria-label={`Barcode ${clean}`}
      >
        <rect x="0" y="0" width={cursor} height={height} fill="#ffffff" />
        {bars.map((b, idx) => (
          <rect key={idx} x={b.x} y={2} width={b.w} height={height - 4} fill="#0f172a" />
        ))}
      </svg>
      <span className="mt-1 font-mono text-xs tracking-widest text-slate-800 tabular-nums">
        {clean}
      </span>
    </div>
  );
}

export function QRCodePreview({ value, size = 136 }: { value: string; size?: number }) {
  const [dataUrl, setDataUrl] = useState<string>('');

  useEffect(() => {
    let active = true;
    QRCode.toDataURL(value || 'UNKNOWN', {
      width: size,
      margin: 1,
      color: {
        dark: '#0f172a',
        light: '#ffffff',
      },
    })
      .then((url) => {
        if (active) setDataUrl(url);
      })
      .catch(() => {
        if (active) setDataUrl('');
      });

    return () => {
      active = false;
    };
  }, [value, size]);

  if (!dataUrl) {
    return (
      <div
        className="bg-slate-100 border border-slate-200 rounded-lg flex items-center justify-center text-xs text-slate-500"
        style={{ width: size, height: size }}
      >
        กำลังสร้าง QR
      </div>
    );
  }

  return (
    <img
      src={dataUrl}
      alt={`QR Code สำหรับ ${value}`}
      width={size}
      height={size}
      className="border border-slate-200 rounded-lg bg-white p-1"
    />
  );
}
