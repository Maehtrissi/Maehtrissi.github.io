// Öffentliche Anbieterseite: lädt alle Angaben mit einem Aufruf (docs/migration-anbieterseite.sql).
import {renderProviderProfile} from '/sponti-provider-profile.js?v=abos-workshops-20261231';

const API = 'https://ehifskiigrfpxeiruyxr.supabase.co';
const KEY = 'sb_publishable_ne8xIO5aoko5eW4ONLfBRQ_uyfBBhYy';
const output = document.getElementById('public-provider-content');
const status = document.getElementById('public-provider-status');
const id = new URLSearchParams(location.search).get('id') || '';

async function load() {
  if (!/^[0-9a-f-]{36}$/i.test(id)) throw new Error('Dieser Link ist unvollständig. Bitte öffne das Profil noch einmal über die Kursseite.');
  let response;
  try {
    response = await fetch(API + '/rest/v1/rpc/public_provider_page', {
      method: 'POST',
      headers: {apikey: KEY, 'Content-Type': 'application/json'},
      body: JSON.stringify({p_id: id}),
      signal: AbortSignal.timeout(15000)
    });
  } catch { /* gleiche Meldung wie bei einem Serverfehler */ }
  if (!response?.ok) throw new Error('Das Profil konnte gerade nicht geladen werden. Bitte versuche es in einem Moment noch einmal.');
  const provider = await response.json();
  if (!provider?.provider_id) throw new Error('Dieses Anbieterprofil ist nicht öffentlich verfügbar.');
  document.title = provider.company + ' | Sponti Schweiz';
  if (provider.hidden) {
    const robots = document.head.querySelector('meta[name="robots"]') || document.head.appendChild(Object.assign(document.createElement('meta'), {name: 'robots'}));
    robots.content = 'noindex';
  }
  status.hidden = true;
  output.hidden = false;
  renderProviderProfile(output, provider);
}
load().catch((error) => { status.textContent = error.message; });
