import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { toast, Toaster } from "sonner";
import {
  ShieldCheck,
  ShieldAlert,
  ShieldX,
  Loader2,
  Sparkles,
  AlertTriangle,
  Mail,
  Building2,
  CheckCircle2,
  XCircle,
  Flag,
  Info,
  Send,
  Copy,
} from "lucide-react";
import { useServerFn } from "@tanstack/react-start";

import { analyzeOffer, type AnalyzeResult, type RiskLevel } from "@/lib/analyze.functions";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "ScamShield — Fake Internship Offer Detector" },
      {
        name: "description",
        content:
          "AI-powered detector that spots fake internship and job offers in seconds. Paste any offer to get a risk score, red flags, and safety recommendations.",
      },
      { property: "og:title", content: "ScamShield — Fake Internship Offer Detector" },
      {
        property: "og:description",
        content:
          "AI-powered detector that spots fake internship and job offers in seconds. Paste any offer to get a risk score, red flags, and safety recommendations.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Home,
});

const SAMPLE = `Dear Candidate,
Congratulations! You have been SELECTED for a Software Intern position at TechnoGlobal Solutions without any interview based on your resume.

Package: ₹9,50,000 per year + laptop
Joining: Immediate

To confirm your selection, please pay a refundable REGISTRATION FEE of ₹4,500 within 24 hours to secure your seat. Also share your Aadhaar card, PAN card and bank passbook.

Contact HR only on WhatsApp: +91-98xxxxxxxx
Reply from: hr.technoglobal2024@gmail.com`;

function Home() {
  const [offerText, setOfferText] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<AnalyzeResult | null>(null);
  const analyze = useServerFn(analyzeOffer);

  const chars = offerText.length;

  const onAnalyze = async () => {
    if (offerText.trim().length < 20) {
      toast.error("Please paste at least 20 characters of the offer.");
      return;
    }
    setLoading(true);
    setResult(null);
    try {
      const r = await analyze({ data: { offerText } });
      setResult(r);
      // scroll to results
      setTimeout(() => {
        document.getElementById("results")?.scrollIntoView({ behavior: "smooth", block: "start" });
      }, 60);
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Something went wrong.";
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen">
      <Toaster theme="dark" position="top-center" richColors />
      <Header />

      <main className="mx-auto max-w-6xl px-4 pb-24 pt-10 md:pt-16">
        <Hero />

        {/* Input Card */}
        <section className="glass-card mt-10 p-5 md:p-7">
          <label htmlFor="offer" className="mb-3 flex items-center gap-2 text-sm font-medium text-muted-foreground">
            <Sparkles className="h-4 w-4 text-primary" />
            Paste the internship / job offer text below
          </label>
          <textarea
            id="offer"
            value={offerText}
            onChange={(e) => setOfferText(e.target.value.slice(0, 20000))}
            placeholder="Paste the full WhatsApp, email, Telegram or LinkedIn offer here — including headers, contact info and any payment instructions."
            rows={10}
            className="w-full resize-y rounded-lg border border-border bg-input/60 p-4 font-mono text-sm leading-relaxed text-foreground outline-none ring-primary/40 transition focus:ring-2"
          />
          <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 text-xs text-muted-foreground">
              <span>{chars.toLocaleString()} / 20,000 chars</span>
              <button
                type="button"
                onClick={() => setOfferText(SAMPLE)}
                className="rounded-md border border-border px-2.5 py-1 text-xs text-foreground/80 transition hover:border-primary/60 hover:text-primary"
              >
                Try a sample scam
              </button>
              {offerText && (
                <button
                  type="button"
                  onClick={() => {
                    setOfferText("");
                    setResult(null);
                  }}
                  className="rounded-md border border-border px-2.5 py-1 text-xs text-foreground/80 transition hover:border-destructive/60 hover:text-destructive"
                >
                  Clear
                </button>
              )}
            </div>
            <button
              onClick={onAnalyze}
              disabled={loading || offerText.trim().length < 20}
              className="btn-glow inline-flex items-center gap-2 rounded-xl bg-primary px-6 py-3 text-sm font-semibold text-primary-foreground transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Analyzing offer...
                </>
              ) : (
                <>
                  <ShieldCheck className="h-4 w-4" />
                  Analyze Offer
                </>
              )}
            </button>
          </div>
          {loading && (
            <div className="mt-4 h-1.5 w-full overflow-hidden rounded-full bg-secondary">
              <div className="animate-shimmer h-full w-full" />
            </div>
          )}
        </section>

        {/* Results */}
        {result && (
          <section id="results" className="mt-12 space-y-6">
            <ResultsHeader result={result} />
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
              <RiskMeter result={result} />
              <div className="lg:col-span-2">
                <ChecklistCard result={result} />
              </div>
            </div>
            <HighlightedTextCard offerText={offerText} phrases={result.highlightedPhrases} />
            <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
              <VerificationCard
                icon={<Building2 className="h-5 w-5" />}
                title="Company Verification"
                name={result.companyName ?? "Unknown company"}
                status={result.companyVerification.status}
                details={result.companyVerification.details}
              />
              <VerificationCard
                icon={<Mail className="h-5 w-5" />}
                title="Recruiter Email"
                name={result.recruiterEmail ?? "No email detected"}
                status={result.emailVerification.status}
                details={result.emailVerification.details}
              />
            </div>
            <ExplanationCard result={result} />
            <RecommendationsCard result={result} />
            {result.reportStatus === "eligible" && (
              <ReportCard result={result} offerText={offerText} />
            )}
          </section>
        )}

        {!result && !loading && <FeaturesGrid />}
      </main>

      <Footer />
    </div>
  );
}

