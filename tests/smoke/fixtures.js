// Gemeinsame Test-Hilfen: Alle Aufrufe an Supabase, Stripe und Cloudflare werden im
// Browser abgefangen. Die Smoke-Tests erzeugen deshalb nie echte Buchungen, Konten,
// Zahlungen oder E-Mails – sie prüfen nur, ob die Seiten richtig funktionieren.
import {test as base, expect} from '@playwright/test';

export const SUPABASE = 'https://ehifskiigrfpxeiruyxr.supabase.co';
export const TURNSTILE_TOKEN = 'smoke-test-turnstile-token';

// Kleiner Ersatz für Cloudflare Turnstile: liefert sofort ein Test-Token.
const fakeTurnstile = `window.turnstile={
  render(el,opts){setTimeout(()=>opts.callback&&opts.callback(${JSON.stringify(TURNSTILE_TOKEN)}),10);return 'w1';},
  reset(){},remove(){}
};`;

export function futureDate(days = 7) {
  const d = new Date(Date.now() + days * 86_400_000);
  d.setUTCHours(17, 0, 0, 0);
  return d.toISOString();
}

export function makeCourse(overrides = {}) {
  return {
    id: '11111111-2222-4333-8444-555555555555',
    title: 'Smoke-Test Yoga am Abend',
    description: 'Testkurs für automatische Smoke-Tests.',
    category: 'yoga-wellness',
    region: 'zug',
    venue: 'Zug, Teststrasse 1',
    starts_at: futureDate(),
    price: 25,
    seats: 5,
    booking_url: '',
    ticket_type: null,
    meeting_point: null,
    cancellation_policy: null,
    additional_info: null,
    accessibility: null,
    help_info: null,
    similar_experiences: null,
    ...overrides,
  };
}

export const test = base.extend({
  // backend.handle('POST', '/rest/v1/rpc/xyz', handler) setzt eine Antwort,
  // backend.calls listet alle Supabase-Aufrufe (Methode, Pfad, JSON-Body).
  backend: async ({page}, use) => {
    const handlers = [];
    const calls = [];
    const unexpected = [];

    await page.route(/^https:\/\/challenges\.cloudflare\.com\//, route =>
      route.fulfill({contentType: 'text/javascript', body: fakeTurnstile}));

    await page.route(`${SUPABASE}/**`, async route => {
      const request = route.request();
      const url = new URL(request.url());
      let body = null;
      try { body = request.postDataJSON(); } catch { body = request.postData(); }
      const call = {method: request.method(), path: url.pathname, search: url.search, body};
      if (call.method === 'OPTIONS') return route.fulfill({status: 204, headers: cors});
      calls.push(call);
      const handler = handlers.find(h => h.method === call.method && h.path.test(call.path));
      if (handler) {
        const result = await handler.reply(call);
        return route.fulfill({status: result.status ?? 200, headers: {...cors, 'content-type': 'application/json'},
          body: JSON.stringify(result.json ?? {})});
      }
      // Unbekannte Lesezugriffe bekommen eine leere Antwort, alles andere fällt auf.
      if (call.method === 'GET' || call.method === 'HEAD') {
        return route.fulfill({status: 200, headers: {...cors, 'content-type': 'application/json'},
          body: url.pathname.startsWith('/auth/') ? '{}' : '[]'});
      }
      unexpected.push(call);
      return route.fulfill({status: 500, headers: {...cors, 'content-type': 'application/json'},
        body: JSON.stringify({message: 'Im Smoke-Test nicht erwartet: ' + call.method + ' ' + call.path})});
    });

    // Alle anderen externen Dienste (Schriften, CDN, Stripe, Analytics) werden blockiert.
    await page.route(url => !/^(http:\/\/localhost|https:\/\/challenges\.cloudflare\.com|https:\/\/ehifskiigrfpxeiruyxr\.supabase\.co)/.test(url.href),
      route => route.abort());

    const backend = {
      calls,
      handle(method, path, reply) {
        handlers.unshift({method, path: typeof path === 'string' ? new RegExp('^' + path + '$') : path,
          reply: typeof reply === 'function' ? reply : () => ({json: reply})});
      },
      callsTo(path) { return calls.filter(c => c.path === path); },
    };
    await use(backend);
    expect(unexpected, 'Unerwartete schreibende Supabase-Aufrufe').toEqual([]);
  },

  // Schlägt fehl, wenn auf der Seite ein JavaScript-Fehler auftritt.
  page: async ({page}, use) => {
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await use(page);
    expect(errors, 'JavaScript-Fehler auf der Seite').toEqual([]);
  },
});

const cors = {
  'access-control-allow-origin': '*',
  'access-control-allow-headers': '*',
  'access-control-allow-methods': 'GET,POST,PATCH,DELETE,OPTIONS',
};

export {expect};
