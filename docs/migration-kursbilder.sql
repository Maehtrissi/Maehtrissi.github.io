-- Eigenes Kursbild pro Kurs (PR #79). Am 9.12.2026 in Supabase eingespielt (Migration course_images).
alter table public.provider_courses add column if not exists image_url text;
alter table public.courses add column if not exists image_url text;
-- Nur Bilder aus dem eigenen Bucket erlaubt
alter table public.provider_courses add constraint provider_courses_image_url_check
  check (image_url is null or image_url ~ '^https://ehifskiigrfpxeiruyxr\.supabase\.co/storage/v1/object/public/course-images/[A-Za-z0-9/._-]+$');
alter table public.courses add constraint courses_image_url_check
  check (image_url is null or image_url ~ '^https://ehifskiigrfpxeiruyxr\.supabase\.co/storage/v1/object/public/course-images/[A-Za-z0-9/._-]+$');
-- Öffentlicher Bucket, max. 5 MB, JPG/PNG/WebP
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('course-images','course-images',true,5242880,array['image/jpeg','image/png','image/webp'])
on conflict(id) do update set public=true,file_size_limit=excluded.file_size_limit,allowed_mime_types=excluded.allowed_mime_types;
-- Upload/Ändern/Löschen nur im eigenen Ordner <user-id>/
create policy "course images upload own folder" on storage.objects for insert to authenticated
  with check (bucket_id='course-images' and (storage.foldername(name))[1]=(select auth.uid())::text);
create policy "course images update own folder" on storage.objects for update to authenticated
  using (bucket_id='course-images' and (storage.foldername(name))[1]=(select auth.uid())::text);
create policy "course images delete own folder" on storage.objects for delete to authenticated
  using (bucket_id='course-images' and (storage.foldername(name))[1]=(select auth.uid())::text);
-- Zusätzlich: private.sync_provider_course_to_public() übernimmt image_url (insert + on conflict update).
