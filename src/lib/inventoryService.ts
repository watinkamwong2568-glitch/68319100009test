import { User } from '@supabase/supabase-js';
import { supabase } from './supabase';
import {
  FIELD_LIMITS,
  MemberRole,
  MovementType,
  Product,
  SAMPLE_RETAIL_PRODUCTS,
  StockMovement,
  Store,
  StoreInvite,
  StoreMember,
} from '../types/inventory';

export class SchemaNotInitializedError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'SchemaNotInitializedError';
  }
}

export function isMissingSchemaError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const e = err as { code?: string; message?: string };
  return (
    e.code === 'PGRST205' ||
    e.code === 'PGRST202' ||
    e.code === '42P01' ||
    e.code === '42883' ||
    (typeof e.message === 'string' &&
      (e.message.includes('schema cache') ||
        e.message.includes('Could not find the table') ||
        e.message.includes('Could not find the function') ||
        e.message.includes('does not exist')))
  );
}

function clampStr(value: string, maxLen: number): string {
  return value.trim().slice(0, maxLen);
}

function clampNum(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(Math.max(value, min), max);
}

export interface WorkspaceResolution {
  store: Store;
  membership: StoreMember;
  availableStores: { store: Store; role: MemberRole }[];
}

interface ProductRow {
  id: string;
  store_id: string;
  sku: string;
  barcode: string;
  name: string;
  category: string;
  unit: string;
  quantity: number;
  min_stock: number;
  cost_price: number | string;
  sell_price: number | string;
  location: string;
  supplier: string;
  updated_by: string | null;
  updated_by_name: string;
  created_at: string;
  updated_at: string;
}

interface MovementRow {
  id: string;
  store_id: string;
  product_id: string;
  product_name: string;
  barcode: string;
  unit: string;
  type: MovementType;
  quantity_change: number;
  previous_qty: number;
  new_qty: number;
  reason: string;
  note: string;
  performed_by: string | null;
  performed_by_name: string;
  created_at: string;
}

interface MemberRow {
  id: string;
  store_id: string;
  user_id: string;
  email: string;
  display_name: string;
  role: MemberRole;
  created_at: string;
  updated_at: string;
}

interface InviteRow {
  id: string;
  store_id: string;
  email: string;
  role: MemberRole;
  status: 'pending' | 'accepted';
  invited_by: string;
  created_at: string;
}

