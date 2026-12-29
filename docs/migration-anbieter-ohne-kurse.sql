-- Anbieterverzeichnis, 29.12.2026: Jeder Anbieter mit CRM-Status "Live" ist sichtbar,
-- auch ohne kommende Kurse. Neu mit Ort (city) für die Regionsseiten.
-- Neue Rückgabespalte, darum drop statt "create or replace".
begin;
drop function public.list_public_course_providers();
create function public.list_public_course_providers()
returns table(provider_id uuid, company text, category text, location text, website text, description text, photos text[], courses jsonb, city text)
language sql stable security definer set search_path to ''
as $function$
  select p.user_id, p.company, p.category, p.location, p.website, p.description,
    coalesce((select array_agg(ph.storage_path order by ph.created_at) from public.provider_photos ph where ph.provider_id = p.user_id), array[]::text[]),
    coalesce((
      select jsonb_agg(jsonb_build_object('id', c.id, 'title', c.title, 'starts_at', c.starts_at, 'venue', c.venue,
        'price', c.price, 'description', c.description, 'booking_url', '/kurs.html?id=' || c.id::text) order by c.starts_at)
      from public.courses c
      join private.provider_accounts a on a.provider_id = c.provider_id
      join public."Kursanbieter" k on k.id = a.provider_id
      where a.user_id = p.user_id and k.crm_status = 'Live' and k.archived_at is null
        and c.status = 'published' and c.archived_at is null and c.seats > 0 and c.starts_at > now()), '[]'::jsonb),
    p.city
  from public.provider_profiles p
  where nullif(trim(p.company), '') is not null
    and exists (
      select 1 from private.provider_accounts a
      join public."Kursanbieter" k on k.id = a.provider_id
      where a.user_id = p.user_id and k.crm_status = 'Live' and k.archived_at is null)
$function$;
revoke all on function public.list_public_course_providers() from public;
grant execute on function public.list_public_course_providers() to anon, authenticated, service_role;
commit;
