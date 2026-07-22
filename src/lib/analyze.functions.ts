import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

// ---------- Types ----------
export type RiskLevel = "Safe" | "Suspicious" | "High Risk";

export interface ChecklistItem {
  id: string;
  item: string;
  triggered: boolean;
  weight: number;
}

export interface VerificationResult {
  status: "verified" | "suspicious" | "unknown" | "warning";
  details: string;
}

export interface AnalyzeResult {
  riskLevel: RiskLevel;
  riskScore: number;
  confidence: number;
  checklist: ChecklistItem[];
  fraudIndicators: string[];
  highlightedPhrases: string[];
  companyName: string | null;
  recruiterEmail: string | null;
  companyVerification: VerificationResult;
  emailVerification: VerificationResult;
  aiExplanation: string;
  recommendations: string[];
  reportStatus: "eligible" | "not_eligible";
}

// ---------- Rule Definitions ----------
const CHECKLIST: { id: string; item: string; weight: number }[] = [
  { id: "fee", item: "Registration / Processing / Security Fee", weight: 25 },
  { id: "no_interview", item: "Selected Without Interview", weight: 20 },
  { id: "urgent", item: "Urgent Deadline / Pressure Tactics", weight: 15 },
  { id: "generic_email", item: "Generic Email Address (gmail/yahoo/etc.)", weight: 15 },
  { id: "messenger_only", item: "WhatsApp / Telegram Only Contact", weight: 10 },
  { id: "unrealistic_salary", item: "Unrealistic Salary Offer", weight: 10 },
  { id: "personal_docs", item: "Requests Personal Documents (Aadhaar/PAN/Passport)", weight: 10 },
  { id: "guaranteed_placement", item: "Guaranteed Placement Promise", weight: 10 },
  { id: "no_website", item: "Missing Official Company Website", weight: 5 },
  { id: "poor_grammar", item: "Poor Grammar / Spelling", weight: 5 },
];

const GENERIC_EMAIL_DOMAINS = new Set([
  "gmail.com", "yahoo.com", "yahoo.co.in", "outlook.com", "hotmail.com",
  "rediffmail.com", "aol.com", "protonmail.com", "icloud.com", "live.com",
  "zoho.com", "yandex.com", "mail.com",
]);

// ---------- Gemini Prompt ----------
const SYSTEM_PROMPT = `You are an expert cybersecurity analyst who specializes in detecting fraudulent internship and job offers targeting college students. Analyze the offer and return STRICT JSON only, matching the schema below. Do not include markdown fences or commentary.

Schema:
{
  "triggered": {
    "fee": boolean, "no_interview": boolean, "urgent": boolean,
    "generic_email": boolean, "messenger_only": boolean,
    "unrealistic_salary": boolean, "personal_docs": boolean,
    "guaranteed_placement": boolean, "no_website": boolean, "poor_grammar": boolean
  },
  "fraudIndicators": string[],           // short human-readable red flags found
  "highlightedPhrases": string[],        // exact substrings from the offer text to highlight (verbatim, case-preserving)
  "companyName": string | null,
  "recruiterEmail": string | null,
  "confidence": number,                  // 0-100 self-rated confidence
  "aiExplanation": string,               // 2-4 sentences, plain English, non-technical
  "recommendations": string[]            // 3-6 concrete actions the student should take
}`;

const analyzeInput = z.object({ offerText: z.string().trim().min(20).max(20000) });

// ---------- Helpers ----------
function computeGenericEmail(email: string | null): boolean {
  if (!email) return false;
  const domain = email.split("@")[1]?.toLowerCase();
  return !!domain && GENERIC_EMAIL_DOMAINS.has(domain);
}

function extractEmail(text: string): string | null {
  const m = text.match(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/);
  return m ? m[0] : null;
}

function riskLevelFor(score: number): RiskLevel {
  if (score >= 71) return "High Risk";
  if (score >= 31) return "Suspicious";
  return "Safe";
}

function verifyCompany(companyName: string | null, hasWebsiteInText: boolean): VerificationResult {
  if (!companyName) {
    return { status: "unknown", details: "Company name could not be identified in the offer." };
  }
  if (!hasWebsiteInText) {
    return {
      status: "warning",
      details: `No official website reference found for "${companyName}". Legitimate employers typically link to their careers page.`,
    };
  }
  return {
    status: "unknown",
    details: `Manually verify that "${companyName}" is a registered company via LinkedIn, MCA, or Google.`,
  };
}

function verifyEmail(email: string | null, companyName: string | null): VerificationResult {
  if (!email) return { status: "unknown", details: "No recruiter email address found in the offer." };
  const domain = email.split("@")[1]?.toLowerCase() ?? "";
  if (GENERIC_EMAIL_DOMAINS.has(domain)) {
    return {
      status: "suspicious",
      details: `Recruiter is using a generic email domain (${domain}). Professional recruiters use company-branded email addresses.`,
    };
  }
  if (companyName) {
    const clean = companyName.toLowerCase().replace(/[^a-z0-9]/g, "");
    const domainRoot = domain.split(".")[0] ?? "";
    if (clean && domainRoot && !clean.includes(domainRoot) && !domainRoot.includes(clean.slice(0, 4))) {
      return {
        status: "warning",
        details: `Email domain "${domain}" does not appear to match the company "${companyName}".`,
      };
    }
    return { status: "verified", details: `Email domain "${domain}" looks consistent with the company name.` };
  }
  return { status: "unknown", details: `Verify that "${domain}" is the official domain of the company.` };
}

