import { useState } from 'react';
import { Check, Copy, Database, RefreshCw } from 'lucide-react';
import schemaSql from '../../supabase/schema.sql?raw';

interface SupabaseSetupGuideProps {
  onRetry: () => Promise<void>;
  checking: boolean;
  onSignOut?: () => Promise<void>;
}

export function SupabaseSetupGuide({
  onRetry,
  checking,
  onSignOut,
}: SupabaseSetupGuideProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(schemaSql);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      // Clipboard fallback ignored
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 py-10 px-4 sm:px-6 flex items-center justify-center">
      <div className="max-w-3xl w-full bg-white border border-slate-200 rounded-2xl overflow-hidden">
        <div className="px-6 py-5 border-b border-slate-200 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Database className="w-5 h-5 text-emerald-700 shrink-0" />
            <div>
              <h1 className="font-display text-base font-bold text-slate-900">
                เตรียมตารางฐานข้อมูลบน Supabase (ทำครั้งเดียว)
              </h1>
              <p className="text-xs text-slate-500 mt-0.5">
                เชื่อมต่อโปรเจกต์ Supabase สำเร็จแล้ว กรุณารันคำสั่ง SQL ด้านล่างใน Supabase SQL Editor
              </p>
            </div>
          </div>
          {onSignOut && (
            <button
              type="button"
              onClick={() => void onSignOut()}
              className="text-xs font-medium text-slate-500 hover:text-slate-900 cursor-pointer whitespace-nowrap"
            >
              ออกจากระบบ
            </button>
          )}
        </div>

        <div className="p-6 space-y-5">
          <ol className="text-sm text-slate-700 space-y-2 list-decimal list-inside">
            <li>กดปุ่ม <strong>คัดลอกคำสั่ง SQL</strong> ด้านล่าง</li>
            <li>
              เปิดหน้าแดชบอร์ด Supabase ของคุณ ไปที่เมนู <strong>SQL Editor</strong> → กด{' '}
              <strong>New query</strong>
            </li>
            <li>วางคำสั่ง SQL ที่คัดลอกไว้ แล้วกดปุ่ม <strong>Run</strong></li>
            <li>กลับมากดปุ่ม <strong>ตรวจสอบการเชื่อมต่ออีกครั้ง</strong> ด้านล่าง</li>
          </ol>

          <div className="border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-4 py-2.5 bg-slate-100 border-b border-slate-200 flex items-center justify-between">
              <span className="font-mono text-xs text-slate-600">supabase/schema.sql</span>
              <button
                type="button"
                onClick={() => void handleCopy()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors cursor-pointer"
              >
                {copied ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                    คัดลอกแล้ว
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    คัดลอกคำสั่ง SQL
                  </>
                )}
              </button>
            </div>
            <pre className="p-4 text-xs font-mono text-slate-700 bg-slate-50 max-h-72 overflow-y-auto whitespace-pre-wrap">
              {schemaSql}
            </pre>
          </div>

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              disabled={checking}
              onClick={() => void onRetry()}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-emerald-700 rounded-lg hover:bg-emerald-800 disabled:opacity-50 transition-colors cursor-pointer"
            >
              <RefreshCw className={`w-4 h-4 ${checking ? 'animate-spin' : ''}`} />
              {checking ? 'กำลังตรวจสอบ...' : 'ตรวจสอบการเชื่อมต่ออีกครั้ง'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
