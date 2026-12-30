import { sendMail } from "@/lib/mailer";
import { getMarketFromHost } from "@/lib/markets";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function reply(data: unknown, status = 200) {
  return Response.json(data, { status, headers: { "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" } });
}

export async function POST(request: Request) {
  const originHeader = request.headers.get("origin");
  let origin: URL;
  try { origin = new URL(originHeader ?? ""); } catch { return reply({ success: false }, 403); }
  if (origin.protocol !== "https:" && process.env.NODE_ENV !== "development") return reply({ success: false }, 403);
  if (origin.host.toLowerCase() !== (request.headers.get("host") ?? "").toLowerCase()) return reply({ success: false }, 403);

  const url = new URL(request.url);
  let market = getMarketFromHost(request.headers.get("host"));
  if (!market && process.env.VERCEL_ENV === "preview" && origin.hostname.endsWith(".vercel.app")) {
    const requested = url.searchParams.get("market");
    if (requested === "DE" || requested === "AT") market = requested;
  }
  if (market !== "DE" && market !== "AT") return reply({ success: false }, 404);
  if (!request.headers.get("content-type")?.toLowerCase().startsWith("application/json")) return reply({ success: false }, 415);

  try {
    const raw = await request.text();
    if (raw.length > 10000) return reply({ success: false }, 413);
    const body = JSON.parse(raw);
    if (!body || typeof body !== "object" || Array.isArray(body)) return reply({ success: false }, 400);
    const name = typeof body.name === "string" ? body.name.trim() : "";
    const email = typeof body.email === "string" ? body.email.trim() : "";
    const orderReference = typeof body.orderReference === "string" ? body.orderReference.trim() : "";
    const message = typeof body.message === "string" ? body.message.trim() : "";
    if (!name || name.length > 160 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254 ||
        !orderReference || orderReference.length > 100 || message.length > 2000) {
      return reply({ success: false, error: "Bitte prüfen Sie Ihre Angaben." }, 400);
    }
    const recipient = process.env.SMTP_USER?.trim();
    if (!recipient) return reply({ success: false, error: "Die Online-Funktion ist momentan nicht verfügbar. Bitte senden Sie Ihre Erklärung per E-Mail." }, 503);

    const receivedAt = new Date().toISOString();
    const country = market === "DE" ? "Deutschland" : "Österreich";
    const subject = `Widerruf/Rücktritt – ${country} – ${orderReference}`;
    const declaration = market === "DE"\n      ? `Hiermit widerrufe ich den Vertrag mit der Referenz ${orderReference}.`\n      : `Hiermit trete ich vom Vertrag mit der Referenz ${orderReference} zurück.`;\n    const details = [
      `Erklärung: ${declaration}`,\n      `Markt: ${country} (${market})`,
      `Name: ${name}`,
      `E-Mail: ${email}`,
      `Bestell-/Vertragsreferenz: ${orderReference}`,
      `Eingang (UTC): ${receivedAt}`,
      `Erklärung / zusätzliche Angaben: ${message || "(keine)"}`,
    ].join("\n");

    await sendMail({
      to: recipient,
      replyTo: email,
      subject,
      text: `Eine Erklärung zum Widerruf/Rücktritt wurde über das Online-Formular eingereicht.\n\n${details}`,
    });
    await sendMail({
      to: email,
      subject: "Eingangsbestätigung Ihrer Widerrufs-/Rücktrittserklärung – EliteCV",
      text: `Guten Tag ${name},\n\nwir bestätigen den Eingang Ihrer online übermittelten Widerrufs-/Rücktrittserklärung. Diese E-Mail bestätigt den Eingang Ihrer Erklärung, nicht die rechtliche Prüfung oder Anerkennung des Widerrufs/Rücktritts.\n\nÜbermittelte Angaben:\n${details}\n\nEingangszeitpunkt: ${receivedAt} (UTC)\n\nBitte bewahren Sie diese E-Mail als Nachweis auf.\n\nFreundliche Grüße\nEliteCV\ninfo@elitecv.ch`,
    });
    return reply({ success: true, receivedAt });
  } catch {
    return reply({ success: false, error: "Die Erklärung konnte nicht übermittelt werden. Bitte versuchen Sie es erneut oder senden Sie eine E-Mail an info@elitecv.ch." }, 503);
  }
}
