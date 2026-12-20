import { useState } from "react";
import { Check, ChevronDown, ChevronUp, Clipboard, Download, ShieldAlert, ShieldCheck, Volume2 } from "lucide-react";
import { toast } from "sonner";
import { TRANSLATIONS, translate, type AppLanguage, type TranslationKey } from "@/data/translations";
import { extractUrls, defangUrl } from "@/lib/linkInspector";
import type { CategoryKey, RiskFlag, ScanResult } from "@/lib/loanScanner";

const CATEGORY_LABELS: Record<CategoryKey, TranslationKey> = {
  urgency: "catUrgency",
  fees: "catFees",
  links: "catLinks",
  sensitive: "catSensitive",
  promises: "catPromises",
  impersonation: "catImpersonation",
  permissions: "catPermissions",
};

const CATEGORY_EXPLANATIONS: Record<CategoryKey, TranslationKey> = {
  urgency: "whyUrgency",
  fees: "whyFees",
  links: "whyLinks",
  sensitive: "whySensitive",
  promises: "whyPromises",
  impersonation: "whyImpersonation",
  permissions: "whyPermissions",
};

const FLAG_COLORS: Record<CategoryKey, string> = {
  urgency: "flag-urgency",
  fees: "flag-fees",
  links: "flag-links",
  sensitive: "flag-sensitive",
  promises: "flag-promises",
  impersonation: "flag-impersonation",
  permissions: "flag-permissions",
};

interface ScanResultsProps {
  text: string;
  result: ScanResult;
  language: AppLanguage;
}

function verdictKey(verdict: ScanResult["verdict"]): TranslationKey {
  if (verdict === "high") return "highVerdict";
  if (verdict === "suspicious") return "suspiciousVerdict";
  return "safeVerdict";
}

function summaryKey(verdict: ScanResult["verdict"]): TranslationKey {
  if (verdict === "high") return "highSummary";
  if (verdict === "suspicious") return "suspiciousSummary";
  return "safeSummary";
}

function verdictTone(verdict: ScanResult["verdict"]): string {
  if (verdict === "high") return "risk-high";
  if (verdict === "suspicious") return "risk-suspicious";
  return "risk-safe";
}

function categoryForFlag(flags: RiskFlag[], start: number, end: number): CategoryKey | null {
  return flags.find((flag) => flag.start <= start && flag.end >= end)?.category ?? null;
}

function HighlightedMessage({ text, result, language, onSelect }: ScanResultsProps & { onSelect: (flag: RiskFlag) => void }) {
  const urls = extractUrls(text);
  const boundaries = new Set<number>([0, text.length]);
  for (const flag of result.flags) {
    boundaries.add(flag.start);
    boundaries.add(flag.end);
  }
  for (const url of urls) {
    boundaries.add(url.start);
    boundaries.add(url.end);
  }
  const points = [...boundaries].toSorted((left, right) => left - right);
  return (
    <div className="whitespace-pre-wrap break-words text-sm leading-7 text-foreground">
      {points.slice(0, -1).map((start) => {
        const index = points.indexOf(start);
        const end = points[index + 1] ?? start;
        if (end <= start) return null;
        const raw = text.slice(start, end);
        const category = categoryForFlag(result.flags, start, end);
        const isUrl = urls.some((url) => url.start <= start && url.end >= end);
        const displayed = isUrl ? defangUrl(raw) : raw;
        if (!category) return <span key={`${start}-${end}`}>{displayed}</span>;
        const flag = result.flags.find((item) => item.category === category && item.start <= start && item.end >= end);
        if (!flag) return <span key={`${start}-${end}`}>{displayed}</span>;
        return (
          <button
            key={`${start}-${end}`}
            className={`phrase-highlight ${FLAG_COLORS[category]}`}
            onClick={() => onSelect(flag)}
            title={translate(language, CATEGORY_EXPLANATIONS[category])}
            type="button"
          >
            {displayed}
          </button>
        );
      })}
    </div>
  );
}

