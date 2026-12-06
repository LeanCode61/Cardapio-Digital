-- PEDIDA MVP: rode este arquivo inteiro no SQL Editor do Supabase.
create extension if not exists pgcrypto;

create table restaurants (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  slug text not null unique check (slug ~ '^[a-z0-9-]{3,40}$'),
  whatsapp text not null,
  delivery_fee numeric(10,2) not null default 0 check (delivery_fee >= 0),
  min_order numeric(10,2) not null default 0 check (min_order >= 0),
  is_open boolean not null default true,
  order_seq int not null default 0,
  created_at timestamptz not null default now()
);
create table categories (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references restaurants(id) on delete cascade,
  name text not null,
  position int not null default 0
);
create table products (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references restaurants(id) on delete cascade,
  category_id uuid not null references categories(id) on delete cascade,
  name text not null,
  description text,
  price numeric(10,2) not null check (price >= 0),
  image_url text,
  sold_out boolean not null default false,
  created_at timestamptz not null default now()
);
create table orders (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references restaurants(id) on delete cascade,
  number int not null,
  customer_name text not null,
  customer_phone text not null,
  type text not null check (type in ('entrega','retirada','local')),
  address text,
  table_number text,
  payment text,
  notes text,
  subtotal numeric(10,2) not null,
  delivery_fee numeric(10,2) not null default 0,
  total numeric(10,2) not null,
  status text not null default 'novo' check (status in ('novo','preparo','saiu','entregue','cancelado')),
  created_at timestamptz not null default now()
);
create table order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references orders(id) on delete cascade,
  product_name text not null,
  unit_price numeric(10,2) not null,
  quantity int not null check (quantity > 0),
  notes text
);
create index on categories(restaurant_id);
create index on products(restaurant_id);
create index on orders(restaurant_id, created_at desc);
create index on order_items(order_id);

-- Segurança: cada restaurante só mexe nos próprios dados (RLS)
create function owns(rid uuid) returns boolean language sql stable security definer set search_path = public as
$$ select exists (select 1 from restaurants where id = rid and owner_id = auth.uid()) $$;

alter table restaurants enable row level security;
alter table categories enable row level security;
alter table products enable row level security;
alter table orders enable row level security;
alter table order_items enable row level security;

create policy "cardapio publico" on restaurants for select using (true);
create policy "dono cria" on restaurants for insert to authenticated with check (owner_id = auth.uid());
create policy "dono edita" on restaurants for update to authenticated using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy "dono apaga" on restaurants for delete to authenticated using (owner_id = auth.uid());

create policy "categorias publicas" on categories for select using (true);
create policy "dono gerencia categorias" on categories for all to authenticated using (owns(restaurant_id)) with check (owns(restaurant_id));
create policy "produtos publicos" on products for select using (true);
create policy "dono gerencia produtos" on products for all to authenticated using (owns(restaurant_id)) with check (owns(restaurant_id));

-- Pedidos: só o dono lê e muda o status. Ninguém insere direto: só pela função create_order.
create policy "dono ve pedidos" on orders for select to authenticated using (owns(restaurant_id));
create policy "dono muda pedidos" on orders for update to authenticated using (owns(restaurant_id)) with check (owns(restaurant_id));
create policy "dono ve itens" on order_items for select to authenticated using (exists (select 1 from orders o where o.id = order_id and owns(o.restaurant_id)));

-- Cria o pedido recalculando preços no servidor (o cliente não consegue alterar valores)
create function create_order(p_slug text, p_order jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  r restaurants; e jsonb; pr products; sub numeric := 0; fee numeric := 0; qty int; n int; oid uuid;
begin
  select * into r from restaurants where slug = p_slug;
  if not found then raise exception 'Restaurante não encontrado'; end if;
  if not r.is_open then raise exception 'O restaurante está fechado no momento'; end if;
  if coalesce(trim(p_order->>'name'), '') = '' or coalesce(trim(p_order->>'phone'), '') = '' then
    raise exception 'Informe nome e telefone'; end if;
  if coalesce(p_order->>'type', '') not in ('entrega','retirada','local') then raise exception 'Tipo de pedido inválido'; end if;
  if p_order->>'type' = 'entrega' and coalesce(trim(p_order->>'address'), '') = '' then raise exception 'Informe o endereço'; end if;
  if jsonb_array_length(coalesce(p_order->'items', '[]'::jsonb)) = 0 then raise exception 'Carrinho vazio'; end if;
  for e in select value from jsonb_array_elements(p_order->'items') loop
    qty := (e->>'quantity')::int;
    if qty < 1 or qty > 50 then raise exception 'Quantidade inválida'; end if;
    select * into pr from products where id = (e->>'product_id')::uuid and restaurant_id = r.id and not sold_out;
    if not found then raise exception 'Um dos produtos não está disponível'; end if;
    sub := sub + pr.price * qty;
  end loop;
  if sub < r.min_order then raise exception 'Pedido mínimo de R$ %', r.min_order; end if;
  if p_order->>'type' = 'entrega' then fee := r.delivery_fee; end if;
  update restaurants set order_seq = order_seq + 1 where id = r.id returning order_seq into n;
  insert into orders (restaurant_id, number, customer_name, customer_phone, type, address, table_number, payment, notes, subtotal, delivery_fee, total)
  values (r.id, n, left(trim(p_order->>'name'), 80), left(trim(p_order->>'phone'), 30), p_order->>'type',
          left(p_order->>'address', 200), left(p_order->>'table', 20), left(p_order->>'payment', 60), left(p_order->>'notes', 300), sub, fee, sub + fee)
  returning id into oid;
  insert into order_items (order_id, product_name, unit_price, quantity, notes)
  select oid, p.name, p.price, (x.value->>'quantity')::int, left(x.value->>'notes', 200)
  from jsonb_array_elements(p_order->'items') x join products p on p.id = (x.value->>'product_id')::uuid;
  return jsonb_build_object('number', n, 'subtotal', sub, 'fee', fee, 'total', sub + fee);
end $$;
grant execute on function create_order(text, jsonb) to anon, authenticated;

alter publication supabase_realtime add table orders;
