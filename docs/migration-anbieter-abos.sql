-- Abos, die Kursanbieter ihren eigenen Kunden verkaufen, 31.12.2026 (angewendet als Migrationen provider_passes und provider_passes_purchase_options).
-- Verkauf direkt beim Anbieter, nicht über Sponti. Öffentlich nur über public_provider_page (Schlüssel «passes»).
create table public.provider_passes (
  id uuid primary key default gen_random_uuid(),
  provider_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null check (length(trim(name)) between 1 and 120),
  price numeric(8,2) not null check (price > 0),
  billing text not null default 'once' check (billing in ('once', 'month', 'year')),
  entries integer check (entries between 1 and 1000),
  validity text not null default '' check (length(validity) <= 120),
  description text not null default '' check (length(description) <= 600),
  buy_url text not null default '' check (buy_url = '' or (buy_url ~* '^https?://' and length(buy_url) <= 500)),
  on_site boolean not null default false,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index provider_passes_provider_id_idx on public.provider_passes (provider_id);
alter table public.provider_passes enable row level security;
revoke all on public.provider_passes from anon, authenticated;
grant select, insert, update, delete on public.provider_passes to authenticated;
create policy "Provider read own passes" on public.provider_passes for select to authenticated
  using ((select auth.uid()) = provider_id);
create policy "Provider insert own passes" on public.provider_passes for insert to authenticated
  with check ((select auth.uid()) = provider_id and (select private.provider_account_open()));
create policy "Provider update own passes" on public.provider_passes for update to authenticated
  using ((select auth.uid()) = provider_id and (select private.provider_account_open()))
  with check ((select auth.uid()) = provider_id and (select private.provider_account_open()));
create policy "Provider delete own passes" on public.provider_passes for delete to authenticated
  using ((select auth.uid()) = provider_id);

-- public.public_provider_page(uuid) (docs/migration-anbieterseite.sql) wurde um diesen Eintrag ergänzt:
--   'passes', coalesce((
--     select jsonb_agg(to_jsonb(x)) from (
--       select s.id, s.name, s.price, s.billing, s.entries, s.validity, s.description, s.buy_url, s.on_site
--       from public.provider_passes s
--       where s.provider_id = p.user_id and s.active
--       order by s.price, s.created_at limit 20) x), '[]'::jsonb),
