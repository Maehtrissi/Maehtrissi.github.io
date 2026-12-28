-- Kursleitung pro Kurs. Am 28.12.2026 in Supabase eingespielt (Migration course_instructor).
alter table public.provider_courses add column if not exists instructor text not null default '';
alter table public.courses add column if not exists instructor text not null default '';
alter table public.provider_courses add constraint provider_courses_instructor_check check (length(instructor) <= 160);
alter table public.courses add constraint courses_instructor_check check (length(instructor) <= 160);
-- Zusätzlich: private.sync_provider_course_to_public() übernimmt instructor (insert + on conflict update).
