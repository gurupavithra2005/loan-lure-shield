import { useEffect, useMemo, useRef, useState } from "react";
import { CheckCircle2, Link2, LockKeyhole, MessageSquareText, Microscope, ShieldAlert, ShieldCheck, Sparkles } from "lucide-react";
import { Link } from "@tanstack/react-router";
import { toast } from "sonner";
import { Toaster } from "@/components/ui/sonner";
import { HistoryView, LinkInspectorView, SampleLibraryView, TestBenchView, type HistoryRecord } from "@/components/loan-shield/OtherViews";
import { ScanResults } from "@/components/loan-shield/ScanResults";
import { SYNTHETIC_SAMPLES } from "@/data/syntheticSamples";
import { TRANSLATIONS, translate, type AppLanguage, type TranslationKey } from "@/data/translations";
import { scanMessage } from "@/lib/loanScanner";
import { isRecentDuplicateScan, type RecentHistoryScan } from "@/lib/history";
import { Route } from "@/routes/index";

type TabId = "scanner" | "inspector" | "library" | "bench" | "history";

const TABS: Array<{ id: TabId; label: TranslationKey; icon: typeof MessageSquareText }> = [
  { id: "scanner", label: "scanner", icon: MessageSquareText },
  { id: "inspector", label: "inspector", icon: Link2 },
  { id: "library", label: "library", icon: Sparkles },
  { id: "bench", label: "testBench", icon: Microscope },
  { id: "history", label: "history", icon: LockKeyhole },
];

const HISTORY_STORAGE_KEY = "loanshield_history_v1";
const PRIVACY_STORAGE_KEY = "loanshield_summary_only_v1";

function safeTab(tab: string): TabId {
  return TABS.find((item) => item.id === tab)?.id ?? "scanner";
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isHistoryRecord(value: unknown): value is HistoryRecord {
  if (!isRecord(value)) return false;
  return typeof value["id"] === "string"
    && typeof value["riskScore"] === "number"
    && (value["verdict"] === "safe" || value["verdict"] === "suspicious" || value["verdict"] === "high")
    && typeof value["confidence"] === "number"
    && typeof value["summary"] === "string"
    && typeof value["createdAt"] === "string"
    && (value["message"] === undefined || typeof value["message"] === "string");
}

function readHistory(value: string | null): HistoryRecord[] {
  if (!value) return [];
  try {
    const parsed: unknown = JSON.parse(value);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isHistoryRecord).slice(0, 12);
  } catch {
    return [];
  }
}

function saveHistory(items: HistoryRecord[]) {
  try {
    window.localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(items));
  } catch {
    toast.error("This browser could not save local history. Scanning still works on this device.");
  }
}

function Navigation({ active, language, onSelect }: { active: TabId; language: AppLanguage; onSelect: (tab: TabId) => void }) {
  return (
    <nav className="app-tabs" aria-label="LoanShield views">
      {TABS.map(({ id, label, icon: Icon }) => (
        <button key={id} type="button" className={`app-tab ${active === id ? "is-active" : ""}`} aria-current={active === id ? "page" : undefined} onClick={() => onSelect(id)}>
          <Icon size={16} aria-hidden="true" /> <span>{translate(language, label)}</span>
        </button>
      ))}
    </nav>
  );
}

function riskSummary(result: ReturnType<typeof scanMessage>, language: AppLanguage): string {
  const key: TranslationKey = result.verdict === "high" ? "highSummary" : result.verdict === "suspicious" ? "suspiciousSummary" : "safeSummary";
  return translate(language, key);
}

