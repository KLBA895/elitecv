// Pure validation of consumer consent, application fields and document count.
// No database credentials or side effects are needed to test this module.
export const EU_IMMEDIATE_CONSENT_VERSION = "eu-2026-12-30-v1";

const detailLimits = {
  applicationType: 30, jobSource: 30, company: 200, targetRole: 200,
  companyWebsite: 2000, jobText: 20000, jobLink: 2000,
  linkedinUrl: 2000, interviewDate: 30, message: 8000,
} as const;

export type EuDetails = {fields: Record<string,string>; uploadCount: number};
type EuQuote = {plan: string; coverLetterLanguages: readonly string[]};

export function normalizeEuOrderDetails(value: unknown, uploadCount: unknown, quote: EuQuote): EuDetails {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new Error("Invalid order details");
  }
  const input = value as Record<string, unknown>;
  if (input.acceptedTerms !== true || input.earlyServiceStart !== true || input.acknowledgeRightLoss !== true || Object.keys(input).some(
    k => !["acceptedTerms","earlyServiceStart","acknowledgeRightLoss"].includes(k) && !Object.prototype.hasOwnProperty.call(detailLimits, k)
  )) throw new Error("Invalid order details");
  // The timestamp is persisted separately as terms_accepted_at by the server.
  const details: Record<string, string> = { earlyServiceStart: "yes", acknowledgeRightLoss: "yes", legalConsentVersion: EU_IMMEDIATE_CONSENT_VERSION };
  for (const [field, max] of Object.entries(detailLimits)) {
    const v = input[field];
    if (v === undefined) continue;
    if (typeof v !== "string" || v.length > max) throw new Error("Invalid order details");
    if (v.trim()) details[field] = v.trim();
  }
  if (typeof uploadCount !== "number" || !Number.isSafeInteger(uploadCount) ||
      uploadCount < 0 || uploadCount > 10) throw new Error("Invalid file count");
  const interview = ["interviewPreparation","interviewSimulation","interviewSimulationAnalysis","interviewBundle"].includes(quote.plan);
  if (interview || quote.coverLetterLanguages.length > 0) {
    if (!details.company || !details.targetRole ||
        !["initiative","specific"].includes(details.applicationType ?? "")) throw new Error("Application details required");
    if (interview && (details.applicationType !== "specific" || uploadCount < 1)) throw new Error("Interview documents required");
    if (details.applicationType === "specific") {
      if (!["text","link","upload"].includes(details.jobSource ?? "") ||
          (details.jobSource === "text" && !details.jobText) ||
          (details.jobSource === "link" && !details.jobLink) ||
          (details.jobSource === "upload" && uploadCount < (interview ? 2 : 1))) throw new Error("Job advertisement required");
    }
  }
  for (const field of ["companyWebsite","jobLink","linkedinUrl"]) {
    if (!details[field]) continue;
    const url = new URL(details[field]);
    if (!["https:","http:"].includes(url.protocol) || url.username || url.password) throw new Error("Invalid URL");
  }
  return {fields:details,uploadCount};
}

