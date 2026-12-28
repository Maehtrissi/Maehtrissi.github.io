-- Belegte Plätze pro öffentlichem Kurs, für den Balken «Freie Plätze» auf den Kurskarten.
-- courses.seats enthält nur die noch freien Plätze. Alle Plätze = freie + belegte.
-- Belegt sind bestätigte Buchungen, laufende Zahlungen und für die Warteliste gehaltene Plätze.
-- Gibt nur Kurs-ID und Anzahl zurück, keine Angaben zu Personen.
create or replace function public.list_public_course_taken_seats()
returns table(course_id uuid, taken integer)
language sql stable security definer set search_path to ''
as $$
  select t.course_id, sum(t.n)::integer
  from (
    select b.course_id, b.quantity as n from public.course_checkout_bookings b
     where b.booking_status in ('confirmed','pending_payment')
    union all
    select w.course_id, w.held_quantity from public.course_waitlist w
     where w.status = 'offered' and w.held_quantity > 0
  ) t
  join public.courses c on c.id = t.course_id
  where c.status = 'published' and c.archived_at is null and c.starts_at > now() and c.seats > 0
    and (c.provider_id is null or private.provider_approved(c.provider_id))
  group by t.course_id
$$;
revoke all on function public.list_public_course_taken_seats() from public;
grant execute on function public.list_public_course_taken_seats() to anon, authenticated, service_role;