export function LoanShieldApp() {
  const { tab: rawTab } = Route.useSearch();
  const navigate = Route.useNavigate();
  const activeTab = safeTab(rawTab);
  const [language, setLanguage] = useState<AppLanguage>("en");
  const [text, setText] = useState("");
  const [result, setResult] = useState<ReturnType<typeof scanMessage> | null>(null);
  const [history, setHistory] = useState<HistoryRecord[]>([]);
  const [summaryOnly, setSummaryOnly] = useState(false);
  const [storageReady, setStorageReady] = useState(false);
  const lastSavedScan = useRef<RecentHistoryScan | null>(null);
  const t = (key: TranslationKey) => translate(language, key);
  const detectedLanguage = useMemo(() => scanMessage(text).language, [text]);

  useEffect(() => {
    const storedHistory = readHistory(window.localStorage.getItem(HISTORY_STORAGE_KEY));
    const storedPrivacy = window.localStorage.getItem(PRIVACY_STORAGE_KEY) === "true";
    setHistory(storedHistory);
    setSummaryOnly(storedPrivacy);
    setStorageReady(true);
  }, []);

  useEffect(() => {
    document.documentElement.lang = language === "ta" ? "ta" : "en";
  }, [language]);

  const selectTab = (nextTab: TabId) => {
    void navigate({ search: (previous) => ({ ...previous, tab: nextTab }) });
  };

  const loadMessage = (message: string) => {
    setText(message);
    setResult(null);
    selectTab("scanner");
  };

  const analyze = () => {
    if (!text.trim()) {
      toast.error(t("empty"));
      return;
    }
    const started = performance.now();
    const analysis = scanMessage(text);
    const scanDuration = performance.now() - started;
    setResult(analysis);
    const scannedAt = Date.now();
    if (storageReady && !isRecentDuplicateScan(text, lastSavedScan.current, scannedAt)) {
      lastSavedScan.current = { message: text, savedAt: scannedAt };
      const nextHistory: HistoryRecord[] = [
        {
          id: `${scannedAt}-${analysis.riskScore}`,
          riskScore: analysis.riskScore,
          verdict: analysis.verdict,
          confidence: analysis.confidence,
          summary: riskSummary(analysis, language),
          createdAt: new Date().toISOString(),
          ...(summaryOnly ? {} : { message: text }),
        },
        ...history,
      ].slice(0, 12);
      setHistory(nextHistory);
      saveHistory(nextHistory);
    }
    if (scanDuration > 10) toast.info(`${t("riskScore")}: ${scanDuration.toFixed(1)} ms`);
  };

  const paste = async () => {
    try {
      const pasted = await navigator.clipboard.readText();
      if (pasted) {
        setText(pasted);
        setResult(null);
      }
    } catch {
      toast.error(t("pasteDenied"));
    }
  };

  const changePrivacy = (enabled: boolean) => {
    setSummaryOnly(enabled);
    try {
      window.localStorage.setItem(PRIVACY_STORAGE_KEY, String(enabled));
      if (enabled) {
        const redacted = history.map(({ message: _message, ...record }) => record);
        setHistory(redacted);
        saveHistory(redacted);
      }
    } catch {
      toast.error("This browser could not update the local privacy setting.");
    }
  };

  const clearAll = () => {
    try {
      window.localStorage.removeItem(HISTORY_STORAGE_KEY);
      window.localStorage.removeItem(PRIVACY_STORAGE_KEY);
      setHistory([]);
      setSummaryOnly(false);
      lastSavedScan.current = null;
      setText("");
      setResult(null);
    } catch {
      toast.error("This browser could not clear its saved data.");
    }
  };

  const removeHistoryItem = (id: string) => {
    const next = history.filter((record) => record.id !== id);
    setHistory(next);
    saveHistory(next);
  };

  const nav = <Navigation active={activeTab} language={language} onSelect={selectTab} />;
  return (
    <div className="loan-app-shell">
      <Toaster position="top-center" richColors />
      <header className="site-header">
        <div className="header-inner">
          <Link className="brand-lockup" to="/" aria-label="LoanShield home" onClick={() => { setText(""); setResult(null); }}>
            <span className="brand-mark"><ShieldCheck size={23} strokeWidth={2.2} aria-hidden="true" /></span>
            <span className="brand-name whitespace-nowrap">Loan<span>Shield</span><small>{t("subtitle")}</small></span>
          </Link>
          <div className="header-right">
            <span className="live-privacy"><i aria-hidden="true" />{t("privacy")}</span>
            <div className="language-switch" role="group" aria-label={t("language")}>
              {(["en", "ta", "tanglish"] as const).map((locale) => (
                <button key={locale} type="button" onClick={() => setLanguage(locale)} className={language === locale ? "selected" : ""} aria-pressed={language === locale}>
                  {locale === "en" ? "English" : locale === "ta" ? "தமிழ்" : "Tanglish"}
                </button>
              ))}
            </div>
          </div>
        </div>
        <div className="mobile-tabs-wrap">{nav}</div>
      </header>

      <main className="main-shell">
        <section className="identity-strip" aria-label="Hackathon privacy labels">
          <span className="identity-chip"><span className="chip-pulse" />{t("psId")}</span>
          <span className="identity-chip"><ShieldCheck size={13} aria-hidden="true" />{t("onDevice")}</span>
          <span className="identity-chip"><LockKeyhole size={13} aria-hidden="true" />{t("bytesSent")}</span>
        </section>
        <div className="desktop-tabs-wrap">{nav}</div>

        {activeTab === "scanner" && (
          <div className="view-stack">
            <section className="scanner-intro">
              <div><span className="eyebrow intro-kicker"><span className="intro-dot" />FIN07 · SAFETY CHECK</span><h1>{t("scanTitle")}</h1><p>{t("scanIntro")}</p></div>
              <div className="intro-emblem"><ShieldCheck size={31} strokeWidth={1.7} aria-hidden="true" /><span>LOCAL<br />ENGINE</span></div>
            </section>
            <section className="scanner-layout">
              <div className="scanner-input-column">
                <article className="panel scan-input-panel">
                  <div className="section-heading input-heading"><div><label className="eyebrow" htmlFor="loan-message">{t("messageLabel")}</label><h2>{t("pasteMessage")}</h2></div><span className="on-device-chip"><LockKeyhole size={12} aria-hidden="true" />{t("onDevice")}</span></div>
                  <div className="textarea-shell">
                    <textarea id="loan-message" value={text} onChange={(event) => { setText(event.target.value); setResult(null); }} placeholder={t("placeholder")} maxLength={5000} />
                    <div className="textarea-footer"><span>{text.length} / 5,000 {t("chars")}</span><span className="detected-language"><span className="language-indicator" />{t("detected")}: <strong>{t(detectedLanguage === "Tamil" ? "languageTamil" : detectedLanguage === "Tanglish" ? "languageTanglish" : detectedLanguage === "Mixed" ? "languageMixed" : "languageEnglish")}</strong></span></div>
                  </div>
                  <div className="input-actions"><button type="button" className="button button-secondary" onClick={() => void paste()}>{t("paste")}</button><button type="button" className="button button-quiet" onClick={() => { setText(""); setResult(null); }}>{t("clear")}</button><button type="button" className="button button-primary analyze-button" onClick={analyze}><ShieldCheck size={16} aria-hidden="true" />{t("analyze")}</button></div>
                  <div className="demo-chip-section"><span className="eyebrow">{t("quickTry")}</span><div className="demo-chips">
                    {SYNTHETIC_SAMPLES.slice(0, 6).map((sample) => <button key={sample.id} type="button" className="demo-chip" onClick={() => { setText(sample.text); setResult(null); }}><span className={`demo-chip-dot chip-${sample.kind}`} />{t(sample.titleKey)}</button>)}
                  </div></div>
                </article>
                {result ? <ScanResults text={text} result={result} language={language} /> : (
                  <div className="empty-result panel"><span className="empty-result-icon"><ShieldCheck size={23} aria-hidden="true" /></span><div><h2>{t("result")}</h2><p>{t("scanIntro")}</p></div><span className="empty-badge">{t("onDevice")}</span></div>
                )}
              </div>
              <aside className="scanner-side-column">
                <article className="panel side-note-card"><span className="side-icon"><LockKeyhole size={17} aria-hidden="true" /></span><div className="eyebrow">YOUR PRIVACY</div><h2>Nothing leaves this device.</h2><p>The local rules inspect text right here in your browser. We never open links or send your message anywhere.</p><div className="privacy-meter"><span /><span /><span /><span /><span /><strong>0 bytes sent</strong></div></article>
                <article className="panel side-checklist-card"><div className="eyebrow">BEFORE YOU REPLY</div><h2>A quick safety check</h2><ul><li><CheckCircle2 size={16} aria-hidden="true" /><span>Never share OTPs or your UPI PIN.</span></li><li><CheckCircle2 size={16} aria-hidden="true" /><span>Pause if you’re rushed to pay a fee.</span></li><li><CheckCircle2 size={16} aria-hidden="true" /><span>Verify with your bank directly.</span></li></ul></article>
                <div className="side-reference"><ShieldAlert size={15} aria-hidden="true" /><span>Cyber Crime Helpline</span><strong>1930</strong><small>Official reference · not a clickable link</small></div>
              </aside>
            </section>
          </div>
        )}

        {activeTab === "inspector" && <LinkInspectorView language={language} />}
        {activeTab === "library" && <SampleLibraryView language={language} onLoad={loadMessage} />}
        {activeTab === "bench" && <TestBenchView language={language} onInspect={loadMessage} />}
        {activeTab === "history" && <HistoryView language={language} history={history} summaryOnly={summaryOnly} onPrivacyChange={changePrivacy} onClear={clearAll} onDelete={removeHistoryItem} onLoad={loadMessage} />}

        <footer className="site-footer"><div className="footer-brand"><span className="footer-mark"><ShieldCheck size={17} aria-hidden="true" /></span><strong>LoanShield</strong><span>FIN07 prototype</span></div><p>{t("footer")}</p><div className="footer-pills"><span>{t("onDevice")}</span><span>{t("bytesSent")}</span></div></footer>
      </main>
    </div>
  );
}