function createFamilyWarning(language: AppLanguage, result: ScanResult): string {
  const score = result.riskScore;
  if (language === "ta") {
    if (result.verdict === "safe") return `பாதுகாப்பு குறிப்பு: வலுவான மோசடி அறிகுறிகள் எதுவும் கண்டறியப்படவில்லை. இருந்தாலும் வங்கியின் அதிகாரப்பூர்வ வழியில் சரிபார்க்கவும். தகவல் குறிப்பு: 1930 · cybercrime.gov.in`;
    return `குடும்ப எச்சரிக்கை: இந்தச் செய்தியில் ${score}/100 ஆபத்து அறிகுறிகள் உள்ளன. இணைப்பைத் திறக்காதீர்கள்; OTP/PIN பகிராதீர்கள்; முன்பணம் செலுத்தாதீர்கள். வங்கியின் அதிகாரப்பூர்வ வழியில் சரிபார்க்கவும். தகவல் குறிப்பு: 1930 · cybercrime.gov.in`;
  }
  if (language === "tanglish") {
    if (result.verdict === "safe") return "Safety check note: Indha message-la strong scam signals kidaikkala. Aana bank-oda official channel-la verify pannunga. Reference mattum: 1930 · cybercrime.gov.in";
    return `Family warning: Indha message-la ${score}/100 risk signals irukku. Link open panna vendam; OTP/PIN share panna vendam; advance fee pay panna vendam. Bank-oda official channel-la verify pannunga. Reference: 1930 · cybercrime.gov.in`;
  }
  if (result.verdict === "safe") return "Safety check note: No strong scam signals found. Still verify through your bank’s official channel. Reference only: 1930 · cybercrime.gov.in";
  return `Family warning: This message showed ${score}/100 risk signals. Don’t open links, share OTP/PIN details, or pay an upfront fee. Verify with the bank through an official channel. Reference: 1930 · cybercrime.gov.in`;
}

