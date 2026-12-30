// Explicit owner-only SMTP smoke test; never called by the normal build or a route.
import { registerHooks } from "node:module";
if (process.argv[2] !== "--send-to-owner" ||
    process.env.VERCEL_ENV !== "preview" ||
    process.env.VERCEL_GIT_COMMIT_REF !== "legal/eu-de-at-consumer-law") {
  console.error("[eu-smtp-smoke] Refused outside explicitly selected preview.");
  process.exit(2);
}
const src = new URL("../src/", import.meta.url);
registerHooks({resolve(specifier, context, nextResolve) {
  if (specifier.startsWith("@/")) return nextResolve(new URL(specifier.slice(2)+".ts",src).href,context);
  if (context.parentURL?.startsWith(src.href) && specifier.startsWith(".") && !/\.[a-z]+$/i.test(specifier)) return nextResolve(specifier+".ts",context);
  return nextResolve(specifier,context);
}});
const timer = setTimeout(() => {console.error("[eu-smtp-smoke] SMTP timeout");process.exit(3);},45000);
try {
  const {sendMail} = await import("../src/lib/mailer.ts");
  const {createEuContractSnapshot} = await import("../src/lib/eu-contract-snapshot.ts");
  const {prepareStripeOrder} = await import("../src/lib/eu-live-order.ts");
  const selection = {plan:"professional",interfaceLanguage:"de",documentLanguage:"de",addons:[],paymentChannel:"stripe"};
  const attachments = ["DE","AT"].map(market=>({
    filename:"EliteCV-TEST-Vertrag-"+market+".txt",
    content:"TEST – kein Vertrag, keine Zahlung, keine echten Kundendaten.\n\n"+
      createEuContractSnapshot(market,prepareStripeOrder(market,selection).quote),
    contentType:"text/plain; charset=utf-8",
  }));
  const result = await sendMail({
    to:"info@elitecv.ch",replyTo:"info@elitecv.ch",
    subject:"[EliteCV SMTP TEST] DE/AT Vertragsanlagen",
    text:"Interner technischer Test mit fiktiven Bestellinformationen. Kein Auftrag, keine Zahlung.",
    attachments,
  });
  if (!Array.isArray(result.accepted) || !result.accepted.some(x=>String(x).toLowerCase()==="info@elitecv.ch") || result.rejected?.length) {
    console.error("[eu-smtp-smoke] Recipient not accepted");process.exitCode=4;
  } else {
    console.log("[eu-smtp-smoke] SMTP accepted owner recipient; 2 contract attachments submitted");
  }
} catch(error) {
  // Never log credentials, message bodies, recipient data, or server replies.
  const code = typeof error?.code === "string" && /^[A-Z0-9_]{1,30}$/.test(error.code) ? error.code : "UNKNOWN";
  const responseCode = Number.isInteger(error?.responseCode) ? error.responseCode : "-";
  console.error("[eu-smtp-smoke] Failed:",code,"SMTP status:",responseCode);
  process.exitCode=1;
} finally {clearTimeout(timer);}