/* ---------- Header / Hero ---------- */

function Header() {
  return (
    <header className="border-b border-border/60 backdrop-blur-md">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4">
        <div className="flex items-center gap-2">
          <div className="grid h-9 w-9 place-items-center rounded-lg bg-primary/15 text-primary">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <div>
            <div className="text-sm font-semibold tracking-tight text-foreground">ScamShield</div>
            <div className="-mt-0.5 text-[11px] uppercase tracking-widest text-muted-foreground">
              Fake Offer Detector
            </div>
          </div>
        </div>
        <div className="hidden items-center gap-2 rounded-full border border-border bg-card/60 px-3 py-1.5 text-xs text-muted-foreground md:flex">
          <span className="h-2 w-2 rounded-full bg-safe animate-pulse-ring" />
          AI + rule-based defense · live
        </div>
      </div>
    </header>
  );
}

function Hero() {
  return (
    <div className="text-center">
      <div className="mx-auto inline-flex items-center gap-2 rounded-full border border-border bg-card/50 px-3 py-1 text-xs text-muted-foreground">
        <Sparkles className="h-3.5 w-3.5 text-primary" />
        Powered by Gemini · Community-defended
      </div>
      <h1 className="mt-6 text-4xl font-bold tracking-tight text-foreground md:text-6xl">
        Spot fake internship offers in <span className="text-primary text-glow">seconds</span>.
      </h1>
      <p className="mx-auto mt-4 max-w-2xl text-base text-muted-foreground md:text-lg">
        Paste any suspicious internship, job, or recruiter message and get an explainable risk
        score, red flags, and clear next steps — before you pay a rupee or share a document.
      </p>
    </div>
  );
}

/* ---------- Risk header / meter / checklist ---------- */

const RISK_UI: Record<
  RiskLevel,
  { color: string; ring: string; icon: React.ReactNode; label: string; bg: string }
> = {
  Safe: {
    color: "text-safe",
    ring: "stroke-safe",
    bg: "bg-safe/15 border-safe/40",
    icon: <ShieldCheck className="h-5 w-5" />,
    label: "Looks legitimate",
  },
  Suspicious: {
    color: "text-warn",
    ring: "stroke-warn",
    bg: "bg-warn/15 border-warn/40",
    icon: <ShieldAlert className="h-5 w-5" />,
    label: "Proceed with caution",
  },
  "High Risk": {
    color: "text-danger",
    ring: "stroke-danger",
    bg: "bg-danger/15 border-danger/40",
    icon: <ShieldX className="h-5 w-5" />,
    label: "Almost certainly a scam",
  },
};

