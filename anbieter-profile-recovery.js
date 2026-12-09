// Self-service recovery when an authenticated provider login no longer has a provider profile.
// New applications always remain pending until an administrator approves them in the CRM.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.117.2";

const supabase = createClient(
  "https://ehifskiigrfpxeiruyxr.supabase.co",
  "sb_publishable_ne8xIO5aoko5eW4ONLfBRQ_uyfBBhYy",
  { auth: { storageKey: "sponti-provider-auth", persistSession: true, autoRefreshToken: true } }
);
const box = document.querySelector("[data-provider-recovery]");
const form = box?.querySelector("[data-provider-recovery-form]");
const info = box?.querySelector("[data-recovery-message]");
const emailLabel = box?.querySelector("[data-recovery-email]");
const newAccount = box?.querySelector("[data-provider-new-account]");
const legacyStatus = document.querySelector("[data-provider-status]");
function hideOldMissingProfileError() {
  if (box?.hidden || !legacyStatus) return;
  if ((legacyStatus.textContent || "").includes("noch kein Anbieterprofil verfügbar") && !legacyStatus.hidden)
    legacyStatus.hidden = true;
}
if (legacyStatus) new MutationObserver(hideOldMissingProfileError)
  .observe(legacyStatus, { attributes:true, childList:true, subtree:true, characterData:true });

let currentUser = null;
let autoSubmitted = false;
const PENDING_KEY = "sponti-pending-provider-application";
// Anbieter-Anfrage, die bei der Registrierung lokal gemerkt wurde (z. B. wenn die
// E-Mail schon ein Kundenkonto hatte und Supabase die Angaben deshalb verworfen hat).
function readPending(email) {
  try {
    const item = JSON.parse(localStorage.getItem(PENDING_KEY) || "null");
    if (!item || !item.details || String(item.email || "") !== String(email || "").toLowerCase()) return null;
    if (Date.now() - Number(item.at || 0) > 30 * 24 * 3600 * 1000) { localStorage.removeItem(PENDING_KEY); return null; }
    return item.details;
  } catch { return null; }
}
function clearPending() { try { localStorage.removeItem(PENDING_KEY); } catch {} }
let checking = false;

