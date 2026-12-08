export type MemberRole = 'admin' | 'staff';
export type MovementType = 'in' | 'out' | 'adjust';
export type StockStatus = 'normal' | 'low' | 'out';

export const FIELD_LIMITS = {
  idMax: 128,
  skuMax: 64,
  barcodeMax: 64,
  productNameMax: 150,
  categoryMax: 60,
  unitMax: 30,
  locationMax: 80,
  supplierMax: 100,
  reasonMax: 80,
  noteMax: 300,
  displayNameMax: 100,
  emailMax: 160,
  storeNameMax: 120,
  qtyMax: 1_000_000,
  priceMax: 10_000_000,
} as const;

export const PRODUCT_CATEGORIES = [
  'เครื่องดื่ม',
  'ขนมและของว่าง',
  'เครื่องปรุงและอาหารแห้ง',
  'ของใช้ในบ้าน',
  'ผลิตภัณฑ์ดูแลตัวเอง',
  'เครื่องเขียนและสำนักงาน',
  'อื่นๆ',
] as const;

export const PRODUCT_UNITS = [
  'ชิ้น',
  'ขวด',
  'กระป๋อง',
  'ซอง',
  'กล่อง',
  'แพ็ค',
  'ถุง',
  'กิโลกรัม',
] as const;

export const MOVEMENT_REASONS: Record<MovementType, string[]> = {
  in: ['รับสินค้าเข้าจากซัพพลายเออร์', 'รับคืนจากลูกค้า', 'ตรวจนับเพิ่มสต็อก', 'โอนย้ายเข้าสาขา'],
  out: ['ขายหน้าร้าน (POS)', 'เบิกใช้งานภายในร้าน', 'สินค้าชำรุด / หมดอายุ', 'โอนย้ายออกสาขา'],
  adjust: ['ปรับยอดตรวจนับสต็อกประจำวัน', 'แก้ไขข้อผิดพลาดการบันทึก'],
};

export interface Store {
  id: string;
  name: string;
  ownerId: string;
  createdAt: string;
  updatedAt: string;
}

export interface StoreMember {
  id: string;
  uid: string;
  storeId: string;
  email: string;
  displayName: string;
  role: MemberRole;
  createdAt: string;
  updatedAt: string;
}

export interface StoreInvite {
  id: string;
  storeId: string;
  email: string;
  role: MemberRole;
  status: 'pending' | 'accepted';
  invitedBy: string;
  createdAt: string;
}

export interface Product {
  id: string;
  storeId: string;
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
  updatedByUid: string;
  updatedByName: string;
  createdAt: string;
  updatedAt: string;
}

export interface StockMovement {
  id: string;
  storeId: string;
  productId: string;
  productName: string;
  barcode: string;
  unit: string;
  type: MovementType;
  quantityChange: number;
  previousQty: number;
  newQty: number;
  reason: string;
  note: string;
  performedByUid: string;
  performedByName: string;
  createdAt: string;
}

export function getStockStatus(quantity: number, minStock: number): StockStatus {
  if (quantity <= 0) return 'out';
  if (quantity <= minStock) return 'low';
  return 'normal';
}

export function getRecommendedReorderQty(quantity: number, minStock: number): number {
  const target = Math.max(minStock * 2, minStock + 10);
  return Math.max(target - quantity, 0);
}

export interface SampleSeedProduct {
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

export const SAMPLE_RETAIL_PRODUCTS: SampleSeedProduct[] = [
  {
    sku: 'BEV-001',
    barcode: '8850999320101',
    name: 'น้ำดื่มบริสุทธิ์ 600 มล. (แพ็ค 12 ขวด)',
    category: 'เครื่องดื่ม',
    unit: 'แพ็ค',
    quantity: 42,
    minStock: 15,
    costPrice: 48,
    sellPrice: 65,
    location: 'โซน A-01',
    supplier: 'บจก. สยามเบฟเวอเรจ',
  },
  {
    sku: 'BEV-002',
    barcode: '8851959131015',
    name: 'ชาเขียวรสต้นตำรับ 500 มล.',
    category: 'เครื่องดื่ม',
    unit: 'ขวด',
    quantity: 8,
    minStock: 20,
    costPrice: 14.5,
    sellPrice: 20,
    location: 'ตู้แช่ B-02',
    supplier: 'บจก. สยามเบฟเวอเรจ',
  },
  {
    sku: 'SNK-003',
    barcode: '8850123110042',
    name: 'มันฝรั่งทอดกรอบ รสดั้งเดิม 70 กรัม',
    category: 'ขนมและของว่าง',
    unit: 'ซอง',
    quantity: 35,
    minStock: 12,
    costPrice: 15,
    sellPrice: 22,
    location: 'ชั้น C-04',
    supplier: 'บมจ. สแน็คฟู้ดส์ ไทยแลนด์',
  },
  {
    sku: 'CON-004',
    barcode: '8850100001024',
    name: 'น้ำปลาแท้ 700 มล.',
    category: 'เครื่องปรุงและอาหารแห้ง',
    unit: 'ขวด',
    quantity: 5,
    minStock: 10,
    costPrice: 28,
    sellPrice: 38,
    location: 'ชั้น D-01',
    supplier: 'หจก. ครัวไทยซัพพลาย',
  },
  {
    sku: 'CON-005',
    barcode: '8850188123456',
    name: 'บะหมี่กึ่งสำเร็จรูป รสต้มยำกุ้ง (กล่อง 30 ซอง)',
    category: 'เครื่องปรุงและอาหารแห้ง',
    unit: 'กล่อง',
    quantity: 0,
    minStock: 6,
    costPrice: 168,
    sellPrice: 210,
    location: 'ชั้น D-03',
    supplier: 'หจก. ครัวไทยซัพพลาย',
  },
  {
    sku: 'HOM-006',
    barcode: '8851123456789',
    name: 'น้ำยาล้างจานสูตรเข้มข้น 500 มล.',
    category: 'ของใช้ในบ้าน',
    unit: 'ขวด',
    quantity: 19,
    minStock: 10,
    costPrice: 29,
    sellPrice: 42,
    location: 'ชั้น E-02',
    supplier: 'บจก. คลีนโฮม เทรดดิ้ง',
  },
  {
    sku: 'PER-007',
    barcode: '8850007891234',
    name: 'สบู่เหลวอาบน้ำ กลิ่นมินต์ 450 มล.',
    category: 'ผลิตภัณฑ์ดูแลตัวเอง',
    unit: 'ขวด',
    quantity: 6,
    minStock: 8,
    costPrice: 78,
    sellPrice: 115,
    location: 'ชั้น F-01',
    supplier: 'บจก. คลีนโฮม เทรดดิ้ง',
  },
  {
    sku: 'HOM-008',
    barcode: '8852001122334',
    name: 'กระดาษทิชชู่เช็ดหน้า 150 แผ่น (แพ็ค 4)',
    category: 'ของใช้ในบ้าน',
    unit: 'แพ็ค',
    quantity: 27,
    minStock: 10,
    costPrice: 64,
    sellPrice: 89,
    location: 'ชั้น E-05',
    supplier: 'บจก. เปเปอร์แคร์',
  },
];
