import { useState } from 'react';
import {
  CheckCircle2,
  Database,
  Shield,
  Trash2,
  UserPlus,
  Users,
} from 'lucide-react';
import {
  MemberRole,
  Store,
  StoreInvite,
  StoreMember,
} from '../types/inventory';

interface TeamSettingsViewProps {
  store: Store;
  currentMember: StoreMember;
  members: StoreMember[];
  invites: StoreInvite[];
  availableStores: { store: Store; role: MemberRole }[];
  productCount: number;
  onUpdateStoreName: (name: string) => Promise<void>;
  onSwitchStore: (storeId: string) => Promise<void>;
  onInviteStaff: (email: string, role: MemberRole) => Promise<void>;
  onRevokeInvite: (inviteId: string) => Promise<void>;
  onUpdateMemberRole: (member: StoreMember, role: MemberRole) => Promise<void>;
  onRemoveMember: (memberUid: string) => Promise<void>;
  onSeedSampleProducts: () => Promise<void>;
}

export function TeamSettingsView({
  store,
  currentMember,
  members,
  invites,
  availableStores,
  productCount,
  onUpdateStoreName,
  onSwitchStore,
  onInviteStaff,
  onRevokeInvite,
  onUpdateMemberRole,
  onRemoveMember,
  onSeedSampleProducts,
}: TeamSettingsViewProps) {
  const isAdmin = currentMember.role === 'admin';
  const [storeName, setStoreName] = useState(store.name);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<MemberRole>('staff');
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const handleRenameStore = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!storeName.trim()) return;
    setBusy(true);
    setFeedback(null);
    try {
      await onUpdateStoreName(storeName.trim());
      setFeedback({ type: 'ok', text: 'อัปเดตชื่อร้านค้าเรียบร้อยแล้ว' });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'ไม่สามารถเปลี่ยนชื่อร้านค้าได้',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleSendInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inviteEmail.trim()) return;
    setBusy(true);
    setFeedback(null);
    try {
      await onInviteStaff(inviteEmail.trim(), inviteRole);
      setInviteEmail('');
      setFeedback({
        type: 'ok',
        text: 'ส่งคำเชิญพนักงานเรียบร้อย พนักงานสามารถสมัครหรือเข้าสู่ระบบด้วยอีเมลนี้เพื่อเชื่อมต่อคลังทันที',
      });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'ไม่สามารถเชิญพนักงานได้',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleSeed = async () => {
    setBusy(true);
    setFeedback(null);
    try {
      await onSeedSampleProducts();
      setFeedback({
        type: 'ok',
        text: 'เพิ่มข้อมูลสินค้าตัวอย่าง 8 รายการเรียบร้อยแล้ว',
      });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'ไม่สามารถนำเข้าสินค้าตัวอย่างได้',
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6 max-w-5xl">
      {feedback && (
        <div
          className={`p-3.5 rounded-xl border text-xs flex items-center gap-2 ${
            feedback.type === 'ok'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-red-50 border-red-200 text-red-700'
          }`}
        >
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{feedback.text}</span>
        </div>
      )}

      {/* Store Settings & Sample Data */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-slate-200 rounded-xl p-6">
          <h2 className="text-base font-semibold text-slate-900 mb-1">
            ข้อมูลคลังสินค้าและสาขา
          </h2>
          <p className="text-xs text-slate-500 mb-4">
            สิทธิ์ปัจจุบันของคุณ: {isAdmin ? 'ผู้ดูแลระบบ (Admin)' : 'พนักงานคลัง (Staff)'}
          </p>

          <form onSubmit={handleRenameStore} className="space-y-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                ชื่อร้านค้า / คลังสินค้า
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  disabled={!isAdmin}
                  value={storeName}
                  onChange={(e) => setStoreName(e.target.value)}
                  className="flex-1 px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg disabled:bg-slate-50 disabled:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
                {isAdmin && (
                  <button
                    type="submit"
                    disabled={busy}
                    className="px-4 py-2 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    บันทึกชื่อ
                  </button>
                )}
              </div>
            </div>
          </form>

          {availableStores.length > 1 && (
            <div className="mt-5 pt-4 border-t border-slate-200">
              <label className="block text-xs font-medium text-slate-700 mb-2">
                สลับคลังสินค้าที่คุณเป็นสมาชิก
              </label>
              <div className="space-y-2">
                {availableStores.map((item) => (
                  <button
                    key={item.store.id}
                    type="button"
                    onClick={() => void onSwitchStore(item.store.id)}
                    className={`w-full flex items-center justify-between px-3.5 py-2.5 text-left text-xs rounded-lg border transition-colors cursor-pointer ${
                      item.store.id === store.id
                        ? 'border-blue-600 bg-blue-50/50 text-slate-900 font-medium'
                        : 'border-slate-200 hover:bg-slate-50 text-slate-700'
                    }`}
                  >
                    <span>{item.store.name}</span>
                    <span className="font-mono text-slate-500">
                      {item.role === 'admin' ? 'Admin' : 'Staff'}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2 text-slate-900 mb-1">
              <Database className="w-4 h-4 text-blue-600" />
              <h2 className="text-base font-semibold">ชุดข้อมูลเริ่มต้นสำหรับทดสอบระบบ</h2>
            </div>
            <p className="text-xs text-slate-500 leading-relaxed mb-4">
              หากคลังสินค้ายังว่างอยู่ สามารถกดปุ่มด้านล่างเพื่อเพิ่มสินค้าตัวอย่างร้านค้าปลีก 8 รายการ (น้ำดื่ม, ขนม, เครื่องปรุง, ของใช้ในบ้าน) พร้อมรหัส EAN-13 และประวัติยอดตั้งต้นเพื่อทดลองใช้งานได้ทันที
            </p>
          </div>

          <div className="pt-4 border-t border-slate-200 flex items-center justify-between">
            <span className="text-xs text-slate-600 font-mono tabular-nums">
              สินค้าปัจจุบันในคลัง: {productCount} รายการ
            </span>
            <button
              type="button"
              disabled={busy || productCount > 0}
              onClick={() => void handleSeed()}
              className="px-4 py-2 text-xs font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 disabled:opacity-40 transition-colors cursor-pointer whitespace-nowrap"
            >
              {productCount > 0 ? 'มีสินค้าในคลังแล้ว' : 'เพิ่มสินค้าตัวอย่าง (8 รายการ)'}
            </button>
          </div>
        </div>
      </div>

      {/* Staff Members & Invitations */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="p-6 border-b border-slate-200 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <Users className="w-5 h-5 text-slate-700" />
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                พนักงานที่มีสิทธิ์เข้าถึงคลังสินค้า ({members.length} คน)
              </h2>
              <p className="text-xs text-slate-500">
                พนักงานทุกคนในคลังเดียวกันจะเห็นข้อมูลจำนวนสินค้าคงเหลือแบบ Real-time พร้อมกัน
              </p>
            </div>
          </div>

          {isAdmin && (
            <form onSubmit={handleSendInvite} className="flex flex-wrap items-center gap-2">
              <input
                type="email"
                required
                value={inviteEmail}
                onChange={(e) => setInviteEmail(e.target.value)}
                placeholder="อีเมลของพนักงาน"
                className="px-3 py-1.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600 w-56"
              />
              <select
                value={inviteRole}
                onChange={(e) => setInviteRole(e.target.value as MemberRole)}
                className="px-2.5 py-1.5 text-sm bg-white border border-slate-300 rounded-lg"
              >
                <option value="staff">พนักงาน (Staff)</option>
                <option value="admin">ผู้ดูแล (Admin)</option>
              </select>
              <button
                type="submit"
                disabled={busy}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap"
              >
                <UserPlus className="w-3.5 h-3.5" />
                เชิญพนักงาน
              </button>
            </form>
          )}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                <th className="py-3 px-6">ชื่อพนักงาน</th>
                <th className="py-3 px-4">อีเมล</th>
                <th className="py-3 px-4">บทบาท</th>
                {isAdmin && <th className="py-3 px-6 text-right">จัดการ</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {members.map((m) => (
                <tr key={m.uid} className="hover:bg-slate-50/60">
                  <td className="py-3 px-6 font-medium text-slate-900">
                    {m.displayName}
                    {m.uid === currentMember.uid && (
                      <span className="ml-2 text-xs text-slate-400">(คุณ)</span>
                    )}
                  </td>
                  <td className="py-3 px-4 font-mono text-xs text-slate-600">{m.email}</td>
                  <td className="py-3 px-4">
                    <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-700">
                      <Shield className="w-3.5 h-3.5 text-blue-600" />
                      {m.role === 'admin' ? 'ผู้ดูแล (Admin)' : 'พนักงาน (Staff)'}
                    </span>
                  </td>
                  {isAdmin && (
                    <td className="py-3 px-6 text-right">
                      {m.uid !== currentMember.uid ? (
                        <div className="inline-flex items-center gap-2">
                          <select
                            value={m.role}
                            onChange={(e) =>
                              void onUpdateMemberRole(m, e.target.value as MemberRole)
                            }
                            className="px-2 py-1 text-xs bg-white border border-slate-300 rounded-md"
                          >
                            <option value="staff">Staff</option>
                            <option value="admin">Admin</option>
                          </select>
                          <button
                            type="button"
                            onClick={() => void onRemoveMember(m.uid)}
                            className="p-1.5 text-slate-400 hover:text-red-700 rounded-md transition-colors cursor-pointer"
                            title="ลบออกจากคลัง"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      ) : (
                        <span className="text-xs text-slate-400">-</span>
                      )}
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Pending Invites */}
        {isAdmin && invites.filter((i) => i.status === 'pending').length > 0 && (
          <div className="p-6 border-t border-slate-200 bg-slate-50/60">
            <h3 className="text-xs font-semibold text-slate-700 mb-3">
              คำเชิญที่รอพนักงานตอบรับ
            </h3>
            <div className="space-y-2">
              {invites
                .filter((i) => i.status === 'pending')
                .map((inv) => (
                  <div
                    key={inv.id}
                    className="flex items-center justify-between px-4 py-2.5 bg-white border border-slate-200 rounded-lg text-xs"
                  >
                    <div>
                      <span className="font-mono text-slate-800">{inv.email}</span>
                      <span className="mx-2 text-slate-300">·</span>
                      <span className="text-slate-600">
                        สิทธิ์ {inv.role === 'admin' ? 'Admin' : 'Staff'}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => void onRevokeInvite(inv.id)}
                      className="text-red-600 hover:text-red-700 font-medium cursor-pointer"
                    >
                      ยกเลิกคำเชิญ
                    </button>
                  </div>
                ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
