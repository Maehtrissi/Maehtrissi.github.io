-- Statistik im Anbieterkonto: Aufrufe der Kursseite und Buchungen.
-- Es werden nur Tagessummen pro Kurs gespeichert, keine Angaben zu Besuchern.
create table if not exists private.course_view_days (
  course_id uuid not null references public.courses(id) on delete cascade,
  day date not null,
  views integer not null default 0,
  primary key (course_id, day)
);
alter table private.course_view_days enable row level security;
revoke all on private.course_view_days from public, anon, authenticated;

-- Wird von der Kursseite aufgerufen. Zählt nur veröffentlichte Kurse.
-- Obergrenze pro Kurs und Tag, damit niemand die Zahlen beliebig hochtreiben kann.
create or replace function public.count_course_view(p_course uuid)
returns void
language sql
volatile
security definer
set search_path to ''
as $$
  insert into private.course_view_days as d (course_id, day, views)
  select c.id, (now() at time zone 'Europe/Zurich')::date, 1
  from public.courses c
  where c.id = p_course and c.status = 'published' and c.archived_at is null
  on conflict (course_id, day) do update set views = d.views + 1
  where d.views < 5000;
$$;
revoke all on function public.count_course_view(uuid) from public;
grant execute on function public.count_course_view(uuid) to anon, authenticated;

-- Zahlen der eigenen Kurse für das angemeldete Anbieterkonto (letzte 366 Tage).
-- Gleiche Zugriffsregel wie provider_course_participants().
-- Buchungen: nur bestätigte, also ohne stornierte und zurückerstattete.
create or replace function public.provider_course_statistics()
returns jsonb
language sql
stable
security definer
set search_path to ''
as $$
  with mine as (
    select c.id, c.title
    from public.courses c
    where (select auth.uid()) is not null
      and (exists (select 1 from public.provider_courses pc where pc.id = c.id and pc.provider_id = (select auth.uid()))
        or c.provider_id = (select pa.provider_id from private.provider_accounts pa where pa.user_id = (select auth.uid()) limit 1))
  ), span as (
    select (now() at time zone 'Europe/Zurich')::date as today
  ), numbers as (
    select v.course_id, v.day, v.views, 0 as seats, 0::numeric as amount
    from private.course_view_days v join mine on mine.id = v.course_id, span
    where v.day > span.today - 366
    union all
    select b.course_id, (b.created_at at time zone 'Europe/Zurich')::date, 0, b.quantity, coalesce(b.total_chf, 0)
    from public.course_checkout_bookings b join mine on mine.id = b.course_id, span
    where b.booking_status = 'confirmed' and b.payment_status in ('paid', 'not_required')
      and (b.created_at at time zone 'Europe/Zurich')::date > span.today - 366
  ), days as (
    select course_id, day, sum(views) as views, sum(seats) as seats, sum(amount) as amount
    from numbers group by course_id, day
  )
  select jsonb_build_object(
    'today', (select today from span),
    'views_since', '2026-12-30',
    'courses', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'title', title)) from mine), '[]'::jsonb),
    'days', coalesce((select jsonb_agg(to_jsonb(days) order by day) from days), '[]'::jsonb));
$$;
revoke all on function public.provider_course_statistics() from public, anon;
grant execute on function public.provider_course_statistics() to authenticated;
