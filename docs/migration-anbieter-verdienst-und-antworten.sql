-- Anbieterkonto: Verdienst nach Provision und Antworten auf Bewertungen.

-- 1) Verdienst: eine Zeile pro bezahlte Buchung der eigenen Kurse.
-- Gleiche Zugriffsregel wie provider_course_participants(). Keine Kundendaten.
-- Zurückerstattete Buchungen zählen nicht. Eine Absage weniger als 24 Stunden vor dem Kurs
-- (cancelled + paid) bleibt bezahlt, der Anbieter behält seinen Anteil.
create or replace function public.provider_course_earnings()
returns table(booking_id uuid, course_id uuid, title text, starts_at timestamptz, booked_at timestamptz,
  quantity integer, paid_chf numeric, commission_chf numeric, share_chf numeric, late_cancelled boolean)
language sql
stable
security definer
set search_path to ''
as $$
  select b.id, c.id, c.title, c.starts_at, b.created_at, b.quantity, b.total_chf,
    coalesce(b.commission_chf, q.commission_chf),
    b.total_chf - coalesce(b.commission_chf, q.commission_chf),
    b.booking_status = 'cancelled'
  from public.course_checkout_bookings b
  join public.courses c on c.id = b.course_id
  cross join lateral private.sponti_quote_tiered_commission(b.unit_price_chf, round(b.total_chf, 2)) q
  where (select auth.uid()) is not null
    and b.payment_status = 'paid' and b.booking_status in ('confirmed', 'cancelled') and b.total_chf > 0
    and (exists (select 1 from public.provider_courses pc where pc.id = b.course_id and pc.provider_id = (select auth.uid()))
      or c.provider_id = (select pa.provider_id from private.provider_accounts pa where pa.user_id = (select auth.uid()) limit 1))
  order by b.created_at desc;
$$;
revoke all on function public.provider_course_earnings() from public, anon;
grant execute on function public.provider_course_earnings() to authenticated, service_role;

-- 2) Antwort des Kursanbieters, getrennt von der Antwort von Sponti (reply).
alter table public.course_reviews
  add column if not exists provider_reply text not null default '' check (length(provider_reply) <= 1500),
  add column if not exists provider_replied_at timestamptz;
-- Mitarbeitende dürfen eine Antwort im CRM entfernen (Zeilenregel: nur crm_is_employee).
grant update (provider_reply, provider_replied_at) on public.course_reviews to authenticated;

create or replace function public.provider_reply_to_review(p_review uuid, p_reply text)
returns void
language plpgsql
security definer
set search_path to ''
as $$
declare v_reply text := btrim(coalesce(p_reply, ''));
begin
  if (select auth.uid()) is null or not private.provider_account_open() then
    raise insufficient_privilege using message = 'Anmeldung erforderlich.';
  end if;
  if length(v_reply) > 1500 then raise exception 'Bitte kürze deine Antwort auf höchstens 1500 Zeichen.'; end if;
  update public.course_reviews r
    set provider_reply = v_reply, provider_replied_at = case when v_reply = '' then null else now() end
  where r.id = p_review and r.status = 'approved' and r.subject = 'course'
    and (exists (select 1 from public.provider_courses pc where pc.id = r.course_id and pc.provider_id = (select auth.uid()))
      or coalesce((select c.provider_id from public.courses c where c.id = r.course_id), r.provider_id)
        = (select pa.provider_id from private.provider_accounts pa where pa.user_id = (select auth.uid()) limit 1));
  if not found then raise exception 'Diese Bewertung ist nicht mehr verfügbar. Bitte lade die Seite neu.'; end if;
end;
$$;
revoke all on function public.provider_reply_to_review(uuid, text) from public, anon;
grant execute on function public.provider_reply_to_review(uuid, text) to authenticated, service_role;

drop function if exists public.provider_course_reviews();
create function public.provider_course_reviews()
returns table(id uuid, name text, course text, rating smallint, review text, reply text, created_at timestamptz, starts_at timestamptz, provider_reply text)
language sql
stable
security definer
set search_path to ''
as $$
  select r.id, r.name, r.course, r.rating, r.review, r.reply, r.created_at, c.starts_at, r.provider_reply
  from public.course_reviews r left join public.courses c on c.id=r.course_id
  where auth.uid() is not null and r.status='approved'
    and (exists(select 1 from public.provider_courses pc where pc.id=c.id and pc.provider_id=auth.uid())
         or coalesce(c.provider_id,r.provider_id)=(select pa.provider_id from private.provider_accounts pa where pa.user_id=auth.uid() limit 1))
  order by r.created_at desc
  limit 500;
$$;
revoke all on function public.provider_course_reviews() from public, anon;
grant execute on function public.provider_course_reviews() to authenticated, service_role;

-- Öffentliche Anbieterseite: Antwort mitliefern. Der Rest der Funktion bleibt, wie er ist.
do $do$
declare v_def text := pg_get_functiondef('public.public_provider_page(uuid)'::regprocedure);
begin
  if position('r.provider_reply' in v_def) = 0 then
    if position('r.review, r.reply, r.created_at' in v_def) = 0 then raise exception 'public_provider_page sieht anders aus als erwartet'; end if;
    execute replace(v_def, 'r.review, r.reply, r.created_at', 'r.review, r.reply, r.provider_reply, r.created_at');
  end if;
end $do$;
