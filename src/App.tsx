/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useState } from 'react';
import { User } from '@supabase/supabase-js';
import { Boxes, CheckCircle2, QrCode, RefreshCw } from 'lucide-react';
import { isSupabaseConfigured, supabase } from './lib/supabase';
import {
  bootstrapUserWorkspace,
  checkSupabaseSchemaReady,
  SchemaNotInitializedError,
  WorkspaceResolution,
} from './lib/inventoryService';
import { ErrorBoundary } from './components/ErrorBoundary';
import { InventoryWorkspace } from './components/InventoryWorkspace';
import { SupabaseSetupGuide } from './components/SupabaseSetupGuide';

function AuthScreen({
  onAuthSuccess,
}: {
  onAuthSuccess: () => void;
}) {
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');
    setSubmitting(true);

    try {
      if (mode === 'login') {
        const { error: signInErr } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (signInErr) {
          if (signInErr.message.includes('Email not confirmed')) {
            setError(
              'อีเมลนี้ยังไม่ได้ยืนยันตัวตน กรุณาคลิกลิงก์ยืนยันในกล่องจดหมาย หรือปิดการยืนยันอีเมลใน Supabase Auth Settings'
            );
          } else if (signInErr.message.includes('Invalid login credentials')) {
            setError('อีเมลหรือรหัสผ่านไม่ถูกต้อง');
          } else {
            setError(signInErr.message);
          }
          return;
        }
        onAuthSuccess();
      } else {
        if (password.length < 6) {
          setError('รหัสผ่านต้องมีอย่างน้อย 6 ตัวอักษร');
          return;
        }
        const { data, error: signUpErr } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            data: {
              display_name: displayName.trim() || email.split('@')[0],
            },
          },
        });
        if (signUpErr) {
          setError(signUpErr.message);
          return;
        }
        if (data.session) {
          onAuthSuccess();
        } else {
          setNotice(
            'สมัครสมาชิกสำเร็จ กรุณายืนยันอีเมลจากลิงก์ที่ส่งไปยังกล่องจดหมายของคุณ แล้วกลับมาเข้าสู่ระบบ'
          );
          setMode('login');
        }
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-center px-6 py-12">
      <div className="max-w-4xl w-full mx-auto bg-white border border-slate-200 rounded-2xl grid grid-cols-1 lg:grid-cols-12 overflow-hidden">
        <div className="lg:col-span-7 p-8 sm:p-10 flex flex-col justify-between">
          <div>
            <div className="font-display text-lg font-bold tracking-tight text-slate-900 mb-6">
              StockFlow Retail
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 leading-tight text-balance">
              ระบบจัดการสต็อกและคลังสินค้าแบบ Real-time สำหรับร้านค้าปลีก
            </h1>
            <p className="mt-3 text-sm text-slate-600 leading-relaxed">
              เปลี่ยนจากการจดบันทึกด้วยสมุดหรือตารางคำนวณ มาเป็นระบบคลังสินค้ากลางบน Supabase ที่พนักงานทุกคนเห็นยอดคงเหลือล่าสุดพร้อมกันทันที
            </p>

            <div className="mt-8 space-y-3 text-sm text-slate-700">
              <div className="flex items-start gap-3">
                <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
                <span>ตรวจสอบยอดสินค้าคงเหลือและมูลค่าสต็อกอัปเดตสดทุกเครื่องพร้อมกัน</span>
              </div>
              <div className="flex items-start gap-3">
                <QrCode className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
                <span>สแกน Barcode / QR Code ผ่านกล้องหรือเครื่องยิง USB เพื่อรับเข้า-เบิกจ่ายทันที</span>
              </div>
              <div className="flex items-start gap-3">
                <Boxes className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                <span>แจ้งเตือนสินค้าใกล้หมดล่วงหน้า พร้อมคำนวณแผนสั่งซื้อและประวัติย้อนหลังครบถ้วน</span>
              </div>
            </div>
          </div>

          <div className="mt-8 pt-6 border-t border-slate-200 text-xs text-slate-400">
            ขับเคลื่อนด้วย Supabase PostgreSQL, Row-Level Security และ Realtime Subscriptions
          </div>
        </div>

        <div className="lg:col-span-5 bg-slate-900 text-white p-8 sm:p-10 flex flex-col justify-center">
          <div className="flex items-center gap-1 p-1 bg-slate-800 rounded-lg mb-6">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError('');
              }}
              className={`flex-1 py-2 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                mode === 'login' ? 'bg-white text-slate-900' : 'text-slate-300 hover:text-white'
              }`}
            >
              เข้าสู่ระบบ
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('signup');
                setError('');
              }}
              className={`flex-1 py-2 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                mode === 'signup' ? 'bg-white text-slate-900' : 'text-slate-300 hover:text-white'
              }`}
            >
              สมัครบัญชีพนักงาน
            </button>
          </div>

          <h2 className="font-display text-xl font-semibold mb-1">
            {mode === 'login' ? 'เข้าสู่ระบบพนักงาน' : 'สร้างบัญชีผู้ใช้ใหม่'}
          </h2>
          <p className="text-xs text-slate-300 leading-relaxed mb-5">
            {mode === 'login'
              ? 'กรอกอีเมลและรหัสผ่านเพื่อเข้าถึงคลังสินค้าของร้าน'
              : 'สมัครบัญชีเพื่อเริ่มต้นสร้างคลังสินค้าหรือเข้าร่วมคลังที่ได้รับเชิญ'}
          </p>

          {error && (
            <div className="mb-4 p-3 bg-red-950/70 border border-red-700 rounded-lg text-xs text-red-200">
              {error}
            </div>
          )}

          {notice && (
            <div className="mb-4 p-3 bg-emerald-950/70 border border-emerald-700 rounded-lg text-xs text-emerald-200">
              {notice}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-3.5">
            {mode === 'signup' && (
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  ชื่อพนักงาน
                </label>
                <input
                  type="text"
                  required
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="เช่น สมชาย ใจดี"
                  className="w-full px-3 py-2 text-sm text-slate-900 bg-white rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">
                อีเมล
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="staff@yourstore.com"
                className="w-full px-3 py-2 text-sm text-slate-900 bg-white rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">
                รหัสผ่าน
              </label>
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="อย่างน้อย 6 ตัวอักษร"
                className="w-full px-3 py-2 text-sm text-slate-900 bg-white rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-2.5 text-sm font-medium text-slate-900 bg-white rounded-lg hover:bg-slate-100 disabled:opacity-60 transition-colors cursor-pointer mt-2"
            >
              {submitting
                ? 'กำลังดำเนินการ...'
                : mode === 'login'
                  ? 'เข้าสู่ระบบ'
                  : 'สมัครสมาชิก'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}

function AppContent() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [workspace, setWorkspace] = useState<WorkspaceResolution | null>(null);
  const [schemaMissing, setSchemaMissing] = useState(false);
  const [loadingWorkspace, setLoadingWorkspace] = useState(false);
  const [selectedStoreId, setSelectedStoreId] = useState<string | undefined>(undefined);
  const [workspaceError, setWorkspaceError] = useState('');

  const loadWorkspace = useCallback(
    async (currentUser: User, preferredStoreId?: string) => {
      setLoadingWorkspace(true);
      setWorkspaceError('');
      try {
        const schemaOk = await checkSupabaseSchemaReady();
        if (!schemaOk) {
          setSchemaMissing(true);
          setWorkspace(null);
          return;
        }
        setSchemaMissing(false);
        const resolved = await bootstrapUserWorkspace(currentUser, preferredStoreId);
        setWorkspace(resolved);
      } catch (err) {
        if (err instanceof SchemaNotInitializedError) {
          setSchemaMissing(true);
          setWorkspace(null);
        } else {
          setWorkspaceError(
            err instanceof Error ? err.message : 'ไม่สามารถโหลดข้อมูลคลังสินค้าได้'
          );
        }
      } finally {
        setLoadingWorkspace(false);
      }
    },
    []
  );

  useEffect(() => {
    let active = true;

    supabase.auth.getSession().then(({ data }) => {
      if (!active) return;
      const currentUser = data.session?.user ?? null;
      setUser(currentUser);
      setAuthReady(true);
      if (currentUser) {
        void loadWorkspace(currentUser);
      }
    });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      const currentUser = session?.user ?? null;
      setUser(currentUser);
      setAuthReady(true);
      if (currentUser) {
        void loadWorkspace(currentUser, selectedStoreId);
      } else {
        setWorkspace(null);
        setSchemaMissing(false);
      }
    });

    return () => {
      active = false;
      listener.subscription.unsubscribe();
    };
  }, [loadWorkspace, selectedStoreId]);

  const handleSignOut = async () => {
    await supabase.auth.signOut();
    setWorkspace(null);
    setSchemaMissing(false);
    setSelectedStoreId(undefined);
  };

  if (!isSupabaseConfigured) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white border border-slate-200 rounded-xl p-6 text-sm text-slate-700">
          ยังไม่ได้ตั้งค่า <code className="font-mono">VITE_SUPABASE_URL</code> และ{' '}
          <code className="font-mono">VITE_SUPABASE_PUBLISHABLE_KEY</code> ในไฟล์สภาพแวดล้อม
        </div>
      </div>
    );
  }

  if (!authReady || (user && loadingWorkspace && !workspace && !schemaMissing)) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="flex items-center gap-3 text-sm text-slate-600">
          <RefreshCw className="w-4 h-4 animate-spin text-slate-900" />
          <span>กำลังเชื่อมต่อฐานข้อมูล Supabase แบบ Real-time...</span>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <AuthScreen
        onAuthSuccess={() => {
          // Handled via onAuthStateChange
        }}
      />
    );
  }

  if (schemaMissing) {
    return (
      <SupabaseSetupGuide
        checking={loadingWorkspace}
        onRetry={() => loadWorkspace(user, selectedStoreId)}
        onSignOut={handleSignOut}
      />
    );
  }

  if (!workspace) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <h2 className="text-base font-semibold text-slate-900">
            ไม่สามารถโหลดข้อมูลคลังสินค้าได้
          </h2>
          <p className="text-xs text-red-700">{workspaceError || 'กรุณาลองใหม่อีกครั้ง'}</p>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => void loadWorkspace(user, selectedStoreId)}
              className="px-4 py-2 text-xs font-medium text-white bg-slate-900 rounded-lg cursor-pointer"
            >
              ลองอีกครั้ง
            </button>
            <button
              type="button"
              onClick={() => void handleSignOut()}
              className="px-4 py-2 text-xs font-medium text-slate-700 bg-slate-100 rounded-lg cursor-pointer"
            >
              ออกจากระบบ
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <InventoryWorkspace
      workspace={workspace}
      onSwitchStore={async (storeId: string) => {
        setSelectedStoreId(storeId);
        await loadWorkspace(user, storeId);
      }}
      onRefreshWorkspace={async () => {
        await loadWorkspace(user, selectedStoreId);
      }}
      onSignOut={handleSignOut}
    />
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AppContent />
    </ErrorBoundary>
  );
}
