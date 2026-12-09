// Kopiert supabase/functions/_shared/sponti-mail.ts neben jede Mail-Funktion.
// Grund: Beim Deploy über das Supabase-Dashboard kann eine Funktion nicht aus
// _shared importieren, darum braucht jede Funktion ihre eigene Kopie.
//
//   npm run sync:mail    Kopien aus _shared neu schreiben
//   npm run check:mail   nur prüfen, ob alle Kopien aktuell sind (Exit-Code 1 wenn nicht)
//
// Nur _shared/sponti-mail.ts bearbeiten, nie die Kopien.
import {readFileSync, writeFileSync, readdirSync, existsSync} from "node:fs";
import {join} from "node:path";

const root = new URL("../supabase/functions/", import.meta.url).pathname;
const source = join(root, "_shared", "sponti-mail.ts");
const header = "// AUTOMATISCH ERZEUGT aus supabase/functions/_shared/sponti-mail.ts – nicht hier bearbeiten.\n// Ändern: _shared/sponti-mail.ts anpassen, dann `npm run sync:mail`.\n";
const expected = header + readFileSync(source, "utf8");
const check = process.argv.includes("--check");

const targets = readdirSync(root, {withFileTypes: true})
  .filter((d) => d.isDirectory() && d.name !== "_shared")
  .map((d) => join(root, d.name, "sponti-mail.ts"))
  .filter((f) => existsSync(f));

let stale = 0;
for (const file of targets) {
  const current = readFileSync(file, "utf8");
  if (current === expected) continue;
  if (check) {
    console.error(`veraltet: ${file.replace(root, "supabase/functions/")}`);
    stale++;
  } else {
    writeFileSync(file, expected);
    console.log(`aktualisiert: ${file.replace(root, "supabase/functions/")}`);
  }
}
if (check && stale) {
  console.error(`${stale} Kopie(n) weichen von _shared ab. Bitte \`npm run sync:mail\` ausführen.`);
  process.exit(1);
}
console.log(check ? `Alle ${targets.length} Kopien aktuell.` : `${targets.length} Kopien geprüft.`);