export function mapProductRow(r: ProductRow): Product {
  return {
    id: r.id,
    storeId: r.store_id,
    sku: r.sku,
    barcode: r.barcode,
    name: r.name,
    category: r.category,
    unit: r.unit,
    quantity: Number(r.quantity),
    minStock: Number(r.min_stock),
    costPrice: Number(r.cost_price),
    sellPrice: Number(r.sell_price),
    location: r.location || '',
    supplier: r.supplier || '',
    updatedByUid: r.updated_by || '',
    updatedByName: r.updated_by_name || '',
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

export function mapMovementRow(r: MovementRow): StockMovement {
  return {
    id: r.id,
    storeId: r.store_id,
    productId: r.product_id,
    productName: r.product_name,
    barcode: r.barcode || '',
    unit: r.unit,
    type: r.type,
    quantityChange: Number(r.quantity_change),
    previousQty: Number(r.previous_qty),
    newQty: Number(r.new_qty),
    reason: r.reason,
    note: r.note || '',
    performedByUid: r.performed_by || '',
    performedByName: r.performed_by_name,
    createdAt: r.created_at,
  };
}

export function mapMemberRow(r: MemberRow): StoreMember {
  return {
    id: r.id,
    uid: r.user_id,
    storeId: r.store_id,
    email: r.email,
    displayName: r.display_name,
    role: r.role,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

export function mapInviteRow(r: InviteRow): StoreInvite {
  return {
    id: r.id,
    storeId: r.store_id,
    email: r.email,
    role: r.role,
    status: r.status,
    invitedBy: r.invited_by,
    createdAt: r.created_at,
  };
}

export async function checkSupabaseSchemaReady(): Promise<boolean> {
  const { error } = await supabase.from('products').select('id').limit(1);
  if (error && isMissingSchemaError(error)) {
    return false;
  }
  return true;
}

export async function bootstrapUserWorkspace(
  user: User,
  preferredStoreId?: string
): Promise<WorkspaceResolution> {
  const metaName =
    (user.user_metadata?.display_name as string | undefined) ||
    (user.user_metadata?.full_name as string | undefined) ||
    user.email?.split('@')[0] ||
    'พนักงาน';

  const { data, error } = await supabase.rpc('bootstrap_user_workspace', {
    p_display_name: clampStr(metaName, FIELD_LIMITS.displayNameMax),
  });

  if (error) {
    if (isMissingSchemaError(error)) {
      throw new SchemaNotInitializedError('ยังไม่ได้ติดตั้งตารางฐานข้อมูลใน Supabase');
    }
    throw new Error(error.message || 'ไม่สามารถเชื่อมต่อคลังสินค้าได้');
  }

  const entries = (Array.isArray(data) ? data : []) as {
    store: {
      id: string;
      name: string;
      owner_id: string;
      created_at: string;
      updated_at: string;
    };
    membership: MemberRow;
  }[];

  if (entries.length === 0) {
    throw new Error('ไม่พบข้อมูลคลังสินค้าสำหรับผู้ใช้งานนี้');
  }

  const mapped = entries.map((entry) => ({
    store: {
      id: entry.store.id,
      name: entry.store.name,
      ownerId: entry.store.owner_id,
      createdAt: entry.store.created_at,
      updatedAt: entry.store.updated_at,
    },
    membership: mapMemberRow(entry.membership),
  }));

  const selected =
    (preferredStoreId && mapped.find((m) => m.store.id === preferredStoreId)) || mapped[0];

  return {
    store: selected.store,
    membership: selected.membership,
    availableStores: mapped.map((m) => ({
      store: m.store,
      role: m.membership.role,
    })),
  };
}

export async function fetchStoreInventory(storeId: string): Promise<{
  products: Product[];
  movements: StockMovement[];
  members: StoreMember[];
  invites: StoreInvite[];
}> {
  const [prodRes, movRes, memRes, invRes] = await Promise.all([
    supabase
      .from('products')
      .select('*')
      .eq('store_id', storeId)
      .order('updated_at', { ascending: false })
      .limit(200),
    supabase
      .from('stock_movements')
      .select('*')
      .eq('store_id', storeId)
      .order('created_at', { ascending: false })
      .limit(100),
    supabase
      .from('store_members')
      .select('*')
      .eq('store_id', storeId)
      .order('created_at', { ascending: true })
      .limit(50),
    supabase
      .from('store_invites')
      .select('*')
      .eq('store_id', storeId)
      .order('created_at', { ascending: false })
      .limit(50),
  ]);

  if (prodRes.error) throw new Error(prodRes.error.message);
  if (movRes.error) throw new Error(movRes.error.message);
  if (memRes.error) throw new Error(memRes.error.message);

  return {
    products: ((prodRes.data || []) as ProductRow[]).map(mapProductRow),
    movements: ((movRes.data || []) as MovementRow[]).map(mapMovementRow),
    members: ((memRes.data || []) as MemberRow[]).map(mapMemberRow),
    invites: invRes.error ? [] : ((invRes.data || []) as InviteRow[]).map(mapInviteRow),
  };
}

export async function updateStoreName(storeId: string, name: string): Promise<void> {
  const cleanName = clampStr(name, FIELD_LIMITS.storeNameMax);
  if (!cleanName) throw new Error('กรุณาระบุชื่อร้านค้า');
  const { error } = await supabase
    .from('stores')
    .update({ name: cleanName, updated_at: new Date().toISOString() })
    .eq('id', storeId);
  if (error) throw new Error(error.message);
}

export interface ProductInput {
  sku: string;
  barcode: string;
  name: string;
  category: string;
  unit: string;
  quantity: number;
  minStock: number;
  costPrice: number;
  sellPrice: number;
  location: string;
  supplier: string;
}

export async function createProduct(
  storeId: string,
  input: ProductInput,
  actor: { uid: string; displayName: string }
): Promise<string> {
  const quantity = clampNum(Math.floor(input.quantity), 0, FIELD_LIMITS.qtyMax);
  const actorName = clampStr(actor.displayName, FIELD_LIMITS.displayNameMax);
  const cleanName = clampStr(input.name, FIELD_LIMITS.productNameMax);
  const cleanBarcode = clampStr(input.barcode, FIELD_LIMITS.barcodeMax);
  const cleanUnit = clampStr(input.unit || 'ชิ้น', FIELD_LIMITS.unitMax);

  const { data, error } = await supabase
    .from('products')
    .insert({
      store_id: storeId,
      sku: clampStr(input.sku || `SKU-${Date.now().toString().slice(-5)}`, FIELD_LIMITS.skuMax),
      barcode: cleanBarcode,
      name: cleanName,
      category: clampStr(input.category || 'อื่นๆ', FIELD_LIMITS.categoryMax),
      unit: cleanUnit,
      quantity,
      min_stock: clampNum(Math.floor(input.minStock), 0, FIELD_LIMITS.qtyMax),
      cost_price: clampNum(Number(input.costPrice), 0, FIELD_LIMITS.priceMax),
      sell_price: clampNum(Number(input.sellPrice), 0, FIELD_LIMITS.priceMax),
      location: clampStr(input.location || '', FIELD_LIMITS.locationMax),
      supplier: clampStr(input.supplier || '', FIELD_LIMITS.supplierMax),
      updated_by: actor.uid,
      updated_by_name: actorName,
    })
    .select('id')
    .single();

  if (error || !data) {
    throw new Error(error?.message || 'ไม่สามารถเพิ่มสินค้าได้');
  }

  if (quantity > 0) {
    const { error: movErr } = await supabase.from('stock_movements').insert({
      store_id: storeId,
      product_id: data.id,
      product_name: cleanName,
      barcode: cleanBarcode,
      unit: cleanUnit,
      type: 'in',
      quantity_change: quantity,
      previous_qty: 0,
      new_qty: quantity,
      reason: 'เพิ่มสินค้าใหม่เข้าคลัง',
      note: 'บันทึกยอดตั้งต้นอัตโนมัติ',
      performed_by: actor.uid,
      performed_by_name: actorName,
    });
    if (movErr) throw new Error(movErr.message);
  }

  return data.id;
}

export async function updateProductDetails(
  storeId: string,
  product: Product,
  input: ProductInput,
  actor: { uid: string; displayName: string }
): Promise<void> {
  const newQty = clampNum(Math.floor(input.quantity), 0, FIELD_LIMITS.qtyMax);
  const actorName = clampStr(actor.displayName, FIELD_LIMITS.displayNameMax);
  const cleanName = clampStr(input.name, FIELD_LIMITS.productNameMax);
  const cleanBarcode = clampStr(input.barcode, FIELD_LIMITS.barcodeMax);
  const cleanUnit = clampStr(input.unit || 'ชิ้น', FIELD_LIMITS.unitMax);

  const { error } = await supabase
    .from('products')
    .update({
      sku: clampStr(input.sku, FIELD_LIMITS.skuMax),
      barcode: cleanBarcode,
      name: cleanName,
      category: clampStr(input.category, FIELD_LIMITS.categoryMax),
      unit: cleanUnit,
      quantity: newQty,
      min_stock: clampNum(Math.floor(input.minStock), 0, FIELD_LIMITS.qtyMax),
      cost_price: clampNum(Number(input.costPrice), 0, FIELD_LIMITS.priceMax),
      sell_price: clampNum(Number(input.sellPrice), 0, FIELD_LIMITS.priceMax),
      location: clampStr(input.location || '', FIELD_LIMITS.locationMax),
      supplier: clampStr(input.supplier || '', FIELD_LIMITS.supplierMax),
      updated_by: actor.uid,
      updated_by_name: actorName,
      updated_at: new Date().toISOString(),
    })
    .eq('id', product.id)
    .eq('store_id', storeId);

  if (error) throw new Error(error.message);

  if (newQty !== product.quantity) {
    const { error: movErr } = await supabase.from('stock_movements').insert({
      store_id: storeId,
      product_id: product.id,
      product_name: cleanName,
      barcode: cleanBarcode,
      unit: cleanUnit,
      type: 'adjust',
      quantity_change: Math.abs(newQty - product.quantity),
      previous_qty: product.quantity,
      new_qty: newQty,
      reason: 'ปรับยอดจากการแก้ไขข้อมูลสินค้า',
      note: `แก้ไขยอดคงเหลือจาก ${product.quantity} เป็น ${newQty}`,
      performed_by: actor.uid,
      performed_by_name: actorName,
    });
    if (movErr) throw new Error(movErr.message);
  }
}

export async function deleteProduct(storeId: string, productId: string): Promise<void> {
  const { error } = await supabase
    .from('products')
    .delete()
    .eq('id', productId)
    .eq('store_id', storeId);
  if (error) throw new Error(error.message);
}

export async function recordStockMovement(params: {
  storeId: string;
  productId: string;
  type: MovementType;
  quantityAmount: number;
  reason: string;
  note: string;
  actor: { uid: string; displayName: string };
}): Promise<{ previousQty: number; newQty: number }> {
  const { storeId, productId, type, quantityAmount, reason, note, actor } = params;
  const amount = Math.floor(quantityAmount);

  const { data, error } = await supabase.rpc('record_stock_movement', {
    p_store_id: storeId,
    p_product_id: productId,
    p_type: type,
    p_amount: amount,
    p_reason: clampStr(reason || 'บันทึกเคลื่อนไหวสต็อก', FIELD_LIMITS.reasonMax),
    p_note: clampStr(note || '', FIELD_LIMITS.noteMax),
    p_actor_name: clampStr(actor.displayName, FIELD_LIMITS.displayNameMax),
  });

  if (error) {
    throw new Error(error.message || 'ไม่สามารถบันทึกรายการได้');
  }

  const res = data as { previous_qty: number; new_qty: number };
  return {
    previousQty: Number(res.previous_qty),
    newQty: Number(res.new_qty),
  };
}

export async function seedSampleProducts(
  storeId: string,
  actor: { uid: string; displayName: string }
): Promise<void> {
  const actorName = clampStr(actor.displayName, FIELD_LIMITS.displayNameMax);

  const rowsToInsert = SAMPLE_RETAIL_PRODUCTS.map((item) => ({
    store_id: storeId,
    sku: item.sku,
    barcode: item.barcode,
    name: item.name,
    category: item.category,
    unit: item.unit,
    quantity: item.quantity,
    min_stock: item.minStock,
    cost_price: item.costPrice,
    sell_price: item.sellPrice,
    location: item.location,
    supplier: item.supplier,
    updated_by: actor.uid,
    updated_by_name: actorName,
  }));

  const { data: inserted, error } = await supabase
    .from('products')
    .insert(rowsToInsert)
    .select('id, name, barcode, unit, quantity');

  if (error || !inserted) {
    throw new Error(error?.message || 'ไม่สามารถนำเข้าสินค้าตัวอย่างได้');
  }

  const movementRows = inserted
    .filter((p) => Number(p.quantity) > 0)
    .map((p) => ({
      store_id: storeId,
      product_id: p.id,
      product_name: p.name,
      barcode: p.barcode,
      unit: p.unit,
      type: 'in',
      quantity_change: Number(p.quantity),
      previous_qty: 0,
      new_qty: Number(p.quantity),
      reason: 'นำเข้าข้อมูลสินค้าเริ่มต้น',
      note: 'ชุดข้อมูลตัวอย่างร้านค้าปลีก',
      performed_by: actor.uid,
      performed_by_name: actorName,
    }));

  if (movementRows.length > 0) {
    const { error: movErr } = await supabase.from('stock_movements').insert(movementRows);
    if (movErr) throw new Error(movErr.message);
  }
}

export async function inviteStaffByEmail(
  storeId: string,
  email: string,
  role: MemberRole,
  invitedByUid: string
): Promise<void> {
  const cleanEmail = clampStr(email.toLowerCase(), FIELD_LIMITS.emailMax);
  if (!cleanEmail.includes('@')) {
    throw new Error('กรุณาระบุอีเมลที่ถูกต้อง');
  }

  const { error } = await supabase.from('store_invites').insert({
    store_id: storeId,
    email: cleanEmail,
    role,
    status: 'pending',
    invited_by: invitedByUid,
  });

  if (error) throw new Error(error.message);
}

export async function revokeInvite(storeId: string, inviteId: string): Promise<void> {
  const { error } = await supabase
    .from('store_invites')
    .delete()
    .eq('id', inviteId)
    .eq('store_id', storeId);
  if (error) throw new Error(error.message);
}

export async function updateMemberRole(
  storeId: string,
  member: StoreMember,
  role: MemberRole
): Promise<void> {
  const { error } = await supabase
    .from('store_members')
    .update({ role, updated_at: new Date().toISOString() })
    .eq('store_id', storeId)
    .eq('user_id', member.uid);
  if (error) throw new Error(error.message);
}

export async function removeMember(storeId: string, memberUid: string): Promise<void> {
  const { error } = await supabase
    .from('store_members')
    .delete()
    .eq('store_id', storeId)
    .eq('user_id', memberUid);
  if (error) throw new Error(error.message);
}