function ResultsHeader({ result }: { result: AnalyzeResult }) {
  const ui = RISK_UI[result.riskLevel];
  return (
    <div className={`glass-card flex flex-wrap items-center justify-between gap-4 border p-5 ${ui.bg}`}>
      <div className="flex items-center gap-3">
        <span className={`grid h-11 w-11 place-items-center rounded-xl bg-background/40 ${ui.color}`}>
          {ui.icon}
        </span>
        <div>
          <div className="text-xs uppercase tracking-widest text-muted-foreground">Risk verdict</div>
          <div className={`text-2xl font-bold ${ui.color}`}>{result.riskLevel}</div>
          <div className="text-sm text-muted-foreground">{ui.label}</div>
        </div>
      </div>
      <div className="flex items-center gap-6">
        <div className="text-right">
          <div className="text-xs uppercase tracking-widest text-muted-foreground">Score</div>
          <div className={`text-2xl font-bold ${ui.color}`}>{result.riskScore}/100</div>
        </div>
        <div className="text-right">
          <div className="text-xs uppercase tracking-widest text-muted-foreground">AI confidence</div>
          <div className="text-2xl font-bold text-foreground">{result.confidence}%</div>
        </div>
      </div>
    </div>
  );
}

function RiskMeter({ result }: { result: AnalyzeResult }) {
  const ui = RISK_UI[result.riskLevel];
  const size = 200;
  const stroke = 16;
  const r = (size - stroke) / 2;
  const C = 2 * Math.PI * r;
  const pct = result.riskScore / 100;
  const offset = C * (1 - pct);

  return (
    <div className="glass-card p-6">
      <div className="mb-4 text-sm font-medium text-muted-foreground">Risk Meter</div>
      <div className="grid place-items-center">
        <div className="relative">
          <svg width={size} height={size} className="-rotate-90">
            <circle
              cx={size / 2}
              cy={size / 2}
              r={r}
              strokeWidth={stroke}
              className="stroke-secondary fill-none"
            />
            <circle
              cx={size / 2}
              cy={size / 2}
              r={r}
              strokeWidth={stroke}
              strokeLinecap="round"
              className={`${ui.ring} fill-none transition-all duration-1000`}
              strokeDasharray={C}
              strokeDashoffset={offset}
            />
          </svg>
          <div className="pointer-events-none absolute inset-0 grid place-items-center">
            <div className="text-center">
              <div className={`text-4xl font-bold ${ui.color}`}>{result.riskScore}</div>
              <div className="text-[11px] uppercase tracking-widest text-muted-foreground">
                / 100
              </div>
            </div>
          </div>
        </div>
      </div>
      <div className="mt-5 grid grid-cols-3 gap-2 text-center text-[10px] uppercase tracking-widest">
        <div className="rounded-md border border-safe/40 bg-safe/10 py-1.5 text-safe">Safe 0-30</div>
        <div className="rounded-md border border-warn/40 bg-warn/10 py-1.5 text-warn">Susp. 31-70</div>
        <div className="rounded-md border border-danger/40 bg-danger/10 py-1.5 text-danger">Risk 71+</div>
      </div>
    </div>
  );
}

