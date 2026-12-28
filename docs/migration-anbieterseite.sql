-- Anbieterseite (/anbieterprofil) und neue Profilangaben, 28.12.2026.
-- 1. Neue freiwillige Angaben im Anbieterprofil
alter table public.provider_profiles
  add column if not exists languages text[] not null default '{}',
  add column if not exists audiences text[] not null default '{}',
  add column if not exists arrival_info text not null default '',
  add column if not exists good_to_know text not null default '';

alter table public.provider_profiles
  add constraint provider_profiles_page_details_check check (
    cardinality(languages) <= 12 and length(array_to_string(languages, ',')) <= 600
    and cardinality(audiences) <= 12 and length(array_to_string(audiences, ',')) <= 600
    and length(arrival_info) <= 500 and length(good_to_know) <= 500);

-- 2. Alles für die öffentliche Seite in einem Aufruf. Kurse kommen aus public.courses
--    (gleiche Quelle und Bedingungen wie /kurse), nicht aus der Kopie des Anbieters.
create or replace function public.public_provider_page(p_id uuid)
returns jsonb language sql stable security definer set search_path to ''
as $function$
  select jsonb_build_object(
    'provider_id', p.user_id, 'company', p.company, 'category', p.category,
    'location', p.location, 'postal_code', p.postal_code, 'city', p.city,
    'website', p.website, 'description', p.description, 'about_text', p.about_text,
    'public_email', nullif(trim(p.public_email), ''), 'public_phone', nullif(trim(p.public_phone), ''),
    'logo_path', p.logo_path, 'banner_path', p.banner_path,
    'specialties', coalesce(p.specialties, '[]'::jsonb), 'social_links', coalesce(p.social_links, '[]'::jsonb),
    'languages', to_jsonb(p.languages), 'audiences', to_jsonb(p.audiences),
    'arrival_info', p.arrival_info, 'good_to_know', p.good_to_know,
    'photos', to_jsonb(l.photos),
    'courses', coalesce((
      select jsonb_agg(jsonb_build_object('id', c.id, 'title', c.title, 'category', c.category, 'venue', c.venue,
        'starts_at', c.starts_at, 'ends_at', c.ends_at, 'price', c.price, 'seats', c.seats, 'image_url', c.image_url)
        order by c.starts_at)
      from public.courses c
      where c.provider_id = a.provider_id and c.status = 'published' and c.archived_at is null
        and c.seats > 0 and c.starts_at > now()), '[]'::jsonb),
    'reviews', coalesce((
      select jsonb_agg(to_jsonb(x)) from (
        select r.name, r.course, r.rating, r.review, r.reply, r.created_at
        from public.course_reviews r left join public.courses rc on rc.id = r.course_id
        where r.status = 'approved' and coalesce(rc.provider_id, r.provider_id) = a.provider_id
        order by r.created_at desc limit 50) x), '[]'::jsonb))
  from public.list_public_providers() l
  join public.provider_profiles p on p.user_id = l.provider_id
  left join private.provider_accounts a on a.user_id = p.user_id
  where l.provider_id = p_id
$function$;
revoke all on function public.public_provider_page(uuid) from public;
grant execute on function public.public_provider_page(uuid) to anon, authenticated;

-- 3. Sprachen und Zielgruppen aus der Registrierung übernehmen. Eigener Trigger, der nach
--    capture_provider_signup läuft und eine Registrierung nie scheitern lässt.
create or replace function private.capture_provider_signup_details()
returns trigger language plpgsql security definer set search_path to ''
as $function$
declare d jsonb := new.raw_user_meta_data->'provider_application';
begin
  if d is null then return new; end if;
  update public.provider_profiles set
    languages = case when jsonb_typeof(d->'languages') = 'array' then array(
      select left(trim(v), 40) from jsonb_array_elements_text(d->'languages') v where trim(v) <> '' limit 12) else languages end,
    audiences = case when jsonb_typeof(d->'audiences') = 'array' then array(
      select left(trim(v), 40) from jsonb_array_elements_text(d->'audiences') v where trim(v) <> '' limit 12) else audiences end
  where user_id = new.id;
  return new;
exception when others then
  return new;
end $function$;
revoke all on function private.capture_provider_signup_details() from public, anon, authenticated;
create trigger capture_provider_signup_details after insert on auth.users
  for each row execute function private.capture_provider_signup_details();