const BASE_RECOMMENDATIONS: Record<RiskLevel, string[]> = {
  Safe: [
    "Still verify the company on LinkedIn and its official website before responding.",
    "Never share sensitive documents (Aadhaar, PAN, bank details) unless you've signed a formal offer.",
    "Cross-check the recruiter's identity via their company email.",
  ],
  Suspicious: [
    "Do NOT pay any fees — legitimate employers never charge candidates.",
    "Ask for a formal interview over a verifiable company channel.",
    "Search the company + recruiter name along with 'scam' on Google.",
    "Report the offer to your placement cell before proceeding.",
  ],
  "High Risk": [
    "Do NOT respond, pay, or share any personal documents.",
    "Block the sender on WhatsApp / Telegram / SMS.",
    "Report the offer to your placement cell and to cybercrime.gov.in.",
    "Warn your peers — share this analysis with your batch group.",
    "If you already paid, contact your bank immediately to attempt a reversal.",
  ],
};

// ---------- Server Function ----------
export const analyzeOffer = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) => analyzeInput.parse(data))
  .handler(async ({ data }): Promise<AnalyzeResult> => {
    const apiKey = process.env.LOVABLE_API_KEY;
    if (!apiKey) throw new Error("AI service unavailable (missing LOVABLE_API_KEY).");

    const offerText = data.offerText;

    // Ask Gemini
    const res = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({
        model: "google/gemini-2.5-flash",
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: SYSTEM_PROMPT },
          { role: "user", content: `Analyze this offer:\n\n"""${offerText}"""` },
        ],
      }),
    });

    if (!res.ok) {
      const errText = await res.text();
      console.error(`[analyzeOffer] Gateway error ${res.status}: ${errText}`);
      if (res.status === 429) throw new Error("Too many requests. Please wait a moment and try again.");
      if (res.status === 402) throw new Error("AI credits exhausted. Please add credits to continue.");
      throw new Error("AI analysis failed. Please try again.");
    }

    const payload = (await res.json()) as {
      choices?: { message?: { content?: string } }[];
    };
    const raw = payload.choices?.[0]?.message?.content ?? "{}";

    let parsed: {
      triggered?: Record<string, boolean>;
      fraudIndicators?: string[];
      highlightedPhrases?: string[];
      companyName?: string | null;
      recruiterEmail?: string | null;
      confidence?: number;
      aiExplanation?: string;
      recommendations?: string[];
    } = {};
    try {
      parsed = JSON.parse(raw);
    } catch {
      console.error("[analyzeOffer] Failed to parse Gemini JSON:", raw);
    }

    const triggered = parsed.triggered ?? {};

    // Deterministic overrides
    const extractedEmail = parsed.recruiterEmail ?? extractEmail(offerText);
    const hasWebsite = /(https?:\/\/|www\.)[^\s]+/i.test(offerText);
    const forcedGeneric = computeGenericEmail(extractedEmail);
    if (forcedGeneric) triggered.generic_email = true;
    if (!hasWebsite) triggered.no_website = true;

    // Build checklist + score
    const checklist: ChecklistItem[] = CHECKLIST.map((c) => ({
      id: c.id,
      item: c.item,
      weight: c.weight,
      triggered: Boolean(triggered[c.id]),
    }));
    const rawScore = checklist.filter((c) => c.triggered).reduce((s, c) => s + c.weight, 0);
    const riskScore = Math.min(100, rawScore);
    const riskLevel = riskLevelFor(riskScore);

    // Highlighted phrases: only keep those that actually appear in the text
    const highlightedPhrases = (parsed.highlightedPhrases ?? [])
      .filter((p) => typeof p === "string" && p.length > 2 && offerText.toLowerCase().includes(p.toLowerCase()))
      .slice(0, 15);

    const fraudIndicators = (parsed.fraudIndicators ?? []).filter((s) => typeof s === "string").slice(0, 12);

    const companyName = parsed.companyName ?? null;
    const companyVerification = verifyCompany(companyName, hasWebsite);
    const emailVerification = verifyEmail(extractedEmail, companyName);

    const aiExplanation =
      parsed.aiExplanation?.trim() ||
      "The analysis could not produce a detailed explanation. Please review the checklist and highlighted phrases carefully.";

    const geminiRecs = (parsed.recommendations ?? []).filter((s) => typeof s === "string");
    const recommendations = geminiRecs.length >= 3 ? geminiRecs.slice(0, 6) : BASE_RECOMMENDATIONS[riskLevel];

    const confidence = Math.min(100, Math.max(0, Math.round(parsed.confidence ?? 80)));

    return {
      riskLevel,
      riskScore,
      confidence,
      checklist,
      fraudIndicators,
      highlightedPhrases,
      companyName,
      recruiterEmail: extractedEmail,
      companyVerification,
      emailVerification,
      aiExplanation,
      recommendations,
      reportStatus: riskLevel === "High Risk" ? "eligible" : "not_eligible",
    };
  });