function buildReport(text: string, result: ScanResult, language: AppLanguage): string {
  const scoreLabel = translate(language, "riskScore");
  const verdictLabel = translate(language, verdictKey(result.verdict));
  const categoryLines = result.categories
    .map((category) => `${translate(language, CATEGORY_LABELS[category.key])}: ${category.score}/100${category.triggers.length ? ` — ${category.triggers.join(", ")}` : ""}`)
    .join("\n");
  const safeText = text.replace(/(?:https?:\/\/|www\.)[^\s<>"'`]+|\b(?:[a-z0-9-]+\.)+(?:com|org|net|in|xyz|top|tk|ml|click|info|vip|buzz|co)(?:\/[^\s<>"'`]*)?/gi, (url) => defangUrl(url));
  return `LoanShield · FIN07\n${scoreLabel}: ${result.riskScore}/100\n${translate(language, "verdict")}: ${verdictLabel}\n${translate(language, "confidence")}: ${result.confidence}%\n\n${translate(language, "flagged")}:\n${safeText}\n\n${translate(language, "categoryBreakdown")}:\n${categoryLines}\n\n${translate(language, "stepOfficial")}\n\n${translate(language, "footer")}`;
}

export function ScanResults({ text, result, language }: ScanResultsProps) {
  const [selectedFlag, setSelectedFlag] = useState<RiskFlag | null>(null);
  const [expanded, setExpanded] = useState<Set<CategoryKey>>(() => new Set());
  const [checked, setChecked] = useState<Set<number>>(() => new Set());
  const t = (key: TranslationKey) => translate(language, key);
  const tone = verdictTone(result.verdict);
  const circumference = 2 * Math.PI * 48;
  const steps: TranslationKey[] = ["stepNoClick", "stepOtp", "stepFee", "stepVerify", "stepReport"];
  const warning = createFamilyWarning(language, result);

  const speak = () => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
      toast.error(t("speechUnavailable"));
      return;
    }
    const voiceList = window.speechSynthesis.getVoices();
    const locale = language === "ta" ? "ta-IN" : language === "tanglish" ? "en-IN" : "en-US";
    const regionalVoice = voiceList.find((voice) => voice.lang.toLowerCase().startsWith(locale.slice(0, 2)));
    const textToSpeak = language === "ta" && !regionalVoice
      ? `${result.riskScore} out of 100. Do not click links, pay an upfront fee, or share your OTP or PIN. Verify with your bank through an official channel.`
      : `${t(verdictKey(result.verdict))}. ${t(summaryKey(result.verdict))}`;
    if (language === "ta" && !regionalVoice) toast.info(t("speechRegional"));
    const utterance = new SpeechSynthesisUtterance(textToSpeak);
    utterance.lang = regionalVoice?.lang ?? (language === "ta" ? "en-IN" : locale);
    if (regionalVoice) utterance.voice = regionalVoice;
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(utterance);
  };

  const copyText = async (value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      toast.success(t("copied"));
    } catch {
      toast.error(t("pasteDenied"));
    }
  };

  const downloadReport = () => {
    const file = new Blob([buildReport(text, result, language)], { type: "text/plain;charset=utf-8" });
    const address = URL.createObjectURL(file);
    const downloadLink = document.createElement("a");
    downloadLink.href = address;
    downloadLink.download = "loanshield-scan-summary.txt";
    downloadLink.click();
    URL.revokeObjectURL(address);
  };

  return (
    <section className="scan-result-stack" aria-label={t("result")}>
      <article className={`panel verdict-panel ${tone}`}>
        <div className="verdict-copy">
          <div className="eyebrow">{t("result")}</div>
          <h2>{t(verdictKey(result.verdict))}</h2>
          <p>{t(summaryKey(result.verdict))}</p>
          <div className="verdict-meta">
            <span>{t("confidence")}</span>
            <strong>{result.confidence}%</strong>
            <span className="meta-divider" aria-hidden="true" />
            <span>{t("language")}: {t(result.language === "Tamil" ? "languageTamil" : result.language === "Tanglish" ? "languageTanglish" : result.language === "Mixed" ? "languageMixed" : "languageEnglish")}</span>
          </div>
          <button className="button button-secondary speak-button" onClick={speak} type="button">
            <Volume2 size={16} aria-hidden="true" /> {t("readAloud")}
          </button>
        </div>
        <div className="risk-gauge" aria-label={`${t("riskScore")}: ${result.riskScore} out of 100`} role="img">
          <svg viewBox="0 0 112 112" aria-hidden="true">
            <circle className="gauge-track" cx="56" cy="56" r="48" />
            <circle
              className="gauge-value"
              cx="56"
              cy="56"
              r="48"
              strokeDasharray={circumference}
              strokeDashoffset={circumference * (1 - result.riskScore / 100)}
            />
          </svg>
          <div className="gauge-number"><strong>{result.riskScore}</strong><span>/100</span></div>
          <span className="gauge-label">{t("riskScore")}</span>
        </div>
      </article>

      <article className="panel result-detail">
        <div className="section-heading">
          <div>
            <div className="eyebrow">{t("why")}</div>
            <h3>{t("flagged")}</h3>
          </div>
          <span className="subtle-counter">{result.flags.length} {t("categories").split(" ")[0] === "7" ? (language === "ta" ? "அறிகுறிகள்" : "signals") : "signals"}</span>
        </div>
        <p className="inspector-hint">{t("flagsHelp")}</p>
        <div className="message-inspector">
          <HighlightedMessage text={text} result={result} language={language} onSelect={setSelectedFlag} />
        </div>
        {selectedFlag && (
          <div className="explanation-callout" role="status">
            <span className={`flag-dot ${FLAG_COLORS[selectedFlag.category]}`} aria-hidden="true" />
            <div><strong>{selectedFlag.phrase}</strong><p>{t(CATEGORY_EXPLANATIONS[selectedFlag.category])}</p></div>
            <button type="button" className="icon-button" onClick={() => setSelectedFlag(null)} aria-label={t("clear")}>×</button>
          </div>
        )}
        {result.trustSignals.length > 0 && (
          <div className="trust-notes">
            {result.trustSignals.map((signal) => {
              const label = signal === "disclaimer" ? "whyDisclaimer" : signal === "informational" ? "whyInformation" : "whyNoPressure";
              return <div key={signal}><ShieldCheck size={15} aria-hidden="true" /><span>{t(label)}</span></div>;
            })}
          </div>
        )}
      </article>

      <article className="panel">
        <div className="section-heading">
          <div><div className="eyebrow">{t("categories")}</div><h3>{t("categoryBreakdown")}</h3></div>
          <span className="subtle-counter">{result.categories.filter((category) => category.score > 0).length} {t("triggered")}</span>
        </div>
        <div className="category-list">
          {result.categories.map((category) => {
            const isExpanded = expanded.has(category.key);
            const rowTone = category.score >= 60 ? "bar-high" : category.score >= 30 ? "bar-suspicious" : "bar-safe";
            return (
              <div className="category-row" key={category.key}>
                <button
                  type="button"
                  className="category-toggle"
                  onClick={() => setExpanded((previous) => {
                    const next = new Set(previous);
                    if (next.has(category.key)) next.delete(category.key);
                    else next.add(category.key);
                    return next;
                  })}
                  aria-expanded={isExpanded}
                >
                  <span className="category-label">{t(CATEGORY_LABELS[category.key])}</span>
                  <span className="category-meter"><span className={rowTone} style={{ width: `${category.score}%` }} /></span>
                  <span className="category-score">{category.score}</span>
                  {isExpanded ? <ChevronUp size={15} aria-hidden="true" /> : <ChevronDown size={15} aria-hidden="true" />}
                </button>
                {isExpanded && (
                  <div className="trigger-list">
                    {category.triggers.length > 0
                      ? category.triggers.map((trigger) => <span className="trigger-chip" key={trigger}>{trigger}</span>)
                      : <span className="muted-copy">{t("noTriggers")}</span>}
                    {category.triggers.length > 0 && <p>{t(CATEGORY_EXPLANATIONS[category.key])}</p>}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </article>

      <article className="panel safe-steps-panel">
        <div className="section-heading"><div><div className="eyebrow">{t("recommendedActions")}</div><h3>{t("nextSteps")}</h3></div><ShieldAlert size={20} aria-hidden="true" /></div>
        <div className="safe-step-list">
          {steps.map((step, index) => {
            const isChecked = checked.has(index);
            return (
              <label className={`safe-step ${isChecked ? "is-checked" : ""}`} key={step}>
                <input
                  type="checkbox"
                  checked={isChecked}
                  onChange={() => setChecked((previous) => {
                    const next = new Set(previous);
                    if (next.has(index)) next.delete(index);
                    else next.add(index);
                    return next;
                  })}
                />
                <span className="custom-check"><Check size={13} aria-hidden="true" /></span>
                <span>{t(step)}</span>
              </label>
            );
          })}
        </div>
        <p className="official-reference">{t("stepOfficial")}</p>
      </article>

      <article className="panel share-panel">
        <div className="section-heading"><div><div className="eyebrow">{t("familyWarning")}</div><h3>{t("familyWarning")}</h3></div><Clipboard size={18} aria-hidden="true" /></div>
        <p className="family-warning">{warning}</p>
        <div className="action-row">
          <button className="button button-secondary" onClick={() => void copyText(warning)} type="button"><Clipboard size={15} aria-hidden="true" />{t("copyWarning")}</button>
          <button className="button button-secondary" onClick={() => void copyText(buildReport(text, result, language))} type="button"><Clipboard size={15} aria-hidden="true" />{t("copyReport")}</button>
          <button className="button button-secondary" onClick={downloadReport} type="button"><Download size={15} aria-hidden="true" />{t("download")}</button>
        </div>
      </article>
      <p className="local-only-note"><ShieldCheck size={14} aria-hidden="true" /> {TRANSLATIONS[language].bytesSent}</p>
    </section>
  );
}