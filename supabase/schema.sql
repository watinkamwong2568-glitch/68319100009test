-- StockFlow Retail: Supabase PostgreSQL Schema, RLS Policies, Atomic RPCs & Realtime
-- คัดลอกคำสั่งทั้งหมดนี้ไปวางใน Supabase Dashboard -> SQL Editor แล้วกด Run

create extension if not exists pgcrypto;

-- 1. Tables
create table if not exists public.stores (
  id text primary key,
  name text not null check (char_length(name) between 1 and 120),
  owner_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.store_members (
  id uuid primary key default gen_random_uuid(),
  store_id text not null references public.stores(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  email text not null check (char_length(email) between 3 and 160),
  display_name text not null check (char_length(display_name) between 1 and 100),
  role text not null check (role in ('admin', 'staff')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (store_id, user_id)
);

create table if not exists public.store_invites (
  id uuid primary key default gen_random_uuid(),
  store_id text not null references public.stores(id) on delete cascade,
  email text not null check (char_length(email) between 3 and 160),
  role text not null check (role in ('admin', 'staff')),
  status text not null default 'pending' check (status in ('pending', 'accepted')),
  invited_by uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  store_id text not null references public.stores(id) on delete cascade,
  sku text not null check (char_length(sku) between 1 and 64),
  barcode text not null check (char_length(barcode) between 1 and 64),
  name text not null check (char_length(name) between 1 and 150),
  category text not null check (char_length(category) between 1 and 60),
  unit text not null check (char_length(unit) between 1 and 30),
  quantity integer not null default 0 check (quantity >= 0 and quantity <= 1000000),
  min_stock integer not null default 0 check (min_stock >= 0 and min_stock <= 1000000),
  cost_price numeric(12, 2) not null default 0 check (cost_price >= 0 and cost_price <= 10000000),
  sell_price numeric(12, 2) not null default 0 check (sell_price >= 0 and sell_price <= 10000000),
  location text not null default '' check (char_length(location) <= 80),
  supplier text not null default '' check (char_length(supplier) <= 100),
  updated_by uuid references auth.users(id) on delete set null,
  updated_by_name text not null default '' check (char_length(updated_by_name) <= 100),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_products_store_updated on public.products (store_id, updated_at desc);
create index if not exists idx_products_store_barcode on public.products (store_id, barcode);

create table if not exists public.stock_movements (
  id uuid primary key default gen_random_uuid(),
  store_id text not null references public.stores(id) on delete cascade,
  product_id uuid not null references public.products(id) on delete cascade,
  product_name text not null check (char_length(product_name) between 1 and 150),
  barcode text not null default '' check (char_length(barcode) <= 64),
  unit text not null check (char_length(unit) between 1 and 30),
  type text not null check (type in ('in', 'out', 'adjust')),
  quantity_change integer not null check (quantity_change >= 0 and quantity_change <= 1000000),
  previous_qty integer not null check (previous_qty >= 0 and previous_qty <= 1000000),
  new_qty integer not null check (new_qty >= 0 and new_qty <= 1000000),
  reason text not null check (char_length(reason) between 1 and 80),
  note text not null default '' check (char_length(note) <= 300),
  performed_by uuid references auth.users(id) on delete set null,
  performed_by_name text not null check (char_length(performed_by_name) between 1 and 100),
  created_at timestamptz not null default now()
);

create index if not exists idx_movements_store_created on public.stock_movements (store_id, created_at desc);

-- 2. Security Helper Functions
create or replace function public.is_store_member(p_store_id text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.store_members
    where store_id = p_store_id and user_id = auth.uid()
  );
$$;

create or replace function public.is_store_admin(p_store_id text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.store_members
    where store_id = p_store_id and user_id = auth.uid() and role = 'admin'
  );
$$;

-- 3. Row-Level Security (RLS)
alter table public.stores enable row level security;
alter table public.store_members enable row level security;
alter table public.store_invites enable row level security;
alter table public.products enable row level security;
alter table public.stock_movements enable row level security;

-- Stores
drop policy if exists "stores_select_member" on public.stores;
create policy "stores_select_member" on public.stores
  for select to authenticated
  using (public.is_store_member(id) or owner_id = auth.uid());

drop policy if exists "stores_update_admin" on public.stores;
create policy "stores_update_admin" on public.stores
  for update to authenticated
  using (public.is_store_admin(id))
  with check (public.is_store_admin(id));

-- Store Members
drop policy if exists "members_select_member" on public.store_members;
create policy "members_select_member" on public.store_members
  for select to authenticated
  using (public.is_store_member(store_id));

drop policy if exists "members_update_admin" on public.store_members;
create policy "members_update_admin" on public.store_members
  for update to authenticated
  using (public.is_store_admin(store_id))
  with check (public.is_store_admin(store_id));

drop policy if exists "members_delete_admin" on public.store_members;
create policy "members_delete_admin" on public.store_members
  for delete to authenticated
  using (public.is_store_admin(store_id) and user_id <> auth.uid());

-- Store Invites
drop policy if exists "invites_select_admin_or_self" on public.store_invites;
create policy "invites_select_admin_or_self" on public.store_invites
  for select to authenticated
  using (
    public.is_store_admin(store_id)
    or lower(email) = lower(coalesce(auth.jwt() ->> 'email', ''))
  );

drop policy if exists "invites_insert_admin" on public.store_invites;
create policy "invites_insert_admin" on public.store_invites
  for insert to authenticated
  with check (public.is_store_admin(store_id) and invited_by = auth.uid());

drop policy if exists "invites_delete_admin" on public.store_invites;
create policy "invites_delete_admin" on public.store_invites
  for delete to authenticated
  using (public.is_store_admin(store_id));

-- Products
drop policy if exists "products_select_member" on public.products;
create policy "products_select_member" on public.products
  for select to authenticated
  using (public.is_store_member(store_id));

drop policy if exists "products_insert_member" on public.products;
create policy "products_insert_member" on public.products
  for insert to authenticated
  with check (public.is_store_member(store_id));

drop policy if exists "products_update_admin" on public.products;
create policy "products_update_admin" on public.products
  for update to authenticated
  using (public.is_store_admin(store_id))
  with check (public.is_store_admin(store_id));

drop policy if exists "products_delete_admin" on public.products;
create policy "products_delete_admin" on public.products
  for delete to authenticated
  using (public.is_store_admin(store_id));

-- Stock Movements (Append-only immutable audit log)
drop policy if exists "movements_select_member" on public.stock_movements;
create policy "movements_select_member" on public.stock_movements
  for select to authenticated
  using (public.is_store_member(store_id));

drop policy if exists "movements_insert_member" on public.stock_movements;
create policy "movements_insert_member" on public.stock_movements
  for insert to authenticated
  with check (public.is_store_member(store_id) and performed_by = auth.uid());

-- 4. Atomic RPCs
create or replace function public.bootstrap_user_workspace(p_display_name text default null)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_email text := lower(coalesce(auth.jwt() ->> 'email', ''));
  v_name text := left(coalesce(nullif(trim(p_display_name), ''), split_part(v_email, '@', 1), 'พนักงาน'), 100);
  v_invite record;
  v_personal_id text;
  v_has_any_store boolean;
begin
  if v_uid is null then
    raise exception 'กรุณาเข้าสู่ระบบก่อนใช้งาน';
  end if;

  -- Claim any pending invitations matching user email
  for v_invite in
    select * from public.store_invites
    where lower(email) = v_email and status = 'pending'
  loop
    insert into public.store_members (store_id, user_id, email, display_name, role)
    values (v_invite.store_id, v_uid, v_email, v_name, v_invite.role)
    on conflict (store_id, user_id) do nothing;

    update public.store_invites
    set status = 'accepted', updated_at = now()
    where id = v_invite.id;
  end loop;

  select exists(
    select 1 from public.store_members where user_id = v_uid
  ) into v_has_any_store;

  if not v_has_any_store then
    if not exists (select 1 from public.stores where id = 'main-store') then
      insert into public.stores (id, name, owner_id)
      values ('main-store', 'ร้านค้าปลีกหลัก (Main Store)', v_uid);

      insert into public.store_members (store_id, user_id, email, display_name, role)
      values ('main-store', v_uid, v_email, v_name, 'admin');
    else
      v_personal_id := 'store_' || replace(v_uid::text, '-', '');
      insert into public.stores (id, name, owner_id)
      values (v_personal_id, 'คลังสินค้าของ ' || v_name, v_uid)
      on conflict (id) do nothing;

      insert into public.store_members (store_id, user_id, email, display_name, role)
      values (v_personal_id, v_uid, v_email, v_name, 'admin')
      on conflict (store_id, user_id) do nothing;
    end if;
  end if;

  return (
    select jsonb_agg(
      jsonb_build_object(
        'store', jsonb_build_object(
          'id', s.id,
          'name', s.name,
          'owner_id', s.owner_id,
          'created_at', s.created_at,
          'updated_at', s.updated_at
        ),
        'membership', jsonb_build_object(
          'id', m.id,
          'store_id', m.store_id,
          'user_id', m.user_id,
          'email', m.email,
          'display_name', m.display_name,
          'role', m.role,
          'created_at', m.created_at,
          'updated_at', m.updated_at
        )
      )
      order by (s.id = 'main-store') desc, m.created_at asc
    )
    from public.store_members m
    join public.stores s on s.id = m.store_id
    where m.user_id = v_uid
  );
end;
$$;

create or replace function public.record_stock_movement(
  p_store_id text,
  p_product_id uuid,
  p_type text,
  p_amount integer,
  p_reason text,
  p_note text default '',
  p_actor_name text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_member record;
  v_product record;
  v_prev_qty integer;
  v_new_qty integer;
  v_change integer;
  v_actor text;
begin
  if v_uid is null then
    raise exception 'กรุณาเข้าสู่ระบบก่อนดำเนินการ';
  end if;

  select * into v_member
  from public.store_members
  where store_id = p_store_id and user_id = v_uid;

  if not found then
    raise exception 'ไม่มีสิทธิ์เข้าถึงคลังสินค้านี้';
  end if;

  if p_type not in ('in', 'out', 'adjust') then
    raise exception 'ประเภทรายการไม่ถูกต้อง';
  end if;

  if p_amount is null or (p_type <> 'adjust' and p_amount <= 0) or (p_type = 'adjust' and p_amount < 0) then
    raise exception 'กรุณาระบุจำนวนสินค้าที่ถูกต้อง';
  end if;

  select * into v_product
  from public.products
  where id = p_product_id and store_id = p_store_id
  for update;

  if not found then
    raise exception 'ไม่พบสินค้าในระบบ อาจถูกลบไปแล้ว';
  end if;

  v_prev_qty := v_product.quantity;

  if p_type = 'in' then
    v_new_qty := least(v_prev_qty + p_amount, 1000000);
    v_change := v_new_qty - v_prev_qty;
  elsif p_type = 'out' then
    if p_amount > v_prev_qty then
      raise exception 'สินค้าคงเหลือไม่เพียงพอ (คงเหลือ % %)', v_prev_qty, v_product.unit;
    end if;
    v_new_qty := v_prev_qty - p_amount;
    v_change := p_amount;
  else
    v_new_qty := least(p_amount, 1000000);
    v_change := abs(v_new_qty - v_prev_qty);
  end if;

  v_actor := left(coalesce(nullif(trim(p_actor_name), ''), v_member.display_name), 100);

  update public.products
  set
    quantity = v_new_qty,
    updated_by = v_uid,
    updated_by_name = v_actor,
    updated_at = now()
  where id = p_product_id;

  insert into public.stock_movements (
    store_id, product_id, product_name, barcode, unit,
    type, quantity_change, previous_qty, new_qty,
    reason, note, performed_by, performed_by_name
  )
  values (
    p_store_id, p_product_id, v_product.name, v_product.barcode, v_product.unit,
    p_type, v_change, v_prev_qty, v_new_qty,
    left(coalesce(nullif(trim(p_reason), ''), 'บันทึกเคลื่อนไหวสต็อก'), 80),
    left(coalesce(trim(p_note), ''), 300),
    v_uid,
    v_actor
  );

  return jsonb_build_object('previous_qty', v_prev_qty, 'new_qty', v_new_qty);
end;
$$;

-- 5. Enable Supabase Realtime
alter table public.products replica identity full;
alter table public.stock_movements replica identity full;

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'products'
  ) then
    alter publication supabase_realtime add table public.products;
  end if;

  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'stock_movements'
  ) then
    alter publication supabase_realtime add table public.stock_movements;
  end if;

  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'store_members'
  ) then
    alter publication supabase_realtime add table public.store_members;
  end if;
end $$;