function setMessage(message, error = false) {
  if (!info) return;
  info.textContent = message;
  info.setAttribute("role", error ? "alert" : "status");
}
function prefill(account) {
  if (!account || !form) return;
  const keys = { company:"company", contact:"contact", phone:"phone", location:"location", category:"category", offer_type:"offer_type" };
  for (const [field, source] of Object.entries(keys)) {
    if (account[source] && form.elements[field] && !form.elements[field].value)
      field === "category" && window.SpontiOtherOptions ? window.SpontiOtherOptions.setValue(form.elements[field], account[source]) : form.elements[field].value = account[source];
  }
}
async function refresh() {
  if (!box || checking) return;
  checking = true;
  try {
    const { data: { user }, error: userError } = await supabase.auth.getUser();
    if (userError || !user) { currentUser = null; box.hidden = true; return; }
    currentUser = user;
    const { data: existing, error: profileError } = await supabase.from("provider_profiles")
      .select("user_id").eq("user_id", user.id).maybeSingle();
    if (profileError) throw profileError;
    if (existing) { box.hidden = true; clearPending(); return; }
    box.hidden = false;
    hideOldMissingProfileError();
    emailLabel.textContent = user.email || "deinem bestehenden Login";
    // This RPC only links an existing CRM record with the same verified login email.
    // Without a CRM record it returns saved=false; no new applicant is created on page load.
    const { data: account, error: accountError } = await supabase.rpc("provider_account");
    if (accountError) {
      setMessage("Dein bestehendes Konto konnte nicht automatisch zugeordnet werden. Falls dein CRM-Eintrag gelöscht wurde, kannst du das Profil unten erneut einrichten. Bei einer doppelten Zuordnung kontaktiere Sponti.", true);
    } else if (account?.saved) {
      prefill(account);
      setMessage("Dein bestehender Login ist erkannt. Ergänze die Angaben, um dein Anbieterprofil wieder einzurichten.");
    } else {
      const pending = readPending(user.email);
      if (pending) {
        prefill(pending);
        if (!autoSubmitted && form.checkValidity()) {
          autoSubmitted = true;
          setMessage("Deine Anbieter-Anfrage wird übermittelt …");
          form.requestSubmit();
          return;
        }
        setMessage("Prüfe deine Angaben und sende die Anfrage ab.");
      } else {
        // Angaben aus der Registrierung auf einem anderen Gerät: nur vorausfüllen, der Kontoinhaber schickt ab.
        let saved = null;
        try { const r = await supabase.rpc("sponti_my_pending_provider_application"); saved = r.error ? null : r.data; } catch {}
        if (saved && typeof saved === "object") {
          prefill(saved);
          setMessage("Deine Angaben aus der Anbieter-Registrierung sind schon eingetragen. Prüfe sie kurz und klicke auf «Anfrage senden».");
          return;
        }
        setMessage("Mit diesem Login ist noch kein Anbieterprofil verbunden. Fülle die Angaben aus, um dich als Kursanbieter zu bewerben – Sponti prüft deine Anfrage.");
      }
    }
  } catch (error) {
    box.hidden = false;
    setMessage("Der Profilstatus konnte nicht geprüft werden. Bitte melde dich erneut an oder kontaktiere Sponti.", true);
  } finally { checking = false; }
}
form?.addEventListener("submit", async event => {
  event.preventDefault();
  if (!form.reportValidity() || !currentUser) return;
  const save = form.querySelector("[type=submit]");
  save.disabled = true;
  setMessage("Dein Anbieterprofil wird eingerichtet …");
  try {
    const fd = new FormData(form);
    const company = String(fd.get("company") || "").trim();
    const contact = String(fd.get("contact") || "").trim();
    const location = String(fd.get("location") || "").trim();
    const phone = String(fd.get("phone") || "").trim();
    const category = String(fd.get("category") || "").trim();
    const offer_type = String(fd.get("offer_type") || "").trim();
    const { data: account, error: accountError } = await supabase.rpc("provider_account", {
      profile: { company, contact, location, phone, category, offer_type,
        description: "", public_location: location, public_enabled: false }
    });
    if (accountError) throw accountError;
    if (!account?.saved) throw new Error("Das Anbieterprofil konnte nicht im CRM zugeordnet werden.");
    const { data: existing, error: readError } = await supabase.from("provider_profiles")
      .select("user_id").eq("user_id", currentUser.id).maybeSingle();
    if (readError) throw readError;
    if (!existing) {
      const { error: insertError } = await supabase.from("provider_profiles").insert({
        user_id: currentUser.id, company, contact_name: contact, location, phone, category
      });
      if (insertError) throw insertError;
    }
    if (readPending(currentUser.email)) {
      // AGB wurden im Registrierungsformular bereits aktiv akzeptiert.
      try { await supabase.rpc("sponti_provider_accept_agb", { p_confirm: true, p_version: "2026-11-29" }); } catch {}
    }
    clearPending();
    try { await supabase.rpc("sponti_my_pending_provider_application", { p_clear: true }); } catch {}
    setMessage("Dein Profil wurde eingerichtet. Die Freigabe durch Sponti und Stripe Connect sind weiterhin erforderlich.");
    window.location.replace("/anbieter.html?profil=wiederhergestellt");
  } catch (error) {
    setMessage(error?.message || "Das Profil konnte nicht erstellt werden. Bitte versuche es erneut.", true);
  } finally { save.disabled = false; }
});
newAccount?.addEventListener("click", async () => {
  newAccount.disabled = true;
  try {
    // A separate login requires a different email; do not silently delete an existing account.
    const { error } = await supabase.auth.signOut({ scope: "local" });
    if (error) throw error;
    window.location.assign("/anbieter.html?mode=register");
  } catch (error) {
    newAccount.disabled = false;
    setMessage("Abmelden ist fehlgeschlagen. Bitte versuche es erneut.", true);
  }
});
supabase.auth.onAuthStateChange(() => { queueMicrotask(() => refresh()); });
refresh();