function ChecklistCard({ result }: { result: AnalyzeResult }) {
  return (
    <div className="glass-card p-6">
      <div className="mb-4 flex items-center justify-between">
        <div className="text-sm font-medium text-muted-foreground">Smart Risk Checklist</div>
        <div className="text-xs text-muted-foreground">
          {result.checklist.filter((c) => c.triggered).length} of {result.checklist.length} triggered
        </div>
      </div>
      <ul className="grid grid-cols-1 gap-2 md:grid-cols-2">
        {result.checklist.map((c) => (
          <li
            key={c.id}
            className={`flex items-start justify-between gap-3 rounded-lg border px-3 py-2.5 text-sm transition ${
              c.triggered
                ? "border-danger/40 bg-danger/10 text-foreground"
                : "border-border bg-secondary/40 text-muted-foreground"
            }`}
          >
            <div className="flex items-start gap-2">
              {c.triggered ? (
                <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-danger" />
              ) : (
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-safe" />
              )}
              <span>{c.item}</span>
            </div>
            <span
              className={`shrink-0 rounded-md px-1.5 py-0.5 font-mono text-[11px] ${
                c.triggered ? "bg-danger/25 text-danger" : "bg-secondary text-muted-foreground"
              }`}
            >
              +{c.weight}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/* ---------- Highlighted text ---------- */

function HighlightedTextCard({
  offerText,
  phrases,
}: {
  offerText: string;
  phrases: string[];
}) {
  const html = useMemo(() => renderHighlighted(offerText, phrases), [offerText, phrases]);
  return (
    <div className="glass-card p-6">
      <div className="mb-3 flex items-center gap-2 text-sm font-medium text-muted-foreground">
        <AlertTriangle className="h-4 w-4 text-warn" />
        Suspicious phrases highlighted
      </div>
      {phrases.length === 0 ? (
        <p className="text-sm text-muted-foreground">No specific phrases were flagged in the text.</p>
      ) : (
        <div
          className="max-h-96 overflow-auto whitespace-pre-wrap rounded-lg border border-border bg-background/40 p-4 font-mono text-sm leading-relaxed"
          dangerouslySetInnerHTML={{ __html: html }}
        />
      )}
    </div>
  );
}

function escapeHtml(s: string) {
  return s.replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!,
  );
}

function renderHighlighted(text: string, phrases: string[]): string {
  if (phrases.length === 0) return escapeHtml(text);
  // Sort long to short so short phrases don't split longer ones
  const uniq = Array.from(new Set(phrases)).sort((a, b) => b.length - a.length);
  const pattern = new RegExp(
    "(" + uniq.map((p) => p.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|") + ")",
    "gi",
  );
  return escapeHtml(text).replace(new RegExp(pattern.source, "gi"), (m) => {
    return `<mark class="hl-danger">${escapeHtml(m)}</mark>`;
  });
}

/* ---------- Verification cards ---------- */

function VerificationCard({
  icon,
  title,
  name,
  status,
  details,
}: {
  icon: React.ReactNode;
  title: string;
  name: string;
  status: "verified" | "suspicious" | "unknown" | "warning";
  details: string;
}) {
  const statusUi: Record<typeof status, { color: string; label: string }> = {
    verified: { color: "text-safe border-safe/40 bg-safe/10", label: "Looks OK" },
    suspicious: { color: "text-danger border-danger/40 bg-danger/10", label: "Suspicious" },
    warning: { color: "text-warn border-warn/40 bg-warn/10", label: "Warning" },
    unknown: { color: "text-muted-foreground border-border bg-secondary/40", label: "Unverified" },
  };
  const s = statusUi[status];
  return (
    <div className="glass-card p-6">
      <div className="mb-3 flex items-center justify-between">
        <div className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
          <span className="text-primary">{icon}</span>
          {title}
        </div>
        <span className={`rounded-full border px-2.5 py-0.5 text-[11px] uppercase tracking-widest ${s.color}`}>
          {s.label}
        </span>
      </div>
      <div className="mb-2 truncate font-mono text-base text-foreground">{name}</div>
      <p className="text-sm text-muted-foreground">{details}</p>
    </div>
  );
}

/* ---------- Explanation / Recommendations ---------- */

function ExplanationCard({ result }: { result: AnalyzeResult }) {
  return (
    <div className="glass-card p-6">
      <div className="mb-3 flex items-center gap-2 text-sm font-medium text-muted-foreground">
        <Info className="h-4 w-4 text-primary" />
        Why we flagged this — Explainable AI
      </div>
      <p className="text-base leading-relaxed text-foreground/90">{result.aiExplanation}</p>
      {result.fraudIndicators.length > 0 && (
        <div className="mt-4 flex flex-wrap gap-2">
          {result.fraudIndicators.map((f, i) => (
            <span
              key={i}
              className="rounded-full border border-danger/40 bg-danger/10 px-3 py-1 text-xs text-danger"
            >
              {f}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

function RecommendationsCard({ result }: { result: AnalyzeResult }) {
  return (
    <div className="glass-card p-6">
      <div className="mb-4 flex items-center gap-2 text-sm font-medium text-muted-foreground">
        <ShieldCheck className="h-4 w-4 text-primary" />
        Recommended next steps
      </div>
      <ol className="space-y-2.5">
        {result.recommendations.map((r, i) => (
          <li key={i} className="flex items-start gap-3 text-sm text-foreground/90">
            <span className="mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full bg-primary/15 text-xs font-semibold text-primary">
              {i + 1}
            </span>
            <span>{r}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}

/* ---------- Report scam ---------- */

function ReportCard({ result, offerText }: { result: AnalyzeResult; offerText: string }) {
  const [comments, setComments] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const submit = async () => {
    setSubmitting(true);
    try {
      const { error } = await supabase.from("scam_reports").insert({
        company_name: result.companyName,
        recruiter_email: result.recruiterEmail,
        offer_text: offerText,
        risk_score: result.riskScore,
        risk_level: result.riskLevel,
        fraud_indicators: result.fraudIndicators,
        ai_explanation: result.aiExplanation,
        user_comments: comments || null,
      });
      if (error) throw error;
      setSubmitted(true);
      toast.success("Reported. Thank you for protecting other students!");
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Failed to submit report.";
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const copy = () => {
    navigator.clipboard.writeText(offerText);
    toast.success("Offer text copied.");
  };

  return (
    <div className="glass-card border-danger/40 bg-danger/5 p-6">
      <div className="mb-3 flex items-center gap-2 text-sm font-medium text-danger">
        <Flag className="h-4 w-4" />
        Report this scam
      </div>
      <p className="mb-4 text-sm text-foreground/90">
        This offer looks high-risk. Reporting it adds it to a community database that helps warn
        other students about the same recruiter and company.
      </p>

      {submitted ? (
        <div className="rounded-lg border border-safe/40 bg-safe/10 p-4 text-sm text-safe">
          ✓ Report submitted. You've helped protect the next student.
        </div>
      ) : (
        <>
          <div className="mb-4 grid grid-cols-1 gap-3 md:grid-cols-2">
            <MetaField label="Company" value={result.companyName ?? "—"} />
            <MetaField label="Recruiter email" value={result.recruiterEmail ?? "—"} mono />
            <MetaField label="Risk score" value={`${result.riskScore}/100`} />
            <MetaField label="Fraud indicators" value={`${result.fraudIndicators.length}`} />
          </div>
          <label className="mb-2 block text-xs uppercase tracking-widest text-muted-foreground">
            Add optional context
          </label>
          <textarea
            value={comments}
            onChange={(e) => setComments(e.target.value.slice(0, 1000))}
            rows={3}
            placeholder="e.g. Recruiter kept pressuring me on WhatsApp to pay ₹4500 within 24 hours."
            className="w-full rounded-lg border border-border bg-input/60 p-3 text-sm outline-none ring-primary/40 focus:ring-2"
          />
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={copy}
              className="inline-flex items-center gap-2 rounded-lg border border-border px-3 py-2 text-xs text-muted-foreground transition hover:text-foreground"
            >
              <Copy className="h-3.5 w-3.5" />
              Copy offer text
            </button>
            <button
              onClick={submit}
              disabled={submitting}
              className="inline-flex items-center gap-2 rounded-lg bg-danger px-5 py-2.5 text-sm font-semibold text-white transition hover:brightness-110 disabled:opacity-60"
            >
              {submitting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Send className="h-4 w-4" />
              )}
              Submit scam report
            </button>
          </div>
        </>
      )}
    </div>
  );
}

function MetaField({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  return (
    <div className="rounded-lg border border-border bg-background/40 p-3">
      <div className="text-[10px] uppercase tracking-widest text-muted-foreground">{label}</div>
      <div className={`mt-0.5 truncate text-sm text-foreground ${mono ? "font-mono" : ""}`}>
        {value}
      </div>
    </div>
  );
}

/* ---------- Feature grid (before any analysis) ---------- */

function FeaturesGrid() {
  const features = [
    {
      icon: <ShieldCheck className="h-5 w-5" />,
      title: "Explainable risk score",
      body: "A transparent 0-100 score built from 10 weighted red flags — never a black box.",
    },
    {
      icon: <Sparkles className="h-5 w-5" />,
      title: "AI + rule engine",
      body: "Gemini analyzes intent and tone while deterministic rules catch classic scam patterns.",
    },
    {
      icon: <Mail className="h-5 w-5" />,
      title: "Company & recruiter checks",
      body: "Validates recruiter email domains against generic providers and company mismatches.",
    },
    {
      icon: <Flag className="h-5 w-5" />,
      title: "Community defense",
      body: "One-click scam reporting builds a shared database that protects other students.",
    },
  ];
  return (
    <section className="mt-16 grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-4">
      {features.map((f) => (
        <div key={f.title} className="glass-card p-5">
          <div className="mb-3 grid h-9 w-9 place-items-center rounded-lg bg-primary/15 text-primary">
            {f.icon}
          </div>
          <div className="mb-1 font-semibold text-foreground">{f.title}</div>
          <p className="text-sm text-muted-foreground">{f.body}</p>
        </div>
      ))}
    </section>
  );
}

function Footer() {
  return (
    <footer className="border-t border-border/60 py-8 text-center text-xs text-muted-foreground">
      ScamShield · Educational tool — always verify offers independently before sharing money or documents.
    </footer>
  );
}
