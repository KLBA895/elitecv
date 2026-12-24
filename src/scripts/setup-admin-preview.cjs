// Run from the elitecv project root. Creates development-only credentials.
const fs = require("node:fs");
const path = require("node:path");
const { randomBytes, createHash } = require("node:crypto");

function fail(message) { console.error(message); process.exit(1); }
try {
  const root = process.cwd();
  if (JSON.parse(fs.readFileSync(path.join(root, "package.json"), "utf8")).name !== "elitecv") {
    fail("Bitte im EliteCV-Hauptordner ausführen.");
  }
  const target = path.join(root, ".env.development.local");
  const ignore = fs.readFileSync(path.join(root, ".gitignore"), "utf8");
  if (!/^\.env\.development\.local\s*$/m.test(ignore)) fail(".env.development.local ist nicht in .gitignore eingetragen. Abbruch.");
  const keys = ["ELITECV_ADMIN_PREVIEW_PASSWORD_SHA256", "ELITECV_ADMIN_PREVIEW_SESSION_KEY"];
  for (const file of [".env.development.local", ".env.local", ".env.development", ".env"]) {
    const candidate = path.join(root, file);
    if (!fs.existsSync(candidate)) continue;
    const text = fs.readFileSync(candidate, "utf8");
    if (keys.some((key) => new RegExp("^\\s*(?:export\\s+)?" + key + "\\s*=", "m").test(text))) {
      fail("Testlogin-Schlüssel sind bereits in " + file + " vorhanden. Nichts geändert.");
    }
  }
  if (keys.some((key) => process.env[key] !== undefined)) fail("Testlogin-Schlüssel sind bereits in der Shell vorhanden. Nichts geändert.");
  const password = randomBytes(24).toString("base64url");
  const hash = createHash("sha256").update(password).digest("hex");
  const signingKey = randomBytes(32).toString("hex");
  fs.appendFileSync(target, "\n# EliteCV: ausschliesslich lokaler Admin-Testlogin\n" +
    keys[0] + "=" + hash + "\n" + keys[1] + "=" + signingKey + "\n", { mode: 0o600 });
  console.log("\nLokales Testpasswort (einmalige Anzeige):\n" + password + "\n");
  console.log("Privat aufbewahren. Nicht teilen und nicht in GitHub ablegen. Next.js neu starten.");
} catch {
  fail("Testlogin-Konfiguration konnte nicht sicher angelegt werden. Bitte Projektordner und Schreibrechte prüfen.");
}
