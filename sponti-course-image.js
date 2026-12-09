// Kursbild im Kurs-Formular der Anbieter: Upload in den Supabase-Bucket "course-images",
// die öffentliche URL landet im versteckten Feld image_url und wird mit dem Kurs gespeichert.
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.57.0';

const root = document.querySelector('[data-course-image]');
if (root) {
  const SUPABASE_URL = 'https://ehifskiigrfpxeiruyxr.supabase.co';
  const BUCKET = 'course-images';
  const PUBLIC_PREFIX = SUPABASE_URL + '/storage/v1/object/public/' + BUCKET + '/';
  const MAX_BYTES = 5 * 1024 * 1024;
  const MAX_EDGE = 1600;
  const client = createClient(SUPABASE_URL, 'sb_publishable_ne8xIO5aoko5eW4ONLfBRQ_uyfBBhYy', {
    auth: {storageKey: 'sponti-provider-auth', persistSession: true, autoRefreshToken: true, detectSessionInUrl: true}
  });

  const field = root.querySelector('input[name="image_url"]');
  const input = root.querySelector('[data-course-image-input]');
  const preview = root.querySelector('[data-course-image-preview]');
  const img = root.querySelector('[data-course-image-img]');
  const remove = root.querySelector('[data-course-image-remove]');
  const pickText = root.querySelector('[data-course-image-pick-text]');
  const message = root.querySelector('[data-course-image-message]');
  const form = root.closest('form');
  let busy = false;

  const notify = (text, isError = false) => {
    message.textContent = text || '';
    message.classList.toggle('is-error', !!isError);
  };
  const submitButtons = () => form ? [...form.querySelectorAll('button[type="submit"]')] : [];

  function sync() {
    const url = field.value && field.value.startsWith(PUBLIC_PREFIX) ? field.value : '';
    if (!url) field.value = '';
    preview.hidden = !url;
    if (url) img.src = url; else img.removeAttribute('src');
    remove.hidden = !url;
    pickText.textContent = url ? 'Anderes Bild wählen' : 'Bild auswählen';
    if (!busy) notify('');
  }

  // Grosse Fotos (z. B. vom Handy) werden vor dem Upload verkleinert.
  async function prepare(file) {
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) throw new Error('Bitte ein JPG-, PNG- oder WebP-Bild wählen.');
    let bitmap;
    try { bitmap = await createImageBitmap(file); } catch { bitmap = null; }
    if (bitmap && (bitmap.width > MAX_EDGE || bitmap.height > MAX_EDGE || file.size > MAX_BYTES)) {
      const scale = Math.min(1, MAX_EDGE / Math.max(bitmap.width, bitmap.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(bitmap.width * scale);
      canvas.height = Math.round(bitmap.height * scale);
      canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', 0.85));
      if (blob) return {blob, type: 'image/jpeg', ext: 'jpg'};
    }
    if (file.size > MAX_BYTES) throw new Error('Das Bild ist grösser als 5 MB.');
    return {blob: file, type: file.type, ext: file.type === 'image/png' ? 'png' : file.type === 'image/webp' ? 'webp' : 'jpg'};
  }

  input.addEventListener('change', async () => {
    const file = input.files && input.files[0];
    input.value = '';
    if (!file || busy) return;
    busy = true;
    input.disabled = true;
    submitButtons().forEach(button => { button.disabled = true; });
    notify('Bild wird hochgeladen …');
    try {
      const {data: {user}} = await client.auth.getUser();
      if (!user) throw new Error('Bitte melde dich zuerst als Anbieter an.');
      const {blob, type, ext} = await prepare(file);
      const path = user.id + '/' + crypto.randomUUID() + '.' + ext;
      const upload = await client.storage.from(BUCKET).upload(path, blob, {contentType: type, upsert: false});
      if (upload.error) throw new Error('Upload fehlgeschlagen: ' + upload.error.message);
      field.value = client.storage.from(BUCKET).getPublicUrl(path).data.publicUrl;
      busy = false;
      sync();
      notify('Bild hochgeladen. Es wird mit dem Kurs gespeichert.');
    } catch (error) {
      busy = false;
      notify(error && error.message ? error.message : 'Das Bild konnte nicht hochgeladen werden.', true);
    } finally {
      busy = false;
      input.disabled = false;
      submitButtons().forEach(button => { button.disabled = false; });
    }
  });

  remove.addEventListener('click', () => {
    field.value = '';
    sync();
    notify('Bild entfernt. Speichere den Kurs, damit die Änderung gilt.');
  });

  window.SpontiCourseImage = {sync};
  sync();
}
