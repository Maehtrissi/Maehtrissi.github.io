-- Kundenkonto: eigene Buchungen anzeigen.
-- Buchungen liegen in public.course_checkout_bookings und sind nur über die
-- E-Mail-Adresse zugeordnet (kein user_id). Diese Funktion gibt einem
-- angemeldeten Kunden alle Buchungen zur E-Mail seines Kontos zurück, aber nur
-- wenn diese E-Mail bestätigt ist und das Konto nicht anonym ist.
-- Abgebrochene Zahlungen (cancelled/failed) und offene Zahlungen werden nicht gezeigt.
create or replace function public.customer_bookings()
returns table(id uuid, course_title text, starts_at timestamptz, venue text,
              price numeric, quantity integer, status text)
language sql
stable
security definer
set search_path to ''
as $$
  select b.id, c.title, c.starts_at, c.venue, b.unit_price_chf, b.quantity,
         case b.booking_status
           when 'confirmed' then 'confirmed'
           when 'refunded' then 'refunded'
           else 'cancelled' end
  from auth.users u
  join public.course_checkout_bookings b
    on lower(btrim(b.guest_email)) = lower(btrim(u.email))
  join public.courses c on c.id = b.course_id
  where u.id = (select auth.uid())
    and u.email_confirmed_at is not null
    and coalesce(u.is_anonymous, false) = false
    and (b.booking_status in ('confirmed','refunded')
         or b.payment_status in ('paid','refunded'))
  order by c.starts_at desc, b.id;
$$;

revoke all on function public.customer_bookings() from public, anon;
grant execute on function public.customer_bookings() to authenticated;
